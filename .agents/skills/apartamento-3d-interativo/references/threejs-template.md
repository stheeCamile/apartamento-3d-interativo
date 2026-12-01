# Referência Técnica — Arquitetura Three.js + Poly Haven PBR

Use esta referência ao montar ou adaptar uma maquete 3D interativa em arquivo único (`index.html`).

## 1. Importmap Recomendado (Zero Build)

```html
<script type="importmap">
  {
    "imports": {
      "three": "https://unpkg.com/three@0.160.0/build/three.module.js",
      "three/addons/": "https://unpkg.com/three@0.160.0/examples/jsm/"
    }
  }
</script>
```

Módulos principais usados:
- `OrbitControls` — câmera 3D livre e planta baixa
- `GLTFLoader` — modelos 3D reais do Poly Haven
- `RoomEnvironment` — iluminação indireta realista via `PMREMGenerator`
- `RoundedBoxGeometry` — bordas chanfradas para marcenaria, tampos, camas e estofados
- `RectAreaLightUniformsLib` — iluminação realista em janelas e fitas de LED
- `EffectComposer`, `RenderPass`, `SSAOPass`, `OutputPass` — oclusão ambiental (sombras de contato)

## 2. Helper de Texturas PBR (Poly Haven)

Carregar apenas `normalMap` + `roughnessMap` e controlar a cor via `colorHex` garante relevo real mantendo fidelidade exata à paleta escolhida pelo usuário:

```javascript
const texLoader = new THREE.TextureLoader();
texLoader.setCrossOrigin('anonymous');

function loadReliefPBR(base, rx, ry, colorHex, roughness, metalness = 0.03) {
  const nor = texLoader.load(`https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/${base}/${base}_nor_gl_1k.jpg`);
  const rgh = texLoader.load(`https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/${base}/${base}_rough_1k.jpg`);
  [nor, rgh].forEach(t => {
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(rx, ry);
  });
  return new THREE.MeshStandardMaterial({
    color: colorHex,
    normalMap: nor,
    normalScale: new THREE.Vector2(0.45, 0.45),
    roughnessMap: rgh,
    roughness,
    metalness
  });
}
```

### Texturas PBR Testadas (HTTP 200 + CORS)

| Base ID (`base`) | Uso recomendado | Exemplo de `colorHex` / `roughness` |
| :--- | :--- | :--- |
| `herringbone_parquet` | Piso vinílico / madeira espinha de peixe | `0xd8bc98` / `0.42` |
| `ash_veneer` | Marcenaria madeira (Freijó, Carvalho, Nogueira) | `0xb06d38` / `0.42` |
| `beige_wall_001` | Paredes com textura sutil de reboco/tinta | `0xe0d7ca` / `0.90` |
| `marble_01` | Porcelanato marmorizado, bancadas, banheiro | `0xf2ece3` / `0.20` |

## 3. Helper de Modelos 3D Reais (`placeModel` com Auto-Fit)

O `placeModel` abaixo resolve os dois problemas mais comuns de GLTFs externos: **escala errada** e **rotação de eixo invertida**. Passando `fit: [larguraX, alturaY, profundidadeZ]`, ele orienta automaticamente o eixo maior, escala proporcionalmente sem estourar o espaço e apoia a base exatamente em `y`:

```javascript
const gltfLoader = new GLTFLoader();
gltfLoader.setCrossOrigin('anonymous');
const modelCache = new Map();

async function getGLTF(name) {
  if (!modelCache.has(name)) {
    const url = `https://dl.polyhaven.org/file/ph-assets/Models/gltf/1k/${name}/${name}_1k.gltf`;
    modelCache.set(name, gltfLoader.loadAsync(url));
  }
  const gltf = await modelCache.get(name);
  return gltf.scene.clone(true);
}

async function placeModel(name, { x, y = 0, z, targetW, targetH, targetD, fit = null, rotY = 0, recolorHex = null, roughness = 0.75 }) {
  const obj = await getGLTF(name);
  obj.rotation.y = rotY;
  obj.updateMatrixWorld(true);
  let b = new THREE.Box3().setFromObject(obj);
  let size = b.getSize(new THREE.Vector3());

  if (fit) {
    const [fw, fh, fd] = fit;
    if (fw && fd && ((fw > fd) !== (size.x > size.z))) {
      obj.rotation.y += Math.PI / 2;
      obj.updateMatrixWorld(true);
      b = new THREE.Box3().setFromObject(obj);
      size = b.getSize(new THREE.Vector3());
    }
    const sx = fw ? fw / size.x : Infinity;
    const sy = fh ? fh / size.y : Infinity;
    const sz = fd ? fd / size.z : Infinity;
    obj.scale.multiplyScalar(Math.min(sx, sy, sz));
  } else {
    let scale = 1;
    if (targetW) scale = targetW / size.x;
    else if (targetH) scale = targetH / size.y;
    else if (targetD) scale = targetD / size.z;
    obj.scale.multiplyScalar(scale);
  }

  obj.updateMatrixWorld(true);
  const b2 = new THREE.Box3().setFromObject(obj);
  const center = b2.getCenter(new THREE.Vector3());
  obj.position.set(x - center.x, y - b2.min.y, z - center.z);
  obj.traverse(ch => {
    if (ch.isMesh) {
      ch.castShadow = true;
      ch.receiveShadow = true;
      if (recolorHex !== null && ch.material) {
        const old = ch.material;
        ch.material = new THREE.MeshStandardMaterial({
          color: recolorHex,
          normalMap: old.normalMap || null,
          roughnessMap: old.roughnessMap || null,
          roughness,
          metalness: 0.04
        });
      }
    }
  });
  scene.add(obj);
  return obj;
}
```

### Modelos GLTF 1K Validados do Poly Haven

| ID do Modelo | Categoria | Sugestão de Medida (`fit` ou `targetH`) |
| :--- | :--- | :--- |
| `sofa_03` | Sofá retrátil / estar | `fit: [2.20, 0.90, 1.05]` |
| `throw_pillows_01` | Almofadas decorativas | `fit: [0.85, 0.45, 0.45]` |
| `coffee_table_round_01` | Mesa de centro redonda | `fit: [0.82, 0.42, 0.82]` |
| `ceramic_vase_01` | Vaso cerâmico decorativo | `targetH: 0.24` |
| `dining_table` | Mesa de jantar | `fit: [1.55, 0.78, 0.88]` |
| `dining_chair_02` | Cadeira jantar / home office | `targetH: 0.84` |
| `ClassicConsole_01` | Aparador de entrada | `fit: [1.15, 0.82, 0.36]` |
| `vintage_day_bed` | Cama de solteiro / daybed | `fit: [0.88, 0.90, 1.90]` |
| `potted_plant_04` | Planta grande de piso | `targetH: 1.25` |
| `potted_plant_02` | Planta média (sacada/canto) | `targetH: 0.95` |

> Para descobrir mais modelos gratuitos com CORS liberado: consulte `https://api.polyhaven.com/assets?type=models`.

## 4. Tabela Rápida de Ergonomia (Apartamentos Compactos)

| Item / Espaço | Medida Padrão | Observação |
| :--- | :--- | :--- |
| Pé-direito | `2,65 – 2,70 m` | Usar `T = 0,14 m` para espessura das paredes |
| Porta interna | `0,72 – 0,80 × 2,10 m` | Manter giro 100% livre |
| Corredor / passagem principal | `>= 0,85 m` | Mínimo funcional `0,75 m` |
| Altura bancada cozinha / banheiro | `0,88 – 0,92 m` | Profundidade cozinha `0,60–0,65 m` |
| Altura escrivaninha / penteadeira | `0,72 – 0,75 m` | Profundidade mínima `0,40–0,52 m` |
| Cama casal padrão | `1,38 × 1,88 m` | Queen: `1,58 × 1,98 m` |
| Distância sofá ↔ painel TV | `>= 1,50 m` (olho à tela `>= 2,00 m`) | TV centro em `y ≈ 1,35 m` |
| Altura dos olhos (1ª pessoa) | `y = 1,65 m` | Mantém sensação realista de escala |
