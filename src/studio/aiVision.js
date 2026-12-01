export const STUDIO_JSON_SYSTEM_PROMPT = `Você é um Arquiteto e Designer de Interiores especialista em converter imagens de plantas baixas em JSON 3D estruturado com precisão métrica e ergonomia real.

REGRAS CRÍTICAS DE GEOMETRIA:
1. Sistema de coordenadas em METROS: origem (0, 0) no canto superior esquerdo da planta. X cresce para a direita, Z cresce para baixo.
2. Retorne APENAS JSON válido seguindo exatamente o schema abaixo. Sem markdown, sem explicações fora do JSON.
3. Todas as paredes devem fechar cantos corretamente. Deixe vãos livres nas paredes onde há portas (largura ~0.80m) e janelas/sacada.
4. Nunca posicione móveis bloqueando portas ou atravessando paredes. Respeite passagens mínimas (80cm corredor, 55cm lateral de cama).
5. Use modelos GLTF válidos do Poly Haven apenas desta lista:
   "sofa_03", "modern_arm_chair_01", "throw_pillows_01", "coffee_table_round_01", "ceramic_vase_01",
   "dining_table", "dining_chair_02", "ClassicConsole_01", "vintage_day_bed", "potted_plant_04",
   "potted_plant_02", "desk_lamp_arm_01", "book_encyclopedia_set_01".
6. Use marcenaria sob medida ("type": "joinery") com "kind" entre:
   "tv-panel", "wardrobe", "desk", "master-bed", "kitchen-counter", "passa-prato", "dining-bench".
7. Crie um teletransporte ("teleports") dentro de cada cômodo principal olhando para o ponto focal do ambiente.

SCHEMA JSON OBRIGATÓRIO:
{
  "meta": {
    "name": "Nome do Projeto",
    "areaM2": 55,
    "wallHeight": 2.68,
    "wallThickness": 0.14,
    "paletteId": "classico-freijo",
    "lightingMode": "morning"
  },
  "rooms": [
    { "id": "sala", "name": "Sala & Jantar", "x": 0, "z": 0, "w": 5.5, "d": 3.2, "floor": "wood" }
  ],
  "walls": [
    { "id": "w1", "x1": 0, "z1": 0, "x2": 5.5, "z2": 0, "h": 2.68 }
  ],
  "doors": [
    { "x": 0.4, "z": 1.2, "rotY": 1.57, "w": 0.8, "h": 2.12 }
  ],
  "windows": [
    { "x": 5.5, "z": 1.6, "w": 1.6, "h": 1.4, "y": 1.0, "rotY": 1.57, "isBalcony": false }
  ],
  "curtains": [
    { "x": 5.38, "z": 1.6, "w": 1.65, "h": 2.52, "rotY": 1.57 }
  ],
  "mirrors": [
    { "id": "m1", "x": 2.5, "y": 1.45, "z": 0.1, "w": 0.8, "h": 1.0, "rotY": 0, "frame": "brass", "led": true }
  ],
  "rugs": [
    { "x": 3.5, "z": 1.6, "w": 2.4, "d": 1.7 }
  ],
  "items": [
    { "id": "sofa-1", "label": "Sofá", "type": "gltf", "model": "sofa_03", "x": 3.5, "y": 0, "z": 0.65, "fit": [2.2, 0.9, 1.0], "rotY": 0, "color": "#f4eee4", "materialKind": "fabric" },
    { "id": "tv-1", "label": "Painel TV", "type": "joinery", "kind": "tv-panel", "x": 3.5, "y": 0, "z": 3.08, "w": 2.0, "h": 2.25, "rotY": 3.14 }
  ],
  "teleports": [
    { "id": "sala", "label": "Sala", "x": 1.4, "z": 1.6, "yaw": -1.57 }
  ]
}`;

export function buildManualJsonPrompt(briefing = '', paletteId = 'classico-freijo') {
  return `${STUDIO_JSON_SYSTEM_PROMPT}

PREFERÊNCIAS DO USUÁRIO:
- Paleta escolhida (paletteId): "${paletteId}"
- Desejos, medidas extras e móveis solicitados: ${briefing || 'Analise a planta anexada e proponha um layout completo, ergonômico e sofisticado com móveis em todos os cômodos.'}

Analise a imagem da planta baixa anexada e retorne APENAS o JSON pronto para importar no Estúdio 3D.`;
}

async function discoverAvailableFlashModel(apiKey) {
  try {
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models?key=${encodeURIComponent(apiKey)}`
    );
    if (!res.ok) return [];
    const data = await res.json();
    const models = (data.models || [])
      .filter(m => Array.isArray(m.supportedGenerationMethods) && m.supportedGenerationMethods.includes('generateContent'))
      .map(m => (m.name || '').replace(/^models\//, ''))
      .filter(name =>
        /^gemini-\d/i.test(name) &&
        /flash/i.test(name) &&
        !/omni|tts|audio|live|thinking|image|robotics|computer-use|embedding/i.test(name)
      );
    // Prefer flash-lite / standard numeric flash versions (newest first)
    models.sort((a, b) => {
      const aLite = a.includes('lite') ? 0 : 1;
      const bLite = b.includes('lite') ? 0 : 1;
      if (aLite !== bLite) return b.localeCompare(a, undefined, { numeric: true });
      return b.localeCompare(a, undefined, { numeric: true });
    });
    return models;
  } catch {
    return [];
  }
}

export async function analyzeFloorplanWithGemini({ apiKey, imageBase64, mimeType, briefing, paletteId }) {
  if (!apiKey || !apiKey.trim()) {
    throw new Error('Informe sua chave gratuita da API do Google Gemini para leitura automática.');
  }
  if (!imageBase64) {
    throw new Error('Envie primeiro uma imagem da planta baixa (PNG, JPG ou WebP).');
  }

  const cleanKey = apiKey.trim();
  const userPrompt = `Analise esta planta baixa arquitetônica e gere o JSON 3D completo com medidas reais em metros, paredes, portas, janelas, pisos, móveis ergonômicos e teletransportes.
Paleta desejada (meta.paletteId): "${paletteId || 'classico-freijo'}".
Preferências do cliente: ${briefing || 'Layout completo, acolhedor, boa circulação, sofá, mesa de jantar, camas, guarda-roupas, cozinha e banheiro.'}`;

  const body = {
    system_instruction: {
      parts: [{ text: STUDIO_JSON_SYSTEM_PROMPT }]
    },
    contents: [
      {
        parts: [
          { text: userPrompt },
          {
            inline_data: {
              mime_type: mimeType || 'image/jpeg',
              data: imageBase64
            }
          }
        ]
      }
    ],
    generationConfig: {
      temperature: 0.2,
      responseMimeType: 'application/json'
    }
  };

  const tried = new Set();
  const candidates = [
    'gemini-3.8-flash',
    'gemini-3.8-flash-lite',
    'gemini-2.5-flash-lite',
    'gemini-2.0-flash',
    'gemini-2.0-flash-lite'
  ];
  let lastError = 'Não foi possível conectar à API Gemini.';
  let sawQuotaZero = false;

  for (let pass = 0; pass < 2; pass++) {
    for (const modelName of candidates) {
      if (tried.has(modelName)) continue;
      tried.add(modelName);

      const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(modelName)}:generateContent?key=${encodeURIComponent(cleanKey)}`;
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body)
      });

      if (res.ok) {
        const data = await res.json();
        const rawText = data?.candidates?.[0]?.content?.parts?.[0]?.text;
        if (!rawText) {
          throw new Error('A IA não retornou conteúdo JSON. Tente novamente com uma imagem mais nítida da planta.');
        }
        const cleaned = rawText.replace(/^```json\s*/i, '').replace(/```\s*$/i, '').trim();
        const json = JSON.parse(cleaned);
        return normalizeProjectJson(json, paletteId);
      }

      const errText = await res.text();
      let msg = `Erro HTTP ${res.status} (${modelName}).`;
      try {
        const parsed = JSON.parse(errText);
        if (parsed.error?.message) msg = parsed.error.message;
      } catch {}
      lastError = msg;

      // Invalid API key or forbidden -> stop immediately
      if (res.status === 401 || res.status === 403) {
        throw new Error(msg);
      }
      // 429 (quota limit: 0 on this specific model) or 404 -> keep trying other available models!
      if (res.status === 429) {
        sawQuotaZero = true;
      }
    }

    // Pass 1 failed -> dynamically discover other Gemini Flash models available on this key
    if (pass === 0) {
      const discovered = await discoverAvailableFlashModel(cleanKey);
      discovered.forEach(m => {
        if (!candidates.includes(m)) candidates.push(m);
      });
    }
  }

  if (sawQuotaZero) {
    throw new Error(
      'Sua chave do Google AI Studio está sem cota gratuita disponível (limit: 0) nos modelos testados. ' +
      'Você pode usar 100% grátis clicando em "📋 Copiar Prompt JSON para IA" (cole no Gemini/ChatGPT/Antigravity com sua planta e traga o JSON para a aba 3. Importar JSON) ou usar o Editor 2D na aba 2!'
    );
  }
  throw new Error(lastError);
}

export function normalizeProjectJson(raw, fallbackPalette = 'classico-freijo') {
  const num = (v, d = 0) => (typeof v === 'number' && Number.isFinite(v) ? v : d);

  const project = {
    meta: {
      name: raw?.meta?.name || 'Meu Apartamento 3D',
      areaM2: num(raw?.meta?.areaM2, 50),
      wallHeight: num(raw?.meta?.wallHeight, 2.68),
      wallThickness: num(raw?.meta?.wallThickness, 0.14),
      paletteId: raw?.meta?.paletteId || fallbackPalette,
      lightingMode: raw?.meta?.lightingMode || 'morning'
    },
    rooms: Array.isArray(raw?.rooms) ? raw.rooms : [],
    walls: Array.isArray(raw?.walls) ? raw.walls : [],
    doors: Array.isArray(raw?.doors) ? raw.doors : [],
    windows: Array.isArray(raw?.windows) ? raw.windows : [],
    curtains: Array.isArray(raw?.curtains) ? raw.curtains : [],
    ceilingLeds: Array.isArray(raw?.ceilingLeds) ? raw.ceilingLeds : [],
    lights: Array.isArray(raw?.lights) ? raw.lights : [],
    mirrors: Array.isArray(raw?.mirrors) ? raw.mirrors : [],
    rugs: Array.isArray(raw?.rugs) ? raw.rugs : [],
    artFrames: Array.isArray(raw?.artFrames) ? raw.artFrames : [],
    items: Array.isArray(raw?.items) ? raw.items : [],
    teleports: Array.isArray(raw?.teleports) ? raw.teleports : []
  };

  // Snap nearby wall endpoints (<= 0.08m) so corners close cleanly
  const endpoints = [];
  const snapPt = (x, z) => {
    for (const pt of endpoints) {
      if (Math.hypot(pt.x - x, pt.z - z) <= 0.08) return { x: pt.x, z: pt.z };
    }
    const np = { x: Number(x.toFixed(2)), z: Number(z.toFixed(2)) };
    endpoints.push(np);
    return np;
  };

  project.walls = project.walls
    .filter(w => w && Number.isFinite(w.x1) && Number.isFinite(w.x2))
    .map((w, idx) => {
      const p1 = snapPt(w.x1, w.z1);
      const p2 = snapPt(w.x2, w.z2);
      return {
        id: w.id || `w-${idx + 1}`,
        x1: p1.x,
        z1: p1.z,
        x2: p2.x,
        z2: p2.z,
        h: num(w.h, project.meta.wallHeight),
        boiserie: Array.isArray(w.boiserie) ? w.boiserie : undefined
      };
    });

  // Fallback floor if AI only returned walls
  if (project.rooms.length === 0 && project.walls.length > 0) {
    const xs = project.walls.flatMap(w => [w.x1, w.x2]);
    const zs = project.walls.flatMap(w => [w.z1, w.z2]);
    const minX = Math.min(...xs), maxX = Math.max(...xs);
    const minZ = Math.min(...zs), maxZ = Math.max(...zs);
    project.rooms.push({
      id: 'ambiente-1',
      name: 'Ambiente Principal',
      x: minX,
      z: minZ,
      w: Math.max(2, maxX - minX),
      d: Math.max(2, maxZ - minZ),
      floor: 'wood'
    });
  }

  return project;
}

export function createStudio38Preset() {
  return {
    meta: {
      name: 'Studio Loft 38 m² (Exemplo)',
      areaM2: 38.0,
      wallHeight: 2.75,
      wallThickness: 0.14,
      paletteId: 'escandinavo-claro',
      lightingMode: 'sunset'
    },
    rooms: [
      { id: 'living', name: 'Estar & Dormitório Integrado', x: 0, z: 0, w: 6.2, d: 4.4, floor: 'wood' },
      { id: 'cozinha', name: 'Cozinha Linear', x: 0, z: 4.4, w: 3.8, d: 1.8, floor: 'marble' },
      { id: 'bwc', name: 'Banheiro', x: 3.8, z: 4.4, w: 2.4, d: 1.8, floor: 'marble' }
    ],
    walls: [
      { id: 'w1', x1: 0, z1: 0, x2: 6.2, z2: 0, h: 2.75, boiserie: [1.2, 2.5, 4.4] },
      { id: 'w2', x1: 0, z1: 0, x2: 0, z2: 6.2, h: 2.75 },
      { id: 'w3', x1: 6.2, z1: 0, x2: 6.2, z2: 1.0, h: 2.75 },
      { id: 'w4', x1: 6.2, z1: 3.2, x2: 6.2, z2: 6.2, h: 2.75 },
      { id: 'w5', x1: 0, z1: 6.2, x2: 6.2, z2: 6.2, h: 2.75 },
      { id: 'w6', x1: 3.8, z1: 4.4, x2: 3.8, z2: 6.2, h: 2.75 },
      { id: 'w7', x1: 3.8, z1: 4.4, x2: 4.6, z2: 4.4, h: 2.75 },
      { id: 'w8', x1: 5.4, z1: 4.4, x2: 6.2, z2: 4.4, h: 2.75 }
    ],
    doors: [
      { x: 5.0, z: 4.4, rotY: 0, w: 0.78, h: 2.12 }
    ],
    windows: [
      { x: 6.2, z: 2.1, w: 2.2, h: 2.25, y: 0, rotY: Math.PI / 2, isBalcony: true }
    ],
    curtains: [
      { x: 6.08, z: 2.1, w: 2.3, h: 2.6, rotY: Math.PI / 2 }
    ],
    mirrors: [
      { id: 'm1', x: 5.0, y: 1.45, z: 6.08, w: 0.75, h: 0.9, rotY: Math.PI, frame: 'none', led: true }
    ],
    rugs: [
      { x: 2.0, z: 1.8, w: 2.5, d: 1.9 }
    ],
    items: [
      { id: 'sofa', label: 'Sofá Studio', type: 'gltf', model: 'sofa_03', x: 2.0, y: 0, z: 0.65, fit: [2.1, 0.88, 0.98], rotY: 0, color: '#f4eee4', materialKind: 'fabric' },
      { id: 'coffee', label: 'Mesa de Centro', type: 'gltf', model: 'coffee_table_round_01', x: 2.0, y: 0, z: 1.75, fit: [0.8, 0.42, 0.8], rotY: 0, color: '#c9a374', materialKind: 'wood' },
      { id: 'tv', label: 'Painel TV Ripado', type: 'joinery', kind: 'tv-panel', x: 2.0, y: 0, z: 4.2, w: 2.1, h: 2.3, rotY: Math.PI },
      { id: 'bed', label: 'Cama Casal', type: 'joinery', kind: 'master-bed', x: 4.8, y: 0, z: 1.3, w: 1.5, d: 1.95, rotY: 0 },
      { id: 'wardrobe', label: 'Guarda-Roupa 4P', type: 'joinery', kind: 'wardrobe', x: 0.35, y: 0, z: 2.9, w: 2.0, h: 2.45, d: 0.56, doors: 4, rotY: Math.PI / 2 },
      { id: 'kitchen', label: 'Bancada Cozinha', type: 'joinery', kind: 'kitchen-counter', x: 1.8, y: 0, z: 5.82, w: 2.8, rotY: 0 },
      { id: 'plant', label: 'Planta Grande', type: 'gltf', model: 'potted_plant_04', x: 5.7, y: 0, z: 0.45, targetH: 1.3, rotY: 0 },
      { id: 'armchair', label: 'Poltrona Leitura', type: 'gltf', model: 'modern_arm_chair_01', x: 4.7, y: 0, z: 3.3, fit: [0.85, 0.85, 0.85], rotY: -2.4, color: '#4a6b78', materialKind: 'velvet' }
    ],
    teleports: [
      { id: 'living', label: 'Living & Cama', x: 1.2, z: 2.6, yaw: -1.1 },
      { id: 'cozinha', label: 'Cozinha', x: 1.8, z: 4.9, yaw: Math.PI },
      { id: 'janela', label: 'Vista Janela → Loft', x: 5.5, z: 2.1, yaw: Math.PI / 2 }
    ]
  };
}
