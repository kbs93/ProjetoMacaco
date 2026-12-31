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
let iciclesGroup;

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


// Olhos detalhados em azul (com tremor de frio e piscada automática)
function desenharOlhosCongelados(ctx, cx, eyeCenterY, eyeOffsetX, tempoMs) {
  const rx = 28;
  const ry = 46;

  // Tremor sutil de frio
  const tremorX = Math.sin(tempoMs * 0.045) * 1.2;
  const tremorY = Math.cos(tempoMs * 0.038) * 0.8;

  // Lógica da piscada automática (pisca a cada ~3.5 segundos)
  const cicloPiscada = tempoMs % 3500;
  let fatorAbertura = 1.0;
  if (cicloPiscada < 180) {
    fatorAbertura = Math.abs(cicloPiscada - 90) / 90;
  }

  // Movimento suave contínuo do brilho interno dos olhos
  const brilhoShiftX = Math.sin(tempoMs * 0.0045) * 1.5;
  const brilhoShiftY = Math.cos(tempoMs * 0.0035) * 1.8;
  const brilhoEscala = 1.0 + Math.sin(tempoMs * 0.006) * 0.08;

  [cx - eyeOffsetX, cx + eyeOffsetX].forEach((eyeX) => {
    const x = eyeX + tremorX;
    const y = eyeCenterY + tremorY;

    ctx.save();

    // Linha da pálpebra fechada no ápice da piscada
    if (fatorAbertura < 0.12) {
      ctx.beginPath();
      ctx.moveTo(x - rx - 2, y);
      ctx.quadraticCurveTo(x, y + 10, x + rx + 2, y);
      ctx.lineWidth = 6;
      ctx.lineCap = 'round';
      ctx.strokeStyle = '#002266';
      ctx.stroke();
      ctx.restore();
      return;
    }

    ctx.translate(x, y);
    ctx.scale(1, fatorAbertura);

    // Sombra suave da órbita em azul
    ctx.beginPath();
    ctx.ellipse(0, 2, rx + 5, ry + 7, 0, 0, Math.PI * 2);
    const orbitGrad = ctx.createRadialGradient(0, 0, rx * 0.75, 0, 2, rx + 7);
    orbitGrad.addColorStop(0, '#0047b3');
    orbitGrad.addColorStop(1, '#33b5f5');
    ctx.globalAlpha = 0.28;
    ctx.fillStyle = orbitGrad;
    ctx.fill();
    ctx.globalAlpha = 1.0;

    // Borda escura (anel limbal azul-marinho)
    ctx.beginPath();
    ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
    ctx.fillStyle = '#001540';
    ctx.fill();

    // Íris azul rica em degradê
    ctx.beginPath();
    ctx.ellipse(0, 0, rx - 1.5, ry - 2.5, 0, 0, Math.PI * 2);
    const irisGrad = ctx.createRadialGradient(0, 0, 4, 0, 0, ry - 2.5);
    irisGrad.addColorStop(0, '#001a4d');
    irisGrad.addColorStop(0.45, '#003899');
    irisGrad.addColorStop(0.78, '#0077ff');
    irisGrad.addColorStop(0.94, '#0044b3');
    irisGrad.addColorStop(1.0, '#001a4d');
    ctx.fillStyle = irisGrad;
    ctx.fill();

    // Fibras radiais sutis em azul-claro
    ctx.save();
    ctx.strokeStyle = '#80d4ff';
    ctx.globalAlpha = 0.35;
    ctx.lineWidth = 1.1;
    for (let a = 0; a < Math.PI * 2; a += 0.22) {
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * 6, Math.sin(a) * 10);
      ctx.lineTo(Math.cos(a) * (rx * 0.85), Math.sin(a) * (ry * 0.85));
      ctx.stroke();
    }
    ctx.restore();

    // Pupila grande e profunda (azul quase preto)
    ctx.beginPath();
    ctx.ellipse(0, 0, rx * 0.56, ry * 0.54, 0, 0, Math.PI * 2);
    ctx.fillStyle = '#000a24';
    ctx.fill();

    // Brilho principal superior esquerdo
    ctx.beginPath();
    ctx.ellipse(
      -7 + brilhoShiftX,
      -13 + brilhoShiftY,
      6.5 * brilhoEscala,
      10.5 * brilhoEscala,
      -0.25,
      0,
      Math.PI * 2
    );
    ctx.fillStyle = '#f2fbff';
    ctx.fill();

    // Brilho secundário inferior direito
    ctx.beginPath();
    ctx.ellipse(
      7 - brilhoShiftX * 0.5,
      14 - brilhoShiftY * 0.5,
      3.5 * brilhoEscala,
      5.5 * brilhoEscala,
      0.2,
      0,
      Math.PI * 2
    );
    ctx.fillStyle = '#d9f2ff';
    ctx.globalAlpha = 0.85;
    ctx.fill();
    ctx.globalAlpha = 1.0;

    // Contorno externo sutil da pálpebra
    ctx.beginPath();
    ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = '#003899';
    ctx.stroke();

    ctx.restore();
  });
}































// Pingentes de gelo escorrendo da boca (na textura 2D)
function desenharPingentesBoca(ctx, cx, yBase) {
  ctx.save();

  const pingentes = [
    { x: -64, w: 18, h: 42 },
    { x: -46, w: 22, h: 82 },
    { x: 26,  w: 20, h: 52 },
    { x: 46,  w: 22, h: 74 }
  ];

  pingentes.forEach((p) => {
    const px = cx + p.x;
    const py = yBase;

    const grad = ctx.createLinearGradient(px, py, px, py + p.h);
    grad.addColorStop(0, '#e6f9ff');
    grad.addColorStop(0.55, '#b3ebff');
    grad.addColorStop(1, '#66d1ff');

    ctx.beginPath();
    ctx.moveTo(px - p.w * 0.65, py - 4);
    ctx.quadraticCurveTo(px, py + 4, px + p.w * 0.65, py - 4);
    ctx.lineTo(px + p.w * 0.12, py + p.h);
    ctx.quadraticCurveTo(px, py + p.h + 5, px - p.w * 0.12, py + p.h);
    ctx.closePath();

    ctx.fillStyle = grad;
    ctx.fill();

    ctx.lineWidth = 2.5;
    ctx.strokeStyle = '#7ad4f5';
    ctx.stroke();

    // Brilho lateral no gelo
    ctx.beginPath();
    ctx.moveTo(px - p.w * 0.25, py + 6);
    ctx.lineTo(px - p.w * 0.08, py + p.h * 0.72);
    ctx.lineWidth = 2.5;
    ctx.lineCap = 'round';
    ctx.strokeStyle = '#ffffff';
    ctx.stroke();
  });

  ctx.restore();
}

// Renderiza os 7 formatos de boca calibrados para a esfera 3D (com repouso de dentes trincados)
function renderizarVisemaBoca(ctx, cx, cy, tipo, tempoMs) {
  ctx.save();

  const tremorX = Math.sin(tempoMs * 0.055) * 1.5;
  const rxCenter = cx + tremorX;

  if (tipo === 'repouso' || tipo === 'dentes') {
    // Boca retangular arredondada com dentes trincados de frio (igual à imagem)
    const wBoca = 104;
    const hBoca = 56;
    const r = 24;
    const xLeft = rxCenter - wBoca;
    const yTop = cy - hBoca * 0.2;

    // Borda escura azul-marinho da boca
    ctx.beginPath();
    ctx.roundRect(xLeft, yTop, wBoca * 2, hBoca, r);
    ctx.fillStyle = '#0042a6';
    ctx.fill();
    ctx.lineWidth = 10;
    ctx.strokeStyle = '#0042a6';
    ctx.stroke();

    // Interior com dentes brancos
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(xLeft + 5, yTop + 5, wBoca * 2 - 10, hBoca - 10, r - 4);
    ctx.clip();

    // Fundo branco dos dentes
    ctx.fillStyle = '#f8fbff';
    ctx.fillRect(xLeft, yTop, wBoca * 2, hBoca);

    // Linhas cinza-azuladas separando os dentes (grade)
    ctx.strokeStyle = '#a3b8cc';
    ctx.lineWidth = 4;

    const numDentes = 6;
    const larguraDente = (wBoca * 2 - 10) / numDentes;
    for (let i = 1; i < numDentes; i++) {
      const dx = xLeft + 5 + i * larguraDente;
      ctx.beginPath();
      ctx.moveTo(dx, yTop);
      ctx.lineTo(dx, yTop + hBoca);
      ctx.stroke();
    }

    // Linha horizontal central dividindo arcada superior e inferior
    ctx.beginPath();
    ctx.moveTo(xLeft, yTop + hBoca * 0.5);
    ctx.lineTo(xLeft + wBoca * 2, yTop + hBoca * 0.5);
    ctx.lineWidth = 4.5;
    ctx.strokeStyle = '#90a6bc';
    ctx.stroke();

    // Linha fina azul-escura no meio dos dentes
    ctx.beginPath();
    ctx.moveTo(xLeft, yTop + hBoca * 0.5);
    ctx.lineTo(xLeft + wBoca * 2, yTop + hBoca * 0.5);
    ctx.lineWidth = 2.2;
    ctx.strokeStyle = '#0042a6';
    ctx.stroke();

    ctx.restore();

    // Pingentes de gelo saindo da boca
    desenharPingentesBoca(ctx, rxCenter, yTop + hBoca - 4);

  } else if (tipo === 'consoante') {
    const wBoca = 48;
    ctx.beginPath();
    ctx.moveTo(rxCenter - wBoca, cy + 18);
    ctx.lineTo(rxCenter + wBoca, cy + 18);
    ctx.lineWidth = 10;
    ctx.lineCap = 'round';
    ctx.strokeStyle = '#0042a6';
    ctx.stroke();
    desenharPingentesBoca(ctx, rxCenter, cy + 20);

  } else if (tipo === 'bicoOU') {
    const rx = 24;
    const ry = 34;
    const yCentro = cy + 18;

    ctx.beginPath();
    ctx.ellipse(rxCenter, yCentro, rx, ry, 0, 0, Math.PI * 2);
    ctx.fillStyle = '#002c73';
    ctx.fill();
    ctx.lineWidth = 6;
    ctx.strokeStyle = '#0047b3';
    ctx.stroke();

  } else if (tipo === 'dentesLeve') {
    const wBoca = 64;
    const hBoca = 44;
    const yTopo = cy - 2;

    ctx.beginPath();
    ctx.roundRect(rxCenter - wBoca, yTopo, wBoca * 2, hBoca, 18);
    ctx.fillStyle = '#003580';
    ctx.fill();

    ctx.save();
    ctx.clip();
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(rxCenter - wBoca, yTopo, wBoca * 2, 18);
    ctx.restore();

    ctx.beginPath();
    ctx.roundRect(rxCenter - wBoca, yTopo, wBoca * 2, hBoca, 18);
    ctx.lineWidth = 6;
    ctx.strokeStyle = '#0047b3';
    ctx.stroke();

    desenharPingentesBoca(ctx, rxCenter, yTopo + hBoca - 4);

  } else {
    // abertaMedia e abertaGrande
    const isGrande = tipo === 'abertaGrande';
    const wBoca = isGrande ? 52 : 44;
    const hBoca = isGrande ? 76 : 60;
    const yTopo = cy - 6;

    ctx.beginPath();
    ctx.ellipse(rxCenter, yTopo + hBoca * 0.5, wBoca, hBoca * 0.5, 0, 0, Math.PI * 2);
    ctx.fillStyle = '#002c73';
    ctx.fill();

    ctx.save();
    ctx.clip();

    // Dentes superiores brancos
    ctx.fillStyle = '#f8fbff';
    ctx.fillRect(rxCenter - wBoca - 4, yTopo - 4, (wBoca + 4) * 2, 22);

    // Língua azul-arroxeada de frio na base
    const linguaGrad = ctx.createRadialGradient(
      rxCenter, yTopo + hBoca * 0.85, 4,
      rxCenter, yTopo + hBoca * 0.85, 28
    );
    linguaGrad.addColorStop(0, '#a6b8ff');
    linguaGrad.addColorStop(1, '#5b72d9');

    ctx.fillStyle = linguaGrad;
    ctx.beginPath();
    ctx.ellipse(rxCenter, yTopo + hBoca * 0.94, wBoca * 0.7, hBoca * 0.28, 0, Math.PI, 0, false);
    ctx.fill();

    ctx.restore();

    ctx.beginPath();
    ctx.ellipse(rxCenter, yTopo + hBoca * 0.5, wBoca, hBoca * 0.5, 0, 0, Math.PI * 2);
    ctx.lineWidth = 6;
    ctx.strokeStyle = '#0047b3';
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

  // 1. Base azul-gelo vibrante (degradê fiel à imagem)
  const bgGrad = fCtx.createRadialGradient(w * 0.5, h * 0.42, 40, w * 0.5, h * 0.5, 480);
  bgGrad.addColorStop(0, '#99e6ff');
  bgGrad.addColorStop(0.5, '#33b5f5');
  bgGrad.addColorStop(0.85, '#198ce6');
  bgGrad.addColorStop(1, '#0d6bc2');
  fCtx.fillStyle = bgGrad;
  fCtx.fillRect(0, 0, w, h);

  const cx = w * 0.5;
  const eyeOffsetX = 68;
  const eyeCenterY = h * 0.445;

  // 2. OLHOS AZUL-ESCURO
  desenharOlhosCongelados(fCtx, cx, eyeCenterY, eyeOffsetX, agora);

  // 3. BOCA ARTICULADA / DENTES TRINCADOS
  renderizarVisemaBoca(fCtx, cx, h * 0.59, frameBocaVisivel, agora);

  if (faceTexture) {
    faceTexture.needsUpdate = true;
  }
}

// Pingentes de gelo em 3D na parte inferior da esfera (igual à silhueta da imagem)
function buildIcicles3D() {
  iciclesGroup = new THREE.Group();

  const matIce = new THREE.MeshPhysicalMaterial({
    color: 0xb3ebff,
    roughness: 0.15,
    metalness: 0.05,
    clearcoat: 1.0,
    clearcoatRoughness: 0.1
  });

  const pingentes = [
    { x: -0.96, y: -0.58, z: 0.18, r: 0.11, h: 0.52 },
    { x: -0.74, y: -0.82, z: 0.25, r: 0.13, h: 0.62 },
    { x: -0.05, y: -1.14, z: 0.22, r: 0.10, h: 0.36 },
    { x:  0.68, y: -0.86, z: 0.24, r: 0.12, h: 0.58 },
    { x:  0.94, y: -0.60, z: 0.16, r: 0.10, h: 0.46 }
  ];

  pingentes.forEach((p) => {
    const geom = new THREE.ConeGeometry(p.r, p.h, 16);
    geom.rotateX(Math.PI); // Ponta para baixo
    const mesh = new THREE.Mesh(geom, matIce);
    mesh.position.set(p.x, p.y, p.z);
    mesh.castShadow = true;
    iciclesGroup.add(mesh);
  });

  monkeyRoot.add(iciclesGroup);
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
    roughness: 0.45,
    metalness: 0.05
  });

  const sphereGeom = new THREE.SphereGeometry(1.08, 64, 64);
  sphereGeom.rotateY(-Math.PI / 2);
  sphereGeom.scale(1.0, 1.0, 0.92);

  const emojiMesh = new THREE.Mesh(sphereGeom, matEmojiBody);
  emojiMesh.castShadow = true;
  emojiMesh.receiveShadow = true;
  monkeyRoot.add(emojiMesh);

  buildIcicles3D();
  desenharBoca('repouso');
  buildOptionalGlasses();

  monkeyRoot.position.set(0, 0.15, 0);
  scene.add(monkeyRoot);
}

function setupLighting() {
  const ambientLight = new THREE.AmbientLight(0xd9f2ff, 1.25);
  scene.add(ambientLight);

  const keyLight = new THREE.DirectionalLight(0xffffff, 0.75);
  keyLight.position.set(2.0, 3.5, 4.5);
  keyLight.castShadow = true;
  keyLight.shadow.mapSize.width = 1024;
  keyLight.shadow.mapSize.height = 1024;
  scene.add(keyLight);

  const fillLight = new THREE.PointLight(0x4dc3ff, 0.5, 12);
  fillLight.position.set(-3.5, 1.5, 2.5);
  scene.add(fillLight);

  const rimLight = new THREE.DirectionalLight(0xe6f7ff, 0.5);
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