---
name: apartamento-3d-interativo
description: >-
  Cria maquetes 3D interativas e realistas de apartamentos ou casas em um único
  arquivo HTML usando Three.js, texturas PBR e modelos GLTF do Poly Haven, a partir
  de uma planta baixa (imagem ou medidas) e fotos de inspiração. Use quando o usuário
  quiser planejar móveis, testar circulação, visualizar marcenaria sob medida ou
  passear em 1ª pessoa pelo imóvel sem instalar softwares 3D.
---

# Apartamento 3D Interativo (Designer de Interiores + Three.js)

Esta skill transforma o agente em um **Designer de Interiores técnico** capaz de analisar plantas baixas reais, respeitar ergonomia e circulação e gerar uma **maquete 3D interativa em um único arquivo HTML** (zero build, abre direto no navegador ou no GitHub Pages).

## Quando usar

- O usuário envia a **planta baixa** (imagem, PDF ou medidas) de um apartamento, casa ou cômodo.
- O usuário quer testar posições de móveis, marcenaria sob medida, paleta de cores e iluminação em 3D.
- O usuário quer **andar dentro do imóvel em 1ª pessoa**, alternar para **planta baixa** e **3D livre**, sem instalar SketchUp, Blender ou Promob.

## Fluxo de Trabalho (Passo a Passo)

### 1. Diagnóstico da Planta e Ergonomia (Antes do Código)

1. Leia a planta baixa e converta todas as dimensões para **metros** em um plano cartesiano `(x, z)` com origem `(0, 0)` no canto superior esquerdo (parede de fundo):
   - `x`: esquerda → direita
   - `z`: fundo → frente
   - `y`: altura (`0` = piso, pé-direito padrão `2.65`–`2.70 m`)
2. Liste as dimensões reais de cada cômodo e identifique:
   - Vãos de **portas** (e sentido de abertura — **nunca** bloquear batente ou giro de porta com armário/cama).
   - **Janelas, sacadas e pontos hidráulicos/elétricos** (pia, vaso, box, chuveiro, área de serviço).
3. Aplique as regras mínimas de ergonomia antes de posicionar qualquer móvel:
   - **Passagem principal / corredor:** mínimo `0,80 m` (ideal `0,90 m`).
   - **Lateral de cama:** mínimo `0,50 m` (ou `0,60 m` quando houver abertura de porta de armário).
   - **Recuo de cadeira em mesa de jantar:** `0,60–0,65 m` atrás da cadeira; se a sala for estreita (`<= 2,60 m`), use **banco estofado/canto alemão** encostado na parede para liberar circulação.
   - **Guarda-roupa / marcenaria:** profundidade padrão `0,52–0,60 m`; painéis de TV/cômodas suspensas `0,32–0,40 m`.
   - **Giro de portas:** sempre deixar pelo menos `0,80 × 0,80 m` livres no vão.
4. Extraia a **paleta de materiais e cores** das fotos de inspiração do usuário (ou proponha uma paleta atemporal equilibrada: madeira quente + laca neutra fendi/off-white + parede suave contrastando com boiseries + 1 ou 2 tons de personalidade em almofadas/estofados + LED 2700K).

### 2. Geração da Maquete 3D em Arquivo Único (`index.html`)

Consulte o guia técnico completo em [references/threejs-template.md](./references/threejs-template.md) para copiar a arquitetura base e os IDs validados do Poly Haven.

Garanta que o HTML gerado contenha todos os blocos abaixo:

1. **Setup Three.js (`0.160.0` via `importmap`):**
   - `WebGLRenderer` com `ACESFilmicToneMapping`, `PCFSoftShadowMap` e `RoomEnvironment` (PMREM).
   - `EffectComposer` + `RenderPass` + `SSAOPass` (sombras de contato reais) + `OutputPass`, com botão para ligar/desligar o SSAO.
2. **Iluminação Arquitetônica:**
   - `HemisphereLight` + `DirectionalLight` (sol entrando pela sacada/janela principal com shadow map `2048x2048`).
   - `PointLight` quentes (`0xffdfba`) nos ambientes e `RectAreaLight` nos painéis de LED e vãos de janela.
3. **Materiais PBR e Paleta:**
   - Texturas de relevo (`normalMap` + `roughnessMap`) via Poly Haven com `crossOrigin = 'anonymous'` combinadas com `color` exato da paleta do projeto (evita texturas escuras demais e preserva o relevo real).
   - Contraste real entre parede (ex: *greige* suave), boiseries/rodapés (off-white), madeira (freijó/carvalho) e marcenaria (laca fendi/areia com frisos escuros entre portas).
4. **Arquitetura + Marcenaria Sob Medida:**
   - Pisos separados por ambiente (madeira nas áreas secas, mármore/porcelanato nas áreas molhadas).
   - Função `wall(x1, z1, x2, z2, h)` que já gera parede + rodapé automático.
   - Marcenaria personalizada usando `RoundedBoxGeometry` (`rbox`) com chanfros suaves, ripados, nichos, frisos entre portas, puxadores metálicos e fitas de LED (`MeshBasicMaterial` quente).
   - Grupo `ceilingGroup` separado (oculto no modo 3D Livre/Planta Baixa e visível no modo 1ª Pessoa, com botão de alternância).
5. **Móveis 3D Reais (Poly Haven GLTF 1K):**
   - Carregue móveis reais via `GLTFLoader` com cache (`modelCache`) e a função `placeModel(name, { x, y, z, fit, rotY, recolorHex, roughness })` que faz **auto-orientação e ajuste proporcional pelo `Box3`** para que nenhum móvel passe da medida real ou atravesse paredes.
   - Envolva cada carregamento em `try/catch` e atualize uma barra de progresso (`#loader-bar`) até concluir.
6. **Navegação & HUD Amigável:**
   - **3 modos de câmera:** `3D Livre` (`OrbitControls`), `Planta Baixa` (topo), `Passeio (1ª Pessoa)` (`WASD`/setas + arrastar mouse para olhar + D-pad clicável na tela).
   - **Painel "Entrar no Cômodo"** à direita com botões de teletransporte já posicionados na altura dos olhos (`y = 1.65 m`) e olhando para o ponto focal de cada cômodo.

### 3. Iteração com o Usuário

Sempre que o usuário pedir ajustes (ex.: "troque a parede da mesa", "quero passa-prato", "está claro demais", "falta passagem entre a cama e o armário"):
- Recalcule as coordenadas `(x, z)` e verifique colisões/vãos antes de editar.
- Atualize o mesmo arquivo HTML preservando o estilo e a estrutura limpa.
- Se o usuário mandar novas fotos de inspiração, extraia as cores exatas (madeira, laca, parede, tecidos, metais) e aplique tanto nos materiais de marcenaria quanto no parâmetro `recolorHex` dos modelos GLTF.

### 4. Validação Obrigatória

Antes de entregar a maquete ao usuário:
1. Inicie um servidor HTTP local (ex.: `python -m http.server 8765`) — **evite abrir via `file://`** quando testar carregamento de módulos ES/texturas CORS.
2. Verifique visualmente (ou abra no navegador) se:
   - O overlay de carregamento conclui e desaparece;
   - Nenhum móvel está atravessando paredes ou bloqueando portas;
   - Todos os botões de teletransporte posicionam a câmera dentro do cômodo correto, sem colidir com paredes ou armários;
   - O contraste entre piso, parede, marcenaria e móveis corresponde às referências do usuário.
