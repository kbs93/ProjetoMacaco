export let scene, camera, renderer, controls;
export let monkeyRoot, glassesGroup, muzzleMesh;
export let isTracking = true;
export let glassesOn = false;
export let mouseTarget = { x: 0, y: 0 };
export let monkeyBasePos = { x: 0, y: 0.15, z: 0 };

let faceCanvas, fCtx, faceTexture;
let frameBocaAtual = '';
let frameBocaVisivel = '';
let ultimaMudancaBoca = 0;
const TEMPO_MINIMO_VISEMA = 75;

let matEmojiBody;
const maoImg = new Image();
let maoCarregada = false;
maoImg.src = './img2/mao.png';
maoImg.onload = () => {
  maoCarregada = true;
  desenharBoca(frameBocaVisivel || 'repouso');
};
let matGlassesFrame, matLensLeft, matLensRight;


// Controle interno da piscada leve dos olhos
let proximaPiscada = performance.now() + 2200;
let inicioPiscada = 0;
let piscando = false;
const DURACAO_PISCADA = 180; // ms (piscada rápida e natural)

function calcularAberturaOlho() {
  const agora = performance.now();

  if (!piscando && agora >= proximaPiscada) {
    piscando = true;
    inicioPiscada = agora;
  }

  if (piscando) {
    const p = (agora - inicioPiscada) / DURACAO_PISCADA;
    if (p >= 1.0) {
      piscando = false;
      proximaPiscada = agora + 2400 + Math.random() * 2600;
      return 1.0;
    }
    return Math.abs(Math.cos(p * Math.PI));
  }

  return 1.0;
}
export function setTracking(val) { isTracking = val; }
export function setGlassesOn(val) { 
  glassesOn = val; 
  if (glassesGroup) glassesGroup.visible = glassesOn;
}

export function getCSSColor(varName) {
  return getComputedStyle(document.documentElement).getPropertyValue(varName).trim();
}

export function atualizarCoresDoCSS() {
  const corFundo = getCSSColor('--cor-fundo-tela');
  if (scene && renderer && corFundo) {
    scene.background.set(corFundo);
    renderer.setClearColor(new THREE.Color(corFundo), 1.0);
  }
}


// Olhos pensativos olhando para cima e para a esquerda, com brilho fixo e piscada leve
// Olhos pensativos alternando entre esquerda e direita (com sobrancelha acompanhando o lado)
function desenharOlhosSuplicantes(ctx, cx, eyeCenterY, eyeOffsetX, tempoMs) {
  const rx = 28;
  const ry = 54;
  const abertura = Math.max(0.08, calcularAberturaOlho());

  // Ciclo suave: fica ~2.5s olhando para a direita, troca para a esquerda e volta
  const ciclo = (tempoMs % 5000) / 5000;
  // direcao: -1 = esquerda, +1 = direita (transição suave via Math.sin)
  const direcao = Math.sin(ciclo * Math.PI * 2) >= 0 ? 1 : -1;
  // fator 0 = olhando esquerda, 1 = olhando direita
  const t = direcao === 1 ? 1 : 0;

  // Deslocamento do olhar (cima + lado)
  const olharX = direcao * 6;
  const olharY = -12;

  [cx - eyeOffsetX, cx + eyeOffsetX].forEach((eyeX, idx) => {
    ctx.save();

    // Sobrancelha levanta do lado que o emoji está olhando
    const levantada = (idx === 0 && t === 0) || (idx === 1 && t === 1);

    ctx.beginPath();
    if (levantada) {
      // Alta e arqueada para cima
      ctx.moveTo(eyeX - 24, eyeCenterY - 98);
      ctx.quadraticCurveTo(eyeX + 2, eyeCenterY - 120, eyeX + 26, eyeCenterY - 84);
    } else {
      // Mais baixa e levemente inclinada
      ctx.moveTo(eyeX - 24, eyeCenterY - 76);
      ctx.quadraticCurveTo(eyeX, eyeCenterY - 80, eyeX + 26, eyeCenterY - 66);
    }
    ctx.lineWidth = 11;
    ctx.lineCap = 'round';
    ctx.strokeStyle = '#3b1c03';
    ctx.stroke();

    // Sombra suave da órbita ocular
    ctx.beginPath();
    ctx.ellipse(eyeX, eyeCenterY + 2, rx + 5, ry + 8, 0, 0, Math.PI * 2);
    const orbitGrad = ctx.createRadialGradient(eyeX, eyeCenterY, rx * 0.8, eyeX, eyeCenterY + 2, rx + 6);
    orbitGrad.addColorStop(0, 'rgba(130, 68, 0, 0.48)');
    orbitGrad.addColorStop(1, 'rgba(130, 68, 0, 0)');
    ctx.fillStyle = orbitGrad;
    ctx.fill();

    // Recorte dinâmico da pálpebra para a piscada leve
    ctx.save();
    ctx.beginPath();
    ctx.ellipse(eyeX, eyeCenterY, rx + 2, (ry + 2) * abertura, 0, 0, Math.PI * 2);
    ctx.clip();

    // Borda escura (anel limbal)
    ctx.beginPath();
    ctx.ellipse(eyeX, eyeCenterY, rx, ry, 0, 0, Math.PI * 2);
    ctx.fillStyle = '#241002';
    ctx.fill();

    // Íris castanho-escura deslocada para cima/esquerda
    ctx.beginPath();
    ctx.ellipse(eyeX + olharX * 0.5, eyeCenterY + olharY * 0.5, rx - 1.5, ry - 3, 0, 0, Math.PI * 2);
    const irisGrad = ctx.createRadialGradient(
      eyeX + olharX * 0.5, eyeCenterY + olharY * 0.5, 5,
      eyeX + olharX * 0.5, eyeCenterY + olharY * 0.5, ry - 3
    );
    irisGrad.addColorStop(0, '#1f0c01');
    irisGrad.addColorStop(0.45, '#4a2106');
    irisGrad.addColorStop(0.78, '#7a3e10');
    irisGrad.addColorStop(0.94, '#4a2106');
    irisGrad.addColorStop(1.0, '#1f0c01');
    ctx.fillStyle = irisGrad;
    ctx.fill();

    // Pupila grande olhando para cima e para a esquerda
    ctx.beginPath();
    ctx.ellipse(eyeX + olharX, eyeCenterY + olharY, rx * 0.58, ry * 0.56, 0, 0, Math.PI * 2);
    ctx.fillStyle = '#0d0400';
    ctx.fill();

    // Brilho principal fixo no topo esquerdo
    ctx.beginPath();
    ctx.ellipse(
      eyeX + olharX - 5,
      eyeCenterY + olharY - 12,
      6.0,
      10.5,
      -0.15,
      0,
      Math.PI * 2
    );
    ctx.fillStyle = '#ffffff';
    ctx.fill();

    ctx.restore(); // fecha o clip da pálpebra

    // Contorno sutil da pálpebra acompanhando a piscada
    ctx.beginPath();
    ctx.ellipse(eyeX, eyeCenterY, rx, ry * abertura, 0, 0, Math.PI * 2);
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = '#6e3700';
    ctx.stroke();

    ctx.restore();
  });
}


















// Renderiza os 7 formatos de boca calibrados para a esfera 3D
function renderizarVisemaBoca(ctx, cx, cy, tipo) {
  ctx.save();

if (tipo === 'repouso') {
    // Boca triste bem encurvada para baixo (igual às imagens de referência)
    const wBoca = 46;
    const espessura = 26;
    const alturaPonta = 36;
    const curvaCentro = -4;

    ctx.beginPath();
    ctx.moveTo(cx - wBoca, cy + alturaPonta);
    ctx.quadraticCurveTo(cx, cy + curvaCentro, cx + wBoca, cy + alturaPonta);
    ctx.bezierCurveTo(
      cx + wBoca + 8, cy + alturaPonta - 2,
      cx + wBoca + 7, cy + alturaPonta - 12,
      cx + wBoca - 3, cy + alturaPonta - 15
    );
    ctx.quadraticCurveTo(cx, cy + curvaCentro - espessura, cx - wBoca + 3, cy + alturaPonta - 15);
    ctx.bezierCurveTo(
      cx - wBoca - 7, cy + alturaPonta - 12,
      cx - wBoca - 8, cy + alturaPonta - 2,
      cx - wBoca, cy + alturaPonta
    );
    ctx.closePath();

    ctx.fillStyle = '#3b1c03';
    ctx.fill();



  } else if (tipo === 'consoante') {
    const wBoca = 36;
    ctx.beginPath();
    ctx.moveTo(cx - wBoca, cy + 22);
    ctx.quadraticCurveTo(cx, cy + 6, cx + wBoca, cy + 22);
    ctx.lineWidth = 7;
    ctx.lineCap = 'round';
    ctx.strokeStyle = '#3b1c03';
    ctx.stroke();

  } else if (tipo === 'bicoOU') {
    const rx = 20;
    const ry = 34;
    const yCentro = cy + 20;

    ctx.beginPath();
    ctx.ellipse(cx, yCentro, rx, ry, 0, 0, Math.PI * 2);
    ctx.fillStyle = '#3b1904';
    ctx.fill();
    ctx.lineWidth = 4.5;
    ctx.strokeStyle = '#6e3704';
    ctx.stroke();

  } else if (tipo === 'dentesLeve') {
    const wBoca = 30;
    const hBoca = 44;
    const yTopo = cy + 2;

    ctx.beginPath();
    ctx.ellipse(cx, yTopo + hBoca * 0.5, wBoca, hBoca * 0.5, 0, 0, Math.PI * 2);
    ctx.fillStyle = '#3b1904';
    ctx.fill();

    ctx.save();
    ctx.clip();
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(cx - wBoca, yTopo - 4, wBoca * 2, 18);
    ctx.restore();

    ctx.beginPath();
    ctx.ellipse(cx, yTopo + hBoca * 0.5, wBoca, hBoca * 0.5, 0, 0, Math.PI * 2);
    ctx.lineWidth = 4;
    ctx.strokeStyle = '#6e3704';
    ctx.stroke();

  } else if (tipo === 'dentes') {
    const wBoca = 34;
    const hBoca = 54;
    const yTopo = cy;

    ctx.beginPath();
    ctx.ellipse(cx, yTopo + hBoca * 0.5, wBoca, hBoca * 0.5, 0, 0, Math.PI * 2);
    ctx.fillStyle = '#3b1904';
    ctx.fill();

    ctx.save();
    ctx.clip();
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(cx - wBoca, yTopo - 4, wBoca * 2, hBoca + 8);

    ctx.beginPath();
    ctx.moveTo(cx - wBoca, yTopo + hBoca * 0.5);
    ctx.lineTo(cx + wBoca, yTopo + hBoca * 0.5);
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = '#cbd5e1';
    ctx.stroke();
    ctx.restore();

    ctx.beginPath();
    ctx.ellipse(cx, yTopo + hBoca * 0.5, wBoca, hBoca * 0.5, 0, 0, Math.PI * 2);
    ctx.lineWidth = 4;
    ctx.strokeStyle = '#6e3704';
    ctx.stroke();

  } else {
    // abertaMedia e abertaGrande
    const isGrande = tipo === 'abertaGrande';
    const wBoca = isGrande ? 30 : 26;
    const hBoca = isGrande ? 84 : 66;
    const yTopo = cy - 4;

    ctx.beginPath();
    ctx.ellipse(cx, yTopo + hBoca * 0.5, wBoca, hBoca * 0.52, 0, 0, Math.PI * 2);
    ctx.fillStyle = '#3b1904';
    ctx.fill();

    ctx.save();
    ctx.clip();

    // Dentes superiores brancos
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(cx - wBoca - 4, yTopo - 6, (wBoca + 4) * 2, 24);

    // Língua rosada na base
    const linguaGrad = ctx.createRadialGradient(
      cx, yTopo + hBoca * 0.85, 4,
      cx, yTopo + hBoca * 0.85, 28
    );
    linguaGrad.addColorStop(0, '#ff8da1');
    linguaGrad.addColorStop(1, '#e25167');

    ctx.fillStyle = linguaGrad;
    ctx.beginPath();
    ctx.ellipse(cx, yTopo + hBoca * 0.94, wBoca * 0.72, hBoca * 0.30, 0, Math.PI, 0, false);
    ctx.fill();

    ctx.restore();

    ctx.beginPath();
    ctx.ellipse(cx, yTopo + hBoca * 0.5, wBoca, hBoca * 0.52, 0, 0, Math.PI * 2);
    ctx.lineWidth = 4;
    ctx.strokeStyle = '#6e3704';
    ctx.stroke();
  }

  ctx.restore();
}



// Desenha a mão no queixo em 2D (mais cheia, redonda e compensando a curvatura da esfera)
function desenharMaoNoQueixo2D(ctx, cx, cy) {
  ctx.save();
  ctx.translate(cx - 48, cy + 88);
  ctx.rotate(-0.08);
  // Compensa o achatamento vertical da parte inferior da esfera
  ctx.scale(0.92, 1.38);

  const handGrad = ctx.createLinearGradient(-40, -50, 45, 55);
  handGrad.addColorStop(0, '#ffe455');
  handGrad.addColorStop(0.55, '#f9c211');
  handGrad.addColorStop(1, '#d98a00');

  ctx.fillStyle = handGrad;
  ctx.strokeStyle = '#c46a00';
  ctx.lineWidth = 6.5;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  // Silhueta arredondada e fofa (polegar grosso + indicador apoiado no queixo + palma cheia)
  ctx.beginPath();
  // Lateral esquerda da palma
  ctx.moveTo(-36, 18);
  ctx.bezierCurveTo(-40, 2, -46, -18, -44, -34);
  // Polegar
  ctx.bezierCurveTo(-42, -48, -24, -48, -22, -32);
  ctx.lineTo(-18, -8);
  // Indicador apontando para o queixo
  ctx.lineTo(38, -24);
  ctx.bezierCurveTo(54, -28, 60, -10, 44, -4);
  ctx.lineTo(4, 12);
  // Dedos dobrados (3 curvas bem redondinhas)
  ctx.bezierCurveTo(20, 14, 22, 26, 8, 30);
  ctx.bezierCurveTo(22, 33, 22, 46, 6, 48);
  ctx.bezierCurveTo(16, 52, 14, 62, -2, 62);
  // Base gordinha da palma
  ctx.bezierCurveTo(-24, 62, -36, 46, -36, 18);
  ctx.closePath();

  // Sombra suave sob a mão
  ctx.save();
  ctx.shadowColor = 'rgba(130, 68, 0, 0.32)';
  ctx.shadowBlur = 10;
  ctx.shadowOffsetY = 5;
  ctx.fill();
  ctx.restore();

  ctx.stroke();

  // Linhas suaves separando os dedos dobrados
  ctx.beginPath();
  ctx.lineWidth = 4;
  ctx.strokeStyle = '#c46a00';
  ctx.moveTo(-8, 26);
  ctx.quadraticCurveTo(2, 27, 9, 30);
  ctx.moveTo(-10, 42);
  ctx.quadraticCurveTo(0, 44, 7, 47);
  ctx.stroke();

  ctx.restore();
}


export function desenharBoca(nomeFrame) {
  if (!fCtx) return;

  const agora = performance.now();

  if (nomeFrame !== frameBocaVisivel) {
    if (nomeFrame === 'repouso' || frameBocaVisivel === '' || (agora - ultimaMudancaBoca >= TEMPO_MINIMO_VISEMA)) {
      frameBocaVisivel = nomeFrame;
      ultimaMudancaBoca = agora;
    }
  }

  

  frameBocaAtual = frameBocaVisivel;

  const w = 1024;
  const h = 1024;
  fCtx.clearRect(0, 0, w, h);

  // 1. Base amarela uniforme e aveludada (mesma calibragem do choro.js)
  const bgGrad = fCtx.createRadialGradient(w * 0.5, h * 0.45, 60, w * 0.5, h * 0.5, 470);
  bgGrad.addColorStop(0, '#f9c211');
  bgGrad.addColorStop(0.65, '#f9c211');
  bgGrad.addColorStop(1, '#df8f00');
  fCtx.fillStyle = bgGrad;
  fCtx.fillRect(0, 0, w, h);

  const cx = w * 0.5;
  const eyeOffsetX = 56;
  const eyeCenterY = h * 0.445;

// 2. OLHOS GRANDES SUPLICANTES COM BRILHO ANIMADO
  desenharOlhosSuplicantes(fCtx, cx, eyeCenterY, eyeOffsetX, agora);

  // 3. BOCA ARTICULADA
// 3. BOCA ARTICULADA
  renderizarVisemaBoca(fCtx, cx, h * 0.575, frameBocaVisivel);

  // 4. Mao NO QUEIXO (desenhada direto na textura da esfera)
  if (maoCarregada) {
    fCtx.save();
    fCtx.translate(cx + 20, h * 0.725);
    fCtx.scale(0.90, 1.25);
    const tam = 385;//tamanho da mão na textura
    fCtx.drawImage(maoImg, -tam / 2, -tam / 2, tam, tam);
    fCtx.restore();
  }

  if (faceTexture) {
    faceTexture.needsUpdate = true;
  }
}

function buildOptionalGlasses() {
  glassesGroup = new THREE.Group();
  glassesGroup.visible = glassesOn;

  matGlassesFrame = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    roughness: 0.25,
    metalness: 0.1
  });

  matLensLeft = new THREE.MeshPhysicalMaterial({
    color: 0x090d16,
    roughness: 0.1,
    clearcoat: 0.9
  });

  matLensRight = matLensLeft.clone();

  const lensW = 0.54;
  const lensH = 0.38;
  const border = 0.08;
  const depth = 0.07;

  function createLensBox(mat, posX) {
    const group = new THREE.Group();
    group.position.set(posX, 0.26, 1.06);

    const lens = new THREE.Mesh(new THREE.PlaneGeometry(lensW, lensH), mat);
    lens.position.z = depth * 0.2;
    group.add(lens);

    const top = new THREE.Mesh(new THREE.BoxGeometry(lensW + border * 2, border, depth), matGlassesFrame);
    top.position.y = (lensH + border) / 2;
    const btm = top.clone();
    btm.position.y = -(lensH + border) / 2;

    const left = new THREE.Mesh(new THREE.BoxGeometry(border, lensH, depth), matGlassesFrame);
    left.position.x = -(lensW + border) / 2;
    const right = left.clone();
    right.position.x = (lensW + border) / 2;

    group.add(top, btm, left, right);
    return group;
  }

  glassesGroup.add(createLensBox(matLensLeft, -0.48), createLensBox(matLensRight, 0.48));

  const bridge = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.07, depth), matGlassesFrame);
  bridge.position.set(0, 0.26, 1.06);
  glassesGroup.add(bridge);

  monkeyRoot.add(glassesGroup);
}





function createEmojiCharacter() {
  monkeyRoot = new THREE.Group();

  faceCanvas = document.createElement('canvas');
  faceCanvas.width = 1024;
  faceCanvas.height = 1024;
  fCtx = faceCanvas.getContext('2d');

  faceTexture = new THREE.CanvasTexture(faceCanvas);
  faceTexture.anisotropy = 8;

  matEmojiBody = new THREE.MeshStandardMaterial({
    map: faceTexture,
    roughness: 0.72,
    metalness: 0.0
  });

  const sphereGeom = new THREE.SphereGeometry(1.08, 64, 64);
  sphereGeom.rotateY(-Math.PI / 2);
  sphereGeom.scale(1.0, 1.0, 0.92);

const emojiMesh = new THREE.Mesh(sphereGeom, matEmojiBody);
  emojiMesh.castShadow = true;
  emojiMesh.receiveShadow = true;
  monkeyRoot.add(emojiMesh);

desenharBoca('repouso');
  buildOptionalGlasses();

  monkeyRoot.position.set(0, 0.15, 0);
  scene.add(monkeyRoot);
}

function setupLighting() {
  const ambientLight = new THREE.AmbientLight(0xfff2cc, 1.2);
  scene.add(ambientLight);

  const keyLight = new THREE.DirectionalLight(0xfffae6, 0.65);
  keyLight.position.set(2.0, 3.5, 4.5);
  keyLight.castShadow = true;
  keyLight.shadow.mapSize.width = 1024;
  keyLight.shadow.mapSize.height = 1024;
  scene.add(keyLight);

  const fillLight = new THREE.PointLight(0xffd633, 0.4, 12);
  fillLight.position.set(-3.5, 1.5, 2.5);
  scene.add(fillLight);

  const rimLight = new THREE.DirectionalLight(0xfff3cc, 0.4);
  rimLight.position.set(0, 2.5, -4.0);
  scene.add(rimLight);
}

export function initScene() {
  const container = document.getElementById('canvas-container');
  scene = new THREE.Scene();
  const corFundoInicial = getCSSColor('--cor-fundo-tela') || '#19f105';
  scene.background = new THREE.Color(corFundoInicial);

  const aspect = container.clientWidth / container.clientHeight;
  camera = new THREE.PerspectiveCamera(46, aspect, 0.1, 100);
  camera.position.set(0, 0.15, 3.8);

  renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false, powerPreference: "high-performance" });
  renderer.setClearColor(new THREE.Color(corFundoInicial), 1.0);
  renderer.setSize(container.clientWidth, container.clientHeight);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.95;
  container.appendChild(renderer.domElement);

  controls = new THREE.OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.dampingFactor = 0.05;
  controls.minDistance = 2.0;
  controls.maxDistance = 20.0;
  controls.maxPolarAngle = Math.PI * 0.85;
  controls.target.set(0, 0.15, 0);

  setupLighting();
  createEmojiCharacter();
}

export function onWindowResize() {
  const container = document.getElementById('canvas-container');
  const width = container.clientWidth;
  const height = container.clientHeight;
  camera.aspect = width / height;
  camera.updateProjectionMatrix();
  renderer.setSize(width, height);
}