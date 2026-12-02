export function createAp205Preset() {
  return {
    meta: {
      name: 'Apê 205 — Clássico Atemporal',
      areaM2: 53.36,
      wallHeight: 2.68,
      wallThickness: 0.14,
      paletteId: 'classico-freijo',
      lightingMode: 'morning'
    },
    rooms: [
      { id: 'sala', name: 'Sala & Jantar', x: 1.75, z: 0, w: 6.35, d: 2.55, floor: 'wood' },
      { id: 'cozinha', name: 'Cozinha & Serviço', x: 0, z: 0, w: 1.75, d: 5.45, floor: 'marble' },
      { id: 'sacada', name: 'Sacada', x: 8.25, z: 0.80, w: 0.95, d: 1.90, floor: 'marble', noCeiling: true },
      { id: 'office', name: 'Quarto Solteiro / Office', x: 1.75, z: 2.70, w: 2.40, d: 3.60, floor: 'wood' },
      { id: 'bwc', name: 'Banheiro', x: 4.30, z: 2.70, w: 1.20, d: 3.50, floor: 'marble' },
      { id: 'casal', name: 'Quarto Casal', x: 5.65, z: 2.70, w: 2.45, d: 3.60, floor: 'wood' }
    ],
    walls: [
      { id: 'w1', x1: 0, z1: 0, x2: 8.15, z2: 0, h: 2.68, boiserie: [2.6, 3.8, 5.9, 7.2] },
      { id: 'w2', x1: 0, z1: 0, x2: 0, z2: 0.25, h: 2.68 },
      { id: 'w3', x1: 0, z1: 1.10, x2: 0, z2: 5.45, h: 2.68 },
      { id: 'w4', x1: 0, z1: 5.45, x2: 1.65, z2: 5.45, h: 1.1 },
      { id: 'w5', x1: 1.68, z1: 2.62, x2: 1.68, z2: 5.45, h: 2.68 },
      { id: 'w6', x1: 1.68, z1: 6.35, x2: 8.15, z2: 6.35, h: 1.0 },
      { id: 'w7', x1: 8.15, z1: 2.62, x2: 8.15, z2: 6.35, h: 2.68 },
      { id: 'w8', x1: 8.15, z1: 0, x2: 8.15, z2: 0.90, h: 2.68 },
      { id: 'w9', x1: 8.15, z1: 2.70, x2: 9.20, z2: 2.70, h: 1.05 },
      { id: 'w10', x1: 9.20, z1: 0.80, x2: 9.20, z2: 2.70, h: 1.05 },
      { id: 'w11', x1: 8.15, z1: 0.80, x2: 9.20, z2: 0.80, h: 1.05 },
      { id: 'w12', x1: 1.68, z1: 2.62, x2: 4.22, z2: 2.62, h: 2.68 },
      { id: 'w13', x1: 4.22, z1: 3.55, x2: 4.22, z2: 6.35, h: 2.68 },
      { id: 'w14', x1: 5.58, z1: 2.62, x2: 8.15, z2: 2.62, h: 2.68 },
      { id: 'w15', x1: 5.58, z1: 3.55, x2: 5.58, z2: 6.35, h: 2.68 },
      { id: 'w16', x1: 5.05, z1: 3.72, x2: 5.58, z2: 3.72, h: 2.68 }
    ],
    doors: [
      { x: 0.28, z: 0.72, rotY: Math.PI / 3, w: 0.76, h: 2.12 },
      { x: 4.22, z: 3.15, rotY: Math.PI / 2, w: 0.76, h: 2.12 },
      { x: 5.58, z: 3.15, rotY: Math.PI / 2, w: 0.76, h: 2.12 }
    ],
    windows: [
      { x: 8.15, z: 1.70, w: 1.60, h: 2.18, y: 0, rotY: Math.PI / 2, isBalcony: true, frame: 'black' },
      { x: 2.85, z: 6.35, w: 1.48, h: 1.32, y: 1.02, rotY: 0, isBalcony: false, frame: 'black', blind: true },
      { x: 0.85, z: 5.45, w: 1.05, h: 1.10, y: 1.12, rotY: 0, isBalcony: false, frame: 'black' }
    ],
    curtains: [
      { x: 8.05, z: 1.25, w: 0.72, h: 2.52, rotY: Math.PI / 2 }
    ],
    ceilingLeds: [
      { x: 6.6, z: 1.25, w: 2.4, d: 0.035 },
      { x: 0.95, z: 2.85, w: 0.035, d: 2.10 },
      { x: 6.87, z: 4.1, w: 1.75, d: 0.035 },
      { x: 6.01, z: 4.71, w: 0.035, d: 1.25 }
    ],
    ceilingFixtures: [
      { type: 'plafon', x: 2.95, z: 4.55, size: 0.34 },
      { type: 'plafon', x: 6.87, z: 4.45, size: 0.34 },
      { type: 'spot-double', x: 0.95, z: 1.65 },
      { type: 'spot-double', x: 0.95, z: 4.35 },
      { type: 'spot-double', x: 4.85, z: 1.95 }
    ],
    lights: [
      { type: 'point', x: 3.15, y: 2.38, z: 1.55, intensity: 1.0 },
      { type: 'point', x: 6.60, y: 2.38, z: 1.35, intensity: 1.0 },
      { type: 'point', x: 6.90, y: 2.38, z: 4.50, intensity: 0.95 },
      { type: 'point', x: 2.90, y: 2.38, z: 4.50, intensity: 0.95 },
      { type: 'point', x: 0.90, y: 2.38, z: 2.75, intensity: 0.8 },
      { type: 'area', kind: 'window', w: 1.6, h: 2.1, x: 8.08, y: 1.2, z: 1.7, lx: 5.5, ly: 1.0, lz: 1.7 },
      { type: 'area', kind: 'led', w: 2.0, h: 0.14, x: 6.75, y: 2.22, z: 2.45, lx: 6.75, ly: 1.2, lz: 2.45 },
      { type: 'area', kind: 'led', w: 1.6, h: 0.14, x: 7.28, y: 2.00, z: 2.76, lx: 7.28, ly: 1.2, lz: 2.76 }
    ],
    mirrors: [
      { id: 'mirror-hall', x: 3.15, y: 1.48, z: 0.10, w: 0.82, h: 1.02, rotY: 0, frame: 'brass', led: false },
      { id: 'mirror-vanity', x: 7.75, y: 1.32, z: 2.76, w: 0.49, h: 0.79, rotY: 0, frame: 'none', led: true },
      { id: 'mirror-bwc', x: 5.15, y: 1.45, z: 3.81, w: 0.52, h: 0.75, rotY: 0, frame: 'none', led: true }
    ],
    rugs: [
      { x: 6.60, z: 1.35, w: 2.70, d: 1.85 },
      { x: 6.87, z: 5.10, w: 2.15, d: 2.30 },
      { x: 2.98, z: 4.45, w: 1.42, d: 2.10 }
    ],
    artFrames: [
      { x: 6.22, y: 1.56, z: 0.085, accent: 'accent3' },
      { x: 6.98, y: 1.56, z: 0.085, accent: 'accent1' }
    ],
    items: [
      // Arquitetura & Marcenaria sob medida ultra-detalhada do Apê 205
      { id: 'passa-prato', label: 'Passa-Prato + Cantinho do Café + Serralheria', type: 'joinery', kind: 'passa-prato', x: 1.68, y: 0, z: 1.85, rotY: 0 },
      { id: 'dining-bench', label: 'Banco Canto Alemão + Pendente LED', type: 'joinery', kind: 'dining-bench', x: 3.15, y: 0, z: 2.30, rotY: 0 },
      { id: 'tv-sala', label: 'Painel TV Sala Ripado + Rack LED', type: 'joinery', kind: 'tv-panel', x: 6.75, y: 0, z: 2.52, w: 2.15, h: 2.25, rotY: Math.PI },
      { id: 'side-tables-1', label: 'Mesinhas Laterais Douradas', type: 'joinery', kind: 'side-tables', x: 5.24, y: 0, z: 0.62, rotY: 0 },
      { id: 'cozinha-planejada', label: 'Cozinha Planejada (Forno + Micro + LED)', type: 'joinery', kind: 'kitchen-ap205', x: 0.38, y: 0, z: 2.90, rotY: 0 },
      { id: 'ponte-casal', label: 'Cama Casal + Guarda-Roupa Ponte', type: 'joinery', kind: 'master-bridge', x: 6.87, y: 0, z: 5.65, rotY: 0 },
      { id: 'parede-tv-casal', label: 'Painel Casal + Penteadeira LED', type: 'joinery', kind: 'vanity-tv-wall', x: 7.28, y: 0, z: 2.71, rotY: 0 },
      { id: 'office-lambris', label: 'Lambris LED + Aéreos Home Office', type: 'joinery', kind: 'office-lambris-overhead', x: 1.77, y: 0, z: 4.38, rotY: 0 },
      { id: 'cama-solteiro', label: 'Cama Box Solteiro + Manta Oliva', type: 'joinery', kind: 'single-bed-custom', x: 2.28, y: 0, z: 3.74, rotY: 0 },
      { id: 'wardrobe-office', label: 'Guarda-Roupa 4 Portas (Office)', type: 'joinery', kind: 'wardrobe', x: 3.87, y: 0, z: 4.94, w: 2.60, h: 2.45, d: 0.55, doors: 4, rotY: -Math.PI / 2 },
      { id: 'desk-office', label: 'Escrivaninha iMac + Gaveteiro', type: 'joinery', kind: 'desk', x: 2.72, y: 0, z: 5.98, w: 1.70, d: 0.54, rotY: 0 },
      { id: 'bwc-pack', label: 'Banheiro Completo (Box + Gabinete)', type: 'joinery', kind: 'bathroom-ap205', x: 4.90, y: 0, z: 4.70, rotY: 0 },

      // Móveis 3D Reais (Poly Haven GLTF 1K)
      { id: 'sofa-1', label: 'Sofá Retrátil Linho', type: 'gltf', model: 'sofa_03', x: 6.60, y: 0, z: 0.62, fit: [2.20, 0.90, 1.05], rotY: 0, color: '#f4eee4', materialKind: 'fabric' },
      { id: 'pillows-1', label: 'Almofadas Verde Oliva', type: 'gltf', model: 'throw_pillows_01', x: 6.20, y: 0.42, z: 0.55, fit: [0.85, 0.45, 0.45], rotY: 0.1, color: '#4f5d43', materialKind: 'velvet' },
      { id: 'coffee-1', label: 'Mesa de Centro Freijó', type: 'gltf', model: 'coffee_table_round_01', x: 6.60, y: 0, z: 1.65, fit: [0.82, 0.42, 0.82], rotY: 0, color: '#b06d38', materialKind: 'wood' },
      { id: 'vase-1', label: 'Vaso Cerâmico', type: 'gltf', model: 'ceramic_vase_01', x: 6.55, y: 0.40, z: 1.62, targetH: 0.24, rotY: 0, color: '#f2ede4', materialKind: 'ceramic' },
      { id: 'books-1', label: 'Livros Decorativos', type: 'gltf', model: 'book_encyclopedia_set_01', x: 6.82, y: 0.40, z: 1.68, targetH: 0.16, rotY: 0.4 },
      { id: 'dining-1', label: 'Mesa de Jantar Freijó', type: 'gltf', model: 'dining_table', x: 3.15, y: 0, z: 1.65, fit: [1.55, 0.78, 0.88], rotY: 0, color: '#b06d38', materialKind: 'wood' },
      { id: 'chair-1', label: 'Cadeira Jantar 1', type: 'gltf', model: 'dining_chair_02', x: 2.65, y: 0, z: 1.05, targetH: 0.84, rotY: 0, color: '#ede5d8', materialKind: 'fabric' },
      { id: 'chair-2', label: 'Cadeira Jantar 2', type: 'gltf', model: 'dining_chair_02', x: 3.15, y: 0, z: 1.05, targetH: 0.84, rotY: 0, color: '#ede5d8', materialKind: 'fabric' },
      { id: 'chair-3', label: 'Cadeira Jantar 3', type: 'gltf', model: 'dining_chair_02', x: 3.65, y: 0, z: 1.05, targetH: 0.84, rotY: 0, color: '#ede5d8', materialKind: 'fabric' },
      { id: 'chair-4', label: 'Cadeira Jantar 4', type: 'gltf', model: 'dining_chair_02', x: 2.26, y: 0, z: 1.65, targetH: 0.84, rotY: Math.PI / 2, color: '#ede5d8', materialKind: 'fabric' },
      { id: 'chair-office', label: 'Cadeira Home Office Oliva', type: 'gltf', model: 'dining_chair_02', x: 2.86, y: 0, z: 5.45, targetH: 0.84, rotY: Math.PI, color: '#627055', materialKind: 'velvet' },
      { id: 'console-1', label: 'Aparador Hall Freijó', type: 'gltf', model: 'ClassicConsole_01', x: 3.15, y: 0, z: 0.28, fit: [1.15, 0.82, 0.36], rotY: 0, color: '#b06d38', materialKind: 'wood' },
      { id: 'plant-1', label: 'Planta Sala', type: 'gltf', model: 'potted_plant_04', x: 7.85, y: 0, z: 0.40, targetH: 1.28, rotY: 0 },
      { id: 'plant-2', label: 'Planta Sacada', type: 'gltf', model: 'potted_plant_02', x: 8.65, y: 0, z: 2.25, targetH: 0.95, rotY: 0 }
    ],
    teleports: [
      { id: 'sacada', label: 'Sacada → Cozinha', x: 7.4, z: 1.25, yaw: Math.PI / 2 },
      { id: 'sala', label: 'Entrada → Sacada', x: 1.9, z: 1.0, yaw: -Math.PI / 2 },
      { id: 'cozinha', label: 'Cozinha → Passa-prato', x: 0.95, z: 1.8, yaw: -Math.PI / 2 },
      { id: 'casal', label: 'Quarto Casal', x: 6.1, z: 3.3, yaw: Math.PI * 0.82 },
      { id: 'office', label: 'Quarto Solteiro / Office', x: 3.2, z: 3.4, yaw: Math.PI },
      { id: 'bwc', label: 'Banheiro', x: 4.85, z: 3.3, yaw: Math.PI }
    ]
  };
}
