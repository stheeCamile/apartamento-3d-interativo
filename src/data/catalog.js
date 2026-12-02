export const FURNITURE_CATALOG = [
  {
    id: 'cat-sofa',
    label: 'Sofá Retrátil',
    category: 'Sala',
    icon: '🛋️',
    template: {
      label: 'Sofá Retrátil',
      type: 'gltf',
      model: 'sofa_03',
      fit: [2.20, 0.90, 1.05],
      rotY: 0,
      color: '#f4eee4',
      materialKind: 'fabric'
    }
  },
  {
    id: 'cat-armchair',
    label: 'Poltrona Moderna',
    category: 'Sala',
    icon: '🪑',
    template: {
      label: 'Poltrona Moderna',
      type: 'gltf',
      model: 'modern_arm_chair_01',
      fit: [0.85, 0.85, 0.85],
      rotY: 0,
      color: '#4f5d43',
      materialKind: 'velvet'
    }
  },
  {
    id: 'cat-sidetables',
    label: 'Mesinhas Laterais Duplas',
    category: 'Sala',
    icon: '🥂',
    template: {
      label: 'Mesinhas Laterais Douradas',
      type: 'joinery',
      kind: 'side-tables',
      rotY: 0
    }
  },
  {
    id: 'cat-singlebed',
    label: 'Cama Box Solteiro',
    category: 'Quartos',
    icon: '🛏️',
    template: {
      label: 'Cama Box + Manta Oliva',
      type: 'joinery',
      kind: 'single-bed-custom',
      rotY: 0
    }
  },
  {
    id: 'cat-coffee',
    label: 'Mesa de Centro',
    category: 'Sala',
    icon: '🪵',
    template: {
      label: 'Mesa de Centro Redonda',
      type: 'gltf',
      model: 'coffee_table_round_01',
      fit: [0.82, 0.42, 0.82],
      rotY: 0,
      color: '#b06d38',
      materialKind: 'wood'
    }
  },
  {
    id: 'cat-dining',
    label: 'Mesa de Jantar',
    category: 'Jantar',
    icon: '🍽️',
    template: {
      label: 'Mesa de Jantar',
      type: 'gltf',
      model: 'dining_table',
      fit: [1.55, 0.78, 0.88],
      rotY: 0,
      color: '#b06d38',
      materialKind: 'wood'
    }
  },
  {
    id: 'cat-chair',
    label: 'Cadeira Estofada',
    category: 'Jantar',
    icon: '💺',
    template: {
      label: 'Cadeira',
      type: 'gltf',
      model: 'dining_chair_02',
      targetH: 0.84,
      rotY: 0,
      color: '#ede5d8',
      materialKind: 'fabric'
    }
  },
  {
    id: 'cat-console',
    label: 'Aparador Clássico',
    category: 'Sala',
    icon: '🗄️',
    template: {
      label: 'Aparador',
      type: 'gltf',
      model: 'ClassicConsole_01',
      fit: [1.15, 0.82, 0.36],
      rotY: 0,
      color: '#b06d38',
      materialKind: 'wood'
    }
  },
  {
    id: 'cat-daybed',
    label: 'Cama Solteiro / Daybed',
    category: 'Quartos',
    icon: '🛏️',
    template: {
      label: 'Cama Solteiro',
      type: 'gltf',
      model: 'vintage_day_bed',
      fit: [0.88, 0.90, 1.90],
      rotY: 0,
      color: '#ebe3d6',
      materialKind: 'fabric'
    }
  },
  {
    id: 'cat-masterbed',
    label: 'Cama Casal Planejada',
    category: 'Quartos',
    icon: '🛌',
    template: {
      label: 'Cama Casal',
      type: 'joinery',
      kind: 'master-bed',
      w: 1.48,
      d: 1.92,
      rotY: 0
    }
  },
  {
    id: 'cat-wardrobe',
    label: 'Guarda-Roupa 4 Portas',
    category: 'Marcenaria',
    icon: '🚪',
    template: {
      label: 'Guarda-Roupa Planejado',
      type: 'joinery',
      kind: 'wardrobe',
      w: 2.20,
      h: 2.45,
      d: 0.56,
      doors: 4,
      rotY: 0
    }
  },
  {
    id: 'cat-tvpanel',
    label: 'Painel TV Ripado + LED',
    category: 'Marcenaria',
    icon: '📺',
    template: {
      label: 'Painel TV + Rack LED',
      type: 'joinery',
      kind: 'tv-panel',
      w: 2.15,
      h: 2.25,
      rotY: 0
    }
  },
  {
    id: 'cat-desk',
    label: 'Escrivaninha Home Office',
    category: 'Marcenaria',
    icon: '💻',
    template: {
      label: 'Escrivaninha',
      type: 'joinery',
      kind: 'desk',
      w: 1.50,
      d: 0.52,
      rotY: 0
    }
  },
  {
    id: 'cat-plant-lg',
    label: 'Planta Grande (Ficus)',
    category: 'Decor',
    icon: '🌿',
    template: {
      label: 'Planta Grande',
      type: 'gltf',
      model: 'potted_plant_04',
      targetH: 1.25,
      rotY: 0
    }
  },
  {
    id: 'cat-plant-md',
    label: 'Planta Média',
    category: 'Decor',
    icon: '🪴',
    template: {
      label: 'Planta Média',
      type: 'gltf',
      model: 'potted_plant_02',
      targetH: 0.95,
      rotY: 0
    }
  },
  {
    id: 'cat-lamp',
    label: 'Luminária de Mesa',
    category: 'Decor',
    icon: '💡',
    template: {
      label: 'Luminária de Mesa',
      type: 'gltf',
      model: 'desk_lamp_arm_01',
      targetH: 0.45,
      rotY: 0
    }
  },
  {
    id: 'cat-books',
    label: 'Livros Decorativos',
    category: 'Decor',
    icon: '📚',
    template: {
      label: 'Livros Decorativos',
      type: 'gltf',
      model: 'book_encyclopedia_set_01',
      targetH: 0.24,
      rotY: 0
    }
  },
  {
    id: 'cat-vase',
    label: 'Vaso Cerâmico',
    category: 'Decor',
    icon: '🏺',
    template: {
      label: 'Vaso Cerâmico',
      type: 'gltf',
      model: 'ceramic_vase_01',
      targetH: 0.26,
      rotY: 0,
      color: '#f2ede4',
      materialKind: 'ceramic'
    }
  }
];
