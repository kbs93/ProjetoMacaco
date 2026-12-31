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

// Ciclo do nariz crescendo (repete a cada 5,0s)
const CICLO_MENTIROSO = 7000;
const INICIO_CRESCE = 900;
const FIM_CRESCE = 1900;
const FIM_SEGURA = 5400; // Fica esticado de 1900 até 5400 (3,5 segundos)
const FIM_RETRAI = 6200; // Termina de voltar em 6200 (0,8s para retrair)

function calcularFatorNariz(tempoMs) {
  const t = tempoMs % CICLO_MENTIROSO;
  if (t >= INICIO_CRESCE && t < FIM_CRESCE) {
    const p = (t - INICIO_CRESCE) / (FIM_CRESCE - INICIO_CRESCE);
    return 1 - Math.pow(1 - p, 2); // Cresce suave
  }
  if (t >= FIM_CRESCE && t < FIM_SEGURA) {
    return 1.0; // Segura esticado
  }
  if (t >= FIM_SEGURA && t < FIM_RETRAI) {
    const p = (t - FIM_SEGURA) / (FIM_RETRAI - FIM_SEGURA);
    return 1.0 - p; // Volta ao normal
  }
  return 0.0;
}

let matEmojiBody;
let noseGroup, noseShaft, noseTip;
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

// Olhos detalhados do zangado.js + sobrancelhas arqueadas do mentiroso
function desenharOlhosMentiroso(ctx, cx, eyeCenterY, eyeOffsetX, fatorNariz) {
  const rx = 28;
  const ry = 42;
  const agora = performance.now();
  const brilhoShiftX = Math.sin(agora * 0.004) * 1.2;
  const brilhoShiftY = Math.cos(agora * 0.003) * 1.4;
  const leveTremor = Math.sin(agora * 0.008) * 0.8 * fatorNariz;
  const sobeSobrancelha = 26 + fatorNariz * 5;

  [cx - eyeOffsetX, cx + eyeOffsetX].forEach((eyeX, idx) => {
    const dir = idx === 0 ? -1 : 1; // -1 = esquerdo, +1 = direito
    ctx.save();

    // Sombra suave da órbita
    ctx.save();
    ctx.globalAlpha = 0.25;
    ctx.beginPath();
    ctx.ellipse(eyeX, eyeCenterY + 2, rx + 5, ry + 7, 0, 0, Math.PI * 2);
    const orbitGrad = ctx.createRadialGradient(eyeX, eyeCenterY, rx * 0.75, eyeX, eyeCenterY + 2, rx + 7);
    orbitGrad.addColorStop(0, '#5a6142');
    orbitGrad.addColorStop(1, '#f9c211');
    ctx.fillStyle = orbitGrad;
    ctx.fill();
    ctx.restore();

    // Anel limbal escuro
    ctx.beginPath();
    ctx.ellipse(eyeX, eyeCenterY, rx, ry, 0, 0, Math.PI * 2);
    ctx.fillStyle = '#241502';
    ctx.fill();

    // Íris castanha rica
    ctx.beginPath();
    ctx.ellipse(eyeX, eyeCenterY, rx - 1.5, ry - 2.5, 0, 0, Math.PI * 2);
    const irisGrad = ctx.createRadialGradient(eyeX, eyeCenterY, 4, eyeX, eyeCenterY, ry - 2.5);
    irisGrad.addColorStop(0, '#1f0c01');
    irisGrad.addColorStop(0.45, '#4a2106');
    irisGrad.addColorStop(0.8, '#7a3e10');
    irisGrad.addColorStop(1.0, '#1f0c01');
    ctx.fillStyle = irisGrad;
    ctx.fill();

    // Fibras radiais sutis
    ctx.save();
    ctx.translate(eyeX, eyeCenterY);
    ctx.strokeStyle = '#d2822d';
    ctx.globalAlpha = 0.28;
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
    ctx.ellipse(eyeX, eyeCenterY, rx * 0.56, ry * 0.54, 0, 0, Math.PI * 2);
    ctx.fillStyle = '#0d0400';
    ctx.fill();

    // Brilho principal superior esquerdo
    ctx.beginPath();
    ctx.ellipse(eyeX - 7 + brilhoShiftX, eyeCenterY - 12 + brilhoShiftY, 6.2, 10, -0.2, 0, Math.PI * 2);
    ctx.fillStyle = '#ffffff';
    ctx.fill();

    // Brilho secundário inferior direito
    ctx.save();
    ctx.globalAlpha = 0.82;
    ctx.beginPath();
    ctx.ellipse(eyeX + 6.5 - brilhoShiftX * 0.5, eyeCenterY + 13 - brilhoShiftY * 0.5, 3.2, 5.2, 0.2, 0, Math.PI * 2);
    ctx.fillStyle = '#ffffff';
    ctx.fill();
    ctx.restore();

    // Contorno sutil
    ctx.beginPath();
    ctx.ellipse(eyeX, eyeCenterY, rx, ry, 0, 0, Math.PI * 2);
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = '#4a2a04';
    ctx.stroke();

    // Sobrancelhas arqueadas (mais altas no centro, caídas nas pontas externas)
    ctx.beginPath();
    ctx.moveTo(eyeX - dir * 24, eyeCenterY - 62 - sobeSobrancelha - leveTremor);
    ctx.quadraticCurveTo(
      eyeX + dir * 4,
      eyeCenterY - 56 - sobeSobrancelha,
      eyeX + dir * 32,
      eyeCenterY - 38 - sobeSobrancelha + leveTremor * 0.5
    );
    ctx.lineWidth = 11;
    ctx.lineCap = 'round';
    ctx.strokeStyle = '#3b2404';
    ctx.stroke();

    ctx.restore();
  });
}





// Constrói o nariz 3D apontando para frente (eixo Z)
function criarNariz3D() {
  noseGroup = new THREE.Group();
  noseGroup.position.set(0, -0.02, 0.96);

  const matNariz = new THREE.MeshStandardMaterial({
    color: 0xf9c211,
    roughness: 0.55,
    metalness: 0.0
  });

  const shaftGeom = new THREE.CylinderGeometry(0.11, 0.13, 1.0, 28);
  shaftGeom.rotateX(Math.PI / 2);
  shaftGeom.translate(0, 0, 0.5);
  noseShaft = new THREE.Mesh(shaftGeom, matNariz);
  noseShaft.castShadow = true;
  noseShaft.receiveShadow = true;
  noseGroup.add(noseShaft);

  const tipGeom = new THREE.SphereGeometry(0.11, 24, 24);
  noseTip = new THREE.Mesh(tipGeom, matNariz);
  noseTip.castShadow = true;
  noseTip.receiveShadow = true;
  noseGroup.add(noseTip);

  noseGroup.visible = false;
  monkeyRoot.add(noseGroup);
}

// Atualiza o comprimento do nariz 3D para frente conforme o ciclo
function atualizarNariz3D(fatorNariz) {
  if (!noseGroup || !noseShaft || !noseTip) return;

  if (fatorNariz <= 0.01) {
    noseGroup.visible = false;
    return;
  }

  noseGroup.visible = true;
  const comprimento = 0.05 + fatorNariz * 1.15;
  noseShaft.scale.set(1, 1, comprimento);
  noseTip.position.set(0, 0, comprimento);
}




















// Renderiza os 7 formatos de boca calibrados para a esfera 3D
function renderizarVisemaBoca(ctx, cx, cy, tipo, fatorNariz) {
  ctx.save();

if (tipo === 'repouso') {
    // Use valor NEGATIVO para ir para a esquerda (ex: -18) ou POSITIVO para a direita (ex: +18)
    const deslocaX = -26;
    const contracao = fatorNariz * 4;
    const wBoca = 36 - contracao;
    const yPontas = cy + 32 + contracao * 0.4;
    const yCentro = cy - 4 + contracao * 0.3;

    ctx.beginPath();
    ctx.moveTo(cx + deslocaX - wBoca, yPontas);
    ctx.quadraticCurveTo(cx + deslocaX, yCentro, cx + deslocaX + wBoca, yPontas - 6);
    ctx.lineWidth = 18;
    ctx.lineCap = 'round';
    ctx.strokeStyle = '#3b2404';
    ctx.stroke();

  } else if (tipo === 'consoante') {
    const wBoca = 44;
    ctx.beginPath();
    ctx.moveTo(cx - wBoca, cy + 28);
    ctx.quadraticCurveTo(cx, cy + 12, cx + wBoca, cy + 28);
    ctx.lineWidth = 9;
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

  const fatorNariz = calcularFatorNariz(agora);
  frameBocaAtual = frameBocaVisivel;

  const w = 1024;
  const h = 1024;
  fCtx.clearRect(0, 0, w, h);

  // 1. Base amarela uniforme com borda dourada/alaranjada
  const bgGrad = fCtx.createRadialGradient(w * 0.5, h * 0.45, 60, w * 0.5, h * 0.5, 470);
  bgGrad.addColorStop(0, '#ffe135');
  bgGrad.addColorStop(0.68, '#f9c211');
  bgGrad.addColorStop(1, '#d98a00');
  fCtx.fillStyle = bgGrad;
  fCtx.fillRect(0, 0, w, h);

  const cx = w * 0.5;
  const eyeOffsetX = 64;
  const eyeCenterY = h * 0.465;

  // 2. Olhos e sobrancelhas
  desenharOlhosMentiroso(fCtx, cx, eyeCenterY, eyeOffsetX, fatorNariz);

  // 3. Boca articulada
  renderizarVisemaBoca(fCtx, cx, h * 0.61, frameBocaVisivel, fatorNariz);

// 4. Atualiza o nariz 3D crescendo para frente
  atualizarNariz3D(fatorNariz);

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
criarNariz3D();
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