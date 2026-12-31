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
let ultimoMomentoFalando = 0;
const TEMPO_MINIMO_VISEMA = 75;
const TEMPO_ESPERA_REPOUSO = 350;

// Auréola 3D azul-celeste flutuante
// Auréola 3D azul-celeste flutuante (se forma em círculo progressivamente)
let haloGroup, haloMesh, haloGeom;
let totalIndicesHalo = 0;

// Ciclo do anjo: auréola surge, olhos fecham em arco e seguram, depois abrem e auréola recolhe
const CICLO_ANJO = 5600;    // Repete a cada 5,6 segundos
const INICIO_FECHAR = 1200; // Começa a desenhar o círculo
const FIM_FECHAR = 2100;    // Leva 900ms desenhando o círculo completo (bem visível)
const FIM_SEGURAR = 5800;   // Segura o círculo fechado e os olhos em arco (~1,7s)
const FIM_ABRIR = 4400;     // Desfaz o círculo suavemente em 600ms

function calcularFatorAnjo(tempoMs) {
  const t = tempoMs % CICLO_ANJO;
  if (t >= INICIO_FECHAR && t < FIM_FECHAR) {
    return (t - INICIO_FECHAR) / (FIM_FECHAR - INICIO_FECHAR);
  }
  if (t >= FIM_FECHAR && t < FIM_SEGURAR) {
    return 1.0;
  }
  if (t >= FIM_SEGURAR && t < FIM_ABRIR) {
    return 1.0 - (t - FIM_SEGURAR) / (FIM_ABRIR - FIM_SEGURAR);
  }
  return 0.0;
}

// Olhos com tempo próprio e rápido (250ms para fechar e 250ms para abrir)
function calcularFatorOlhos(tempoMs) {
  const t = tempoMs % CICLO_ANJO;
  const inicioOlhoFechar = 1850;
  const fimOlhoFechar = 2100;
  const fimOlhoSegurar = 3800;
  const fimOlhoAbrir = 4050;

  if (t >= inicioOlhoFechar && t < fimOlhoFechar) {
    return (t - inicioOlhoFechar) / (fimOlhoFechar - inicioOlhoFechar);
  }
  if (t >= fimOlhoFechar && t < fimOlhoSegurar) {
    return 1.0;
  }
  if (t >= fimOlhoSegurar && t < fimOlhoAbrir) {
    return 1.0 - (t - fimOlhoSegurar) / (fimOlhoAbrir - fimOlhoSegurar);
  }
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

// Cria a auréola azul-celeste 3D acima da cabeça
function criarAureola() {
  haloGroup = new THREE.Group();

  haloGeom = new THREE.TorusGeometry(0.92, 0.095, 24, 64);
  totalIndicesHalo = haloGeom.index.count;
  haloGeom.setDrawRange(0, 0); // Começa invisível para ir desenhando o círculo

  const haloMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    emissive: 0x0ea5e9,
    emissiveIntensity: 0.35,
    roughness: 0.25,
    metalness: 0.1,
    transparent: true,
    opacity: 1.0
  });

  haloMesh = new THREE.Mesh(haloGeom, haloMat);
  haloMesh.rotation.x = Math.PI / 2;
  haloMesh.castShadow = false;
  haloGroup.add(haloMesh);

  haloGroup.position.set(0, 1.18, 0.05);
  monkeyRoot.add(haloGroup);
}

// Anima a aureola 3D flutuando e acompanhando o ciclo dos olhos
// Anima a auréola 3D desenhando o círculo progressivamente em torno da cabeça
function atualizarAureola(tempoMs, fatorAnjo) {
  if (!haloGroup || !haloMesh || !haloGeom) return;

  const flutuarY = Math.sin(tempoMs * 0.0038) * 0.045;
  const balancoZ = Math.sin(tempoMs * 0.0022) * 0.04;

  // Desenha o anel de 0% até 100% (360°) em torno da cabeça
 // Desenha o círculo liso de 0° até 360° em volta da cabeça
  const progressoArco = Math.max(0.0, Math.min(fatorAnjo, 1.0));
  const anguloAtual = progressoArco * Math.PI * 2;

  if (progressoArco <= 0.01) {
    haloGroup.visible = false;
  } else {
    haloGroup.visible = true;
    // Descarta a geometria anterior e atualiza o arco exatamente no ângulo atual
    const novaGeom = new THREE.TorusGeometry(0.92, 0.095, 24, 64, anguloAtual);
    haloMesh.geometry.dispose();
    haloMesh.geometry = novaGeom;
  }

  haloGroup.scale.set(1, 1, 1);
  haloGroup.position.set(0, 0.98 + flutuarY, 0.12);
  haloGroup.rotation.x = 0.22; // Inclina a auréola em direção à frente
  haloGroup.rotation.z = balancoZ;
  haloMesh.material.opacity = 1.0;
}

function desenharOlhosAnjo(ctx, cx, eyeCenterY, eyeOffsetX, tempoMs, fatorAnjo) {
  const rx = 28;
  const ry = 46;

  // Quando fatorAnjo = 1.0, fatorAbertura = 0.0 (olho fecha em arco feliz)
  const fatorAbertura = 1.0 - fatorAnjo;

  const brilhoShiftX = Math.sin(tempoMs * 0.004) * 1.2;
  const brilhoShiftY = Math.cos(tempoMs * 0.003) * 1.4;

  [cx - eyeOffsetX, cx + eyeOffsetX].forEach((eyeX) => {
    ctx.save();

    // No ápice (olho fechado de baixo para cima), desenha o arco feliz e bem encurvado
    if (fatorAbertura < 0.16) {
      ctx.beginPath();
      ctx.moveTo(eyeX - rx - 4, eyeCenterY + 10);
      ctx.quadraticCurveTo(eyeX, eyeCenterY - 58, eyeX + rx + 4, eyeCenterY + 10);
      ctx.lineWidth = 13;
      ctx.lineCap = 'round';
      ctx.strokeStyle = '#3b1c03';
      ctx.stroke();
      ctx.restore();
      return;
    }

    // Recorte que fecha de BAIXO para CIMA
    const topoOlho = eyeCenterY - ry - 4;
    const baseOlho = eyeCenterY + ry + 4;
    const alturaAtual = (baseOlho - topoOlho) * fatorAbertura;

    ctx.save();
    ctx.beginPath();
    ctx.rect(eyeX - rx - 10, topoOlho, (rx + 10) * 2, alturaAtual);
    ctx.clip();

    // Sombra suave da órbita
    ctx.save();
    ctx.globalAlpha = 0.35;
    ctx.beginPath();
    ctx.ellipse(eyeX, eyeCenterY + 2, rx + 5, ry + 7, 0, 0, Math.PI * 2);
    const orbitGrad = ctx.createRadialGradient(eyeX, eyeCenterY, rx * 0.8, eyeX, eyeCenterY + 2, rx + 6);
    orbitGrad.addColorStop(0, '#824400');
    orbitGrad.addColorStop(1, '#f9c211');
    ctx.fillStyle = orbitGrad;
    ctx.fill();
    ctx.restore();

    // Borda escura (anel limbal)
    ctx.beginPath();
    ctx.ellipse(eyeX, eyeCenterY, rx, ry, 0, 0, Math.PI * 2);
    ctx.fillStyle = '#241002';
    ctx.fill();

    // Íris castanha rica
    ctx.beginPath();
    ctx.ellipse(eyeX, eyeCenterY, rx - 1.5, ry - 3, 0, 0, Math.PI * 2);
    const irisGrad = ctx.createRadialGradient(eyeX, eyeCenterY, 5, eyeX, eyeCenterY, ry - 3);
    irisGrad.addColorStop(0, '#1f0c01');
    irisGrad.addColorStop(0.45, '#4a2106');
    irisGrad.addColorStop(0.78, '#7a3e10');
    irisGrad.addColorStop(0.94, '#4a2106');
    irisGrad.addColorStop(1.0, '#1f0c01');
    ctx.fillStyle = irisGrad;
    ctx.fill();

    // Fibras radiais sutis
    ctx.save();
    ctx.translate(eyeX, eyeCenterY);
    ctx.globalAlpha = 0.25;
    ctx.strokeStyle = '#d2822d';
    ctx.lineWidth = 1;
    for (let a = 0; a < Math.PI * 2; a += 0.22) {
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * 5, Math.sin(a) * 10);
      ctx.lineTo(Math.cos(a) * (rx * 0.82), Math.sin(a) * (ry * 0.82));
      ctx.stroke();
    }
    ctx.restore();

    // Pupila profunda
    ctx.beginPath();
    ctx.ellipse(eyeX, eyeCenterY, rx * 0.56, ry * 0.54, 0, 0, Math.PI * 2);
    ctx.fillStyle = '#0d0400';
    ctx.fill();

    // Brilho principal superior esquerdo
    ctx.beginPath();
    ctx.ellipse(eyeX - 6 + brilhoShiftX, eyeCenterY - 14 + brilhoShiftY, 6, 10, -0.15, 0, Math.PI * 2);
    ctx.fillStyle = '#ffffff';
    ctx.fill();

    // Brilho secundário inferior
    ctx.save();
    ctx.globalAlpha = 0.82;
    ctx.beginPath();
    ctx.ellipse(eyeX + 6 - brilhoShiftX * 0.5, eyeCenterY + 14 - brilhoShiftY * 0.5, 3, 5, 0.15, 0, Math.PI * 2);
    ctx.fillStyle = '#ffffff';
    ctx.fill();
    ctx.restore();

    // Contorno sutil
    ctx.beginPath();
    ctx.ellipse(eyeX, eyeCenterY, rx, ry, 0, 0, Math.PI * 2);
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = '#6e3700';
    ctx.stroke();

    ctx.restore();
    ctx.restore();
  });
}

function renderizarVisemaBoca(ctx, cx, cy, tipo, fatorAnjo) {
  ctx.save();

  if (tipo === 'repouso') {
    // Sorriso doce de anjo que abre um pouco mais no "U" junto com a auréola
    const wBoca = 46 + fatorAnjo * 14;
    const yTopo = cy + 4 - fatorAnjo * 8;
    const curvaCentro = yTopo + 12 + fatorAnjo * 22;
    const curvaBaixo = cy + 34 + fatorAnjo * 24;
    const espessura = 26;

    ctx.beginPath();
    ctx.moveTo(cx - wBoca, yTopo);
    ctx.quadraticCurveTo(cx, curvaCentro, cx + wBoca, yTopo);
    ctx.bezierCurveTo(
      cx + wBoca + 7, yTopo + 2,
      cx + wBoca + 5, yTopo + 12,
      cx + wBoca - 3, yTopo + 15
    );
    ctx.quadraticCurveTo(cx, curvaBaixo + espessura * 0.3, cx - wBoca + 3, yTopo + 15);
    ctx.bezierCurveTo(
      cx - wBoca - 5, yTopo + 12,
      cx - wBoca - 7, yTopo + 2,
      cx - wBoca, yTopo
    );
    ctx.closePath();

    ctx.fillStyle = '#3b1c03';
    ctx.fill();

  } else if (tipo === 'consoante') {
    const wBoca = 36;
    ctx.beginPath();
    ctx.moveTo(cx - wBoca, cy + 16);
    ctx.quadraticCurveTo(cx, cy + 26, cx + wBoca, cy + 16);
    ctx.lineWidth = 7;
    ctx.lineCap = 'round';
    ctx.strokeStyle = '#3b1c03';
    ctx.stroke();

  } else if (tipo === 'bicoOU') {
    const rx = 20;
    const ry = 32;
    const yCentro = cy + 20;

    ctx.beginPath();
    ctx.ellipse(cx, yCentro, rx, ry, 0, 0, Math.PI * 2);
    ctx.fillStyle = '#3b1904';
    ctx.fill();
    ctx.lineWidth = 4.5;
    ctx.strokeStyle = '#6e3704';
    ctx.stroke();

  } else if (tipo === 'dentesLeve') {
    const wBoca = 32;
    const hBoca = 40;
    const yTopo = cy + 4;

    ctx.beginPath();
    ctx.ellipse(cx, yTopo + hBoca * 0.5, wBoca, hBoca * 0.5, 0, 0, Math.PI * 2);
    ctx.fillStyle = '#3b1904';
    ctx.fill();

    ctx.save();
    ctx.clip();
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(cx - wBoca, yTopo - 4, wBoca * 2, 16);
    ctx.restore();

    ctx.beginPath();
    ctx.ellipse(cx, yTopo + hBoca * 0.5, wBoca, hBoca * 0.5, 0, 0, Math.PI * 2);
    ctx.lineWidth = 4;
    ctx.strokeStyle = '#6e3704';
    ctx.stroke();

  } else if (tipo === 'dentes') {
    const wBoca = 36;
    const hBoca = 48;
    const yTopo = cy + 2;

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
    const wBoca = isGrande ? 34 : 28;
    const hBoca = isGrande ? 74 : 58;
    const yTopo = cy - 2;

    ctx.beginPath();
    ctx.ellipse(cx, yTopo + hBoca * 0.5, wBoca, hBoca * 0.52, 0, 0, Math.PI * 2);
    ctx.fillStyle = '#3b1904';
    ctx.fill();

    ctx.save();
    ctx.clip();

    // Dentes superiores brancos
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(cx - wBoca - 4, yTopo - 6, (wBoca + 4) * 2, 22);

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

const fatorAnjo = calcularFatorAnjo(agora);
  const fatorOlhos = calcularFatorOlhos(agora);

  // Atualiza a auréola 3D continuamente (tempo lento de 900ms)
  atualizarAureola(agora, fatorAnjo);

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
  const eyeOffsetX = 58;
  const eyeCenterY = h * 0.445;

// 2. Olhos de anjo (fecham rápido em 250ms quando a auréola completa)
  desenharOlhosAnjo(fCtx, cx, eyeCenterY, eyeOffsetX, agora, fatorOlhos);

  // 3. Boca articulada (sorriso doce / "U" no repouso, visemas normais na fala)
  renderizarVisemaBoca(fCtx, cx, h * 0.60, frameBocaVisivel, fatorAnjo);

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

  criarAureola();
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