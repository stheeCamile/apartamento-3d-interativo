# Prompts Prontos — Estúdio 3D de Interiores com IA

Aqui estão os **3 prompts** para criar ou evoluir a maquete 3D do seu apartamento com qualquer IA (Antigravity, Gemini, Claude, ChatGPT ou Cursor).

---

## Prompt 1 — Gerar JSON para Abrir Direto no Estúdio 3D (Mais Rápido!)

Envie este prompt **junto com a foto da sua planta baixa** e depois cole o JSON retornado em:
**https://stheecamile.github.io/apartamento-3d-interativo/** → **`✨ Nova Planta (IA / 2D)`** → **`📋 3. Importar JSON`**.

```text
Você é um Arquiteto e Designer de Interiores especialista em converter imagens de plantas baixas em JSON 3D estruturado com precisão métrica e ergonomia real.

Analise a imagem da planta baixa anexada (ignore os móveis desenhados originalmente — considere apenas paredes, medidas, portas, janelas e pontos hidráulicos).

### Minhas Preferências
- Nome do projeto: [ex.: Meu Apê 60m²]
- Paleta (escolha 1): "classico-freijo" | "escandinavo-claro" | "moderno-nogueira" | "organico-terracota"
- O que preciso nos cômodos: [ex.: sofá retrátil 2,20m, painel de TV com ripado e LED, mesa de 6 lugares, cama de casal, guarda-roupa planejado, escrivaninha home office]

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

## Prompt 2 — Criar o Código 3D Fotorrealista Completo do Zero

Use este prompt se quiser que a IA escreva o projeto 3D inteiro do zero na sua máquina:

```text
Quero que você atue como um Designer de Interiores sênior + Engenheiro Three.js.
Vou te enviar a planta baixa do meu apartamento e algumas fotos de inspiração.
Ignore os móveis desenhados na planta original — considere apenas as paredes, medidas, portas, janelas, sacada e pontos hidráulicos.

### Meu Projeto
- Metragem total: [ex.: 53 m²]
- Cômodos e desejos:
  - Sala / Jantar: [ex.: sofá retrátil 2,20m, painel de TV ripado com LED, mesa de 6 lugares]
  - Cozinha / Serviço: [ex.: passa-prato, geladeira, cooktop, pia, armários superiores com LED]
  - Quarto Principal: [ex.: cama de casal, guarda-roupa em ponte, painel de TV + penteadeira com espelho real]
  - Segundo Quarto / Home Office: [ex.: escrivaninha na janela, guarda-roupa planejado, daybed]
  - Banheiro: [ex.: gabinete suspenso, espelho com LED, box de vidro]
- Estilo e paleta: [ex.: madeira freijó mel, laca fendi, paredes greige com boiseries off-white, verde oliva e veludo rosê]

### Entrega Técnica (Three.js 0.160.0 via importmap CDN — Zero Build)
1. Fotorrealismo: iluminação HDRI via RGBELoader (3 climas: Manhã, Fim de Tarde e Noite com LEDs), espelhos com reflexo real (Reflector), pós-processamento GTAOPass + UnrealBloomPass suave + ACESFilmicToneMapping, e materiais físicos MeshPhysicalMaterial (clearcoat em laca/mármore, sheen em tecidos/veludo, transmission em vidros).
2. Texturas PBR gratuitas do Poly Haven (normalMap + roughnessMap) e móveis GLTF 1K carregados em paralelo com função placeModel que faz auto-orientação e ajuste proporcional pelo Box3.
3. Marcenaria sob medida com RoundedBoxGeometry, cortinas onduladas translúcidas, boiseries em relevo e perfis de LED.
4. Controles: 3D Livre, Planta Baixa, Passeio em 1ª Pessoa (WASD + arrastar mouse + D-pad), menu lateral "Entrar no Cômodo", modo editar móveis (Raycaster + TransformControls) e botão Capturar Foto HD (PNG).
```

---

## Prompt 3 — Refinar Cores, Layout ou Móveis (Iteração)

```text
Abri a maquete 3D e quero ajustar os seguintes detalhes mantendo o realismo e os controles:
1. [ex.: Trocar a posição da mesa de jantar e criar um passa-prato entre a cozinha e a sala]
2. [ex.: Deixar a madeira em freijó mais aquecido e as paredes em greige para destacar as boiseries]
3. [ex.: Ajustar o guarda-roupa do segundo quarto para liberar 100% do giro da porta]

Recalcule as coordenadas em metros garantindo zero colisões e atualize o projeto.
```
