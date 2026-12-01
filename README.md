# Estúdio 3D de Interiores com IA (Three.js + HDRI + Planta → 3D)

Transforme **qualquer planta baixa** em uma **maquete 3D fotorrealista e interativa** direto no navegador — sem instalar SketchUp, Blender ou Promob!

O aplicativo já abre com o **Apê 205 (53,36 m²)** pronto como projeto demonstração e inclui um **Estúdio completo** para você subir a foto da sua própria planta, gerar o 3D com IA (ou traçar no Editor 2D), trocar cores/paletas em tempo real, mover móveis clicando no 3D e baixar fotos HD.

### **[Abrir Estúdio 3D Online (GitHub Pages)](https://stheecamile.github.io/apartamento-3d-interativo/)**

![Preview do Estúdio 3D de Interiores](./assets/preview-3d.png)

---

## Principais Recursos

### 1. Visual Fotorrealista no Navegador
- **Iluminação Real por HDRI (Poly Haven):** alterne em 1 clique entre **☀️ Manhã**, **🌅 Fim de Tarde (Golden Hour)** e **🌙 Noite com LEDs Acesos**.
- **Espelhos com Reflexo Real (`Reflector`):** os espelhos do hall, penteadeira e banheiro refletem o ambiente, a cama e os móveis em tempo real.
- **Ultra Realismo (`GTAOPass` + `UnrealBloomPass`):** sombras de contato suaves nos rodapés/cantos + brilho real nos perfis de LED 2700K.
- **Materiais Físicos (`MeshPhysicalMaterial`):** laca com `clearcoat`, tecidos/veludo com `sheen`, vidros com `transmission`/`ior`, cortinas com malha ondulada e texturas PBR reais (`normalMap` + `roughnessMap`).
- **Móveis 3D Reais (Poly Haven GLTF 1K):** carregados em paralelo com auto-escala proporcional (`Box3`) e recolorização física.
- **📸 Foto HD:** baixe um PNG limpo de qualquer ângulo e iluminação com 1 clique.

### 2. Estúdio "Planta → 3D Automático" (Suba a SUA Planta!)
Clique em **`✨ Nova Planta (IA / 2D)`** no topo da tela e escolha como montar o seu imóvel:
1. **✨ Leitura Automática por IA (Gemini Vision):** envie a foto da sua planta baixa, descreva os móveis/estilo desejados, informe sua chave gratuita do [Google AI Studio](https://aistudio.google.com/apikey) *(salva apenas no seu navegador)* e a IA gera o 3D completo com ergonomia.
2. **✏️ Editor 2D sobre a Planta (sem precisar de chave de API!):** suba a foto da planta como fundo translúcido, calibre a escala em 2 cliques (`📏 Calibrar Escala`), desenhe paredes, pisos (madeira/mármore), portas e janelas e clique em **`🚀 Gerar Maquete 3D`**.
3. **📋 Importar / Exportar JSON:** copie o prompt pronto no modal, gere o JSON em qualquer IA (Antigravity, Gemini, ChatGPT ou Claude) e cole na aba **Importar JSON** para renderizar no Estúdio na hora!

### 3. Edição Interativa Direto no 3D
- **✏️ Editar Móveis:** clique em qualquer móvel no 3D para **arrastar pelo piso, girar 45°, redimensionar, trocar a cor** ou remover.
- **🛋️ Catálogo & Paleta:** troque toda a paleta do apartamento em tempo real (*Clássico Freijó & Fendi*, *Escandinavo Luminoso*, *Moderno Nogueira & Grafite*, *Orgânico Areia & Terracota*) e insira novos móveis 3D (sofá, poltrona, mesas, camas, guarda-roupa, painel ripado, plantas, luminárias) com 1 clique.
- **3 Modos de Câmera + Teletransporte:** **3D Livre**, **Planta Baixa** e **Passeio em 1ª Pessoa** (`W A S D`, setas ou D-pad na tela) com botões de teletransporte direto para dentro de cada cômodo.

---

## Como rodar localmente (Zero Build!)

```bash
git clone https://github.com/stheeCamile/apartamento-3d-interativo.git
cd apartamento-3d-interativo
python -m http.server 8766
```

Abra **`http://localhost:8766/`** no navegador.

---

## Como replicar usando a Agent Skill (`apartamento-3d-interativo`)

Este repositório inclui uma **Skill estruturada** em [`.agents/skills/apartamento-3d-interativo/SKILL.md`](./.agents/skills/apartamento-3d-interativo/SKILL.md) (e referência técnica em [`references/threejs-template.md`](./.agents/skills/apartamento-3d-interativo/references/threejs-template.md)) para que qualquer agente de IA compatível replique o projeto ou gere o JSON pronto da sua planta.

- **No Antigravity:** basta clonar e abrir esta pasta como workspace (a pasta `.agents/skills/` é detectada automaticamente) — ou copiar `.agents/skills/apartamento-3d-interativo/` para `~/.gemini/config/skills/`.
- **No Claude Code / Cursor:** copie `.agents/skills/apartamento-3d-interativo/` para `.claude/skills/` ou `.cursor/skills/`.

Depois anexe sua planta baixa e peça:
> *"Use a skill `apartamento-3d-interativo` para analisar esta planta e gerar o JSON 3D completo do meu apartamento."*

---

## Prompt Pronto (Copie e Cole na sua IA)

Quer gerar o 3D do seu apartamento **de graça no Gemini, ChatGPT, Claude ou Antigravity** e abrir aqui no Estúdio em 10 segundos? Copie o prompt abaixo, envie junto com a foto da sua planta baixa e cole o resultado em **`✨ Nova Planta (IA / 2D)` → `📋 3. Importar JSON`**!

*(Veja também o prompt completo para gerar um código HTML independente em [`PROMPT.md`](./PROMPT.md)).*

```text
Você é um Arquiteto e Designer de Interiores especialista em converter imagens de plantas baixas em JSON 3D estruturado com precisão métrica e ergonomia real.

Analise a imagem da planta baixa anexada (ignore os móveis desenhados originalmente — considere apenas paredes, medidas, portas, janelas e pontos hidráulicos).

### Minhas Preferências
- Nome do projeto: [ex.: Meu Apê 60m²]
- Paleta (escolha 1): "classico-freijo" | "escandinavo-claro" | "moderno-nogueira" | "organico-terracota"
- O que preciso nos cômodos: [ex.: sofá retrátil, painel de TV com LED, mesa de 6 lugares, cama de casal, guarda-roupa planejado, escrivaninha home office]

### Regras de Geometria & Ergonomia
1. Coordenadas em METROS com origem (0,0) no canto superior esquerdo (X para direita, Z para baixo).
2. Feche todos os cantos das paredes corretamente e deixe vãos livres para portas (~0.80m) e janelas.
3. Nunca bloqueie portas com móveis. Garanta passagens mínimas de 80cm em corredores e 55cm ao redor de camas.
4. Modelos GLTF permitidos ("type": "gltf"): "sofa_03", "modern_arm_chair_01", "throw_pillows_01", "coffee_table_round_01", "ceramic_vase_01", "dining_table", "dining_chair_02", "ClassicConsole_01", "vintage_day_bed", "potted_plant_04", "potted_plant_02", "desk_lamp_arm_01", "book_encyclopedia_set_01".
5. Marcenaria sob medida permitida ("type": "joinery"): "tv-panel", "wardrobe", "desk", "master-bed", "kitchen-counter", "passa-prato", "dining-bench".
6. Retorne APENAS o JSON válido no formato:
{
  "meta": { "name": "...", "areaM2": 55, "wallHeight": 2.68, "wallThickness": 0.14, "paletteId": "classico-freijo", "lightingMode": "morning" },
  "rooms": [{ "id": "sala", "name": "Sala", "x": 0, "z": 0, "w": 5.5, "d": 3.2, "floor": "wood" }],
  "walls": [{ "id": "w1", "x1": 0, "z1": 0, "x2": 5.5, "z2": 0, "h": 2.68 }],
  "doors": [{ "x": 0.4, "z": 1.2, "rotY": 1.57, "w": 0.8, "h": 2.12 }],
  "windows": [{ "x": 5.5, "z": 1.6, "w": 1.6, "h": 1.4, "y": 1.0, "rotY": 1.57, "isBalcony": false }],
  "curtains": [{ "x": 5.38, "z": 1.6, "w": 1.65, "h": 2.52, "rotY": 1.57 }],
  "mirrors": [{ "id": "m1", "x": 2.5, "y": 1.45, "z": 0.1, "w": 0.8, "h": 1.0, "rotY": 0, "frame": "brass", "led": true }],
  "rugs": [{ "x": 3.5, "z": 1.6, "w": 2.4, "d": 1.7 }],
  "items": [
    { "id": "sofa-1", "label": "Sofá", "type": "gltf", "model": "sofa_03", "x": 3.5, "y": 0, "z": 0.65, "fit": [2.2, 0.9, 1.0], "rotY": 0, "color": "#f4eee4", "materialKind": "fabric" }
  ],
  "teleports": [{ "id": "sala", "label": "Sala", "x": 1.4, "z": 1.6, "yaw": -1.57 }]
}
```

---

## Estrutura do Projeto

```text
apartamento-3d-interativo/
├── index.html                           # Interface do Estúdio 3D + Modal Planta→3D
├── styles.css                           # Design glassmorphism arquitetônico
├── src/
│   ├── main.js                          # Orquestração da UI, Catálogo, Inspetor e Modal
│   ├── data/
│   │   ├── ap205Preset.js               # Projeto demonstração completo (Apê 205 — 53,36 m²)
│   │   ├── palettes.js                  # 4 paletas de materiais + 3 climas HDRI (Manhã/Tarde/Noite)
│   │   └── catalog.js                   # Catálogo de móveis GLTF 1K + marcenaria sob medida
│   ├── engine/
│   │   ├── materials.js                 # Materiais físicos PBR (clearcoat, sheen, transmission)
│   │   └── scene3d.js                   # Motor 3D paramétrico (HDRI, Reflector, GTAO, Bloom, TransformControls)
│   └── studio/
│       ├── aiVision.js                  # Integração Gemini Vision (gemini-3.8-flash + auto-descoberta) + normalizador de geometria
│       └── floorplan2d.js               # Editor 2D interativo sobre imagem da planta + calibração de escala
├── assets/
│   └── preview-3d.png                   # Preview real do Estúdio 3D
├── PROMPT.md                            # Prompts prontos (JSON para Estúdio + Projeto do zero + Refinamento)
└── .agents/skills/apartamento-3d-interativo/
    ├── SKILL.md                         # Agent Skill pronta para replicar
    └── references/threejs-template.md   # Guia técnico Three.js + Poly Haven + Ergonomia
```

---

## Tecnologias & Créditos

- [Three.js](https://threejs.org/) (`v0.160.0`) — `RGBELoader`, `Reflector`, `GTAOPass`, `UnrealBloomPass`, `TransformControls`, `OrbitControls`, `GLTFLoader`, `RoundedBoxGeometry`, `RectAreaLight`.
- [Poly Haven](https://polyhaven.com/) — HDRIs 1K, texturas PBR e modelos 3D GLTF 1K gratuitos sob licença CC0.
- [Google Gemini API](https://aistudio.google.com/) — leitura opcional de plantas baixas com visão computacional direto do navegador.
