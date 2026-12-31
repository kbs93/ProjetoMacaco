export let scene, camera, renderer, controls;
export let monkeyRoot, glassesGroup, muzzleMesh;
export let isTracking = true;
export let glassesOn = false;
export let mouseTarget = { x: 0, y: 0 };
export let monkeyBasePos = { x: 0, y: 0.15, z: 0 };

let faceCanvas, fCtx, faceTexture;
let emojiMesh = null;
let frameBocaAtual = '';
let frameBocaVisivel = '';
let ultimaMudancaBoca = 0;
let ultimoMomentoFalando = 0;
const TEMPO_MINIMO_VISEMA = 75;
const TEMPO_ESPERA_REPOUSO = 350;

// Ciclo: olhos bem abertos (image_0a8181) -> fecha rápido com sobrancelhas inclinadas (image_0a815c) -> abre de volta
const CICLO_ESPANTO = 3600;

function calcularEstadoEspanto(tempoMs) {
  const t = tempoMs % CICLO_ESPANTO;

  // 0.0 -> 1.8s: expressão 1 (olhos bem abertos, sobrancelhas arqueadas)
  if (t < 1800) {
    return 0.0;
  }
  // 1.8 -> 1.95s: fecha rápido (150 ms)
  if (t < 1950) {
    return (t - 1800) / 150;
  }
  // 1.95 -> 2.85s: segura expressão 2 (olhos fechados em traço, sobrancelhas inclinadas)
  if (t < 2850) {
    return 1.0;
  }
  // 2.85 -> 3.00s: abre rápido de volta (150 ms)
  if (t < 3000) {
    return 1.0 - (t - 2850) / 150;
  }
  // 3.00 -> 3.60s: pausa na expressão 1
  return 0.0;
}

let matEmojiBody;
let matGlassesFrame, matLensLeft, matLensRight;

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

// Bochechas coradas (blush) rosadas nas duas laterais
// Bochechas coradas (blush) mais fortes e bem visíveis nas duas laterais
function desenharBochechas(ctx, cx, eyeCenterY, eyeOffsetX) {
  const offsetX = eyeOffsetX + 18;
  const blushY = eyeCenterY + 86;
  const raio = 76;

  [cx - offsetX, cx + offsetX].forEach((bx) => {
    const grad = ctx.createRadialGradient(bx, blushY, 10, bx, blushY, raio);
    grad.addColorStop(0, '#ff5a52ee');
    grad.addColorStop(0.5, '#ff5a5299');
    grad.addColorStop(1, '#ff5a5200');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(bx, blushY, raio, 0, Math.PI * 2);
    ctx.fill();
  });
}

// Sobrancelhas que descem e inclinam para dentro quando fecha o olho
function desenharSobrancelhas(ctx, cx, eyeCenterY, eyeOffsetX, estado) {
  const lados = [-1, 1];
  lados.forEach((lado) => {
    const ex = cx + lado * eyeOffsetX;

   // Aberto (0): bem alta e arqueada | Fechado (1): desce e inclina para o centro
    const xInterno = ex - lado * 32;
    const xExterno = ex + lado * 36;
    const yInterno = (eyeCenterY - 122) + estado * 84;
    const yExterno = (eyeCenterY - 114) + estado * 60;
    const yCtrl = (eyeCenterY - 144) + estado * 86;

    ctx.save();
    ctx.beginPath();
    ctx.moveTo(xInterno, yInterno);
    ctx.quadraticCurveTo(ex, yCtrl, xExterno, yExterno);
    ctx.lineWidth = 11;
    ctx.lineCap = 'round';
    ctx.strokeStyle = '#3b2404';
    ctx.stroke();
    ctx.restore();
  });
}

// Reaproveita os olhos castanhos do tediado_2.js dentro da esclera branca
function desenharOlhosEspanto2(ctx, cx, eyeCenterY, eyeOffsetX, estado) {
const escleraRX = 46; // Mais estreito na horizontal para compensar a esfera 3D
  const escleraRY = 68; // Mais alto na vertical para ficar redondo de verdade
  const rx = 20;
  const ry = 30;
  const abertura = 1.0 - estado;

  [-1, 1].forEach((lado) => {
    const eyeX = cx + lado * eyeOffsetX;
    ctx.save();

    // Expressão 2: olho fechado em traço reto levemente inclinado (image_0a815c.png)
    if (abertura < 0.25) {
      ctx.beginPath();
      ctx.moveTo(eyeX - lado * 34, eyeCenterY + 12);
      ctx.lineTo(eyeX + lado * 38, eyeCenterY + 2);
      ctx.lineWidth = 14;
      ctx.lineCap = 'round';
      ctx.strokeStyle = '#3b2404';
      ctx.stroke();
      ctx.restore();
      return;
    }

    const alturaAtual = escleraRY * abertura;

    // 1. Parte branca do olho (esclera) redonda na esfera 3D
    ctx.beginPath();
    ctx.ellipse(eyeX, eyeCenterY, escleraRX, Math.max(4, alturaAtual), 0, 0, Math.PI * 2);
    ctx.fillStyle = '#ffffff';
    ctx.fill();

    // Recorte para a íris não sair para fora enquanto fecha
    ctx.save();
    ctx.beginPath();
    ctx.ellipse(eyeX, eyeCenterY, escleraRX, Math.max(4, alturaAtual), 0, 0, Math.PI * 2);
    ctx.clip();

    ctx.translate(eyeX, eyeCenterY);

    // Anel limbal escuro
    ctx.beginPath();
    ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
    ctx.fillStyle = '#241502';
    ctx.fill();

    // Íris castanha rica
    ctx.beginPath();
    ctx.ellipse(0, 0, rx - 1.5, ry - 2, 0, 0, Math.PI * 2);
    const irisGrad = ctx.createRadialGradient(0, 0, 4, 0, 0, ry - 2);
    irisGrad.addColorStop(0, '#1f0c01');
    irisGrad.addColorStop(0.45, '#4a2106');
    irisGrad.addColorStop(0.8, '#7a3e10');
    irisGrad.addColorStop(1.0, '#1f0c01');
    ctx.fillStyle = irisGrad;
    ctx.fill();

    // Fibras radiais sutis
    ctx.save();
    ctx.strokeStyle = '#d2822d47';
    ctx.lineWidth = 1;
    for (let a = 0; a < Math.PI * 2; a += 0.24) {
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * 6, Math.sin(a) * 6);
      ctx.lineTo(Math.cos(a) * (rx * 0.82), Math.sin(a) * (ry * 0.82));
      ctx.stroke();
    }
    ctx.restore();

    // Pupila profunda
    ctx.beginPath();
    ctx.ellipse(0, 0, rx * 0.56, ry * 0.54, 0, 0, Math.PI * 2);
    ctx.fillStyle = '#0d0400';
    ctx.fill();

    // Brilho principal FIXO
    ctx.beginPath();
    ctx.ellipse(-6, -9, 5.2, 7.5, -0.2, 0, Math.PI * 2);
    ctx.fillStyle = '#ffffff';
    ctx.fill();

    // Brilho secundário FIXO
    ctx.beginPath();
    ctx.ellipse(6, 9, 2.8, 4.0, 0.2, 0, Math.PI * 2);
    ctx.fillStyle = '#ffffffd1';
    ctx.fill();

    // Contorno sutil
    ctx.beginPath();
    ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = '#4a2a04';
    ctx.stroke();

    ctx.restore();

// Borda suave acompanhando o fechamento da pálpebra
    ctx.beginPath();
    ctx.ellipse(eyeX, eyeCenterY, escleraRX, Math.max(4, alturaAtual), 0, 0, Math.PI * 2);
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = '#4a2a0466';
    ctx.stroke();

    ctx.restore();
  });
}

// Boca reta curta no repouso e os mesmos visemas normais na fala
function renderizarVisemaBoca(ctx, cx, cy, tipo) {
  ctx.save();

  if (tipo === 'repouso') {
    const wBoca = 26;
    ctx.beginPath();
    ctx.moveTo(cx - wBoca, cy + 20);
    ctx.lineTo(cx + wBoca, cy + 20);
    ctx.lineWidth = 18;
    ctx.lineCap = 'round';
    ctx.strokeStyle = '#3b2404';
    ctx.stroke();

  } else if (tipo === 'consoante') {
    const wBoca = 40;
    ctx.beginPath();
    ctx.moveTo(cx - wBoca, cy + 20);
    ctx.quadraticCurveTo(cx, cy + 6, cx + wBoca, cy + 20);
    ctx.lineWidth = 8;
    ctx.lineCap = 'round';
    ctx.strokeStyle = '#3b2404';
    ctx.stroke();

  } else if (tipo === 'bicoOU') {
    const rx = 24;
    const ry = 36;
    const yCentro = cy + 20;

    ctx.beginPath();
    ctx.ellipse(cx, yCentro, rx, ry, 0, 0, Math.PI * 2);
    ctx.fillStyle = '#3b1904';
    ctx.fill();
    ctx.lineWidth = 4.5;
    ctx.strokeStyle = '#6e3704';
    ctx.stroke();

  } else if (tipo === 'dentesLeve') {
    const wBoca = 44;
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
    const wBoca = 48;
    const hBoca = 50;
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
    const wBoca = isGrande ? 46 : 38;
    const hBoca = isGrande ? 78 : 62;
    const yTopo = cy - 4;

    ctx.beginPath();
    ctx.ellipse(cx, yTopo + hBoca * 0.5, wBoca, hBoca * 0.52, 0, 0, Math.PI * 2);
    ctx.fillStyle = '#3b1904';
    ctx.fill();

    ctx.save();
    ctx.clip();

    // Dentes superiores brancos
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(cx - wBoca - 4, yTopo - 6, (wBoca + 4) * 2, 20);

    ctx.restore();

    ctx.beginPath();
    ctx.ellipse(cx, yTopo + hBoca * 0.5, wBoca, hBoca * 0.52, 0, 0, Math.PI * 2);
    ctx.lineWidth = 4;
    ctx.strokeStyle = '#6e3704';
    ctx.stroke();
  }

  ctx.restore();
}

export function desenharBoca(nomeFrame) {
  if (!fCtx) return;

  const agora = performance.now();

  if (nomeFrame !== 'repouso') {
    ultimoMomentoFalando = agora;
  }

  const emFalaRecente = (agora - ultimoMomentoFalando) < TEMPO_ESPERA_REPOUSO;
  const frameAlvo = (nomeFrame === 'repouso' && emFalaRecente && frameBocaVisivel !== '')
    ? frameBocaVisivel
    : nomeFrame;

  if (frameAlvo !== frameBocaVisivel) {
    if (frameBocaVisivel === '' || (agora - ultimaMudancaBoca >= TEMPO_MINIMO_VISEMA)) {
      frameBocaVisivel = frameAlvo;
      ultimaMudancaBoca = agora;
    }
  }

  frameBocaAtual = frameBocaVisivel;
  const estado = calcularEstadoEspanto(agora);

  const w = 1024;
  const h = 1024;
  fCtx.clearRect(0, 0, w, h);

  // 1. Base amarela uniforme e aveludada
  const bgGrad = fCtx.createRadialGradient(w * 0.5, h * 0.45, 60, w * 0.5, h * 0.5, 470);
  bgGrad.addColorStop(0, '#ffe135');
  bgGrad.addColorStop(0.65, '#f9c211');
  bgGrad.addColorStop(1, '#df8f00');
  fCtx.fillStyle = bgGrad;
  fCtx.fillRect(0, 0, w, h);

  const cx = w * 0.5;
  const eyeOffsetX = 72;
  const eyeCenterY = h * 0.445;

  // 2. Bochechas coradas (blush)
  desenharBochechas(fCtx, cx, eyeCenterY, eyeOffsetX);

  // 3. Olhos (abertos com esclera branca / fechados em traço inclinado)
  desenharOlhosEspanto2(fCtx, cx, eyeCenterY, eyeOffsetX, estado);

  // 4. Sobrancelhas animadas
  desenharSobrancelhas(fCtx, cx, eyeCenterY, eyeOffsetX, estado);

  // 5. Boca reta curta no repouso e visemas normais na fala
  renderizarVisemaBoca(fCtx, cx, h * 0.61, frameBocaVisivel);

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
    roughness: 0.65,
    metalness: 0.0
  });

  const sphereGeom = new THREE.SphereGeometry(1.08, 64, 64);
  sphereGeom.rotateY(-Math.PI / 2);
  sphereGeom.scale(1.0, 1.0, 0.92);

  emojiMesh = new THREE.Mesh(sphereGeom, matEmojiBody);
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

  const keyLight = new THREE.DirectionalLight(0xfffae6, 0.68);
  keyLight.position.set(2.0, 3.5, 4.5);
  keyLight.castShadow = true;
  keyLight.shadow.mapSize.width = 1024;
  keyLight.shadow.mapSize.height = 1024;
  scene.add(keyLight);

  const fillLight = new THREE.PointLight(0xffd633, 0.35, 12);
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