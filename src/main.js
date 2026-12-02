import { ApartmentEngine3D } from './engine/scene3d.js';
import { createAp205Preset } from './data/ap205Preset.js';
import { PALETTES, FURNITURE_SWATCHES } from './data/palettes.js';
import { FURNITURE_CATALOG } from './data/catalog.js';
import { Floorplan2DEditor } from './studio/floorplan2d.js';
import {
  analyzeFloorplanWithGemini,
  buildManualJsonPrompt,
  normalizeProjectJson,
  createStudio38Preset
} from './studio/aiVision.js';

const $ = id => document.getElementById(id);

function showToast(msg) {
  const el = $('toast');
  el.textContent = msg;
  el.classList.add('show');
  clearTimeout(showToast._t);
  showToast._t = setTimeout(() => el.classList.remove('show'), 2600);
}

const STORAGE_KEY = 'studio3d_saved_project_v2';
function saveProjectLocally(proj) {
  if (!proj) return;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(proj));
  } catch {}
}

// ==========================================
// 1. INITIALIZE 3D ENGINE
// ==========================================
const engine = new ApartmentEngine3D($('canvas-container'), {
  onSelectItem: item => updateInspector(item),
  onItemChanged: item => {
    updateInspector(item);
    saveProjectLocally(engine.project);
    if ($('measures-drawer').classList.contains('open')) renderMeasuresItems();
  },
  onEditModeChange: (enabled, camMode) => {
    $('btn-edit-mode').classList.toggle('active', enabled);
    updateCameraModeButtons(camMode);
  },
  onMeasureModeChange: (enabled, camMode) => {
    $('btn-tape-toggle').classList.toggle('active', enabled);
    $('btn-tape-toggle').textContent = enabled ? '📐 Trena Ativa (Clique 2 pontos)' : '📐 Ativar Trena 3D';
    updateCameraModeButtons(camMode);
  },
  onMeasureResult: res => {
    const out = $('tape-readout');
    if (!res) {
      out.innerHTML = 'Clique em <strong>Ativar Trena 3D</strong> e marque 2 pontos na cena.';
    } else if (res.pending) {
      out.innerHTML = '📍 <strong>Ponto A marcado!</strong> Agora clique no Ponto B para ver a distância exata.';
    } else {
      out.innerHTML = `<div class="tape-big">${res.distM.toFixed(2).replace('.', ',')} m (${res.distCm} cm)</div><div>${res.advice}</div>`;
    }
  }
});
window.__studioEngine = engine;

const floorplan2D = new Floorplan2DEditor($('floorplan-canvas'), counts => {
  $('ed-counts').textContent = `${counts.walls} paredes · ${counts.rooms} cômodos · ${counts.doors} portas · ${counts.windows} janelas`;
});

async function loadProjectIntoStudio(projectJson) {
  const loaderBar = $('loader-bar');
  const loaderStatus = $('loader-status');
  const loaderFill = $('loader-fill');
  loaderBar.style.display = 'block';
  loaderFill.style.width = '10%';
  loaderStatus.textContent = `Construindo ${projectJson.meta?.name || 'Maquete 3D'}...`;

  const loaded = await engine.loadProject(projectJson, (done, total, label) => {
    const pct = Math.round((done / Math.max(1, total)) * 100);
    loaderFill.style.width = `${pct}%`;
    loaderStatus.textContent = `Carregados ${done}/${total}: ${label}`;
  });

  loaderBar.style.display = 'none';
  syncUIWithProject(loaded);
}

function syncUIWithProject(project) {
  $('proj-title').textContent = project.meta?.name || 'Apartamento 3D';
  const area = project.meta?.areaM2;
  $('proj-area').textContent = area ? `${String(area).replace('.', ',')} m²` : '3D';
  $('ed-project-name').value = project.meta?.name || 'Meu Apartamento 3D';

  // Sync palette highlight
  const activePal = project.meta?.paletteId || 'classico-freijo';
  document.querySelectorAll('.palette-card').forEach(c => {
    c.classList.toggle('active', c.dataset.palette === activePal);
  });

  // Sync lighting buttons
  const activeLight = project.meta?.lightingMode || 'morning';
  document.querySelectorAll('.light-btn').forEach(b => {
    b.classList.toggle('active', b.dataset.light === activeLight);
  });

  // Render teleport buttons
  const tpList = $('teleport-list');
  tpList.innerHTML = '';
  (project.teleports || []).forEach(tp => {
    const btn = document.createElement('button');
    btn.textContent = tp.label || tp.id;
    btn.addEventListener('click', () => {
      engine.teleportTo(tp);
      updateCameraModeButtons('walk');
    });
    tpList.appendChild(btn);
  });

  // Sync JSON textarea, Measures drawer & 2D editor
  $('json-textarea').value = JSON.stringify(project, null, 2);
  floorplan2D.loadFromProject(project);
  renderMeasuresUI();
}

// ==========================================
// 2B. EXACT MEASURES DRAWER (WALLS, ROOMS, ITEMS, TAPE)
// ==========================================
function renderMeasuresUI() {
  renderMeasuresRoomsAndWalls();
  renderMeasuresItems();
}

function renderMeasuresRoomsAndWalls() {
  const proj = engine.project;
  if (!proj) return;

  const rList = $('m-rooms-list');
  rList.innerHTML = '';
  (proj.rooms || []).forEach(r => {
    if (r.x === undefined) return;
    const area = (r.w * r.d).toFixed(2).replace('.', ',');
    const row = document.createElement('div');
    row.className = 'm-row';
    row.innerHTML = `
      <div class="m-row-head">
        <span class="m-row-title">${r.name}</span>
        <span class="m-row-meta">${area} m²</span>
      </div>
      <div class="m-row-inputs">
        <label>L(m)<input type="number" class="r-w" step="0.05" min="0.5" value="${r.w.toFixed(2)}" /></label>
        <label>P(m)<input type="number" class="r-d" step="0.05" min="0.5" value="${r.d.toFixed(2)}" /></label>
        <button class="sm primary r-apply">Aplicar</button>
      </div>
    `;
    row.querySelector('.r-apply').addEventListener('click', async () => {
      const nw = parseFloat(row.querySelector('.r-w').value);
      const nd = parseFloat(row.querySelector('.r-d').value);
      await engine.updateRoomDimensions(r.id, { w: nw, d: nd });
      saveProjectLocally(engine.project);
      syncUIWithProject(engine.project);
      showToast(`📏 ${r.name} atualizado para ${nw.toFixed(2)}×${nd.toFixed(2)} m`);
    });
    rList.appendChild(row);
  });

  const wList = $('m-walls-list');
  wList.innerHTML = '';
  (proj.walls || []).forEach((w, idx) => {
    const len = Math.hypot(w.x2 - w.x1, w.z2 - w.z1);
    const isHoriz = Math.abs(w.x2 - w.x1) >= Math.abs(w.z2 - w.z1);
    const dirLabel = isHoriz ? '↔ Horiz.' : '↕ Vert.';
    const row = document.createElement('div');
    row.className = 'm-row';
    row.innerHTML = `
      <div class="m-row-head">
        <span class="m-row-title">Parede ${idx + 1} (${dirLabel})</span>
        <span class="m-row-meta">(${w.x1.toFixed(1)}, ${w.z1.toFixed(1)})</span>
      </div>
      <div class="m-row-inputs">
        <label>Comp.<input type="number" class="w-len" step="0.05" min="0.2" value="${len.toFixed(2)}" /></label>
        <label>Alt.<input type="number" class="w-h" step="0.05" min="0.3" value="${(w.h || 2.68).toFixed(2)}" /></label>
        <button class="sm primary w-apply">Aplicar</button>
      </div>
    `;
    row.querySelector('.w-apply').addEventListener('click', async () => {
      const nLen = parseFloat(row.querySelector('.w-len').value);
      const nH = parseFloat(row.querySelector('.w-h').value);
      await engine.updateWallDimensions(w.id, { length: nLen, h: nH });
      saveProjectLocally(engine.project);
      syncUIWithProject(engine.project);
      showToast(`🧱 Parede ${idx + 1} ajustada para ${nLen.toFixed(2)} m`);
    });
    wList.appendChild(row);
  });
}

function renderMeasuresItems() {
  const proj = engine.project;
  if (!proj) return;
  const iList = $('m-items-list');
  iList.innerHTML = '';
  (proj.items || []).forEach(it => {
    const dims = engine.getItemDimensions(it.id);
    if (!dims) return;
    const row = document.createElement('div');
    row.className = 'm-row';
    row.innerHTML = `
      <div class="m-row-head">
        <span class="m-row-title">${it.label || it.model || it.kind}</span>
        <button class="sm i-focus" title="Selecionar no 3D">🎯</button>
      </div>
      <div class="m-row-inputs">
        <label>L<input type="number" class="i-w" step="0.05" min="0.1" value="${dims.w.toFixed(2)}" /></label>
        <label>A<input type="number" class="i-h" step="0.05" min="0.1" value="${dims.h.toFixed(2)}" /></label>
        <label>P<input type="number" class="i-d" step="0.05" min="0.1" value="${dims.d.toFixed(2)}" /></label>
        <button class="sm primary i-apply">✓</button>
      </div>
    `;
    row.querySelector('.i-focus').addEventListener('click', () => {
      engine.setEditMode(true);
      engine.selectItem(it.id);
      showToast(`🎯 Selecionado: ${it.label || it.model}`);
    });
    row.querySelector('.i-apply').addEventListener('click', async () => {
      const w = parseFloat(row.querySelector('.i-w').value);
      const h = parseFloat(row.querySelector('.i-h').value);
      const d = parseFloat(row.querySelector('.i-d').value);
      await engine.setItemDimensions(it.id, { w, h, d });
      saveProjectLocally(engine.project);
      showToast(`📏 ${it.label || 'Móvel'}: ${w.toFixed(2)}×${h.toFixed(2)}×${d.toFixed(2)} m`);
    });
    iList.appendChild(row);
  });
}

// ==========================================
// 2. PALETTES & FURNITURE CATALOG DRAWER
// ==========================================
function buildPalettesUI() {
  const grid = $('palette-grid');
  const aiSelect = $('ai-palette');
  grid.innerHTML = '';
  aiSelect.innerHTML = '';

  Object.values(PALETTES).forEach(p => {
    const card = document.createElement('button');
    card.className = 'palette-card';
    card.dataset.palette = p.id;
    card.innerHTML = `
      <div class="palette-name">${p.name}</div>
      <div class="palette-desc">${p.desc}</div>
      <div class="swatch-row">${p.swatches.map(s => `<span class="swatch-dot" style="background:${s}"></span>`).join('')}</div>
    `;
    card.addEventListener('click', () => {
      engine.setPalette(p.id);
      document.querySelectorAll('.palette-card').forEach(c => c.classList.toggle('active', c.dataset.palette === p.id));
      showToast(`Paleta aplicada: ${p.name}`);
    });
    grid.appendChild(card);

    const opt = document.createElement('option');
    opt.value = p.id;
    opt.textContent = `${p.name} — ${p.desc}`;
    aiSelect.appendChild(opt);
  });
}

function buildCatalogUI() {
  const grid = $('catalog-grid');
  grid.innerHTML = '';
  FURNITURE_CATALOG.forEach(entry => {
    const btn = document.createElement('button');
    btn.className = 'catalog-item';
    btn.innerHTML = `
      <span class="ci-icon">${entry.icon}</span>
      <span class="ci-name">${entry.label}</span>
      <span class="ci-cat">${entry.category}</span>
    `;
    btn.addEventListener('click', async () => {
      showToast(`Adicionando ${entry.label}...`);
      await engine.addNewItem(entry.template);
      $('btn-edit-mode').classList.add('active');
      showToast(`${entry.label} adicionado! Arraste para posicionar.`);
    });
    grid.appendChild(btn);
  });
}

// ==========================================
// 3. SELECTION INSPECTOR (EDIT IN 3D)
// ==========================================
function buildSwatchesUI() {
  const box = $('sel-swatches');
  box.innerHTML = '';
  FURNITURE_SWATCHES.forEach(sw => {
    const b = document.createElement('button');
    b.className = 'color-chip';
    b.style.background = sw.hex;
    b.title = sw.name;
    b.addEventListener('click', () => engine.recolorSelected(sw.hex));
    box.appendChild(b);
  });
}

function updateInspector(item) {
  const bar = $('inspector-bar');
  if (!item) {
    bar.classList.remove('open');
    return;
  }
  $('sel-label').textContent = item.label || item.model || 'Móvel';
  const dims = engine.getItemDimensions(item.id);
  if (dims) {
    $('sel-dim-w').value = dims.w.toFixed(2);
    $('sel-dim-h').value = dims.h.toFixed(2);
    $('sel-dim-d').value = dims.d.toFixed(2);
  }
  bar.classList.add('open');
}

$('btn-sel-apply-dim').addEventListener('click', async () => {
  if (!engine.selectedId) return;
  const w = parseFloat($('sel-dim-w').value);
  const h = parseFloat($('sel-dim-h').value);
  const d = parseFloat($('sel-dim-d').value);
  await engine.setItemDimensions(engine.selectedId, { w, h, d });
  saveProjectLocally(engine.project);
  showToast(`📏 Medidas aplicadas: ${w.toFixed(2)} × ${h.toFixed(2)} × ${d.toFixed(2)} m`);
});
$('btn-sel-left').addEventListener('click', () => engine.nudgeSelected(-0.15, 0));
$('btn-sel-right').addEventListener('click', () => engine.nudgeSelected(0.15, 0));
$('btn-sel-up').addEventListener('click', () => engine.nudgeSelected(0, -0.15));
$('btn-sel-down').addEventListener('click', () => engine.nudgeSelected(0, 0.15));
$('btn-sel-rot').addEventListener('click', () => engine.rotateSelected(Math.PI / 4));
$('btn-sel-dup').addEventListener('click', async () => {
  await engine.duplicateSelected();
  saveProjectLocally(engine.project);
  showToast('📋 Móvel duplicado! Arraste para posicionar.');
});
$('btn-sel-delete').addEventListener('click', () => {
  engine.deleteSelected();
  saveProjectLocally(engine.project);
  showToast('Móvel removido');
});
$('btn-sel-close').addEventListener('click', () => engine.selectItem(null));

// ==========================================
// 4. MAIN HUD & CAMERA CONTROLS
// ==========================================
function updateCameraModeButtons(m) {
  [$('btn-orbit'), $('btn-top'), $('btn-walk')].forEach(b => b.classList.remove('active'));
  $('dpad').style.display = m === 'walk' ? 'grid' : 'none';
  if (m === 'orbit') {
    $('btn-orbit').classList.add('active');
    $('mode-desc').textContent = '3D Livre: arraste para girar, scroll para zoom. Clique em Nova Planta para criar seu apê!';
  } else if (m === 'top') {
    $('btn-top').classList.add('active');
    $('mode-desc').textContent = 'Planta Baixa: visão superior para avaliar ergonomia e circulação.';
  } else {
    $('btn-walk').classList.add('active');
    $('mode-desc').textContent = 'Passeio 1ª Pessoa: arraste para olhar; W A S D ou setas para caminhar.';
  }
}

$('btn-orbit').addEventListener('click', () => { engine.setMode('orbit'); updateCameraModeButtons('orbit'); });
$('btn-top').addEventListener('click', () => { engine.setMode('top'); updateCameraModeButtons('top'); });
$('btn-walk').addEventListener('click', () => {
  const firstTp = engine.project?.teleports?.[0] || { x: 4.5, z: 1.4, yaw: Math.PI / 2 };
  engine.teleportTo(firstTp);
  updateCameraModeButtons('walk');
});

let postFxOn = true;
$('btn-fx').addEventListener('click', () => {
  postFxOn = !postFxOn;
  engine.setPostFX(postFxOn);
  $('btn-fx').classList.toggle('active', postFxOn);
  $('btn-fx').textContent = postFxOn ? 'Ultra Realismo (GTAO + Bloom)' : 'Modo Leve (Padrão)';
});

let ceilOn = true;
$('btn-ceil').addEventListener('click', () => {
  ceilOn = !ceilOn;
  engine.setCeilingVisibility(ceilOn);
  $('btn-ceil').textContent = ceilOn ? 'Teto: Visível em 1ªP' : 'Teto: Oculto';
});

document.querySelectorAll('.light-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    const mode = btn.dataset.light;
    document.querySelectorAll('.light-btn').forEach(b => b.classList.toggle('active', b === btn));
    engine.setLightingMode(mode);
    showToast(`Iluminação HDRI: ${btn.textContent}`);
  });
});

function toggleCotas3D() {
  const next = !engine.showDimensions;
  engine.setDimensionsVisible(next);
  $('btn-cotas').classList.toggle('active', next);
  $('btn-m-cotas').classList.toggle('active', next);
  $('btn-m-cotas').textContent = next ? '👁️ Ocultar Cotas no 3D' : '👁️ Mostrar Cotas no 3D';
  showToast(next ? '📏 Cotas de paredes e cômodos visíveis no 3D!' : 'Cotas ocultadas');
}
$('btn-cotas').addEventListener('click', toggleCotas3D);
$('btn-m-cotas').addEventListener('click', toggleCotas3D);

$('btn-toggle-drawer').addEventListener('click', () => {
  $('measures-drawer').classList.remove('open');
  $('btn-toggle-measures').classList.remove('active');
  const open = $('left-drawer').classList.toggle('open');
  $('btn-toggle-drawer').classList.toggle('active', open);
});
$('btn-close-drawer').addEventListener('click', () => {
  $('left-drawer').classList.remove('open');
  $('btn-toggle-drawer').classList.remove('active');
});

$('btn-toggle-measures').addEventListener('click', () => {
  $('left-drawer').classList.remove('open');
  $('btn-toggle-drawer').classList.remove('active');
  const open = $('measures-drawer').classList.toggle('open');
  $('btn-toggle-measures').classList.toggle('active', open);
  if (open) renderMeasuresUI();
});
$('btn-close-measures').addEventListener('click', () => {
  $('measures-drawer').classList.remove('open');
  $('btn-toggle-measures').classList.remove('active');
});

document.querySelectorAll('.m-tab').forEach(btn => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.m-tab').forEach(b => b.classList.toggle('active', b === btn));
    document.querySelectorAll('.m-pane').forEach(p => p.classList.toggle('active', p.id === btn.dataset.mtab));
    if (btn.dataset.mtab === 'mtab-items') renderMeasuresItems();
  });
});

$('btn-add-wall').addEventListener('click', async () => {
  await engine.addExactWall({
    x1: parseFloat($('nw-x1').value),
    z1: parseFloat($('nw-z1').value),
    length: parseFloat($('nw-len').value),
    h: parseFloat($('nw-h').value),
    dir: $('nw-dir').value
  });
  saveProjectLocally(engine.project);
  syncUIWithProject(engine.project);
  showToast('🧱 Nova parede adicionada com medida exata!');
});

$('btn-tape-toggle').addEventListener('click', () => {
  const next = !engine.measureMode;
  engine.setMeasureMode(next);
  showToast(next ? '📐 Trena 3D ativa: clique em 2 pontos na cena!' : 'Trena 3D desativada');
});
$('btn-tape-clear').addEventListener('click', () => engine.clearMeasure());

$('btn-m-reset').addEventListener('click', async () => {
  localStorage.removeItem(STORAGE_KEY);
  await loadProjectIntoStudio(createAp205Preset());
  showToast('🔄 Medidas originais do Apê 205 restauradas!');
});

$('btn-edit-mode').addEventListener('click', () => {
  const next = !engine.editMode;
  engine.setEditMode(next);
  showToast(next ? '✏️ Modo Edição ativo: clique e arraste qualquer móvel no 3D!' : 'Modo Edição desativado');
});

$('btn-photo').addEventListener('click', () => {
  engine.capturePhoto();
  showToast('📸 Foto HD baixada em PNG!');
});

$('btn-export-json').addEventListener('click', () => {
  downloadJson(engine.project);
  showToast('💾 Projeto exportado em JSON!');
});

// D-pad bindings
const bindDpad = (id, code) => {
  const el = $(id);
  el.addEventListener('pointerdown', () => engine.setKeyState(code, true));
  el.addEventListener('pointerup', () => engine.setKeyState(code, false));
  el.addEventListener('pointerleave', () => engine.setKeyState(code, false));
};
bindDpad('mv-fwd', 'KeyW');
bindDpad('mv-back', 'KeyS');
bindDpad('mv-left', 'KeyA');
bindDpad('mv-right', 'KeyD');

// ==========================================
// 5. STUDIO MODAL (PLANTA -> 3D + IA + 2D)
// ==========================================
function openStudioModal(tabId = 'tab-ai') {
  $('json-textarea').value = JSON.stringify(engine.project, null, 2);
  $('studio-modal').classList.add('open');
  switchStudioTab(tabId);
}
function closeStudioModal() {
  $('studio-modal').classList.remove('open');
}
function switchStudioTab(tabId) {
  document.querySelectorAll('.studio-tab').forEach(t => t.classList.toggle('active', t.dataset.tab === tabId));
  document.querySelectorAll('.tab-pane').forEach(p => p.classList.toggle('active', p.id === tabId));
  if (tabId === 'tab-2d') floorplan2D.render();
}

$('btn-open-studio').addEventListener('click', () => openStudioModal('tab-ai'));
$('btn-close-studio').addEventListener('click', closeStudioModal);
$('studio-modal').addEventListener('click', e => {
  if (e.target === $('studio-modal')) closeStudioModal();
});
document.querySelectorAll('.studio-tab').forEach(btn => {
  btn.addEventListener('click', () => switchStudioTab(btn.dataset.tab));
});

// Image upload shared between AI Vision & 2D Editor
let uploadedImageData = null; // { base64, mimeType }

function handleFloorplanFile(file) {
  if (!file || !file.type.startsWith('image/')) return;
  const reader = new FileReader();
  reader.onload = () => {
    const dataUrl = reader.result;
    const base64 = dataUrl.split(',')[1];
    uploadedImageData = { base64, mimeType: file.type };

    $('ai-drop-placeholder').style.display = 'none';
    $('ai-preview-img').src = dataUrl;
    $('ai-preview-img').style.display = 'block';

    const img = new Image();
    img.onload = () => floorplan2D.setBackgroundImage(img);
    img.src = dataUrl;
    showToast('Planta carregada! Pronta para IA ou Editor 2D.');
  };
  reader.readAsDataURL(file);
}

const dropzone = $('ai-dropzone');
dropzone.addEventListener('click', () => $('ai-file-input').click());
dropzone.addEventListener('dragover', e => { e.preventDefault(); dropzone.classList.add('drag'); });
dropzone.addEventListener('dragleave', () => dropzone.classList.remove('drag'));
dropzone.addEventListener('drop', e => {
  e.preventDefault();
  dropzone.classList.remove('drag');
  handleFloorplanFile(e.dataTransfer.files[0]);
});
$('ai-file-input').addEventListener('change', e => handleFloorplanFile(e.target.files[0]));
$('btn-ed-upload').addEventListener('click', () => $('ed-file-input').click());
$('ed-file-input').addEventListener('change', e => handleFloorplanFile(e.target.files[0]));

// Persist Gemini API Key locally
const savedKey = localStorage.getItem('studio3d_gemini_key') || '';
if (savedKey) $('ai-apikey').value = savedKey;
$('ai-apikey').addEventListener('change', () => {
  localStorage.setItem('studio3d_gemini_key', $('ai-apikey').value.trim());
});

$('btn-copy-ai-prompt').addEventListener('click', async () => {
  const prompt = buildManualJsonPrompt($('ai-briefing').value, $('ai-palette').value);
  await navigator.clipboard.writeText(prompt);
  showToast('📋 Prompt copiado! Cole com sua planta no Gemini/ChatGPT/Antigravity.');
});

$('btn-run-ai').addEventListener('click', async () => {
  const status = $('ai-status');
  status.className = 'status-msg';
  status.textContent = '⏳ Analisando planta baixa com Gemini Vision...';
  $('btn-run-ai').disabled = true;
  try {
    const apiKey = $('ai-apikey').value.trim();
    localStorage.setItem('studio3d_gemini_key', apiKey);
    const project = await analyzeFloorplanWithGemini({
      apiKey,
      imageBase64: uploadedImageData?.base64,
      mimeType: uploadedImageData?.mimeType,
      briefing: $('ai-briefing').value,
      paletteId: $('ai-palette').value
    });
    status.className = 'status-msg ok';
    status.textContent = '✅ Planta lida com sucesso! Montando 3D...';
    closeStudioModal();
    await loadProjectIntoStudio(project);
    showToast('✨ Maquete 3D gerada a partir da sua planta!');
  } catch (err) {
    status.className = 'status-msg err';
    status.textContent = `❌ ${err.message}`;
  } finally {
    $('btn-run-ai').disabled = false;
  }
});

$('btn-load-studio38').addEventListener('click', async () => {
  closeStudioModal();
  await loadProjectIntoStudio(createStudio38Preset());
  showToast('🏡 Planta exemplo (Studio 38 m²) carregada!');
});

// 2D Editor Controls
document.querySelectorAll('.ed-tool').forEach(btn => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.ed-tool').forEach(b => b.classList.toggle('active', b === btn));
    floorplan2D.setTool(btn.dataset.tool);
  });
});
$('ed-opacity').addEventListener('input', e => floorplan2D.setBgOpacity(parseFloat(e.target.value)));
$('btn-ed-undo').addEventListener('click', () => floorplan2D.undo());
$('btn-ed-clear').addEventListener('click', () => floorplan2D.clearAll());
$('btn-ed-load-current').addEventListener('click', () => {
  floorplan2D.loadFromProject(engine.project);
  showToast('Projeto atual carregado no Editor 2D');
});
$('btn-ed-generate').addEventListener('click', async () => {
  const counts = floorplan2D.getCounts();
  if (counts.walls === 0 && counts.rooms === 0) {
    showToast('Desenhe pelo menos 1 parede ou piso antes de gerar o 3D!');
    return;
  }
  const project = floorplan2D.toProjectJson($('ed-project-name').value.trim(), $('ai-palette').value);
  closeStudioModal();
  await loadProjectIntoStudio(project);
  showToast('🚀 Maquete 3D gerada do Editor 2D! Use o Catálogo para mobiliar.');
});

// JSON Tab
function downloadJson(proj) {
  const blob = new Blob([JSON.stringify(proj, null, 2)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `${(proj?.meta?.name || 'apartamento-3d').toLowerCase().replace(/[^a-z0-9]+/g, '-')}.json`;
  a.click();
}

$('btn-json-copy').addEventListener('click', async () => {
  await navigator.clipboard.writeText($('json-textarea').value);
  showToast('📋 JSON copiado!');
});
$('btn-json-download').addEventListener('click', () => downloadJson(engine.project));
$('btn-json-load').addEventListener('click', async () => {
  const st = $('json-status');
  try {
    const raw = JSON.parse($('json-textarea').value);
    const normalized = normalizeProjectJson(raw, $('ai-palette').value);
    st.className = 'status-msg ok';
    st.textContent = '✅ JSON válido! Carregando 3D...';
    closeStudioModal();
    await loadProjectIntoStudio(normalized);
    showToast('🚀 Projeto JSON carregado no 3D!');
  } catch (err) {
    st.className = 'status-msg err';
    st.textContent = `❌ JSON inválido: ${err.message}`;
  }
});
$('btn-restore-ap205').addEventListener('click', async () => {
  localStorage.removeItem(STORAGE_KEY);
  closeStudioModal();
  await loadProjectIntoStudio(createAp205Preset());
  showToast('🏠 Apê 205 (Demo) restaurado!');
});

// ==========================================
// 6. BOOT APPLICATION (RESTORE SAVED OR APÊ 205 DEMO)
// ==========================================
buildPalettesUI();
buildCatalogUI();
buildSwatchesUI();
let initialProject = createAp205Preset();
try {
  const savedRaw = localStorage.getItem(STORAGE_KEY);
  if (savedRaw) initialProject = normalizeProjectJson(JSON.parse(savedRaw));
} catch {}
loadProjectIntoStudio(initialProject);
