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

// Olhos grandes com brilho animado contínuo e sobrancelhas arqueadas de súplica
function desenharOlhosSuplicantes(ctx, cx, eyeCenterY, eyeOffsetX, tempoMs) {
  const rx = 30; // Olho grande e expressivo
  const ry = 62;

  // Movimento suave contínuo do brilho interno dos olhos
  const brilhoShiftX = Math.sin(tempoMs * 0.0045) * 1.8;
  const brilhoShiftY = Math.cos(tempoMs * 0.0035) * 2.2;
  const brilhoEscala = 1.0 + Math.sin(tempoMs * 0.006) * 0.12;

  [cx - eyeOffsetX, cx + eyeOffsetX].forEach((eyeX, idx) => {
    const dir = idx === 0 ? -1 : 1; // -1 = esquerdo, +1 = direito
    ctx.save();

    // Sobrancelha arqueada de súplica (alta no centro, caída nas pontas)
// Sobrancelha bem arqueada para cima (expressão de súplica)
 // Sobrancelha encurvada para baixo no meio (formato côncavo igual à referência)
    ctx.beginPath();
    ctx.moveTo(eyeX - dir * 14, eyeCenterY - 104);
    ctx.quadraticCurveTo(eyeX + dir * 2, eyeCenterY - 72, eyeX + dir * 26, eyeCenterY - 68);
    ctx.lineWidth = 10.5;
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

    // Borda escura (anel limbal)
    ctx.beginPath();
    ctx.ellipse(eyeX, eyeCenterY, rx, ry, 0, 0, Math.PI * 2);
    ctx.fillStyle = '#241002';
    ctx.fill();

    // Íris castanho-escura rica (padrão da coleção)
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

    // Fibras radiais sutis da íris
    ctx.save();
    ctx.translate(eyeX, eyeCenterY);
    ctx.strokeStyle = 'rgba(210, 130, 45, 0.25)';
    ctx.lineWidth = 1;
    for (let a = 0; a < Math.PI * 2; a += 0.2) {
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * 6, Math.sin(a) * 12);
      ctx.lineTo(Math.cos(a) * (rx * 0.82), Math.sin(a) * (ry * 0.82));
      ctx.stroke();
    }
    ctx.restore();

    // Pupila grande e profunda
    ctx.beginPath();
    ctx.ellipse(eyeX, eyeCenterY, rx * 0.58, ry * 0.56, 0, 0, Math.PI * 2);
    ctx.fillStyle = '#0d0400';
    ctx.fill();

    // Brilho principal grande e brilhante (se mexendo suavemente)
// Brilho principal grande e brilhante (se mexendo suavemente)
    ctx.beginPath();
    ctx.ellipse(
      eyeX - 6 + brilhoShiftX,
      eyeCenterY - 18 + brilhoShiftY,
      11.8 * brilhoEscala,   // <-- Largura do brilho maior (ex: aumente para 9.5)
      17.5 * brilhoEscala,  // <-- Altura do brilho maior (ex: aumente para 19.0)
      -0.15,
      0,
      Math.PI * 2
    );
    ctx.fillStyle = '#ffffff';
    ctx.fill();

// Lágrimas acumuladas na base do olho (recortadas dentro do formato oval)
    ctx.save();
    ctx.beginPath();
    ctx.ellipse(eyeX, eyeCenterY, rx, ry, 0, 0, Math.PI * 2);
    ctx.clip();

    const onda = Math.sin(tempoMs * 0.005 + (idx * 1.4)) * 2.5;
    const nivelY = eyeCenterY + ry * 0.34;

    ctx.beginPath();
    ctx.moveTo(eyeX - rx - 4, nivelY + onda);
    ctx.quadraticCurveTo(eyeX - rx * 0.35, nivelY - 7 - onda, eyeX, nivelY + 2 + onda * 0.5);
    ctx.quadraticCurveTo(eyeX + rx * 0.35, nivelY + 9 + onda, eyeX + rx + 4, nivelY - 2 - onda);
    ctx.lineTo(eyeX + rx + 4, eyeCenterY + ry + 6);
    ctx.lineTo(eyeX - rx - 4, eyeCenterY + ry + 6);
    ctx.closePath();

    const lagrimaGrad = ctx.createLinearGradient(eyeX, nivelY - 6, eyeX, eyeCenterY + ry);
    lagrimaGrad.addColorStop(0, '#38bdf8');
    lagrimaGrad.addColorStop(1, '#0284c7');
    ctx.fillStyle = lagrimaGrad;
    ctx.fill();

    // Linha clara sutil na superfície da água
    ctx.beginPath();
    ctx.moveTo(eyeX - rx - 2, nivelY + onda);
    ctx.quadraticCurveTo(eyeX - rx * 0.35, nivelY - 7 - onda, eyeX, nivelY + 2 + onda * 0.5);
    ctx.quadraticCurveTo(eyeX + rx * 0.35, nivelY + 9 + onda, eyeX + rx + 2, nivelY - 2 - onda);
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = 'rgba(224, 242, 254, 0.85)';
    ctx.stroke();

    ctx.restore();

    // Brilho secundário inferior (por cima da pupila/água)
    ctx.beginPath();
    ctx.ellipse(
      eyeX + 7 - brilhoShiftX * 0.6,
      eyeCenterY + 18 - brilhoShiftY * 0.6,
      3.8 * brilhoEscala,
      7.2 * brilhoEscala,
      0.15,
      0,
      Math.PI * 2
    );
    ctx.fillStyle = 'rgba(255, 255, 255, 0.92)';
    ctx.fill();

    // Contorno sutil da pálpebra
    ctx.beginPath();
    ctx.ellipse(eyeX, eyeCenterY, rx, ry, 0, 0, Math.PI * 2);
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
    // Sorriso suave emocionado (igual à imagem de referência)
    const wBoca = 44;
    const espessura = 26;
    const alturaPonta = -10;
    const curvaCentro = 28;

    ctx.beginPath();
    ctx.moveTo(cx - wBoca, cy + alturaPonta);
    ctx.quadraticCurveTo(cx, cy + curvaCentro, cx + wBoca, cy + alturaPonta);
    ctx.bezierCurveTo(
      cx + wBoca + 8, cy + alturaPonta + 2,
      cx + wBoca + 7, cy + alturaPonta + 12,
      cx + wBoca - 3, cy + alturaPonta + 15
    );
    ctx.quadraticCurveTo(cx, cy + curvaCentro + espessura, cx - wBoca + 3, cy + alturaPonta + 15);
    ctx.bezierCurveTo(
      cx - wBoca - 7, cy + alturaPonta + 12,
      cx - wBoca - 8, cy + alturaPonta + 2,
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
  renderizarVisemaBoca(fCtx, cx, h * 0.575, frameBocaVisivel);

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