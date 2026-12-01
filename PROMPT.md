# Prompt Pronto — Crie a Maquete 3D Interativa do Seu Apartamento

Copie o prompt abaixo, preencha os campos entre `[colchetes]` e envie para a sua IA (Antigravity, Gemini, Claude, ChatGPT ou Cursor) **junto com a imagem da planta baixa** do seu imóvel e **2 a 4 fotos de inspiração** (Pinterest/referências de cores e marcenaria).

---

## Prompt Principal (Do Zero ao 3D Interativo)

```text
Quero que você atue como um Designer de Interiores sênior + Engenheiro Three.js.
Vou te enviar a planta baixa do meu apartamento (e algumas fotos de inspiração).
Ignore os móveis desenhados na planta original — considere apenas as paredes, medidas, portas, janelas, sacada e pontos hidráulicos.

### Meu Projeto
- Metragem total: [ex.: 53 m²]
- Cômodos e o que eu preciso em cada um:
  - Sala de Estar / Jantar: [ex.: sofá retrátil 2,20m, painel de TV com ripado e LED, mesa de 6 lugares]
  - Cozinha / Área de Serviço: [ex.: passa-prato integrado com a sala, geladeira, cooktop, pia]
  - Quarto Principal: [ex.: cama de casal, guarda-roupa em ponte ao redor da cama, painel de TV + penteadeira com espelho LED]
  - Segundo Quarto / Home Office: [ex.: escrivaninha próxima à janela, guarda-roupa planejado, cama de solteiro adaptável para futuro quarto de bebê]
  - Banheiro: [ex.: gabinete suspenso, espelho, box de vidro]
- Estilo e paleta de cores: [ex.: clássico atemporal com personalidade — madeira freijó mel quente, laca fendi/taupe, paredes greige suaves com boiseries off-white, detalhes em verde oliva e veludo rosê, iluminação LED quente 2700K]

### Regras Obrigatórias de Arquitetura & Ergonomia
1. Converta a planta para escala real em metros `(x, z)` e faça primeiro um diagnóstico rápido das medidas e circulações.
2. Nunca bloqueie o giro de portas com armários ou camas. Garanta passagens livres confortáveis (mínimo 80 cm em corredores principais e 50–60 cm ao redor da cama).
3. Se algum móvel desejado apertar a circulação, proponha uma solução técnica inteligente (ex.: banco estofado/canto alemão, portas de correr ou armário em ponte).

### Entrega Técnica (Arquivo Único `index.html`)
Crie uma maquete 3D interativa em um **único arquivo `index.html`** (sem precisar instalar Node ou build) usando **Three.js 0.160.0 via importmap CDN** com:
1. **Visual realista:** `ACESFilmicToneMapping`, `PCFSoftShadowMap`, `RoomEnvironment` (PMREM), pós-processamento `SSAOPass` (com botão para ligar/desligar) e iluminação arquitetônica (`DirectionalLight` + `PointLight` quentes + `RectAreaLight` nos vãos de janela e perfis de LED).
2. **Texturas PBR gratuitas do Poly Haven** (`normalMap` + `roughnessMap` com `crossOrigin='anonymous'` + `color` exato da minha paleta): ex. `herringbone_parquet`, `ash_veneer`, `beige_wall_001`, `marble_01`.
3. **Móveis 3D reais GLTF 1K do Poly Haven** (`GLTFLoader` com cache e uma função `placeModel` que faça auto-orientação e ajuste proporcional pelo `Box3` usando `fit: [largura, altura, profundidade]` para nenhum móvel atravessar paredes ou ficar fora de escala).
4. **Marcenaria sob medida** com `RoundedBoxGeometry` (frisos entre portas, ripados, nichos, puxadores metálicos, boiseries em relevo e fitas de LED).
5. **Controles fáceis e intuitivos:**
   - Barra inferior com: **3D Livre** (`OrbitControls`), **Planta Baixa** (vista de cima), **Passeio (1ª Pessoa)** (arrastar mouse para olhar + WASD/setas + D-pad clicável na tela), **Sombras Realistas (SSAO)** e **Teto: Visível em 1ªP / Oculto**.
   - Menu à direita **"Entrar no Cômodo"** com teletransporte direto para dentro de cada ambiente na altura dos olhos (`y = 1.65m`), já olhando para o ponto focal do cômodo.
   - Tela de carregamento mostrando o progresso dos modelos 3D e desaparecendo ao concluir.
```

---

## Prompt de Refinamento (Para Iterar Depois da v1)

Use este prompt depois de abrir o 3D no navegador para ajustar detalhes sem quebrar o que já ficou bom:

```text
Abri a maquete 3D e quero fazer os seguintes ajustes mantendo a estrutura e os controles atuais:
1. [ex.: Inverter a mesa de jantar para a parede oposta e adicionar um passa-prato entre a cozinha e a sala]
2. [ex.: Aumentar o contraste das cores — deixar a madeira em freijó mais quente e as paredes em greige suave para destacar as boiseries brancas]
3. [ex.: Ajustar a posição do guarda-roupa do segundo quarto para não atrapalhar a abertura da porta]
4. [ex.: Adicionar mais pontos de personalidade nas almofadas e cadeira da penteadeira]

Recalcule as coordenadas em metros para garantir que nenhum móvel atravesse paredes ou bloqueie passagens, atualize o `index.html` e me explique o que mudou.
```
