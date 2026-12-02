import * as THREE from 'three';
import { PALETTES } from '../data/palettes.js';

export function createMaterialLibrary(paletteId = 'classico-freijo') {
  const palette = PALETTES[paletteId] || PALETTES['classico-freijo'];
  const c = palette.colors;

  const texLoader = new THREE.TextureLoader();
  texLoader.setCrossOrigin('anonymous');

  const texCache = new Map();
  function getPBRMaps(base, rx, ry) {
    const key = `${base}_${rx}_${ry}`;
    if (!texCache.has(key)) {
      const nor = texLoader.load(`https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/${base}/${base}_nor_gl_1k.jpg`);
      const rgh = texLoader.load(`https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/${base}/${base}_rough_1k.jpg`);
      [nor, rgh].forEach(t => {
        t.wrapS = t.wrapT = THREE.RepeatWrapping;
        t.repeat.set(rx, ry);
      });
      texCache.set(key, { nor, rgh });
    }
    return texCache.get(key);
  }

  function makeReliefPBR(base, rx, ry, colorHex, roughness, metalness = 0.03, extra = {}) {
    const { nor, rgh } = getPBRMaps(base, rx, ry);
    return new THREE.MeshPhysicalMaterial({
      color: colorHex,
      normalMap: nor,
      normalScale: new THREE.Vector2(0.45, 0.45),
      roughnessMap: rgh,
      roughness,
      metalness,
      ...extra
    });
  }

  const mats = {
    floorWood: makeReliefPBR('herringbone_parquet', 4, 4, c.floorWood, 0.42, 0.02, {
      clearcoat: 0.18,
      clearcoatRoughness: 0.45
    }),
    woodJoinery: makeReliefPBR('ash_veneer', 2, 2, c.woodJoinery, 0.44, 0.02, {
      clearcoat: 0.12,
      clearcoatRoughness: 0.5
    }),
    wall: makeReliefPBR('beige_wall_001', 3, 2, c.wall, 0.92, 0.0),
    marble: makeReliefPBR('marble_01', 2, 2, c.marble, 0.18, 0.02, {
      clearcoat: 0.45,
      clearcoatRoughness: 0.16
    }),
    ceiling: new THREE.MeshStandardMaterial({ color: c.ceiling, roughness: 0.92 }),
    trim: new THREE.MeshPhysicalMaterial({ color: c.trim, roughness: 0.45, clearcoat: 0.15, clearcoatRoughness: 0.4 }),
    fendi: new THREE.MeshPhysicalMaterial({
      color: c.fendi,
      roughness: 0.38,
      metalness: 0.03,
      clearcoat: 0.28,
      clearcoatRoughness: 0.32
    }),
    gap: new THREE.MeshStandardMaterial({ color: c.gap, roughness: 0.85 }),
    darkMetal: new THREE.MeshStandardMaterial({ color: 0x1e2024, roughness: 0.32, metalness: 0.75 }),
    inox: new THREE.MeshPhysicalMaterial({ color: 0xa6a39c, roughness: 0.26, metalness: 0.82, clearcoat: 0.15 }),
    darkStone: new THREE.MeshPhysicalMaterial({ color: 0x262628, roughness: 0.18, metalness: 0.08, clearcoat: 0.55, clearcoatRoughness: 0.15 }),
    leafGreen: new THREE.MeshStandardMaterial({ color: 0x4b6b3e, roughness: 0.72 }),
    plinth: new THREE.MeshStandardMaterial({ color: 0x2a2520, roughness: 0.88 }),
    boucle: new THREE.MeshPhysicalMaterial({
      color: c.boucle,
      roughness: 0.92,
      sheen: 0.55,
      sheenRoughness: 0.72,
      sheenColor: new THREE.Color(0xffffff)
    }),
    taupe: new THREE.MeshPhysicalMaterial({
      color: c.taupe,
      roughness: 0.88,
      sheen: 0.45,
      sheenRoughness: 0.7
    }),
    accent1: new THREE.MeshPhysicalMaterial({
      color: c.accent1,
      roughness: 0.78,
      sheen: 0.7,
      sheenRoughness: 0.55,
      sheenColor: new THREE.Color(0xdbe8d0)
    }),
    accent2: new THREE.MeshPhysicalMaterial({
      color: c.accent2,
      roughness: 0.62,
      sheen: 0.85,
      sheenRoughness: 0.45,
      sheenColor: new THREE.Color(0xffdeda)
    }),
    accent3: new THREE.MeshPhysicalMaterial({
      color: c.accent3,
      roughness: 0.65,
      sheen: 0.45,
      sheenRoughness: 0.6
    }),
    rug: makeReliefPBR('beige_wall_001', 6, 6, c.rug, 0.96, 0.0, {
      sheen: 0.35,
      sheenRoughness: 0.85
    }),
    brass: new THREE.MeshStandardMaterial({ color: c.metal, roughness: 0.20, metalness: 0.90 }),
    chrome: new THREE.MeshStandardMaterial({ color: 0xdce0e5, roughness: 0.14, metalness: 0.94 }),
    glass: new THREE.MeshPhysicalMaterial({
      color: 0xdff0f5,
      transparent: true,
      opacity: 0.24,
      roughness: 0.05,
      metalness: 0.12,
      reflectivity: 0.95,
      envMapIntensity: 1.6,
      depthWrite: false
    }),
    mirrorFallback: new THREE.MeshStandardMaterial({ color: 0xeaf0f2, roughness: 0.02, metalness: 0.98 }),
    screen: new THREE.MeshPhysicalMaterial({ color: 0x0d0e11, roughness: 0.08, metalness: 0.25, clearcoat: 0.8, clearcoatRoughness: 0.08 }),
    led: new THREE.MeshStandardMaterial({
      color: 0xfff0d4,
      emissive: new THREE.Color(0xffcfa0),
      emissiveIntensity: 1.35,
      roughness: 0.2,
      toneMapped: false
    }),
    ceramic: new THREE.MeshPhysicalMaterial({ color: 0xf4efe7, roughness: 0.22, clearcoat: 0.5, clearcoatRoughness: 0.15 }),
    curtain: new THREE.MeshPhysicalMaterial({
      color: 0xfbf8f3,
      transparent: true,
      opacity: 0.82,
      roughness: 0.92,
      sheen: 0.5,
      sheenRoughness: 0.8,
      side: THREE.DoubleSide
    })
  };

  function applyPalette(newPaletteId) {
    const p = PALETTES[newPaletteId] || PALETTES['classico-freijo'];
    const nc = p.colors;
    mats.floorWood.color.setHex(nc.floorWood);
    mats.woodJoinery.color.setHex(nc.woodJoinery);
    mats.wall.color.setHex(nc.wall);
    mats.marble.color.setHex(nc.marble);
    mats.ceiling.color.setHex(nc.ceiling);
    mats.trim.color.setHex(nc.trim);
    mats.fendi.color.setHex(nc.fendi);
    mats.gap.color.setHex(nc.gap);
    mats.boucle.color.setHex(nc.boucle);
    mats.taupe.color.setHex(nc.taupe);
    mats.accent1.color.setHex(nc.accent1);
    mats.accent2.color.setHex(nc.accent2);
    mats.accent3.color.setHex(nc.accent3);
    mats.rug.color.setHex(nc.rug);
    mats.brass.color.setHex(nc.metal);
  }

  function createRecoloredMaterial(oldMat, colorHex, kind = 'fabric') {
    const color = new THREE.Color(colorHex);
    const baseOpts = {
      color,
      normalMap: oldMat?.normalMap || null,
      roughnessMap: oldMat?.roughnessMap || null
    };
    if (kind === 'velvet') {
      return new THREE.MeshPhysicalMaterial({
        ...baseOpts,
        roughness: 0.68,
        metalness: 0.02,
        sheen: 0.85,
        sheenRoughness: 0.45,
        sheenColor: color.clone().lerp(new THREE.Color(0xffffff), 0.35)
      });
    }
    if (kind === 'fabric') {
      return new THREE.MeshPhysicalMaterial({
        ...baseOpts,
        roughness: 0.88,
        metalness: 0.01,
        sheen: 0.45,
        sheenRoughness: 0.72,
        sheenColor: color.clone().lerp(new THREE.Color(0xffffff), 0.25)
      });
    }
    if (kind === 'wood') {
      return new THREE.MeshPhysicalMaterial({
        ...baseOpts,
        roughness: 0.44,
        metalness: 0.02,
        clearcoat: 0.14,
        clearcoatRoughness: 0.45
      });
    }
    if (kind === 'ceramic') {
      return new THREE.MeshPhysicalMaterial({
        ...baseOpts,
        roughness: 0.24,
        metalness: 0.02,
        clearcoat: 0.45,
        clearcoatRoughness: 0.15
      });
    }
    return new THREE.MeshStandardMaterial({ ...baseOpts, roughness: 0.65, metalness: 0.04 });
  }

  return { mats, applyPalette, createRecoloredMaterial };
}
