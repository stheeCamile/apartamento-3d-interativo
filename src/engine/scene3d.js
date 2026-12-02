import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { TransformControls } from 'three/addons/controls/TransformControls.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { RGBELoader } from 'three/addons/loaders/RGBELoader.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { RectAreaLightUniformsLib } from 'three/addons/lights/RectAreaLightUniformsLib.js';
import { Reflector } from 'three/addons/objects/Reflector.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

import { createMaterialLibrary } from './materials.js';
import { LIGHTING_PRESETS } from '../data/palettes.js';

export class ApartmentEngine3D {
  constructor(container, callbacks = {}) {
    this.container = container;
    this.callbacks = callbacks;

    this.project = null;
    this.mode = 'orbit'; // 'orbit' | 'top' | 'walk'
    this.editMode = false;
    this.measureMode = false;
    this.showDimensions = false;
    this.usePostFX = true;
    this.showCeil = true;
    this.useRealMirrors = true;
    this.lightingMode = 'morning';

    this.yaw = -Math.PI / 2;
    this.pitch = 0;
    this.targetYaw = -Math.PI / 2;
    this.targetPitch = 0;
    this.walkVel = new THREE.Vector3();
    this.keys = {};
    this.draggingWalk = false;
    this.lastX = 0;
    this.lastY = 0;

    // Performance & adaptive quality state
    this.isCameraMoving = false;
    this.lastMoveMs = 0;
    this.mirrorDirty = true;
    this._prevCamPos = new THREE.Vector3();
    this._prevCamQuat = new THREE.Quaternion();
    this.fps = 60;
    this._fpsFrames = 0;
    this._fpsLastTime = performance.now();

    this.modelCache = new Map();
    this.hdrCache = new Map();
    this.selectableMap = new Map(); // id -> { group, data }
    this.selectedId = null;
    this.selectionBox = null;
    this.dynamicLights = { points: [], windowAreas: [], ledAreas: [] };
    this.reflectors = [];

    this._initRenderer();
    this._initPostProcessing();
    this._initControls();
    this._initBaseLights();
    this._initEvents();
    this._startLoop();
  }

  _initRenderer() {
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0xe8e4dc);
    this.scene.fog = new THREE.Fog(0xe8e4dc, 24, 54);

    this.camera = new THREE.PerspectiveCamera(
      50,
      this.container.clientWidth / this.container.clientHeight,
      0.05,
      120
    );
    this.camera.position.set(4.5, 7.2, 9.2);

    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      powerPreference: 'high-performance'
    });
    this.renderer.setSize(this.container.clientWidth, this.container.clientHeight);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.shadowMap.autoUpdate = false;
    this.renderer.shadowMap.needsUpdate = true;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.06;
    this.container.appendChild(this.renderer.domElement);

    this.pmrem = new THREE.PMREMGenerator(this.renderer);
    this.pmrem.compileEquirectangularShader();
    this.fallbackEnv = this.pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environment = this.fallbackEnv;
    this.scene.environmentIntensity = 0.6;
    RectAreaLightUniformsLib.init();

    const gltfManager = new THREE.LoadingManager();
    gltfManager.setURLModifier(url => {
      // Poly Haven hosts 1k GLTF textures under /Models/jpg/1k/<asset>/<file> instead of /Models/gltf/1k/<asset>/textures/<file>
      const m = url.match(/^(https:\/\/dl\.polyhaven\.org\/file\/ph-assets\/Models)\/gltf\/1k\/([^/]+)\/textures\/(.+)$/);
      if (m) return `${m[1]}/jpg/1k/${m[2]}/${m[3]}`;
      return url;
    });
    this.gltfLoader = new GLTFLoader(gltfManager);
    this.gltfLoader.setCrossOrigin('anonymous');
    this.rgbeLoader = new RGBELoader();
    this.rgbeLoader.setCrossOrigin('anonymous');

    this.matLib = createMaterialLibrary('classico-freijo');
    this.mats = this.matLib.mats;

    // Scene root groups
    this.projectRoot = new THREE.Group();
    this.scene.add(this.projectRoot);
    this.wallGroup = new THREE.Group();
    this.ceilingGroup = new THREE.Group();
    this.itemsGroup = new THREE.Group();
    this.lightsGroup = new THREE.Group();
    this.dimensionsGroup = new THREE.Group();
    this.measureGroup = new THREE.Group();
    this.projectRoot.add(this.wallGroup, this.ceilingGroup, this.itemsGroup, this.lightsGroup, this.dimensionsGroup, this.measureGroup);
    this.ceilingGroup.visible = false;
    this.dimensionsGroup.visible = false;
    this.measurePoints = [];
    this.measurePreviewPt = null;
    this.labelsOverlay = document.getElementById('labels-overlay');
    this.measureSvg = document.getElementById('measure-svg');
    this.dimLabels = []; // { pos: THREE.Vector3, el: HTMLElement }
    this.selectedDimLabels = []; // { pos: THREE.Vector3, el: HTMLElement }
    this.tapePinLabels = []; // { pos: THREE.Vector3, el: HTMLElement }
    this.tapeLabel = null; // { pos: THREE.Vector3, el: HTMLElement }

    // Ground exterior subtle plane (horizon)
    const groundGeo = new THREE.PlaneGeometry(80, 80);
    const groundMat = new THREE.MeshStandardMaterial({ color: 0xddd7cd, roughness: 0.96 });
    this.groundPlane = new THREE.Mesh(groundGeo, groundMat);
    this.groundPlane.rotation.x = -Math.PI / 2;
    this.groundPlane.position.y = -0.06;
    this.groundPlane.receiveShadow = true;
    this.scene.add(this.groundPlane);
  }

  _initPostProcessing() {
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    this.composer = new EffectComposer(this.renderer);
    this.composer.setPixelRatio(1);
    this.composer.setSize(w, h);
    this.renderPass = new RenderPass(this.scene, this.camera);
    this.composer.addPass(this.renderPass);

    this.gtaoPass = new GTAOPass(this.scene, this.camera, Math.floor(w * 0.5), Math.floor(h * 0.5));
    this.gtaoPass.output = GTAOPass.OUTPUT.Default;
    this.gtaoPass.updateGtaoMaterial({
      radius: 0.34,
      distanceExponent: 1.5,
      thickness: 1.1,
      scale: 1.0,
      samples: 8
    });
    this.composer.addPass(this.gtaoPass);

    this.bloomPass = new UnrealBloomPass(new THREE.Vector2(Math.floor(w * 0.5), Math.floor(h * 0.5)), 0.16, 0.55, 1.05);
    this.composer.addPass(this.bloomPass);

    this.outputPass = new OutputPass();
    this.composer.addPass(this.outputPass);
  }

  requestShadowUpdate() {
    this.renderer.shadowMap.needsUpdate = true;
    this.mirrorDirty = true;
  }

  _initControls() {
    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.target.set(4.3, 0.8, 3.1);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.09;
    this.controls.rotateSpeed = 0.85;
    this.controls.zoomSpeed = 1.1;
    this.controls.panSpeed = 0.9;
    this.controls.maxPolarAngle = Math.PI / 2 - 0.02;

    this.transform = new TransformControls(this.camera, this.renderer.domElement);
    this.transform.setSize(0.75);
    this.transform.showY = false;
    this.transform.addEventListener('dragging-changed', e => {
      this.controls.enabled = !e.value && this.mode !== 'walk';
      if (!e.value) this.requestShadowUpdate();
    });
    this.transform.addEventListener('objectChange', () => {
      if (!this.selectedId) return;
      const entry = this.selectableMap.get(this.selectedId);
      if (!entry) return;
      if (this.transform.mode === 'translate') {
        entry.group.position.y = entry.data.y || 0;
        entry.data.x = Number(entry.group.position.x.toFixed(2));
        entry.data.z = Number(entry.group.position.z.toFixed(2));
      } else if (this.transform.mode === 'rotate') {
        entry.data.rotY = Number(entry.group.rotation.y.toFixed(3));
      }
      if (this.selectionBox) this.selectionBox.update();
      this.requestShadowUpdate();
      this.callbacks.onItemChanged?.(entry.data);
    });
    this.scene.add(this.transform);

    this.raycaster = new THREE.Raycaster();
    this.pointer = new THREE.Vector2();
    this.floorPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
    this.dragState = {
      active: false,
      itemId: null,
      offset: new THREE.Vector3(),
      moved: false
    };
    this.hoverBox = null;
    this.hoveredId = null;
  }

  _initBaseLights() {
    this.hemiLight = new THREE.HemisphereLight(0xfffdf8, 0xd8cfc2, 0.55);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight(0xfff5e4, 1.75);
    this.sunLight.position.set(12, 14, 7);
    this.sunLight.castShadow = true;
    this.sunLight.shadow.mapSize.set(1024, 1024);
    this.sunLight.shadow.bias = -0.0004;
    this.sunLight.shadow.normalBias = 0.025;
    this.sunLight.shadow.camera.left = -10;
    this.sunLight.shadow.camera.right = 14;
    this.sunLight.shadow.camera.top = 12;
    this.sunLight.shadow.camera.bottom = -12;
    this.scene.add(this.sunLight);
  }

  _initEvents() {
    const dom = this.renderer.domElement;

    const getFloorPoint = e => {
      const rect = dom.getBoundingClientRect();
      this.pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      this.pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      this.raycaster.setFromCamera(this.pointer, this.camera);
      const pt = new THREE.Vector3();
      return this.raycaster.ray.intersectPlane(this.floorPlane, pt) ? pt : null;
    };

    const pickItemId = e => {
      const rect = dom.getBoundingClientRect();
      this.pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      this.pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      this.raycaster.setFromCamera(this.pointer, this.camera);
      const hits = this.raycaster.intersectObjects(this.itemsGroup.children, true);
      if (hits.length === 0) return null;
      let cur = hits[0].object;
      while (cur && !cur.userData.itemId && cur.parent) {
        cur = cur.parent;
      }
      return cur?.userData?.itemId || null;
    };

    dom.addEventListener('pointerdown', e => {
      if (e.button !== 0) return;

      if (this.mode === 'walk') {
        this.draggingWalk = true;
        this.lastX = e.clientX;
        this.lastY = e.clientY;
        return;
      }

      if (this.measureMode) {
        e.stopImmediatePropagation();
        const hitPt = this._pickAnyPoint(e);
        if (hitPt) this._addMeasurePoint(hitPt);
        return;
      }

      if (this.editMode) {
        const hitId = pickItemId(e);
        if (hitId) {
          e.stopImmediatePropagation();
          this.selectItem(hitId);
          const entry = this.selectableMap.get(hitId);
          const floorPt = getFloorPoint(e);
          if (entry && floorPt) {
            this.dragState.active = true;
            this.dragState.itemId = hitId;
            this.dragState.moved = false;
            this.dragState.offset.set(
              entry.group.position.x - floorPt.x,
              0,
              entry.group.position.z - floorPt.z
            );
            this.controls.enabled = false;
            dom.style.cursor = 'grabbing';
          }
        } else {
          // Clicked empty space: allow OrbitControls to orbit, or deselect on clean click
          this._emptyDownPos = { x: e.clientX, y: e.clientY };
        }
      } else {
        // Even outside Edit Mode: clean click on any furniture shows its L x A x P dimensions!
        this._quickClickDown = { x: e.clientX, y: e.clientY };
      }
    }, { capture: true });

    window.addEventListener('pointermove', e => {
      if (this.mode === 'walk' && this.draggingWalk) {
        this.targetYaw -= (e.clientX - this.lastX) * 0.0046;
        this.targetPitch = Math.max(-1.1, Math.min(1.1, this.targetPitch - (e.clientY - this.lastY) * 0.0046));
        this.lastX = e.clientX;
        this.lastY = e.clientY;
        this.lastMoveMs = performance.now();
        return;
      }

      if (this.measureMode && this.measurePoints.length === 1 && e.target === dom) {
        const pt = this._pickAnyPoint(e);
        if (pt) {
          this.measurePreviewPt = pt;
          this._updateProjectedLabels();
        }
        return;
      }

      if (this.editMode && this.dragState.active) {
        const entry = this.selectableMap.get(this.dragState.itemId);
        const floorPt = getFloorPoint(e);
        if (entry && floorPt) {
          const nx = Math.round((floorPt.x + this.dragState.offset.x) * 20) / 20;
          const nz = Math.round((floorPt.z + this.dragState.offset.z) * 20) / 20;
          entry.group.position.x = nx;
          entry.group.position.z = nz;
          entry.data.x = Number(nx.toFixed(2));
          entry.data.z = Number(nz.toFixed(2));
          this.dragState.moved = true;
          this.lastMoveMs = performance.now();
          if (this.selectionBox) this.selectionBox.update();
          this._refreshSelectedDimLabels();
          this.callbacks.onItemChanged?.(entry.data);
        }
        return;
      }

      // Hover feedback in edit mode
      if (this.editMode && e.target === dom && !this.transform.dragging) {
        const hid = pickItemId(e);
        if (hid !== this.hoveredId) {
          this.hoveredId = hid;
          this._updateHoverBox(hid);
          dom.style.cursor = hid ? 'move' : 'grab';
        }
      }
    });

    window.addEventListener('pointerup', e => {
      this.draggingWalk = false;

      if (this.dragState.active) {
        this.dragState.active = false;
        this.dragState.itemId = null;
        this.controls.enabled = this.mode !== 'walk';
        dom.style.cursor = this.editMode ? 'move' : 'grab';
        if (this.dragState.moved) this.requestShadowUpdate();
        return;
      }

      if (this.editMode && this._emptyDownPos && e.target === dom) {
        const dist = Math.hypot(e.clientX - this._emptyDownPos.x, e.clientY - this._emptyDownPos.y);
        if (dist < 5 && !this.transform.dragging) {
          this.selectItem(null);
        }
      }
      this._emptyDownPos = null;

      if (!this.editMode && !this.measureMode && this.mode !== 'walk' && this._quickClickDown && e.target === dom) {
        const dist = Math.hypot(e.clientX - this._quickClickDown.x, e.clientY - this._quickClickDown.y);
        if (dist < 5) {
          const hitId = pickItemId(e);
          this.selectItem(hitId);
        }
      }
      this._quickClickDown = null;
    });

    window.addEventListener('keydown', e => {
      if (['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement?.tagName)) return;
      this.keys[e.code] = true;
      if (this.editMode && this.selectedId) {
        if (e.key === 'r' || e.key === 'R') this.rotateSelected(Math.PI / 4);
        if (e.key === 'Delete' || e.key === 'Backspace') this.deleteSelected();
        if (e.key === 'Escape') this.selectItem(null);
      }
    });
    window.addEventListener('keyup', e => {
      this.keys[e.code] = false;
    });

    window.addEventListener('resize', () => this.resize());
  }

  _updateHoverBox(id) {
    if (this.hoverBox) {
      this.scene.remove(this.hoverBox);
      this.hoverBox.dispose();
      this.hoverBox = null;
    }
    if (!id || id === this.selectedId || !this.selectableMap.has(id)) return;
    const entry = this.selectableMap.get(id);
    this.hoverBox = new THREE.BoxHelper(entry.group, 0xd4ae62);
    this.scene.add(this.hoverBox);
  }

  resize() {
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
    this.composer.setSize(w, h);
    this.gtaoPass.setSize(Math.floor(w * 0.5), Math.floor(h * 0.5));
    this.bloomPass.setSize(Math.floor(w * 0.5), Math.floor(h * 0.5));
  }

  setKeyState(code, active) {
    this.keys[code] = active;
  }

  // ==========================================
  // LIGHTING & PALETTE (HDRI + REAL BLOOM)
  // ==========================================
  async setLightingMode(modeId) {
    const preset = LIGHTING_PRESETS[modeId] || LIGHTING_PRESETS.morning;
    this.lightingMode = preset.id;
    if (this.project?.meta) this.project.meta.lightingMode = preset.id;

    this.scene.background = new THREE.Color(preset.bgColor);
    this.scene.fog = new THREE.Fog(preset.fogColor, 22, 52);
    this.groundPlane.material.color.setHex(preset.id === 'night' ? 0x1e222b : 0xddd7cd);

    this.renderer.toneMappingExposure = preset.exposure;
    this.scene.environmentIntensity = preset.envIntensity;

    this.hemiLight.color.setHex(preset.hemiSky);
    this.hemiLight.groundColor.setHex(preset.hemiGround);
    this.hemiLight.intensity = preset.hemiIntensity;

    this.sunLight.color.setHex(preset.sunColor);
    this.sunLight.intensity = preset.sunIntensity;
    this.sunLight.position.set(...preset.sunPos);

    this.mats.led.emissiveIntensity = preset.ledEmissiveIntensity;
    this.bloomPass.strength = preset.bloomStrength;
    this.bloomPass.threshold = preset.bloomThreshold;

    this.dynamicLights.points.forEach(l => (l.intensity = l.userData.baseIntensity * preset.pointIntensity));
    this.dynamicLights.windowAreas.forEach(l => {
      l.color.setHex(preset.windowLightColor);
      l.intensity = preset.windowLightIntensity;
    });
    this.dynamicLights.ledAreas.forEach(l => (l.intensity = preset.ledLightIntensity));

    // Load HDRI asynchronously with cache
    this.requestShadowUpdate();
    try {
      if (!this.hdrCache.has(preset.hdr)) {
        const tex = await this.rgbeLoader.loadAsync(preset.hdr);
        const envRT = this.pmrem.fromEquirectangular(tex);
        tex.dispose();
        this.hdrCache.set(preset.hdr, envRT.texture);
      }
      if (this.lightingMode === preset.id) {
        this.scene.environment = this.hdrCache.get(preset.hdr);
        this.mirrorDirty = true;
      }
    } catch (err) {
      console.warn('HDRI fallback to RoomEnvironment:', err);
      this.scene.environment = this.fallbackEnv;
    }
  }

  setPalette(paletteId) {
    if (this.project?.meta) this.project.meta.paletteId = paletteId;
    this.matLib.applyPalette(paletteId);
    this.mirrorDirty = true;
  }

  setPostFX(enabled) {
    this.usePostFX = enabled;
  }

  setCeilingVisibility(show) {
    this.showCeil = show;
    this.ceilingGroup.visible = this.mode === 'walk' && this.showCeil;
  }

  setEditMode(enabled) {
    this.editMode = enabled;
    if (enabled && this.measureMode) this.setMeasureMode(false);
    if (enabled && this.mode === 'walk') {
      this.setMode('orbit');
    }
    if (!enabled) {
      this.selectItem(null);
      this._updateHoverBox(null);
      this.hoveredId = null;
    }
    this.renderer.domElement.style.cursor = enabled ? 'pointer' : 'grab';
    this.callbacks.onEditModeChange?.(this.editMode, this.mode);
  }

  setMeasureMode(enabled) {
    this.measureMode = enabled;
    if (enabled && this.editMode) this.setEditMode(false);
    if (enabled && this.mode === 'walk') this.setMode('orbit');
    if (!enabled) this.clearMeasure();
    this.renderer.domElement.style.cursor = enabled ? 'crosshair' : (this.editMode ? 'pointer' : 'grab');
    this.callbacks.onMeasureModeChange?.(this.measureMode, this.mode);
  }

  setDimensionsVisible(show) {
    this.showDimensions = show;
    this.dimensionsGroup.visible = show;
    if (show && this.dimLabels.length === 0) {
      this.rebuildDimensionsOverlay();
    }
    this.dimLabels.forEach(item => {
      item.el.style.display = show ? 'block' : 'none';
    });
    this._updateProjectedLabels();
  }

  clearMeasure() {
    this.measurePoints = [];
    this.measurePreviewPt = null;
    while (this.measureGroup.children.length > 0) {
      this.measureGroup.remove(this.measureGroup.children[0]);
    }
    this.tapePinLabels.forEach(p => p.el.remove());
    this.tapePinLabels = [];
    if (this.tapeLabel) {
      this.tapeLabel.el.remove();
      this.tapeLabel = null;
    }
    if (this.measureSvg) this.measureSvg.innerHTML = '';
    this.callbacks.onMeasureResult?.(null);
  }

  _clearSelectedDimLabels() {
    this.selectedDimLabels.forEach(item => item.el.remove());
    this.selectedDimLabels = [];
  }

  _refreshSelectedDimLabels() {
    this._clearSelectedDimLabels();
    if (!this.selectedId || !this.labelsOverlay) return;
    const entry = this.selectableMap.get(this.selectedId);
    if (!entry) return;
    const dims = this.getItemDimensions(this.selectedId);
    if (!dims) return;

    entry.group.updateMatrixWorld(true);
    const bb = new THREE.Box3().setFromObject(entry.group);
    const midX = (bb.min.x + bb.max.x) / 2;
    const midY = (bb.min.y + bb.max.y) / 2;
    const midZ = (bb.min.z + bb.max.z) / 2;

    const addTag = (text, x, y, z) => {
      const el = document.createElement('div');
      el.className = 'dim-tag item-dim';
      el.textContent = text;
      this.labelsOverlay.appendChild(el);
      this.selectedDimLabels.push({ pos: new THREE.Vector3(x, y, z), el });
    };

    const fmt = v => v.toFixed(2).replace('.', ',');
    // Top title + summary L×P×A + edge markers directly on the selected furniture!
    addTag(`${entry.data.label || 'Móvel'} · ${fmt(dims.w)} × ${fmt(dims.d)} m (Alt. ${fmt(dims.h)} m)`, midX, bb.max.y + 0.24, midZ);
    addTag(`L: ${fmt(dims.w)} m`, midX, bb.min.y + 0.08, bb.max.z + 0.08);
    addTag(`P: ${fmt(dims.d)} m`, bb.max.x + 0.08, bb.min.y + 0.08, midZ);
    addTag(`A: ${fmt(dims.h)} m`, bb.min.x - 0.06, midY, bb.max.z);
    this._updateProjectedLabels();
  }

  _projectToScreen(pos3D, w, h) {
    const v = pos3D.clone().project(this.camera);
    if (v.z > 1) return null;
    return {
      x: (v.x * 0.5 + 0.5) * w,
      y: (-v.y * 0.5 + 0.5) * h
    };
  }

  _updateProjectedLabels() {
    if (!this.labelsOverlay) return;
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;

    const place = (entry, visible) => {
      if (!visible) {
        entry.el.style.display = 'none';
        return null;
      }
      const pt = this._projectToScreen(entry.pos, w, h);
      if (!pt) {
        entry.el.style.display = 'none';
        return null;
      }
      entry.el.style.display = 'block';
      entry.el.style.left = `${pt.x.toFixed(1)}px`;
      entry.el.style.top = `${pt.y.toFixed(1)}px`;
      return pt;
    };

    for (const item of this.dimLabels) place(item, this.showDimensions);
    for (const item of this.selectedDimLabels) place(item, true);
    for (const pin of this.tapePinLabels) place(pin, true);

    // Draw razor-sharp SVG line + live rubberband preview for 3D Tape Measure
    if (this.measureSvg) {
      const pA = this.measurePoints[0];
      const pB = this.measurePoints[1] || (this.measureMode ? this.measurePreviewPt : null);
      if (pA && pB) {
        const yLine = Math.max(pA.y, pB.y);
        const sA = this._projectToScreen(new THREE.Vector3(pA.x, yLine, pA.z), w, h);
        const sB = this._projectToScreen(new THREE.Vector3(pB.x, yLine, pB.z), w, h);
        if (sA && sB) {
          const isPreview = !this.measurePoints[1];
          const dash = isPreview ? 'stroke-dasharray="8 6"' : '';
          this.measureSvg.innerHTML = `
            <line x1="${sA.x.toFixed(1)}" y1="${sA.y.toFixed(1)}" x2="${sB.x.toFixed(1)}" y2="${sB.y.toFixed(1)}"
                  stroke="#ffffff" stroke-width="6" stroke-linecap="round" opacity="0.88" ${dash} />
            <line x1="${sA.x.toFixed(1)}" y1="${sA.y.toFixed(1)}" x2="${sB.x.toFixed(1)}" y2="${sB.y.toFixed(1)}"
                  stroke="#d93829" stroke-width="3.2" stroke-linecap="round" ${dash} />
            <circle cx="${sA.x.toFixed(1)}" cy="${sA.y.toFixed(1)}" r="5" fill="#d93829" stroke="#ffffff" stroke-width="2" />
            <circle cx="${sB.x.toFixed(1)}" cy="${sB.y.toFixed(1)}" r="5" fill="#d93829" stroke="#ffffff" stroke-width="2" />
          `;
          if (isPreview) {
            const distXZ = Math.hypot(pB.x - pA.x, pB.z - pA.z);
            const cm = Math.round(distXZ * 100);
            if (!this.tapeLabel) {
              const el = document.createElement('div');
              el.className = 'dim-tag tape';
              this.labelsOverlay.appendChild(el);
              this.tapeLabel = { pos: new THREE.Vector3(), el };
            }
            this.tapeLabel.pos.set((pA.x + pB.x) / 2, yLine + 0.25, (pA.z + pB.z) / 2);
            this.tapeLabel.el.textContent = `${distXZ.toFixed(2).replace('.', ',')} m (${cm} cm)`;
          }
        } else {
          this.measureSvg.innerHTML = '';
        }
      } else {
        this.measureSvg.innerHTML = '';
      }
    }

    if (this.tapeLabel) {
      place(this.tapeLabel, true);
    }
  }

  _makeTextSprite(text, bg = 'rgba(47, 38, 30, 0.90)', fg = '#fffcf7', scaleX = 0.95) {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 128;
    const ctx = canvas.getContext('2d');
    ctx.font = '700 44px Segoe UI, system-ui, sans-serif';
    const textW = Math.min(460, ctx.measureText(text).width + 52);
    const x0 = (512 - textW) / 2;
    ctx.fillStyle = bg;
    ctx.beginPath();
    ctx.roundRect(x0, 22, textW, 84, 24);
    ctx.fill();
    ctx.strokeStyle = 'rgba(212, 174, 98, 0.85)';
    ctx.lineWidth = 4;
    ctx.stroke();
    ctx.fillStyle = fg;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, 256, 66);

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    const mat = new THREE.SpriteMaterial({ map: tex, depthTest: false, transparent: true });
    const sprite = new THREE.Sprite(mat);
    sprite.scale.set(scaleX, scaleX * 0.25, 1);
    sprite.renderOrder = 999;
    return sprite;
  }

  _pickAnyPoint(e) {
    const dom = this.renderer.domElement;
    const rect = dom.getBoundingClientRect();
    this.pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    this.pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
    this.raycaster.setFromCamera(this.pointer, this.camera);
    const hits = this.raycaster.intersectObjects([this.itemsGroup, this.wallGroup], true);
    if (hits.length > 0) {
      const p = hits[0].point.clone();
      p.y = Math.max(0.06, Math.min(p.y, 1.2));
      return p;
    }
    const pt = new THREE.Vector3();
    if (this.raycaster.ray.intersectPlane(this.floorPlane, pt)) {
      pt.y = 0.06;
      return pt;
    }
    return null;
  }

  _addMeasurePoint(pt) {
    if (this.measurePoints.length >= 2) {
      this.clearMeasure();
    }
    this.measurePoints.push(pt);
    const pinLetter = this.measurePoints.length === 1 ? 'A' : 'B';

    // Visible 3D sphere pin in the WebGL scene
    const pin = new THREE.Mesh(
      new THREE.SphereGeometry(0.08, 16, 16),
      new THREE.MeshBasicMaterial({ color: 0xd93829, depthTest: false })
    );
    pin.position.copy(pt);
    pin.renderOrder = 998;
    this.measureGroup.add(pin);

    // Bold projected HTML pin badge ("A" / "B") always crisp & unmistakable
    if (this.labelsOverlay) {
      const el = document.createElement('div');
      el.className = 'tape-pin-badge';
      el.textContent = pinLetter;
      this.labelsOverlay.appendChild(el);
      this.tapePinLabels.push({ pos: pt.clone(), el });
    }

    if (this.measurePoints.length === 1) {
      this._updateProjectedLabels();
      this.callbacks.onMeasureResult?.({ pending: true, p1: pt });
      return;
    }

    this.measurePreviewPt = null;
    const [p1, p2] = this.measurePoints;
    const distXZ = Math.hypot(p2.x - p1.x, p2.z - p1.z);
    const yLine = Math.max(p1.y, p2.y);

    // Thick 3D cylinder rod so the line is also clearly visible in HD PNG snapshots!
    const a3 = new THREE.Vector3(p1.x, yLine, p1.z);
    const b3 = new THREE.Vector3(p2.x, yLine, p2.z);
    const segLen = a3.distanceTo(b3);
    if (segLen > 0.01) {
      const rodGeo = new THREE.CylinderGeometry(0.018, 0.018, segLen, 10);
      const rodMat = new THREE.MeshBasicMaterial({ color: 0xd93829, depthTest: false });
      const rod = new THREE.Mesh(rodGeo, rodMat);
      rod.position.copy(a3).add(b3).multiplyScalar(0.5);
      rod.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b3.clone().sub(a3).normalize());
      rod.renderOrder = 997;
      this.measureGroup.add(rod);
    }

    const mid = new THREE.Vector3((p1.x + p2.x) / 2, yLine + 0.28, (p1.z + p2.z) / 2);
    const cm = Math.round(distXZ * 100);
    const labelText = `${distXZ.toFixed(2).replace('.', ',')} m (${cm} cm)`;
    if (this.labelsOverlay) {
      if (!this.tapeLabel) {
        const el = document.createElement('div');
        el.className = 'dim-tag tape';
        this.labelsOverlay.appendChild(el);
        this.tapeLabel = { pos: mid, el };
      } else {
        this.tapeLabel.pos.copy(mid);
      }
      this.tapeLabel.el.textContent = labelText;
      this._updateProjectedLabels();
    }

    let advice = '✅ Circulação confortável';
    if (distXZ < 0.50) advice = '⚠️ Muito apertado (< 50 cm)';
    else if (distXZ < 0.70) advice = '🟡 Passagem lateral (50–70 cm)';
    this.callbacks.onMeasureResult?.({ pending: false, distM: distXZ, distCm: cm, advice });
  }

  rebuildDimensionsOverlay() {
    this.dimLabels.forEach(item => item.el.remove());
    this.dimLabels = [];
    while (this.dimensionsGroup.children.length > 0) {
      this.dimensionsGroup.remove(this.dimensionsGroup.children[0]);
    }
    if (!this.project || !this.labelsOverlay) return;
    const WALL_H = this.project.meta?.wallHeight || 2.68;

    const addBadge = (text, cls, x, y, z) => {
      const el = document.createElement('div');
      el.className = `dim-tag ${cls}`;
      el.textContent = text;
      el.style.display = this.showDimensions ? 'block' : 'none';
      this.labelsOverlay.appendChild(el);
      this.dimLabels.push({ pos: new THREE.Vector3(x, y, z), el });
    };

    // Wall length badges floating crisply above each wall
    for (const w of this.project.walls || []) {
      const len = Math.hypot(w.x2 - w.x1, w.z2 - w.z1);
      if (len < 0.75) continue;
      const cx = (w.x1 + w.x2) / 2;
      const cz = (w.z1 + w.z2) / 2;
      const wh = w.h || WALL_H;
      addBadge(`${len.toFixed(2).replace('.', ',')} m`, 'wall', cx, wh + 0.16, cz);
    }

    // Room W x D & m² badges
    for (const r of this.project.rooms || []) {
      if (r.x === undefined || !r.w || !r.d) continue;
      const area = (r.w * r.d).toFixed(1).replace('.', ',');
      const shortName = r.name.split('/')[0].trim();
      const txt = `${shortName} · ${r.w.toFixed(2).replace('.', ',')}×${r.d.toFixed(2).replace('.', ',')}m (${area}m²)`;
      addBadge(txt, 'room', r.x + r.w / 2, 0.35, r.z + r.d / 2);
    }
    this._updateProjectedLabels();
  }

  // ==========================================
  // CAMERA MODES & TELEPORTS
  // ==========================================
  setMode(m) {
    this.mode = m;
    this.controls.enabled = m !== 'walk';
    this.ceilingGroup.visible = m === 'walk' && this.showCeil;
    if (m === 'walk') this.selectItem(null);

    const bounds = this.projectBounds || { cx: 4.5, cz: 3.1, span: 9.0 };
    if (m === 'orbit') {
      this.camera.position.set(bounds.cx, Math.max(6.2, bounds.span * 0.78), bounds.cz + Math.max(6.2, bounds.span * 0.72));
      this.controls.target.set(bounds.cx, 0.8, bounds.cz);
    } else if (m === 'top') {
      this.camera.position.set(bounds.cx, Math.max(9.5, bounds.span * 1.25), bounds.cz + 0.05);
      this.controls.target.set(bounds.cx, 0, bounds.cz);
    }
  }

  teleportTo(tp) {
    this.setMode('walk');
    this.camera.position.set(tp.x, 1.65, tp.z);
    this.yaw = tp.yaw ?? 0;
    this.targetYaw = this.yaw;
    this.pitch = -0.04;
    this.targetPitch = -0.04;
    this.walkVel.set(0, 0, 0);
    this.mirrorDirty = true;
  }

  // ==========================================
  // GEOMETRY HELPERS
  // ==========================================
  _addM(geo, mat, x, y, z, parent, shadow = true) {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    if (shadow) {
      m.castShadow = true;
      m.receiveShadow = true;
    }
    parent.add(m);
    return m;
  }

  _rbox(w, h, d, mat, x, y, z, r = 0.02, parent = this.wallGroup, shadow = true) {
    return this._addM(new RoundedBoxGeometry(w, h, d, 3, r), mat, x, y, z, parent, shadow);
  }

  _box(w, h, d, mat, x, y, z, parent = this.wallGroup, shadow = true) {
    return this._addM(new THREE.BoxGeometry(w, h, d), mat, x, y, z, parent, shadow);
  }

  _cyl(rt, rb, h, mat, x, y, z, parent = this.wallGroup, shadow = true) {
    return this._addM(new THREE.CylinderGeometry(rt, rb, h, 20), mat, x, y, z, parent, shadow);
  }

  _buildWavyCurtain(w, h) {
    const geo = new THREE.PlaneGeometry(w, h, 36, 4);
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const px = pos.getX(i);
      const py = pos.getY(i);
      const fold = Math.sin((px / w) * Math.PI * 10) * 0.045;
      const drape = (1 - (py + h / 2) / h) * 0.015;
      pos.setZ(i, fold + drape * Math.cos(px * 8));
    }
    geo.computeVertexNormals();
    const mesh = new THREE.Mesh(geo, this.mats.curtain);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    return mesh;
  }

  // ==========================================
  // LOAD ENTIRE APARTMENT PROJECT JSON
  // ==========================================
  async loadProject(projectJson, onProgress) {
    this.project = structuredClone(projectJson);
    this.selectItem(null);
    this._clearScene();

    const meta = this.project.meta || {};
    const WALL_H = meta.wallHeight || 2.68;
    const T = meta.wallThickness || 0.14;

    this.setPalette(meta.paletteId || 'classico-freijo');

    // Compute bounds from rooms/walls
    let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
    const expand = (x, z) => {
      if (x < minX) minX = x;
      if (x > maxX) maxX = x;
      if (z < minZ) minZ = z;
      if (z > maxZ) maxZ = z;
    };

    // 1. Rooms (Floors)
    for (const room of this.project.rooms || []) {
      const mat = room.floor === 'marble' ? this.mats.marble : this.mats.floorWood;
      if (Array.isArray(room.polygon) && room.polygon.length >= 3) {
        const shape = new THREE.Shape();
        room.polygon.forEach((pt, idx) => {
          expand(pt.x, pt.z);
          if (idx === 0) shape.moveTo(pt.x, -pt.z);
          else shape.lineTo(pt.x, -pt.z);
        });
        shape.closePath();
        const geo = new THREE.ExtrudeGeometry(shape, { depth: 0.05, bevelEnabled: false });
        geo.rotateX(-Math.PI / 2);
        const mesh = new THREE.Mesh(geo, mat);
        mesh.position.y = -0.05;
        mesh.receiveShadow = true;
        this.wallGroup.add(mesh);
      } else {
        expand(room.x, room.z);
        expand(room.x + room.w, room.z + room.d);
        this._box(room.w, 0.05, room.d, mat, room.x + room.w / 2, -0.025, room.z + room.d / 2, this.wallGroup, false);
        // receive shadow on floor
        this.wallGroup.children[this.wallGroup.children.length - 1].receiveShadow = true;
      }
    }

    // 2. Walls + automatic baseboards + optional boiseries
    for (const w of this.project.walls || []) {
      expand(w.x1, w.z1);
      expand(w.x2, w.z2);
      const h = w.h || WALL_H;
      const dx = w.x2 - w.x1;
      const dz = w.z2 - w.z1;
      const len = Math.hypot(dx, dz);
      if (len < 0.02) continue;
      const ang = -Math.atan2(dz, dx);
      const cx = (w.x1 + w.x2) / 2;
      const cz = (w.z1 + w.z2) / 2;

      const mesh = new THREE.Mesh(new THREE.BoxGeometry(len, h, T), this.mats.wall);
      mesh.position.set(cx, h / 2, cz);
      mesh.rotation.y = ang;
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      this.wallGroup.add(mesh);

      if (h > 1.5) {
        const rb = new THREE.Mesh(new THREE.BoxGeometry(len, 0.09, T + 0.014), this.mats.trim);
        rb.position.set(cx, 0.045, cz);
        rb.rotation.y = ang;
        rb.receiveShadow = true;
        this.wallGroup.add(rb);
      }

      if (Array.isArray(w.boiserie)) {
        w.boiserie.forEach(bx => {
          this._box(0.95, 0.025, 0.02, this.mats.trim, bx, 2.25, w.z1 + 0.08, this.wallGroup);
          this._box(0.95, 0.025, 0.02, this.mats.trim, bx, 0.90, w.z1 + 0.08, this.wallGroup);
          this._box(0.025, 1.35, 0.02, this.mats.trim, bx - 0.46, 1.57, w.z1 + 0.08, this.wallGroup);
          this._box(0.025, 1.35, 0.02, this.mats.trim, bx + 0.46, 1.57, w.z1 + 0.08, this.wallGroup);
        });
      }
    }

    if (!Number.isFinite(minX)) {
      minX = 0; maxX = 8; minZ = 0; maxZ = 6;
    }
    this.projectBounds = {
      minX, maxX, minZ, maxZ,
      w: maxX - minX,
      d: maxZ - minZ,
      cx: (minX + maxX) / 2,
      cz: (minZ + maxZ) / 2,
      span: Math.max(maxX - minX, maxZ - minZ, 6)
    };

    // 3. Ceiling + LED profiles + Architectural Plafons & Recessed Double Spots
    const cW = this.projectBounds.w + 0.2;
    const cD = this.projectBounds.d + 0.2;
    this._box(cW, 0.08, cD, this.mats.ceiling, this.projectBounds.cx, WALL_H + 0.02, this.projectBounds.cz, this.ceilingGroup, false);
    for (const cl of this.project.ceilingLeds || []) {
      this._box(cl.w, 0.02, cl.d, this.mats.led, cl.x, WALL_H - 0.025, cl.z, this.ceilingGroup, false);
    }
    for (const fix of this.project.ceilingFixtures || []) {
      if (fix.type === 'plafon') {
        const s = fix.size || 0.32;
        this._rbox(s + 0.04, 0.032, s + 0.04, this.mats.trim, fix.x, WALL_H - 0.03, fix.z, 0.008, this.ceilingGroup, false);
        this._box(s, 0.014, s, this.mats.led, fix.x, WALL_H - 0.046, fix.z, this.ceilingGroup, false);
      } else if (fix.type === 'spot-double') {
        this._box(0.18, 0.015, 0.10, this.mats.trim, fix.x, WALL_H - 0.022, fix.z, this.ceilingGroup, false);
        this._box(0.055, 0.018, 0.055, this.mats.led, fix.x - 0.04, WALL_H - 0.026, fix.z, this.ceilingGroup, false);
        this._box(0.055, 0.018, 0.055, this.mats.led, fix.x + 0.04, WALL_H - 0.026, fix.z, this.ceilingGroup, false);
      }
    }

    // 4. Doors
    for (const d of this.project.doors || []) {
      const g = new THREE.Group();
      const dw = d.w || 0.76;
      const dh = d.h || 2.12;
      this._box(dw, dh, 0.04, this.mats.trim, 0, dh / 2, 0, g);
      this._cyl(0.014, 0.014, 0.12, this.mats.brass, dw * 0.38, 1.0, 0.032, g);
      g.position.set(d.x, 0, d.z);
      g.rotation.y = d.rotY || 0;
      this.wallGroup.add(g);
    }

    // 5. Windows / Balcony Glass (Slim black aluminum frames + optional roller blind)
    for (const win of this.project.windows || []) {
      const g = new THREE.Group();
      const ww = win.w || 1.5;
      const wh = win.h || 1.4;
      const wy = win.y ?? (win.isBalcony ? 0 : 1.0);
      const frameMat = win.frame === 'white' ? this.mats.trim : this.mats.darkMetal;
      this._box(ww, wh, 0.024, this.mats.glass, 0, wy + wh / 2, 0, g, false);
      // Outer slim aluminum frame + center mullion
      this._box(0.036, wh + 0.02, 0.05, frameMat, -ww / 2, wy + wh / 2, 0, g);
      this._box(0.036, wh + 0.02, 0.05, frameMat, ww / 2, wy + wh / 2, 0, g);
      this._box(0.026, wh, 0.045, frameMat, 0, wy + wh / 2, 0, g);
      this._box(ww + 0.04, 0.036, 0.05, frameMat, 0, wy + wh, 0, g);
      this._box(ww + 0.04, 0.036, 0.05, frameMat, 0, wy, 0, g);
      // Optional roller blind (persiana rolô) at top of window
      if (win.blind) {
        this._cyl(0.032, 0.032, ww + 0.14, this.mats.boucle, 0, wy + wh + 0.08, -0.05, g);
        g.children[g.children.length - 1].rotation.z = Math.PI / 2;
        this._box(ww + 0.10, 0.24, 0.012, this.mats.boucle, 0, wy + wh - 0.04, -0.06, g);
        this._box(ww + 0.10, 0.018, 0.018, this.mats.trim, 0, wy + wh - 0.16, -0.06, g);
      }
      g.position.set(win.x, 0, win.z);
      g.rotation.y = win.rotY || 0;
      this.wallGroup.add(g);
    }

    // 6. Wavy Realistic Curtains
    for (const cur of this.project.curtains || []) {
      const ch = cur.h || 2.52;
      const mesh = this._buildWavyCurtain(cur.w || 1.2, ch);
      mesh.position.set(cur.x, ch / 2 + 0.02, cur.z);
      mesh.rotation.y = cur.rotY || 0;
      this.wallGroup.add(mesh);
    }

    // 7. Real Planar Mirrors (Reflector!)
    for (const mir of this.project.mirrors || []) {
      const g = new THREE.Group();
      if (mir.frame === 'brass') {
        this._box(mir.w + 0.06, mir.h + 0.06, 0.02, this.mats.brass, 0, 0, -0.012, g);
      }
      if (mir.led) {
        this._box(mir.w + 0.07, mir.h + 0.07, 0.018, this.mats.led, 0, 0, -0.014, g, false);
      }
      if (this.useRealMirrors) {
        const reflector = new Reflector(new THREE.PlaneGeometry(mir.w, mir.h), {
          clipBias: 0.003,
          textureWidth: 256,
          textureHeight: 256,
          color: 0xd8dfe3
        });
        reflector.position.z = 0.005;
        // Smart mirror throttle: NEVER capture GTAOPass normal/depth overrideMaterial, and 0 ms cost while moving/idle!
        const origBeforeRender = reflector.onBeforeRender.bind(reflector);
        reflector._needsInit = true;
        reflector.onBeforeRender = (renderer, scene, camera, ...rest) => {
          if (scene.overrideMaterial) return;
          if (!reflector._needsInit && (this.isCameraMoving || !this.mirrorDirty)) return;
          reflector._needsInit = false;
          origBeforeRender(renderer, scene, camera, ...rest);
        };
        g.add(reflector);
        this.reflectors.push(reflector);
      } else {
        this._box(mir.w, mir.h, 0.012, this.mats.mirrorFallback, 0, 0, 0, g, false);
      }
      g.position.set(mir.x, mir.y, mir.z);
      g.rotation.y = mir.rotY || 0;
      this.wallGroup.add(g);
    }

    // 8. Rugs & Art Frames
    for (const r of this.project.rugs || []) {
      const m = this._rbox(r.w, 0.014, r.d, this.mats.rug, r.x, 0.007, r.z, 0.005, this.wallGroup, false);
      m.receiveShadow = true;
    }
    for (const a of this.project.artFrames || []) {
      this._box(0.56, 0.74, 0.025, this.mats.woodJoinery, a.x, a.y, a.z, this.wallGroup);
      this._box(0.50, 0.68, 0.03, this.mats.boucle, a.x, a.y, a.z + 0.005, this.wallGroup, false);
      const accentMat = this.mats[a.accent] || this.mats.accent1;
      this._box(0.24, 0.34, 0.032, accentMat, a.x, a.y, a.z + 0.008, this.wallGroup, false);
    }

    // 9. Interior Lights (with auto-generation fallback for new floor plans)
    const lights = (this.project.lights && this.project.lights.length > 0)
      ? this.project.lights
      : (this.project.rooms || []).map(r => ({
          type: 'point',
          x: r.x !== undefined ? r.x + r.w / 2 : this.projectBounds.cx,
          y: WALL_H - 0.3,
          z: r.z !== undefined ? r.z + r.d / 2 : this.projectBounds.cz,
          intensity: 0.95
        }));

    for (const l of lights) {
      if (l.type === 'point') {
        const pl = new THREE.PointLight(0xffdfba, l.intensity || 0.9, 6.5, 1.65);
        pl.position.set(l.x, l.y || 2.38, l.z);
        pl.userData.baseIntensity = l.intensity || 0.9;
        this.lightsGroup.add(pl);
        this.dynamicLights.points.push(pl);
      } else if (l.type === 'area') {
        const rl = new THREE.RectAreaLight(
          l.kind === 'window' ? 0xfff8ef : 0xffd296,
          l.kind === 'window' ? 3.4 : 2.8,
          l.w || 1.5,
          l.h || 0.15
        );
        rl.position.set(l.x, l.y, l.z);
        rl.lookAt(l.lx, l.ly, l.lz);
        this.lightsGroup.add(rl);
        if (l.kind === 'window') this.dynamicLights.windowAreas.push(rl);
        else this.dynamicLights.ledAreas.push(rl);
      }
    }

    // Apply HDRI & lighting preset
    this.setLightingMode(meta.lightingMode || this.lightingMode || 'morning');

    // Reset camera to fit the new floor plan
    this.setMode('orbit');

    // 10. Items: spawn architectural joinery immediately (<0.2s), then load GLTF models in parallel with timeout!
    const items = this.project.items || [];
    const joineryItems = items.filter(i => i.type !== 'gltf');
    const gltfItems = items.filter(i => i.type === 'gltf');
    let done = 0;

    for (const item of joineryItems) {
      try {
        await this._spawnItem(item);
      } catch (err) {
        console.warn('Erro ao montar marcenaria:', item.label, err);
      }
      done++;
      onProgress?.(done, items.length, item.label || 'Marcenaria');
    }
    this.requestShadowUpdate();

    const withTimeout = (promise, ms) => Promise.race([
      promise,
      new Promise((_, reject) => setTimeout(() => reject(new Error('timeout')), ms))
    ]);

    await Promise.all(gltfItems.map(async item => {
      try {
        await withTimeout(this._spawnItem(item), 15000);
      } catch (err) {
        console.warn('Erro/timeout ao carregar GLTF:', item.label || item.model, err?.message || err);
      }
      done++;
      onProgress?.(done, items.length, item.label || item.model || 'Móvel');
    }));
    this.requestShadowUpdate();
    this.rebuildDimensionsOverlay();
    this.dimensionsGroup.visible = this.showDimensions;

    // Ensure teleports exist
    if (!this.project.teleports || this.project.teleports.length === 0) {
      this.project.teleports = (this.project.rooms || []).map(r => {
        const rx = r.x !== undefined ? r.x + r.w / 2 : this.projectBounds.cx;
        const rz = r.z !== undefined ? r.z + r.d / 2 : this.projectBounds.cz;
        return { id: r.id || r.name, label: r.name || 'Cômodo', x: Number(rx.toFixed(2)), z: Number(rz.toFixed(2)), yaw: 0 };
      });
    }

    return this.project;
  }

  _clearScene() {
    this.reflectors.forEach(r => {
      r.getRenderTarget?.()?.dispose();
      r.geometry?.dispose();
    });
    this.reflectors = [];
    this.selectableMap.clear();
    this.dynamicLights = { points: [], windowAreas: [], ledAreas: [] };
    this.measurePoints = [];
    [this.wallGroup, this.ceilingGroup, this.itemsGroup, this.lightsGroup, this.dimensionsGroup, this.measureGroup].forEach(grp => {
      while (grp.children.length > 0) {
        const child = grp.children[0];
        grp.remove(child);
      }
    });
  }

  // ==========================================
  // SPAWN ITEM (JOINERY OR GLTF)
  // ==========================================
  async _spawnItem(item) {
    if (!item.id) item.id = 'item-' + Math.random().toString(36).slice(2, 8);
    let group;
    if (item.type === 'gltf') {
      group = await this._buildGLTFGroup(item);
    } else {
      group = this._buildJoineryGroup(item);
    }
    group.userData.itemId = item.id;
    // Apply exact user-specified [w, h, d] if present
    if (Array.isArray(item.exactSize) && item.exactSize.length === 3) {
      group.rotation.y = 0;
      group.scale.set(1, 1, 1);
      group.updateMatrixWorld(true);
      const bb = new THREE.Box3().setFromObject(group);
      const sz = bb.getSize(new THREE.Vector3());
      const [tw, th, td] = item.exactSize;
      group.scale.set(
        sz.x > 0.01 && tw > 0.05 ? tw / sz.x : 1,
        sz.y > 0.01 && th > 0.05 ? th / sz.y : 1,
        sz.z > 0.01 && td > 0.05 ? td / sz.z : 1
      );
    } else if (item.scale && item.scale !== 1) {
      group.scale.setScalar(item.scale);
    }
    group.position.set(item.x || 0, item.y || 0, item.z || 0);
    group.rotation.y = item.rotY || 0;

    this.itemsGroup.add(group);
    this.selectableMap.set(item.id, { group, data: item });
    return group;
  }

  async addNewItem(template) {
    const bounds = this.projectBounds || { cx: 4.5, cz: 3.1 };
    const t = this.controls.target;
    const x = Number((Number.isFinite(t.x) ? t.x : bounds.cx).toFixed(2));
    const z = Number((Number.isFinite(t.z) ? t.z : bounds.cz).toFixed(2));
    const item = {
      ...structuredClone(template),
      id: 'item-' + Date.now().toString(36),
      x,
      y: template.y || 0,
      z
    };
    this.project.items.push(item);
    await this._spawnItem(item);
    this.requestShadowUpdate();
    this.setEditMode(true);
    this.selectItem(item.id);
    return item;
  }

  async _getGLTF(name) {
    if (!this.modelCache.has(name)) {
      const url = `https://dl.polyhaven.org/file/ph-assets/Models/gltf/1k/${name}/${name}_1k.gltf`;
      this.modelCache.set(name, this.gltfLoader.loadAsync(url));
    }
    const gltf = await this.modelCache.get(name);
    return gltf.scene.clone(true);
  }

  async _buildGLTFGroup(item) {
    const wrapper = new THREE.Group();
    const obj = await this._getGLTF(item.model);
    obj.updateMatrixWorld(true);
    let b = new THREE.Box3().setFromObject(obj);
    let size = b.getSize(new THREE.Vector3());

    if (item.fit) {
      const [fw, fh, fd] = item.fit;
      if (fw && fd && ((fw > fd) !== (size.x > size.z))) {
        obj.rotation.y += Math.PI / 2;
        obj.updateMatrixWorld(true);
        b = new THREE.Box3().setFromObject(obj);
        size = b.getSize(new THREE.Vector3());
      }
      const sx = fw ? fw / size.x : Infinity;
      const sy = fh ? fh / size.y : Infinity;
      const sz = fd ? fd / size.z : Infinity;
      obj.scale.multiplyScalar(Math.min(sx, sy, sz));
    } else {
      let scale = 1;
      if (item.targetW) scale = item.targetW / size.x;
      else if (item.targetH) scale = item.targetH / size.y;
      else if (item.targetD) scale = item.targetD / size.z;
      obj.scale.multiplyScalar(scale);
    }

    obj.updateMatrixWorld(true);
    const b2 = new THREE.Box3().setFromObject(obj);
    const center = b2.getCenter(new THREE.Vector3());
    obj.position.set(-center.x, -b2.min.y, -center.z);

    obj.traverse(ch => {
      if (ch.isMesh) {
        ch.castShadow = true;
        ch.receiveShadow = true;
        if (item.color && ch.material) {
          ch.material = this.matLib.createRecoloredMaterial(ch.material, item.color, item.materialKind || 'fabric');
        }
      }
    });

    wrapper.add(obj);
    return wrapper;
  }

  // ==========================================
  // PARAMETRIC CUSTOM JOINERY BUILDERS
  // ==========================================
  _buildJoineryGroup(item) {
    const g = new THREE.Group();
    const M = this.mats;
    const box = (w, h, d, mat, x, y, z, s = true) => this._box(w, h, d, mat, x, y, z, g, s);
    const rbox = (w, h, d, mat, x, y, z, r = 0.015, s = true) => this._rbox(w, h, d, mat, x, y, z, r, g, s);
    const cyl = (rt, rb, h, mat, x, y, z, s = true) => this._cyl(rt, rb, h, mat, x, y, z, g, s);

    switch (item.kind) {
      // ========================================================
      // PASSA-PRATO + CANTINHO DO CAFÉ + PRATELEIRA SERRALHERIA (Fotos 3 & 4)
      // ========================================================
      case 'passa-prato': {
        // Rodapé recuado escuro + corpo envelopado em madeira Freijó
        box(0.38, 0.08, 1.48, M.plinth, 0, 0.04, 0);
        // Cascata lateral esquerda (lado entrada) e tampo contínuo Freijó
        rbox(0.46, 0.90, 0.04, M.woodJoinery, 0, 0.53, -0.76, 0.008);
        rbox(0.46, 0.045, 1.56, M.woodJoinery, 0, 0.98, 0, 0.01);
        // Portas e gavetões em laca Fendi com frisos escuros (ambos os lados)
        rbox(0.42, 0.86, 1.46, M.fendi, 0, 0.52, 0, 0.008);
        // Frisos verticais e horizontais de portas/gavetões
        box(0.435, 0.86, 0.014, M.gap, 0, 0.52, -0.25);
        box(0.435, 0.86, 0.014, M.gap, 0, 0.52, 0.25);
        box(0.435, 0.014, 0.50, M.gap, 0, 0.52, -0.50);
        // Fruteira/bowl cerâmico com frutinhas no balcão (Foto 3 & 4)
        cyl(0.16, 0.09, 0.08, M.ceramic, 0, 1.04, -0.45);
        cyl(0.032, 0.032, 0.045, M.accent3, -0.04, 1.08, -0.46);
        cyl(0.03, 0.03, 0.045, M.accent1, 0.04, 1.08, -0.44);

        // Torre Cantinho do Café encostada à parede do quarto (z = +0.54)
        box(0.42, 0.08, 0.44, M.plinth, 0, 0.04, 0.54);
        // Nicho duplo aberto em madeira Freijó (y: 1.00 a 1.78) com prateleira e LEDs!
        box(0.44, 0.035, 0.48, M.woodJoinery, 0, 1.00, 0.54);
        box(0.44, 0.03, 0.48, M.woodJoinery, 0, 1.38, 0.54);
        box(0.44, 0.035, 0.48, M.woodJoinery, 0, 1.78, 0.54);
        box(0.44, 0.80, 0.03, M.woodJoinery, 0, 1.39, 0.76);
        box(0.44, 0.80, 0.03, M.woodJoinery, 0, 1.39, 0.31);
        box(0.025, 0.78, 0.45, M.woodJoinery, -0.20, 1.39, 0.54);
        // LEDs quentes dentro dos nichos do café
        box(0.36, 0.012, 0.40, M.led, 0.02, 1.755, 0.54, false);
        box(0.36, 0.012, 0.40, M.led, 0.02, 1.358, 0.54, false);
        // Potes de vidro/tampa madeira + xícaras + tábua de madeira nos nichos (Foto 4!)
        [-0.08, 0.04, 0.16].forEach(oz => {
          cyl(0.032, 0.032, 0.14, M.glass, 0.04, 1.09, 0.46 + oz, false);
          cyl(0.034, 0.034, 0.025, M.woodJoinery, 0.04, 1.17, 0.46 + oz);
        });
        [-0.09, -0.01, 0.07, 0.15].forEach(oz => {
          cyl(0.024, 0.02, 0.055, M.ceramic, 0.05, 1.43, 0.50 + oz);
        });
        rbox(0.02, 0.24, 0.15, M.woodJoinery, -0.10, 1.14, 0.65, 0.006);
        // Armário superior da torre até o teto com friso
        rbox(0.44, 0.86, 0.48, M.fendi, 0, 2.23, 0.54, 0.008);
        box(0.45, 0.86, 0.012, M.gap, 0, 2.23, 0.54);

        // Prateleira suspensa do teto em serralheria dourada fina (Foto 3 & 4!)
        rbox(0.36, 0.035, 0.96, M.woodJoinery, 0, 2.08, -0.22, 0.006);
        [[-0.15, -0.66], [0.15, -0.66], [-0.15, 0.22], [0.15, 0.22]].forEach(([rx, rz]) => {
          cyl(0.008, 0.008, 0.60, M.brass, rx, 2.38, rz, false);
        });
        box(0.32, 0.012, 0.012, M.brass, 0, 2.06, -0.66, false);
        box(0.32, 0.012, 0.012, M.brass, 0, 2.06, 0.22, false);
        // Vaso branco + plantinha pendente caindo pela borda externa da prateleira suspensa
        cyl(0.085, 0.065, 0.13, M.ceramic, 0, 2.16, -0.42);
        cyl(0.095, 0.08, 0.09, M.ceramic, 0, 2.14, 0.02);
        // Copa cheia acima do vaso + ramo pendente caindo pelo lado da sala (x = +0.19, sem atravessar a prateleira)
        rbox(0.14, 0.08, 0.14, M.leafGreen, 0, 2.25, -0.42, 0.03);
        for (let i = 0; i < 4; i++) {
          rbox(0.05, 0.045, 0.055, M.leafGreen, 0.19, 2.16 - i * 0.065, -0.42 + (i % 2 ? 0.03 : -0.02), 0.015);
        }
        break;
      }

      case 'dining-bench':
        box(1.48, 0.07, 0.36, M.plinth, 0, 0.035, 0);
        rbox(1.55, 0.15, 0.46, M.boucle, 0, 0.38, 0, 0.04);
        rbox(1.55, 0.42, 0.09, M.boucle, 0, 0.65, 0.20, 0.035);
        rbox(1.52, 0.24, 0.42, M.woodJoinery, 0, 0.19, 0, 0.01);
        rbox(0.38, 0.32, 0.12, M.accent3, -0.57, 0.61, 0.10, 0.04);
        rbox(0.38, 0.32, 0.12, M.accent1, 0.57, 0.61, 0.10, 0.04);
        // Pendente linear dourado com LED quente sobre a mesa de jantar
        cyl(0.007, 0.007, 0.75, M.brass, -0.40, 2.30, -0.65, false);
        cyl(0.007, 0.007, 0.75, M.brass, 0.40, 2.30, -0.65, false);
        rbox(1.24, 0.035, 0.045, M.brass, 0, 1.92, -0.65, 0.01, false);
        box(1.18, 0.014, 0.025, M.led, 0, 1.90, -0.65, false);
        break;

      case 'tv-panel': {
        const pw = item.w || 2.15;
        const ph = item.h || 2.25;
        box(pw, ph, 0.04, M.woodJoinery, 0, ph / 2 + 0.02, 0);
        const slatSpan = Math.min(0.38, pw * 0.18);
        for (let rx = -pw / 2 + 0.04; rx <= -pw / 2 + slatSpan; rx += 0.045) {
          box(0.022, ph, 0.03, M.woodJoinery, rx, ph / 2 + 0.02, 0.03);
        }
        for (let rx = pw / 2 - slatSpan; rx <= pw / 2 - 0.04; rx += 0.045) {
          box(0.022, ph, 0.03, M.woodJoinery, rx, ph / 2 + 0.02, 0.03);
        }
        box(pw, 0.024, 0.045, M.led, 0, ph + 0.03, 0.03, false);
        box(pw, 0.022, 0.045, M.led, 0, 0.53, 0.03, false);
        // Rack suspenso Fendi com frisos dividindo 4 portas/gavetas
        rbox(pw, 0.30, 0.32, M.fendi, 0, 0.36, 0.14, 0.012);
        for (let i = -1; i <= 1; i++) {
          box(0.012, 0.28, 0.012, M.gap, i * (pw / 4), 0.36, 0.30);
        }
        box(pw - 0.05, 0.015, 0.04, M.led, 0, 0.20, 0.08, false);
        // TV fina + objetos decorativos sobre o rack (livros + caixinha + vaso)
        box(Math.min(1.30, pw * 0.62), 0.74, 0.03, M.screen, 0, 1.38, 0.065);
        rbox(0.24, 0.03, 0.18, M.boucle, -0.68, 0.525, 0.16, 0.005);
        rbox(0.20, 0.028, 0.15, M.accent1, -0.68, 0.553, 0.16, 0.005);
        cyl(0.055, 0.045, 0.15, M.ceramic, 0.72, 0.585, 0.16);
        rbox(0.16, 0.06, 0.12, M.woodJoinery, 0.48, 0.54, 0.16, 0.008);
        break;
      }

      // ========================================================
      // COZINHA PLANEJADA ULTRA-DETALHADA (Foto 2 — Domum!)
      // ========================================================
      case 'kitchen-ap205': {
        // Rodapé escuro recuado (zoclo)
        box(0.54, 0.11, 2.40, M.plinth, -0.04, 0.055, 0);
        // Corpo armários inferiores Fendi
        rbox(0.60, 0.77, 2.45, M.fendi, 0, 0.495, 0, 0.008);
        // Frisos escuros reais: 2 portas pia + gaveteiro 3 gavetas + porta-temperos + forno!
        box(0.014, 0.77, 0.014, M.gap, 0.302, 0.495, -0.65);
        box(0.014, 0.77, 0.014, M.gap, 0.302, 0.495, -0.12);
        box(0.014, 0.77, 0.014, M.gap, 0.302, 0.495, 0.40);
        box(0.014, 0.77, 0.014, M.gap, 0.302, 0.495, 0.58);
        // 3 gavetas com frisos horizontais escuros (z: -0.12 a +0.40)
        box(0.015, 0.014, 0.52, M.gap, 0.302, 0.68, 0.14);
        box(0.015, 0.014, 0.52, M.gap, 0.302, 0.49, 0.14);
        box(0.015, 0.014, 0.52, M.gap, 0.302, 0.30, 0.14);
        // Puxadores perfil cava finos
        box(0.016, 0.014, 1.04, M.gap, 0.302, 0.85, -0.66);

        // FORNO ELÉTRICO DE EMBUTIR sob o cooktop (z: +0.62 a +1.18)
        rbox(0.05, 0.58, 0.54, M.darkMetal, 0.295, 0.52, 0.90, 0.008);
        box(0.02, 0.42, 0.48, M.screen, 0.315, 0.46, 0.90);
        // Painel superior do forno + puxador inox + 2 botões giratórios
        box(0.022, 0.10, 0.50, M.darkMetal, 0.315, 0.74, 0.90);
        cyl(0.01, 0.01, 0.42, M.chrome, 0.335, 0.65, 0.90);
        g.children[g.children.length - 1].rotation.x = Math.PI / 2;
        cyl(0.018, 0.018, 0.022, M.chrome, 0.33, 0.74, 0.74);
        g.children[g.children.length - 1].rotation.z = Math.PI / 2;
        cyl(0.018, 0.018, 0.022, M.chrome, 0.33, 0.74, 1.06);
        g.children[g.children.length - 1].rotation.z = Math.PI / 2;

        // Bancada + frontão (backsplash lip)
        rbox(0.64, 0.045, 2.46, M.marble, 0.01, 0.90, 0, 0.01);
        box(0.03, 0.10, 2.46, M.marble, -0.29, 0.97, 0);
        // Cuba inox funda + Torneira gourmet curva bica alta
        box(0.38, 0.018, 0.52, M.darkMetal, 0.02, 0.922, -0.58);
        cyl(0.013, 0.015, 0.28, M.chrome, -0.18, 1.06, -0.58);
        cyl(0.011, 0.011, 0.14, M.chrome, -0.11, 1.19, -0.58);
        g.children[g.children.length - 1].rotation.z = Math.PI / 2;
        cyl(0.01, 0.01, 0.07, M.chrome, -0.04, 1.155, -0.58);

        // Bandeja de madeira com potes e utensílios na bancada (Foto 2!)
        rbox(0.24, 0.018, 0.34, M.woodJoinery, 0.04, 0.93, 0.12, 0.006);
        cyl(0.042, 0.04, 0.13, M.ceramic, 0.02, 1.00, 0.03);
        cyl(0.038, 0.038, 0.09, M.ceramic, 0.06, 0.98, 0.14);
        cyl(0.035, 0.035, 0.10, M.boucle, -0.01, 0.99, 0.21);

        // Cooktop 4 bocas com trempes
        box(0.48, 0.018, 0.62, M.screen, 0.02, 0.925, 0.88);
        [[-0.11, 0.72], [0.11, 0.72], [-0.11, 1.02], [0.11, 1.02]].forEach(([bx, bz]) => {
          cyl(0.065, 0.065, 0.014, M.darkMetal, bx, 0.94, bz);
        });

        // Armários aéreos até o teto (y: 1.56 a 2.66) com frisos reais
        rbox(0.36, 1.08, 1.12, M.fendi, -0.12, 2.12, -0.66, 0.008);
        box(0.014, 1.08, 0.014, M.gap, 0.062, 2.12, -0.66);
        // Nicho madeira Freijó com MICRO-ONDAS embutido (z: -0.09 a +0.52, y: 1.58 a 2.00)
        box(0.38, 0.03, 0.62, M.woodJoinery, -0.11, 1.59, 0.21);
        box(0.38, 0.03, 0.62, M.woodJoinery, -0.11, 2.00, 0.21);
        box(0.38, 0.42, 0.03, M.woodJoinery, -0.11, 1.795, -0.09);
        box(0.38, 0.42, 0.03, M.woodJoinery, -0.11, 1.795, 0.51);
        rbox(0.32, 0.30, 0.50, M.trim, -0.09, 1.76, 0.21, 0.008);
        box(0.012, 0.28, 0.012, M.gap, 0.072, 1.76, 0.35);
        box(0.014, 0.24, 0.10, M.darkMetal, 0.072, 1.76, 0.41);
        // Armário acima do micro-ondas + armário acima do cooktop
        rbox(0.36, 0.64, 0.62, M.fendi, -0.12, 2.34, 0.21, 0.008);
        rbox(0.36, 1.06, 0.70, M.fendi, -0.12, 2.13, 0.88, 0.008);
        box(0.014, 0.014, 0.70, M.gap, 0.062, 2.06, 0.88);
        // Coifa / depurador slim inox sob o armário do cooktop
        rbox(0.42, 0.055, 0.66, M.inox, -0.07, 1.56, 0.88, 0.006);
        // Fita LED contínua iluminando todo o frontão
        box(0.025, 0.015, 2.36, M.led, 0.04, 1.565, 0, false);

        // GELADEIRA INOX 2 PORTAS + ARMÁRIO AÉREO NICHO GELADEIRA ATÉ O TETO (Foto 2!)
        box(0.66, 0.06, 0.68, M.plinth, 0.03, 0.03, -1.60);
        rbox(0.70, 1.84, 0.70, M.inox, 0.04, 0.98, -1.60, 0.022);
        // Divisão freezer/geladeira + puxadores embutidos + painel digital escuro
        box(0.02, 0.022, 0.71, M.darkMetal, 0.39, 0.72, -1.60);
        box(0.02, 0.018, 0.66, M.chrome, 0.395, 0.745, -1.60);
        box(0.02, 0.018, 0.66, M.chrome, 0.395, 0.695, -1.60);
        rbox(0.02, 0.42, 0.16, M.darkMetal, 0.392, 1.44, -1.60, 0.008);
        // Armário superior acima da geladeira até o teto
        rbox(0.62, 0.66, 0.72, M.fendi, 0.0, 2.33, -1.60, 0.008);
        box(0.014, 0.66, 0.014, M.gap, 0.312, 2.33, -1.60);

        // Área de serviço detalhada (z: +1.92)
        box(0.54, 0.10, 1.10, M.plinth, -0.04, 0.05, 1.92);
        rbox(0.60, 0.78, 1.15, M.fendi, 0, 0.49, 1.92, 0.008);
        box(0.014, 0.78, 0.014, M.gap, 0.302, 0.49, 1.92);
        rbox(0.64, 0.04, 1.16, M.marble, 0.01, 0.90, 1.92, 0.01);
        box(0.36, 0.016, 0.42, M.chrome, 0.02, 0.922, 1.72);
        rbox(0.36, 0.80, 1.14, M.fendi, -0.12, 2.24, 1.92, 0.008);
        box(0.014, 0.80, 0.014, M.gap, 0.062, 2.24, 1.92);
        break;
      }

      case 'master-bridge':
        // Nicho madeira atrás da cama + prateleira LED + decorações
        box(1.48, 2.00, 0.04, M.woodJoinery, 0, 1.00, 0.61);
        box(1.46, 0.032, 0.22, M.woodJoinery, 0, 1.55, 0.51);
        box(1.42, 0.015, 0.02, M.led, 0, 1.53, 0.56, false);
        // Porta-retrato, caixinha e vasinho na prateleira da cabeceira
        rbox(0.14, 0.18, 0.02, M.darkMetal, -0.45, 1.65, 0.52, 0.004);
        box(0.11, 0.15, 0.024, M.boucle, -0.45, 1.65, 0.516, false);
        rbox(0.15, 0.06, 0.10, M.ceramic, 0.02, 1.595, 0.51, 0.008);
        cyl(0.042, 0.035, 0.11, M.ceramic, 0.46, 1.62, 0.51);
        rbox(0.08, 0.07, 0.08, M.leafGreen, 0.46, 1.70, 0.51, 0.02);
        // Cabeceira estofada + cama casal com manta e almofadas
        rbox(1.42, 0.68, 0.08, M.boucle, 0, 0.78, 0.55, 0.03);
        rbox(1.38, 0.26, 1.88, M.woodJoinery, 0, 0.13, -0.37, 0.02);
        rbox(1.36, 0.22, 1.86, M.boucle, 0, 0.37, -0.37, 0.06);
        rbox(1.38, 0.085, 1.08, M.taupe, 0, 0.49, -0.70, 0.03);
        rbox(0.55, 0.13, 0.34, M.boucle, -0.35, 0.53, 0.37, 0.045);
        rbox(0.55, 0.13, 0.34, M.boucle, 0.35, 0.53, 0.37, 0.045);
        rbox(0.46, 0.14, 0.18, M.accent1, 0, 0.55, 0.17, 0.045);
        // Armário Ponte com rodapé escuro, moldura Freijó e frisos impecáveis
        box(2.48, 2.52, 0.04, M.woodJoinery, 0, 1.26, 0.63);
        box(0.46, 0.07, 0.46, M.plinth, -0.99, 0.035, 0.37);
        box(0.46, 0.07, 0.46, M.plinth, 0.99, 0.035, 0.37);
        rbox(0.50, 0.52, 0.52, M.fendi, -0.99, 0.33, 0.37, 0.008);
        box(0.50, 0.012, 0.012, M.gap, -0.99, 0.33, 0.108);
        rbox(0.50, 1.45, 0.52, M.fendi, -0.99, 1.78, 0.37, 0.008);
        cyl(0.008, 0.008, 0.30, M.brass, -0.78, 1.45, 0.10);
        rbox(0.50, 0.52, 0.52, M.fendi, 0.99, 0.33, 0.37, 0.008);
        box(0.50, 0.012, 0.012, M.gap, 0.99, 0.33, 0.108);
        rbox(0.50, 1.45, 0.52, M.fendi, 0.99, 1.78, 0.37, 0.008);
        cyl(0.008, 0.008, 0.30, M.brass, 0.78, 1.45, 0.10);
        for (let px = -0.62; px <= 0.62; px += 0.36) {
          rbox(0.34, 0.52, 0.52, M.fendi, px, 2.24, 0.37, 0.006);
          box(0.015, 0.52, 0.53, M.gap, px + 0.175, 2.24, 0.37);
        }
        break;

      case 'vanity-tv-wall':
        box(1.65, 2.48, 0.04, M.woodJoinery, 0, 1.24, 0);
        for (let rx = -0.80; rx <= -0.66; rx += 0.035) {
          box(0.018, 2.02, 0.03, M.woodJoinery, rx, 1.02, 0.03);
        }
        rbox(1.65, 0.45, 0.38, M.fendi, 0, 2.26, 0.17, 0.01);
        [-0.41, 0, 0.41].forEach(gx => box(0.012, 0.44, 0.012, M.gap, gx, 2.26, 0.362));
        box(1.65, 0.025, 0.03, M.led, 0, 2.02, 0.03, false);
        box(0.95, 0.025, 0.03, M.led, -0.36, 0.62, 0.03, false);
        // Cômoda suspensa com 2 gavetões frisados
        rbox(0.95, 0.46, 0.38, M.fendi, -0.36, 0.38, 0.17, 0.012);
        box(0.94, 0.012, 0.012, M.gap, -0.36, 0.38, 0.362);
        box(0.95, 0.02, 0.04, M.led, -0.36, 0.14, 0.17, false);
        box(0.85, 0.48, 0.03, M.screen, -0.36, 1.38, 0.04);
        // Bancada penteadeira com gaveta + bandejinha dourada e perfumes
        rbox(0.68, 0.14, 0.38, M.fendi, 0.47, 0.72, 0.17, 0.01);
        box(0.66, 0.01, 0.01, M.gap, 0.47, 0.72, 0.362);
        rbox(0.20, 0.012, 0.14, M.brass, 0.62, 0.796, 0.19, 0.004);
        cyl(0.022, 0.022, 0.08, M.glass, 0.58, 0.84, 0.19, false);
        cyl(0.018, 0.018, 0.065, M.accent2, 0.65, 0.835, 0.18);
        // Cadeira concha veludo rosê
        rbox(0.40, 0.08, 0.38, M.accent2, 0.47, 0.44, 0.53, 0.035);
        rbox(0.40, 0.32, 0.08, M.accent2, 0.47, 0.62, 0.69, 0.035);
        [[-0.14, -0.12], [0.14, -0.12], [-0.14, 0.12], [0.14, 0.12]].forEach(([lx, lz]) => {
          cyl(0.012, 0.008, 0.42, M.brass, 0.47 + lx, 0.21, 0.53 + lz);
        });
        break;

      // ========================================================
      // HOME OFFICE / QUARTO SOLTEIRO ULTRA-DETALHADO (Foto 1!)
      // ========================================================
      case 'office-lambris-overhead': {
        // 1. Lambris meia-parede em madeira Freijó em L (atrás da cama + parede fundo) com LED superior!
        box(0.035, 0.96, 3.35, M.woodJoinery, 0, 0.48, 0);
        box(0.02, 0.018, 3.32, M.led, 0.015, 0.968, 0, false);
        // Parede de ligação no fundo (z = -1.65)
        box(1.55, 0.96, 0.035, M.woodJoinery, 0.77, 0.48, -1.66);
        box(1.52, 0.018, 0.02, M.led, 0.77, 0.968, -1.64, false);

        // 2. Armário aéreo fechado até o teto + Nicho aberto em madeira Freijó com DUPLO LED (Foto 1!)
        rbox(0.36, 0.72, 2.35, M.fendi, 0.19, 2.30, -0.25, 0.008);
        for (let oz = -1.10; oz <= 0.60; oz += 0.46) {
          box(0.014, 0.72, 0.012, M.gap, 0.372, 2.30, oz);
        }
        // Nicho madeira aberto abaixo do armário (y: 1.56 a 1.94)
        box(0.36, 0.03, 2.35, M.woodJoinery, 0.19, 1.57, -0.25);
        box(0.36, 0.03, 2.35, M.woodJoinery, 0.19, 1.93, -0.25);
        box(0.36, 0.38, 0.03, M.woodJoinery, 0.19, 1.75, -1.41);
        box(0.36, 0.38, 0.03, M.woodJoinery, 0.19, 1.75, 0.91);
        box(0.03, 0.36, 2.32, M.woodJoinery, 0.025, 1.75, -0.25);
        // LEDs superior (dentro do nicho) e inferior (sob o nicho)
        box(0.02, 0.014, 2.28, M.led, 0.31, 1.91, -0.25, false);
        box(0.02, 0.014, 2.28, M.led, 0.31, 1.548, -0.25, false);
        // Livros e objetos decorativos dentro do nicho (Foto 1!)
        [-1.18, -1.13, -1.08, -1.03].forEach((bz, idx) => {
          rbox(0.18, 0.22 + (idx % 2) * 0.04, 0.032, idx % 2 === 0 ? M.boucle : M.darkMetal, 0.18, 1.70, bz, 0.004);
        });
        rbox(0.18, 0.035, 0.24, M.boucle, 0.20, 1.605, -0.35, 0.004);
        rbox(0.15, 0.03, 0.20, M.accent1, 0.20, 1.635, -0.35, 0.004);
        cyl(0.045, 0.04, 0.14, M.ceramic, 0.20, 1.66, 0.45);
        break;
      }

      case 'single-bed-custom': {
        // Cama box moderna (Foto 1): base reta limpa + colcha matelassê + manta verde oliva dobrada nos pés + travesseiros
        rbox(0.92, 0.28, 1.92, M.fendi, 0, 0.14, 0, 0.015);
        rbox(0.90, 0.22, 1.90, M.boucle, 0, 0.39, 0, 0.055);
        // Manta verde oliva dobrada nos pés da cama (Foto 1!)
        rbox(0.92, 0.065, 0.72, M.accent1, 0, 0.49, 0.46, 0.03);
        rbox(0.06, 0.24, 0.70, M.accent1, 0.44, 0.38, 0.46, 0.025);
        // Travesseiros + almofada verde oliva
        rbox(0.68, 0.15, 0.34, M.boucle, 0, 0.56, -0.72, 0.045);
        rbox(0.46, 0.15, 0.16, M.accent1, 0, 0.57, -0.50, 0.045);
        break;
      }

      case 'wardrobe': {
        const ww = item.w || 2.20;
        const wh = item.h || 2.45;
        const wd = item.d || 0.55;
        const doors = item.doors || 4;
        const dw = ww / doors;
        box(ww - 0.04, 0.07, wd - 0.08, M.plinth, 0, 0.035, -0.02);
        for (let i = 0; i < doors; i++) {
          const ox = -ww / 2 + (i + 0.5) * dw;
          rbox(dw - 0.016, wh - 0.07, wd, M.fendi, ox, 0.07 + (wh - 0.07) / 2, 0, 0.008);
          if (i < doors - 1) box(0.012, wh - 0.07, 0.012, M.gap, ox + dw / 2, 0.07 + (wh - 0.07) / 2, wd / 2);
          cyl(0.009, 0.009, 0.38, M.brass, ox + (i % 2 === 0 ? dw * 0.36 : -dw * 0.36), 1.18, wd / 2 + 0.014);
        }
        break;
      }

      case 'desk': {
        const dw = item.w || 1.65;
        const dd = item.d || 0.54;
        // Tampo flutuante clean + balcão baixo frisado (3 gavetas + porta, Foto 1!)
        rbox(dw, 0.042, dd, M.fendi, 0, 0.74, 0, 0.01);
        rbox(0.56, 0.68, dd - 0.03, M.fendi, -dw / 2 + 0.29, 0.38, 0, 0.008);
        box(0.54, 0.012, 0.012, M.gap, -dw / 2 + 0.29, 0.52, -dd / 2 + 0.014);
        box(0.54, 0.012, 0.012, M.gap, -dw / 2 + 0.29, 0.32, -dd / 2 + 0.014);
        rbox(0.045, 0.72, dd - 0.04, M.woodJoinery, dw / 2 - 0.04, 0.36, 0, 0.008);
        // Monitor iMac slim com pedestal metálico + teclado + mouse + porta-canetas + luminária dourada + vasinho
        rbox(0.56, 0.35, 0.022, M.darkMetal, 0.14, 1.02, 0.12, 0.008);
        box(0.53, 0.31, 0.026, M.screen, 0.14, 1.03, 0.118);
        box(0.10, 0.12, 0.015, M.chrome, 0.14, 0.82, 0.14);
        rbox(0.16, 0.012, 0.12, M.chrome, 0.14, 0.765, 0.12, 0.004);
        // Mousepad + teclado + mouse
        rbox(0.46, 0.006, 0.22, M.boucle, 0.14, 0.764, -0.06, 0.003);
        rbox(0.28, 0.012, 0.10, M.trim, 0.10, 0.772, -0.06, 0.003);
        rbox(0.055, 0.014, 0.09, M.trim, 0.30, 0.772, -0.06, 0.006);
        // Porta-canetas + vasinho com flores + caixinha decorativa (Foto 1!)
        cyl(0.035, 0.032, 0.095, M.brass, 0.54, 0.805, -0.04);
        cyl(0.048, 0.038, 0.11, M.ceramic, -0.58, 0.81, 0.04);
        rbox(0.10, 0.075, 0.10, M.leafGreen, -0.58, 0.89, 0.04, 0.025);
        rbox(0.14, 0.055, 0.10, M.boucle, -0.34, 0.785, 0.06, 0.006);
        // Mini luminária dourada cônica
        cyl(0.055, 0.055, 0.014, M.brass, -0.18, 0.768, 0.08);
        cyl(0.008, 0.008, 0.20, M.brass, -0.18, 0.86, 0.08);
        cyl(0.025, 0.065, 0.08, M.brass, -0.18, 0.96, 0.08);
        break;
      }

      // ========================================================
      // MESINHAS LATERAIS DUPLAS COM PÉS DOURADOS (Foto 3!)
      // ========================================================
      case 'side-tables': {
        // Mesa alta (esquerda)
        cyl(0.21, 0.21, 0.02, M.boucle, -0.14, 0.56, 0);
        cyl(0.011, 0.011, 0.55, M.brass, -0.14, 0.28, 0);
        cyl(0.14, 0.14, 0.012, M.boucle, -0.14, 0.008, 0);
        // Vasinho branco + galho
        cyl(0.042, 0.036, 0.15, M.ceramic, -0.14, 0.645, 0);
        rbox(0.07, 0.11, 0.06, M.leafGreen, -0.14, 0.76, 0, 0.02);
        // Mesa baixa (direita)
        cyl(0.18, 0.18, 0.02, M.boucle, 0.16, 0.44, 0.14);
        cyl(0.011, 0.011, 0.43, M.brass, 0.16, 0.22, 0.14);
        cyl(0.12, 0.12, 0.012, M.boucle, 0.16, 0.008, 0.14);
        rbox(0.16, 0.024, 0.12, M.accent1, 0.16, 0.462, 0.14, 0.004);
        break;
      }

      case 'master-bed': {
        const bw = item.w || 1.48;
        const bd = item.d || 1.92;
        rbox(bw + 0.08, 1.05, 0.08, M.boucle, 0, 0.55, -bd / 2 + 0.04, 0.03);
        rbox(bw, 0.26, bd, M.woodJoinery, 0, 0.13, 0, 0.02);
        rbox(bw - 0.02, 0.22, bd - 0.04, M.boucle, 0, 0.37, 0, 0.06);
        rbox(bw, 0.08, bd * 0.58, M.taupe, 0, 0.49, bd * 0.16, 0.03);
        rbox(0.55, 0.13, 0.34, M.boucle, -0.35, 0.53, -bd / 2 + 0.32, 0.045);
        rbox(0.55, 0.13, 0.34, M.boucle, 0.35, 0.53, -bd / 2 + 0.32, 0.045);
        rbox(0.46, 0.14, 0.18, M.accent1, 0, 0.55, -bd / 2 + 0.50, 0.045);
        break;
      }

      case 'kitchen-counter': {
        const kw = item.w || 2.20;
        rbox(kw, 0.88, 0.62, M.fendi, 0, 0.44, 0, 0.01);
        rbox(kw + 0.02, 0.04, 0.64, M.marble, 0, 0.89, 0, 0.01);
        box(0.50, 0.015, 0.38, M.chrome, -kw * 0.22, 0.915, 0);
        box(0.62, 0.02, 0.48, M.screen, kw * 0.22, 0.92, 0);
        break;
      }

      case 'bathroom-ap205':
        rbox(0.55, 0.45, 0.45, M.fendi, 0.25, 0.60, -0.65, 0.01);
        rbox(0.56, 0.04, 0.46, M.marble, 0.25, 0.84, -0.65, 0.01);
        rbox(0.38, 0.40, 0.58, M.ceramic, -0.25, 0.20, 0.15, 0.08);
        box(1.15, 2.02, 0.025, M.glass, 0, 1.01, 0.65, false);
        break;

      default:
        rbox(item.w || 0.8, item.h || 0.8, item.d || 0.6, M.fendi, 0, (item.h || 0.8) / 2, 0, 0.02);
    }
    return g;
  }

  // ==========================================
  // SELECTION & EDITING IN 3D
  // ==========================================
  _handlePick(e) {
    const rect = this.renderer.domElement.getBoundingClientRect();
    this.pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    this.pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
    this.raycaster.setFromCamera(this.pointer, this.camera);

    const hits = this.raycaster.intersectObjects(this.itemsGroup.children, true);
    if (hits.length === 0) {
      this.selectItem(null);
      return;
    }
    let cur = hits[0].object;
    while (cur && !cur.userData.itemId && cur.parent) {
      cur = cur.parent;
    }
    if (cur?.userData?.itemId) {
      this.selectItem(cur.userData.itemId);
    }
  }

  selectItem(id) {
    if (this.selectionBox) {
      this.scene.remove(this.selectionBox);
      this.selectionBox.dispose();
      this.selectionBox = null;
    }
    this.transform.detach();
    this.selectedId = id;

    if (!id || !this.selectableMap.has(id)) {
      this._clearSelectedDimLabels();
      this.callbacks.onSelectItem?.(null);
      return;
    }

    const entry = this.selectableMap.get(id);
    this.selectionBox = new THREE.BoxHelper(entry.group, 0xb58c5a);
    this.scene.add(this.selectionBox);
    this._updateHoverBox(null);
    this._refreshSelectedDimLabels();
    this.callbacks.onSelectItem?.(entry.data);
  }

  setTransformMode(mode) {
    this.transform.setMode(mode);
    if (mode === 'translate') {
      this.transform.showX = true;
      this.transform.showY = false;
      this.transform.showZ = true;
    } else if (mode === 'rotate') {
      this.transform.showX = false;
      this.transform.showY = true;
      this.transform.showZ = false;
    }
  }

  nudgeSelected(dx, dz) {
    if (!this.selectedId) return;
    const entry = this.selectableMap.get(this.selectedId);
    if (!entry) return;
    entry.group.position.x = Number((entry.group.position.x + dx).toFixed(2));
    entry.group.position.z = Number((entry.group.position.z + dz).toFixed(2));
    entry.data.x = entry.group.position.x;
    entry.data.z = entry.group.position.z;
    if (this.selectionBox) this.selectionBox.update();
    this._refreshSelectedDimLabels();
    this.requestShadowUpdate();
    this.callbacks.onItemChanged?.(entry.data);
  }

  async duplicateSelected() {
    if (!this.selectedId) return null;
    const entry = this.selectableMap.get(this.selectedId);
    if (!entry) return null;
    const clone = {
      ...structuredClone(entry.data),
      id: 'item-' + Date.now().toString(36),
      x: Number((entry.data.x + 0.45).toFixed(2)),
      z: Number((entry.data.z + 0.45).toFixed(2))
    };
    this.project.items.push(clone);
    await this._spawnItem(clone);
    this.requestShadowUpdate();
    this.selectItem(clone.id);
    return clone;
  }

  rotateSelected(deltaRad) {
    if (!this.selectedId) return;
    const entry = this.selectableMap.get(this.selectedId);
    if (!entry) return;
    entry.group.rotation.y += deltaRad;
    entry.data.rotY = Number(entry.group.rotation.y.toFixed(3));
    if (this.selectionBox) this.selectionBox.update();
    this._refreshSelectedDimLabels();
    this.requestShadowUpdate();
    this.callbacks.onItemChanged?.(entry.data);
  }

  getItemDimensions(id) {
    const entry = this.selectableMap.get(id);
    if (!entry) return null;
    const prevRot = entry.group.rotation.y;
    entry.group.rotation.y = 0;
    entry.group.updateMatrixWorld(true);
    const bb = new THREE.Box3().setFromObject(entry.group);
    const sz = bb.getSize(new THREE.Vector3());
    entry.group.rotation.y = prevRot;
    entry.group.updateMatrixWorld(true);
    return {
      w: Number(sz.x.toFixed(2)),
      h: Number(sz.y.toFixed(2)),
      d: Number(sz.z.toFixed(2))
    };
  }

  async setItemDimensions(id, { w, h, d }) {
    const entry = this.selectableMap.get(id);
    if (!entry) return null;
    const item = entry.data;
    const nw = Math.max(0.1, Number(w) || 0.5);
    const nh = Math.max(0.1, Number(h) || 0.5);
    const nd = Math.max(0.1, Number(d) || 0.5);

    item.exactSize = [Number(nw.toFixed(2)), Number(nh.toFixed(2)), Number(nd.toFixed(2))];
    delete item.scale;

    // For parametric joinery, also sync w/h/d directly before rebuilding cleanly
    if (item.type === 'joinery' && ['wardrobe', 'tv-panel', 'desk', 'master-bed', 'kitchen-counter'].includes(item.kind)) {
      item.w = item.exactSize[0];
      item.h = item.exactSize[1];
      item.d = item.exactSize[2];
    }

    const wasSelected = this.selectedId === id;
    if (wasSelected) this.selectItem(null);
    this.itemsGroup.remove(entry.group);
    this.selectableMap.delete(id);

    await this._spawnItem(item);
    this.requestShadowUpdate();
    if (wasSelected) this.selectItem(id);
    this.callbacks.onItemChanged?.(item);
    return this.getItemDimensions(id);
  }

  async updateWallDimensions(wallId, { length, h }) {
    const wall = (this.project?.walls || []).find(w => w.id === wallId);
    if (!wall) return;
    const dx = wall.x2 - wall.x1;
    const dz = wall.z2 - wall.z1;
    const curLen = Math.hypot(dx, dz) || 1;
    if (Number.isFinite(length) && length >= 0.2) {
      const ux = dx / curLen;
      const uz = dz / curLen;
      wall.x2 = Number((wall.x1 + ux * length).toFixed(2));
      wall.z2 = Number((wall.z1 + uz * length).toFixed(2));
    }
    if (Number.isFinite(h) && h >= 0.3) {
      wall.h = Number(h.toFixed(2));
    }
    await this.loadProject(this.project);
  }

  async addExactWall({ x1, z1, length, dir = 'h', h = 2.68 }) {
    if (!this.project) return;
    const len = Math.max(0.3, Number(length) || 2.0);
    const sx = Number(x1) || 0;
    const sz = Number(z1) || 0;
    const x2 = dir === 'h' ? Number((sx + len).toFixed(2)) : sx;
    const z2 = dir === 'v' ? Number((sz + len).toFixed(2)) : sz;
    this.project.walls.push({
      id: 'w-' + Date.now().toString(36),
      x1: sx,
      z1: sz,
      x2,
      z2,
      h: Math.max(0.3, Number(h) || 2.68)
    });
    await this.loadProject(this.project);
  }

  async updateRoomDimensions(roomId, { w, d, name }) {
    const room = (this.project?.rooms || []).find(r => r.id === roomId);
    if (!room) return;
    if (Number.isFinite(w) && w >= 0.5) room.w = Number(w.toFixed(2));
    if (Number.isFinite(d) && d >= 0.5) room.d = Number(d.toFixed(2));
    if (name && name.trim()) room.name = name.trim();
    // Recalculate total area
    const total = (this.project.rooms || []).reduce((acc, r) => acc + ((r.w || 0) * (r.d || 0)), 0);
    if (total > 0 && this.project.meta) this.project.meta.areaM2 = Number(total.toFixed(2));
    await this.loadProject(this.project);
  }

  scaleSelected(factor) {
    if (!this.selectedId) return;
    const entry = this.selectableMap.get(this.selectedId);
    if (!entry) return;
    const next = Math.max(0.5, Math.min(2.0, (entry.data.scale || 1) * factor));
    entry.group.scale.setScalar(next);
    entry.data.scale = Number(next.toFixed(2));
    if (this.selectionBox) this.selectionBox.update();
    this.requestShadowUpdate();
    this.callbacks.onItemChanged?.(entry.data);
  }

  recolorSelected(hex) {
    if (!this.selectedId) return;
    const entry = this.selectableMap.get(this.selectedId);
    if (!entry) return;
    entry.data.color = hex;
    entry.group.traverse(ch => {
      if (ch.isMesh && ch.material) {
        if (entry.data.type === 'gltf') {
          ch.material = this.matLib.createRecoloredMaterial(ch.material, hex, entry.data.materialKind || 'fabric');
        } else {
          // Clone shared material for this joinery mesh so we don't recolor the entire apartment
          ch.material = ch.material.clone();
          ch.material.color.set(hex);
        }
      }
    });
    this.mirrorDirty = true;
    this.callbacks.onItemChanged?.(entry.data);
  }

  deleteSelected() {
    if (!this.selectedId) return;
    const id = this.selectedId;
    const entry = this.selectableMap.get(id);
    this.selectItem(null);
    if (entry) {
      this.itemsGroup.remove(entry.group);
      this.selectableMap.delete(id);
      this.project.items = this.project.items.filter(i => i.id !== id);
      this.requestShadowUpdate();
    }
  }

  capturePhoto() {
    const prevSelected = this.selectedId;
    if (prevSelected) this.selectItem(null);
    this.isCameraMoving = false;
    this.mirrorDirty = true;
    this.renderer.shadowMap.needsUpdate = true;

    if (this.usePostFX) {
      this.gtaoPass.enabled = true;
      this.composer.render();
    } else {
      this.renderer.render(this.scene, this.camera);
    }

    const dataUrl = this.renderer.domElement.toDataURL('image/png');
    this.mirrorDirty = false;
    if (prevSelected) this.selectItem(prevSelected);

    const link = document.createElement('a');
    link.download = `${(this.project?.meta?.name || 'apartamento-3d').toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${this.lightingMode}.png`;
    link.href = dataUrl;
    link.click();
  }

  // ==========================================
  // RENDER LOOP (60 FPS ADAPTIVE)
  // ==========================================
  _startLoop() {
    const clock = new THREE.Clock();
    const fwd = new THREE.Vector3();
    const rgt = new THREE.Vector3();
    const upAxis = new THREE.Vector3(0, 1, 0);
    const desiredVel = new THREE.Vector3();

    const animate = () => {
      requestAnimationFrame(animate);
      const dt = Math.min(clock.getDelta(), 0.08);
      const now = performance.now();

      if (this.mode === 'walk') {
        // Smooth damped look rotation
        const lookAlpha = 1 - Math.exp(-18 * dt);
        this.yaw += (this.targetYaw - this.yaw) * lookAlpha;
        this.pitch += (this.targetPitch - this.pitch) * lookAlpha;
        this.camera.quaternion.setFromEuler(new THREE.Euler(this.pitch, this.yaw, 0, 'YXZ'));

        // Smooth damped WASD movement
        fwd.set(0, 0, -1).applyAxisAngle(upAxis, this.yaw);
        rgt.set(1, 0, 0).applyAxisAngle(upAxis, this.yaw);
        desiredVel.set(0, 0, 0);
        if (this.keys['KeyW'] || this.keys['ArrowUp']) desiredVel.add(fwd);
        if (this.keys['KeyS'] || this.keys['ArrowDown']) desiredVel.sub(fwd);
        if (this.keys['KeyD'] || this.keys['ArrowRight']) desiredVel.add(rgt);
        if (this.keys['KeyA'] || this.keys['ArrowLeft']) desiredVel.sub(rgt);
        if (desiredVel.lengthSq() > 0) desiredVel.normalize().multiplyScalar(2.6);

        const moveAlpha = 1 - Math.exp(-12 * dt);
        this.walkVel.lerp(desiredVel, moveAlpha);
        if (this.walkVel.lengthSq() > 0.0001) {
          this.camera.position.addScaledVector(this.walkVel, dt);
        }
        this.camera.position.y = 1.65;
      } else {
        this.controls.update();
      }

      // Detect camera motion for adaptive 60 FPS rendering
      const posDelta = this.camera.position.distanceToSquared(this._prevCamPos);
      const quatDelta = 1 - Math.abs(this.camera.quaternion.dot(this._prevCamQuat));
      const activelyMoving = posDelta > 1e-6 || quatDelta > 1e-6 || this.draggingWalk;
      if (activelyMoving) {
        this.lastMoveMs = now;
        this._prevCamPos.copy(this.camera.position);
        this._prevCamQuat.copy(this.camera.quaternion);
        this.mirrorDirty = true;
      }
      this.isCameraMoving = activelyMoving || (now - this.lastMoveMs < 180);

      // Render: direct fast WebGL while moving; full GTAO+Bloom+Reflector refresh once settled!
      const didRefreshMirrors = !this.isCameraMoving && this.mirrorDirty;
      if (!this.usePostFX || this.isCameraMoving) {
        this.renderer.render(this.scene, this.camera);
      } else {
        this.gtaoPass.enabled = true;
        this.composer.render();
      }
      if (didRefreshMirrors) this.mirrorDirty = false;
      if (this.showDimensions || this.tapeLabel || this.tapePinLabels.length > 0 || this.selectedDimLabels.length > 0) {
        this._updateProjectedLabels();
      }

      // Track FPS
      this._fpsFrames++;
      if (now - this._fpsLastTime >= 500) {
        this.fps = Math.round((this._fpsFrames * 1000) / (now - this._fpsLastTime));
        this._fpsFrames = 0;
        this._fpsLastTime = now;
        this.callbacks.onFps?.(this.fps);
      }
    };
    animate();
  }
}
