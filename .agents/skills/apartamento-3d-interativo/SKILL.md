---
name: apartamento-3d-interativo
description: >-
  Cria maquetes 3D interativas e fotorrealistas de apartamentos ou casas usando
  Three.js (HDRI real, espelhos Reflector, GTAOPass + UnrealBloomPass, materiais
  físicos PBR e modelos GLTF do Poly Haven) ou gera o JSON estruturado compatível
  com o Estúdio 3D de Interiores com IA a partir de uma planta baixa e inspirações.
  Use quando o usuário quiser planejar móveis, testar circulação, visualizar
  marcenaria sob medida ou passear em 1ª pessoa pelo imóvel sem softwares 3D.
---

# Apartamento 3D Interativo — Estúdio de Interiores + Three.js

Esta skill transforma o agente em um **Designer de Interiores técnico** capaz de ler plantas baixas reais, validar ergonomia e gerar tanto:
- **Modo A (Mais rápido):** o **JSON estruturado** para importar direto no **Estúdio 3D** (`index.html` → `✨ Nova Planta (IA / 2D)` → `📋 Importar JSON`);
- **Modo B (Projeto próprio):** uma aplicação completa com **Three.js + HDRI + Espelhos Reais + GTAO + Bloom + Poly Haven PBR/GLTF**.

## Fluxo de Trabalho (Passo a Passo)

### 1. Diagnóstico da Planta e Ergonomia (Antes do Código)

1. Converta a planta baixa para **metros** no plano `(x, z)` com origem `(0, 0)` no canto superior esquerdo (`x` esquerda→direita, `z` fundo→frente, `y` altura com pé-direito `2,65–2,70 m`).
2. Mapeie vãos de **portas**, **janelas/sacadas** e **pontos hidráulicos**.
3. Aplique regras mínimas de ergonomia:
   - Corredor / circulação principal: mínimo `0,80 m` (ideal `0,90 m`).
   - Lateral de cama: mínimo `0,50–0,60 m`.
   - Mesa de jantar: `0,60–0,65 m` atrás das cadeiras (ou **banco estofado/canto alemão** encostado na parede em salas estreitas `<= 2,60 m`).
   - Giro de portas: **nunca** obstruir com guarda-roupas ou camas (`0,80 × 0,80 m` livres).
4. Extraia a paleta das inspirações (ou escolha uma das 4 paletas do estúdio: `classico-freijo`, `escandinavo-claro`, `moderno-nogueira`, `organico-terracota`).

### 2. Padrão Visual Fotorrealista (O que faz o 3D parecer foto real)

Consulte os IDs validados e helpers em [references/threejs-template.md](./references/threejs-template.md). Sempre aplique:

1. **Iluminação Real por HDRI (`RGBELoader`)** com 3 climas alternáveis:
   - Manhã (`kloofendal_48d_partly_cloudy_puresky_1k.hdr`)
   - Fim de Tarde (`kiara_1_dawn_1k.hdr`)
   - Noite com LEDs (`dikhololo_night_1k.hdr`)
2. **Pós-processamento limpo:** `EffectComposer` → `RenderPass` → `GTAOPass` (sombras de contato sem granulado) → `UnrealBloomPass` suave (brilho real nos perfis de LED 2700K sem estourar espelhos) → `OutputPass` + `ACESFilmicToneMapping`.
3. **Espelhos reais (`Reflector`):** usar `Reflector` de `three/addons/objects/Reflector.js` na penteadeira, hall e banheiro.
4. **Materiais Físicos (`MeshPhysicalMaterial`):**
   - `clearcoat` em laca, mármore e piso amadeirado;
   - `sheen` em sofás de linho, bouclé, mantas e cadeiras de veludo;
   - `transmission` + `ior` em vidros de box e sacada;
   - Texturas de relevo PBR (`normalMap` + `roughnessMap`) do Poly Haven combinadas com `color` exato da paleta.
5. **Cortinas onduladas** em malha senoidal suave + **marcenaria sob medida** (`RoundedBoxGeometry`) com ripados, frisos e LEDs.
6. **Carregamento paralelo (`Promise.all`)** dos modelos GLTF 1K do Poly Haven usando `placeModel` com `fit: [W, H, D]` pelo `Box3`.

### 3. Modo Interativo & Planta → 3D

Quando o usuário estiver usando o Estúdio 3D deste repositório:
- Para gerar um novo apartamento rapidamente, produza o JSON no schema definido em `src/studio/aiVision.js` (`meta`, `rooms`, `walls`, `doors`, `windows`, `curtains`, `mirrors`, `rugs`, `items`, `teleports`).
- Para editar o imóvel no navegador, instrua o usuário a ativar **✏️ Editar Móveis** (clicar, arrastar, girar, redimensionar, recolorir), abrir **🛋️ Catálogo & Paleta** ou usar **📸 Foto HD**.

### 4. Validação Obrigatória

Antes de concluir:
1. Suba um servidor HTTP local (`python -m http.server 8766`).
2. Confirme no navegador: zero erros JS/módulo, carregamento rápido dos móveis, reflexos nos espelhos, troca de clima Manhã/Tarde/Noite e ausência de móveis atravessando paredes ou portas.
