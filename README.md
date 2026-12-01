# Apartamento 3D Interativo (Three.js + Poly Haven PBR)

Maquete 3D interativa e realista de um apartamento de **53,36 m²** feita em **um único arquivo HTML** — sem precisar instalar SketchUp, Promob, Blender ou qualquer software pesado.

Além do projeto pronto para navegar no navegador, este repositório inclui uma **Agent Skill reutilizável** e um **Prompt pronto** para qualquer pessoa replicar o mesmo código e montar o 3D do seu próprio apartamento com IA!

### **[Abrir Maquete 3D Interativa Online (GitHub Pages)](https://stheecamile.github.io/apartamento-3d-interativo/)**

![Preview da Maquete 3D Interativa](./assets/preview-3d.png)

---

## O que tem nesta Maquete 3D

- **Escala real em metros (`53,36 m²`):** planta estruturada com pisos distintos por ambiente, paredes com rodapé automático, boiseries em relevo, portas, cortinas, sacada e passa-prato.
- **3 modos de navegação:**
  - **3D Livre:** arraste para girar e use o scroll para dar zoom.
  - **Planta Baixa:** vista superior completa para avaliar ergonomia e circulação.
  - **Passeio (1ª Pessoa):** caminhe pelo apartamento na altura dos olhos (`1,65 m`) com `W A S D`, setas do teclado ou D-pad clicável, arrastando o mouse para olhar ao redor.
- **Teletransporte por cômodo:** menu lateral **"Entrar no Cômodo"** para ir direto para *Sacada → Cozinha*, *Entrada → Sacada*, *Cozinha → Passa-prato*, *Quarto Casal*, *Quarto Solteiro / Office* e *Banheiro*.
- **Visual arquitetônico realista:**
  - Iluminação PBR com `RoomEnvironment` (PMREM), luz solar direcional com sombras suaves (`PCFSoftShadowMap`), luzes quentes internas e `RectAreaLight` nos painéis de LED e vãos de janela.
  - Pós-processamento **SSAO** (sombras de contato reais nos cantos e móveis) com botão para ativar/desativar.
  - **Texturas PBR reais** (`normalMap` + `roughnessMap`) e **móveis 3D reais em GLTF 1K** carregados direto do [Poly Haven](https://polyhaven.com/) (licença CC0) com auto-ajuste de escala e recolorização para a paleta do projeto.
  - **Marcenaria sob medida** com bordas chanfradas (`RoundedBoxGeometry`), ripados, frisos entre portas, nichos, espelhos com LED e perfil de LED em L no teto.

---

## Como rodar localmente

Como o projeto carrega módulos ES do Three.js e modelos GLTF externos, basta iniciar um servidor HTTP simples na pasta do repositório (sem `npm install`, sem build):

```bash
git clone https://github.com/stheeCamile/apartamento-3d-interativo.git
cd apartamento-3d-interativo
python -m http.server 8765
```

Depois abra no navegador: **`http://localhost:8765/`**

> Dica: você também pode usar a extensão **Live Server** do VS Code clicando com o botão direito em `index.html` → *Open with Live Server*.

---

## Como replicar usando a Skill (`apartamento-3d-interativo`)

Este repositório já vem com uma **Skill estruturada** em [`.agents/skills/apartamento-3d-interativo/SKILL.md`](./.agents/skills/apartamento-3d-interativo/SKILL.md) (junto com o guia técnico de modelos/texturas PBR em [`references/threejs-template.md`](./.agents/skills/apartamento-3d-interativo/references/threejs-template.md)) para ensinar qualquer agente de IA compatível a criar uma maquete 3D exatamente nesse padrão para **qualquer planta baixa**.

### Opção 1 — Usar direto clonando este repositório (Antigravity / Agentes compatíveis)
1. Clone este repositório e abra a pasta como seu workspace no **Antigravity** (a pasta `.agents/skills/apartamento-3d-interativo/` é descoberta automaticamente).
2. Anexe a imagem da planta baixa do seu imóvel + fotos de inspiração e peça:
   > *"Use a skill `apartamento-3d-interativo` para criar a maquete 3D interativa do meu apartamento seguindo esta planta e estas inspirações."*

### Opção 2 — Instalar a Skill globalmente no seu ambiente
Copie a pasta `.agents/skills/apartamento-3d-interativo` para o diretório de skills da sua ferramenta:

- **Antigravity (global):** `~/.gemini/config/skills/apartamento-3d-interativo/`
- **Antigravity (por projeto):** `<seu-projeto>/.agents/skills/apartamento-3d-interativo/`
- **Claude Code / Cursor / outros agentes com `SKILL.md`:** copie a pasta para `.claude/skills/apartamento-3d-interativo/` ou `.cursor/skills/apartamento-3d-interativo/`

---

## Prompt Pronto (Copie e Cole na sua IA)

Se você não usa Skills e quer apenas **copiar e colar um prompt** no Antigravity, Gemini, Claude, ChatGPT ou Cursor junto com a foto da sua planta baixa e suas inspirações do Pinterest, use este prompt (veja também o prompt de refinamento em [`PROMPT.md`](./PROMPT.md)):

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
1. Converta a planta para escala real em metros (x, z) e faça primeiro um diagnóstico rápido das medidas e circulações.
2. Nunca bloqueie o giro de portas com armários ou camas. Garanta passagens livres confortáveis (mínimo 80 cm em corredores principais e 50–60 cm ao redor da cama).
3. Se algum móvel desejado apertar a circulação, proponha uma solução técnica inteligente (ex.: banco estofado/canto alemão, portas de correr ou armário em ponte).

### Entrega Técnica (Arquivo Único index.html)
Crie uma maquete 3D interativa em um único arquivo index.html (sem precisar instalar Node ou build) usando Three.js 0.160.0 via importmap CDN com:
1. Visual realista: ACESFilmicToneMapping, PCFSoftShadowMap, RoomEnvironment (PMREM), pós-processamento SSAOPass (com botão para ligar/desligar) e iluminação arquitetônica (DirectionalLight + PointLight quentes + RectAreaLight nos vãos de janela e perfis de LED).
2. Texturas PBR gratuitas do Poly Haven (normalMap + roughnessMap com crossOrigin='anonymous' + color exato da minha paleta): ex. herringbone_parquet, ash_veneer, beige_wall_001, marble_01.
3. Móveis 3D reais GLTF 1K do Poly Haven (GLTFLoader com cache e uma função placeModel que faça auto-orientação e ajuste proporcional pelo Box3 usando fit: [largura, altura, profundidade] para nenhum móvel atravessar paredes ou ficar fora de escala).
4. Marcenaria sob medida com RoundedBoxGeometry (frisos entre portas, ripados, nichos, puxadores metálicos, boiseries em relevo e fitas de LED).
5. Controles fáceis e intuitivos:
   - Barra inferior com: 3D Livre (OrbitControls), Planta Baixa (vista de cima), Passeio (1ª Pessoa) (arrastar mouse para olhar + WASD/setas + D-pad clicável na tela), Sombras Realistas (SSAO) e Teto: Visível em 1ªP / Oculto.
   - Menu à direita "Entrar no Cômodo" com teletransporte direto para dentro de cada ambiente na altura dos olhos (y = 1.65m), já olhando para o ponto focal do cômodo.
   - Tela de carregamento mostrando o progresso dos modelos 3D e desaparecendo ao concluir.
```

---

## Estrutura do Repositório

```text
apartamento-3d-interativo/
├── index.html                                                # Maquete 3D interativa completa (arquivo único)
├── README.md                                                 # Documentação, demo, guia da Skill e Prompt
├── PROMPT.md                                                 # Prompts prontos (criação do zero + iteração)
├── assets/
│   └── preview-3d.png                                        # Preview da maquete carregada
└── .agents/
    └── skills/
        └── apartamento-3d-interativo/
            ├── SKILL.md                                      # Agent Skill pronta para replicar o projeto
            └── references/
                └── threejs-template.md                       # Referência técnica (Poly Haven PBR + GLTF + Ergonomia)
```

---

## Tecnologias & Créditos

- [Three.js](https://threejs.org/) (`v0.160.0`) — renderização WebGL, `OrbitControls`, `GLTFLoader`, `RoomEnvironment`, `RoundedBoxGeometry`, `RectAreaLight` e `SSAOPass`.
- [Poly Haven](https://polyhaven.com/) — texturas PBR e modelos 3D GLTF 1K gratuitos sob licença CC0.
