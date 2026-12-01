export const PALETTES = {
  'classico-freijo': {
    id: 'classico-freijo',
    name: 'Clássico Freijó & Fendi',
    desc: 'Madeira freijó mel, laca fendi, paredes greige e detalhes oliva + rosê',
    swatches: ['#b06d38', '#bcb1a3', '#e0d7ca', '#4f5d43', '#c28a82'],
    colors: {
      floorWood: 0xd8bc98,
      woodJoinery: 0xb06d38,
      wall: 0xe0d7ca,
      marble: 0xf2ece3,
      ceiling: 0xf9f6f0,
      trim: 0xf7f3ec,
      fendi: 0xbcb1a3,
      gap: 0x5b4f43,
      boucle: 0xf3ede3,
      taupe: 0x968777,
      accent1: 0x4f5d43, // Verde oliva profundo
      accent2: 0xc28a82, // Veludo rosê queimado
      accent3: 0xb87644, // Caramelo quente
      rug: 0xd9cfc1,
      metal: 0xd4ae62    // Latão escovado
    }
  },
  'escandinavo-claro': {
    id: 'escandinavo-claro',
    name: 'Escandinavo Luminoso',
    desc: 'Carvalho claro, off-white acetinado, linho cru e detalhes azul petróleo',
    swatches: ['#d2b48c', '#edeae4', '#f2efe9', '#4a6b78', '#c8a986'],
    colors: {
      floorWood: 0xe4d2b8,
      woodJoinery: 0xc9a374,
      wall: 0xf0ede6,
      marble: 0xf6f4f0,
      ceiling: 0xffffff,
      trim: 0xfaf9f6,
      fendi: 0xe3dfd7,
      gap: 0x8a837a,
      boucle: 0xf7f5f0,
      taupe: 0xb0a79b,
      accent1: 0x4a6b78,
      accent2: 0xc9a88a,
      accent3: 0x7b8f7e,
      rug: 0xe6e1d8,
      metal: 0xc8c3b8
    }
  },
  'moderno-nogueira': {
    id: 'moderno-nogueira',
    name: 'Moderno Nogueira & Grafite',
    desc: 'Madeira nogueira profunda, marcenaria chumbo suave, mármore claro e latão',
    swatches: ['#6e472b', '#56595e', '#d6d2cb', '#b88a44', '#8c5339'],
    colors: {
      floorWood: 0xb89674,
      woodJoinery: 0x6e472b,
      wall: 0xd8d4cd,
      marble: 0xeceae6,
      ceiling: 0xf5f4f0,
      trim: 0xf0eee9,
      fendi: 0x5c6066,
      gap: 0x2c2e32,
      boucle: 0xeae5dc,
      taupe: 0x6f6962,
      accent1: 0x3b4d47,
      accent2: 0x9c5a44,
      accent3: 0xb88a44,
      rug: 0xc4beb4,
      metal: 0xd4ae62
    }
  },
  'organico-terracota': {
    id: 'organico-terracota',
    name: 'Orgânico Areia & Terracota',
    desc: 'Tons terrosos acolhedores, travertino, madeira natural e linho quente',
    swatches: ['#b88352', '#d2c3b0', '#e8dfd3', '#b35c44', '#6d7556'],
    colors: {
      floorWood: 0xd6bfa2,
      woodJoinery: 0xb88352,
      wall: 0xe7ddd0,
      marble: 0xede3d5,
      ceiling: 0xfaf5ed,
      trim: 0xf5eee4,
      fendi: 0xcfbfab,
      gap: 0x6e5d4c,
      boucle: 0xf4ece0,
      taupe: 0x9c8873,
      accent1: 0xb35c44,
      accent2: 0x6d7556,
      accent3: 0xc78950,
      rug: 0xdccdb9,
      metal: 0xc69d5c
    }
  }
};

export const LIGHTING_PRESETS = {
  morning: {
    id: 'morning',
    label: '☀️ Manhã',
    hdr: 'https://dl.polyhaven.org/file/ph-assets/HDRIs/hdr/1k/kloofendal_48d_partly_cloudy_puresky_1k.hdr',
    bgColor: 0xe8e4dc,
    fogColor: 0xe8e4dc,
    envIntensity: 0.68,
    exposure: 1.06,
    hemiSky: 0xfffdf8,
    hemiGround: 0xd8cfc2,
    hemiIntensity: 0.55,
    sunColor: 0xfff5e4,
    sunIntensity: 1.75,
    sunPos: [12, 14, 7],
    pointIntensity: 0.55,
    windowLightColor: 0xfff8ef,
    windowLightIntensity: 3.4,
    ledLightIntensity: 2.2,
    ledEmissiveIntensity: 1.35,
    bloomStrength: 0.16,
    bloomThreshold: 1.05
  },
  sunset: {
    id: 'sunset',
    label: '🌅 Tarde',
    hdr: 'https://dl.polyhaven.org/file/ph-assets/HDRIs/hdr/1k/kiara_1_dawn_1k.hdr',
    bgColor: 0xdfd0be,
    fogColor: 0xdfd0be,
    envIntensity: 0.52,
    exposure: 1.02,
    hemiSky: 0xffd7b0,
    hemiGround: 0x8f745e,
    hemiIntensity: 0.42,
    sunColor: 0xffab66,
    sunIntensity: 2.15,
    sunPos: [14, 5.5, 4],
    pointIntensity: 1.15,
    windowLightColor: 0xffbe80,
    windowLightIntensity: 4.2,
    ledLightIntensity: 4.5,
    ledEmissiveIntensity: 2.2,
    bloomStrength: 0.28,
    bloomThreshold: 0.92
  },
  night: {
    id: 'night',
    label: '🌙 Noite LED',
    hdr: 'https://dl.polyhaven.org/file/ph-assets/HDRIs/hdr/1k/dikhololo_night_1k.hdr',
    bgColor: 0x161b26,
    fogColor: 0x161b26,
    envIntensity: 0.22,
    exposure: 1.08,
    hemiSky: 0x3b4d70,
    hemiGround: 0x2a2118,
    hemiIntensity: 0.25,
    sunColor: 0x6b88c9,
    sunIntensity: 0.35,
    sunPos: [10, 12, 6],
    pointIntensity: 1.85,
    windowLightColor: 0x456099,
    windowLightIntensity: 1.1,
    ledLightIntensity: 5.2,
    ledEmissiveIntensity: 2.2,
    bloomStrength: 0.26,
    bloomThreshold: 0.96
  }
};

export const FURNITURE_SWATCHES = [
  { name: 'Creme Linho', hex: '#f4eee4' },
  { name: 'Freijó Mel', hex: '#b06d38' },
  { name: 'Laca Fendi', hex: '#bcb1a3' },
  { name: 'Verde Oliva', hex: '#4f5d43' },
  { name: 'Veludo Rosê', hex: '#c28a82' },
  { name: 'Caramelo', hex: '#b87644' },
  { name: 'Nogueira', hex: '#6e472b' },
  { name: 'Grafite', hex: '#4a4e54' },
  { name: 'Off-White', hex: '#f7f3ec' }
];
