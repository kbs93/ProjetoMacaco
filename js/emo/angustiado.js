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

// Olhos castanhos reaproveitados do espanto.js com brilho fixo, piscada automática e sobrancelhas de angústia
function desenharOlhosAngustiado(ctx, cx, eyeCenterY, eyeOffsetX, tempoMs) {
  const rx = 28;
  const ry = 46;



// Duas piscadas rápidas seguidas + sobrancelha levantando a cada ~4 segundos
  const t = tempoMs % 4000;
  let fatorAbertura = 1.0;
  let sobeSobrancelha = 0.0;

  // 1ª piscada rápida (0ms -> 140ms)
  if (t < 140) {
    fatorAbertura = Math.abs(t - 70) / 70;
    sobeSobrancelha = (t / 140) * 14;
  }
  // Micro-pausa aberta (140ms -> 230ms)
  else if (t < 230) {
    fatorAbertura = 1.0;
    sobeSobrancelha = 14;
  }
  // 2ª piscada rápida (230ms -> 370ms)
  else if (t < 370) {
    fatorAbertura = Math.abs(t - 300) / 70;
    sobeSobrancelha = 14 + ((t - 230) / 140) * 14;
  }
  // Segura sobrancelha levantada (370ms -> 1600ms)
  else if (t < 1600) {
    fatorAbertura = 1.0;
    sobeSobrancelha = 28;
  }
  // Volta suavemente ao normal (1600ms -> 2000ms)
  else if (t < 2000) {
    const p = (t - 1600) / 400;
    fatorAbertura = 1.0;
    sobeSobrancelha = 28 * (1 - p);
  }

  [cx - eyeOffsetX, cx + eyeOffsetX].forEach((eyeX, idx) => {
    const dir = idx === 0 ? -1 : 1; // -1 = esquerdo, +1 = direito
    const x = eyeX;
    const y = eyeCenterY;

    ctx.save();

    // Sobrancelhas arqueadas e inclinadas para cima levantando após as 2 piscadas
    ctx.beginPath();
    ctx.moveTo(x - dir * 20, y - 98 - sobeSobrancelha);
    ctx.quadraticCurveTo(
      x + dir * 10,
      y - 104 - sobeSobrancelha,
      x + dir * 36,
      y - 70 - sobeSobrancelha * 0.6
    );
    ctx.lineWidth = 12;
    ctx.lineCap = 'round';
    ctx.strokeStyle = '#3b2404';
    ctx.stroke();


    // Linha da pálpebra fechada no ápice da piscada
    if (fatorAbertura < 0.12) {
      ctx.beginPath();
      ctx.moveTo(x - rx - 2, y);
      ctx.quadraticCurveTo(x, y + 10, x + rx + 2, y);
      ctx.lineWidth = 6.5;
      ctx.lineCap = 'round';
      ctx.strokeStyle = '#3b2404';
      ctx.stroke();
      ctx.restore();
      return;
    }

    ctx.translate(x, y);
    ctx.scale(1, fatorAbertura);

    // Sombra suave da órbita
    ctx.beginPath();
    ctx.ellipse(0, 2, rx + 5, ry + 7, 0, 0, Math.PI * 2);
    const orbitGrad = ctx.createRadialGradient(0, 0, rx * 0.75, 0, 2, rx + 7);
    orbitGrad.addColorStop(0, '#8244007a');
    orbitGrad.addColorStop(1, '#82440000');
    ctx.fillStyle = orbitGrad;
    ctx.fill();

    // Anel limbal escuro
    ctx.beginPath();
    ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
    ctx.fillStyle = '#241502';
    ctx.fill();

    // Íris castanha rica
    ctx.beginPath();
    ctx.ellipse(0, 0, rx - 1.5, ry - 2.5, 0, 0, Math.PI * 2);
    const irisGrad = ctx.createRadialGradient(0, 0, 4, 0, 0, ry - 2.5);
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
      ctx.moveTo(Math.cos(a) * 6, Math.sin(a) * 10);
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
    ctx.ellipse(-7, -12, 6.2, 10, -0.2, 0, Math.PI * 2);
    ctx.fillStyle = '#ffffff';
    ctx.fill();

    // Brilho secundário FIXO
    ctx.beginPath();
    ctx.ellipse(6.5, 13, 3.2, 5.2, 0.2, 0, Math.PI * 2);
    ctx.fillStyle = '#ffffffd1';
    ctx.fill();

    // Contorno sutil
    ctx.beginPath();
    ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = '#4a2a04';
    ctx.stroke();

    ctx.restore();
  });
}

// Renderiza a boca de angústia no repouso (igual à imagem) e os visemas normais na fala
function renderizarVisemaBoca(ctx, cx, cy, tipo, tempoMs) {
  ctx.save();

  if (tipo === 'repouso') {
    // Boca aberta em arco para baixo, arredondada nas pontas (igual à imagem de referência)
    const wBoca = 56;
    const hTopo = -14;
    const hBase = 48;
    const curvaBase = 26;

    ctx.beginPath();
    ctx.moveTo(cx - wBoca, cy + hBase);
    ctx.bezierCurveTo(
      cx - wBoca, cy + hTopo - 32,
      cx + wBoca, cy + hTopo - 32,
      cx + wBoca, cy + hBase
    );
    ctx.quadraticCurveTo(cx + wBoca, cy + hBase + 14, cx + wBoca * 0.65, cy + hBase + 6);
    ctx.quadraticCurveTo(cx, cy + curvaBase, cx - wBoca * 0.65, cy + hBase + 6);
    ctx.quadraticCurveTo(cx - wBoca, cy + hBase + 14, cx - wBoca, cy + hBase);
    ctx.closePath();

    ctx.fillStyle = '#3b2404';
    ctx.fill();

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

  // 1. Base amarela uniforme e aveludada (igual à imagem de referência)
  const bgGrad = fCtx.createRadialGradient(w * 0.5, h * 0.45, 60, w * 0.5, h * 0.5, 470);
  bgGrad.addColorStop(0, '#ffe135');
  bgGrad.addColorStop(0.65, '#f9c211');
  bgGrad.addColorStop(1, '#df8f00');
  fCtx.fillStyle = bgGrad;
  fCtx.fillRect(0, 0, w, h);

  const cx = w * 0.5;
  const eyeOffsetX = 62;
  const eyeCenterY = h * 0.445;

  // 2. Olhos com brilho fixo, piscada automática e sobrancelhas erguidas
  desenharOlhosAngustiado(fCtx, cx, eyeCenterY, eyeOffsetX, agora);

  // 3. Boca articulada (arco de angústia no repouso)
  renderizarVisemaBoca(fCtx, cx, h * 0.605, frameBocaVisivel, agora);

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
