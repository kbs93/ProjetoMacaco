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

// Ciclo da olhada de lado + sobrancelha subindo (repete a cada 4,8s)
const CICLO_OLHADA = 4800;

function calcularEstadoOlhada(tempoMs) {
  const t = tempoMs % CICLO_OLHADA;

  // 0.0 -> 0.9s: parado olhando para frente
  if (t < 900) return { olharX: 0, sobe: 0 };
  // 0.9s -> 1.4s: desliza o olhar para a direita e levanta as sobrancelhas
// 0.9s -> 1.4s: desliza o olhar bem mais para a direita e levanta as sobrancelhas
  if (t < 1400) {
    const p = (t - 900) / 500;
    const e = 1 - Math.pow(1 - p, 2);
    return { olharX: e * 26, sobe: e };
  }
  // 1.4s -> 3.0s: segura olhando de lado com a sobrancelha levantada
  if (t < 3000) return { olharX: 26, sobe: 1 };
  // 3.0s -> 3.6s: volta para o centro
  if (t < 3600) {
    const p = (t - 3000) / 600;
    return { olharX: (1 - p) * 26, sobe: 1 - p };
  }
  // 3.6s -> 4.8s: pausa no centro
  return { olharX: 0, sobe: 0 };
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

// Olhos semicerrados olhando de lado + sobrancelhas levantando em sincronia
function desenharOlhosLado(ctx, cx, eyeCenterY, eyeOffsetX, estado) {
  const rx = 28;
  const ry = 32;
  const olharX = estado.olharX; // Deslocamento horizontal da íris/pupila
  const sobeSobrancelha = 22 + estado.sobe * 16; // Sobe quando olha de lado

  [cx - eyeOffsetX, cx + eyeOffsetX].forEach((eyeX, idx) => {
    const dir = idx === 0 ? -1 : 1; // -1 = esquerdo, +1 = direito
    ctx.save();

    // Topo da pálpebra reta (efeito semicerrado de desconfiado)
    const yPalpebra = eyeCenterY - 12;

    // Recorte: desenha o olho apenas abaixo da pálpebra superior
  // Recorte mais largo para a íris não cortar na lateral ao olhar para a direita
    ctx.save();
    ctx.beginPath();
    ctx.rect(eyeX - rx - 40, yPalpebra, (rx + 40) * 2, ry * 2 + 20);
    ctx.clip();

    // Posição da íris/pupila deslocada para o lado
    const irisX = eyeX + olharX;
    const irisY = eyeCenterY + 2;

    // Anel limbal escuro
    ctx.beginPath();
    ctx.ellipse(irisX, irisY, rx, ry, 0, 0, Math.PI * 2);
    ctx.fillStyle = '#241502';
    ctx.fill();

    // Íris castanha rica
    ctx.beginPath();
    ctx.ellipse(irisX, irisY, rx - 1.5, ry - 2.5, 0, 0, Math.PI * 2);
    const irisGrad = ctx.createRadialGradient(irisX, irisY, 4, irisX, irisY, ry - 2.5);
    irisGrad.addColorStop(0, '#1f0c01');
    irisGrad.addColorStop(0.45, '#4a2106');
    irisGrad.addColorStop(0.8, '#7a3e10');
    irisGrad.addColorStop(1.0, '#1f0c01');
    ctx.fillStyle = irisGrad;
    ctx.fill();

    // Pupila profunda
    ctx.beginPath();
    ctx.ellipse(irisX, irisY, rx * 0.56, ry * 0.54, 0, 0, Math.PI * 2);
    ctx.fillStyle = '#0d0400';
    ctx.fill();

    // Brilho principal superior esquerdo
 // Brilho principal que vira para o lado direito junto com o olhar
    const brilhoOffsetX = -6 + estado.sobe * 14; // Vai de -6 (esquerda) até +8 (direita)
    const brilhoAngulo = -0.2 + estado.sobe * 0.4; // Inclina levemente para a direita
    ctx.beginPath();
    ctx.ellipse(irisX + brilhoOffsetX, irisY - 8, 5.5, 7.5, brilhoAngulo, 0, Math.PI * 2);
    ctx.fillStyle = '#ffffff';
    ctx.fill();

    ctx.restore(); // Fim do recorte da pálpebra

    // Linha grossa da pálpebra superior semicerrada


    // Sobrancelhas arqueadas (mais altas no meio, caídas nas pontas externas)
    ctx.beginPath();
    ctx.moveTo(eyeX - dir * 24, eyeCenterY - 46 - sobeSobrancelha);
    ctx.quadraticCurveTo(
      eyeX + dir * 4,
      eyeCenterY - 58 - sobeSobrancelha,
      eyeX + dir * 38,
      eyeCenterY - 30 - sobeSobrancelha * 0.85
    );
    ctx.lineWidth = 13;
    ctx.lineCap = 'round';
    ctx.strokeStyle = '#3b2404';
    ctx.stroke();

    ctx.restore();
  });
}

// Renderiza os 7 formatos de boca calibrados para a esfera 3D
function renderizarVisemaBoca(ctx, cx, cy, tipo) {
  ctx.save();

  if (tipo === 'repouso') {
    // Boca encurvada para baixo em expressão de desconfiado/entediado
    const wBoca = 38;
    const yPontas = cy + 36;
    const yCentro = cy - 12;

    ctx.beginPath();
    ctx.moveTo(cx - wBoca, yPontas);
    ctx.quadraticCurveTo(cx, yCentro, cx + wBoca, yPontas);
    ctx.lineWidth = 22;
    ctx.lineCap = 'round';
    ctx.strokeStyle = '#3b2404';
    ctx.stroke();

  } else if (tipo === 'consoante') {
    const wBoca = 44;
    ctx.beginPath();
    ctx.moveTo(cx - wBoca, cy + 28);
    ctx.quadraticCurveTo(cx, cy + 10, cx + wBoca, cy + 28);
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

  const estado = calcularEstadoOlhada(agora);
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
  const eyeOffsetX = 68;
  const eyeCenterY = h * 0.465;

  // 2. Olhos semicerrados olhando de lado e sobrancelhas levantando
  desenharOlhosLado(fCtx, cx, eyeCenterY, eyeOffsetX, estado);

  // 3. Boca articulada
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
