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
const TEMPO_ESPERA_LINGUA = 350;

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

// Bochechas avermelhadas de calor
function desenharBochechasQuentes(ctx, cx, eyeCenterY, eyeOffsetX, tempoMs) {
  const pulso = 0.72 + Math.sin(tempoMs * 0.004) * 0.12;
  const blushY = eyeCenterY + 54;
  const blushOffsetX = eyeOffsetX + 44;

  [cx - blushOffsetX, cx + blushOffsetX].forEach((bx) => {
    ctx.save();
    ctx.globalAlpha = pulso;
    const grad = ctx.createRadialGradient(bx, blushY, 6, bx, blushY, 56);
    grad.addColorStop(0, '#ff1a00');
    grad.addColorStop(0.55, '#ff4d00');
    grad.addColorStop(1, '#ff8800');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.ellipse(bx, blushY, 54, 42, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  });
}

// Gotas de suor animadas escorrendo pelo rosto
function desenharGotasDeSuor(ctx, cx, cy, tempoMs) {
  const gotas = [
    // Gota grande à esquerda
    { x: cx - 122, yStart: cy - 95, yDist: 170, escala: 1.05, vel: 0.00055, fase: 0.0 },
    // Gota grande à direita
    { x: cx + 124, yStart: cy - 125, yDist: 185, escala: 0.92, vel: 0.00048, fase: 0.48 },
    // Gota menor escorrendo perto da bochecha direita
    { x: cx + 92, yStart: cy + 15, yDist: 110, escala: 0.48, vel: 0.00072, fase: 0.25 }
  ];

  gotas.forEach((g) => {
    const progresso = ((tempoMs * g.vel) + g.fase) % 1;
    const y = g.yStart + progresso * g.yDist;
    const s = g.escala;

    // Aparece suave no topo e desaparece suave na base
    let alpha = 1.0;
    if (progresso < 0.12) alpha = progresso / 0.12;
    else if (progresso > 0.85) alpha = (1 - progresso) / 0.15;

    ctx.save();
    ctx.translate(g.x, y);
    ctx.scale(s, s);
    ctx.globalAlpha = Math.max(0, Math.min(1, alpha));

    // Formato de gota
    ctx.beginPath();
    ctx.moveTo(0, -56);
    ctx.bezierCurveTo(18, -22, 34, 6, 34, 28);
    ctx.arc(0, 28, 34, 0, Math.PI, false);
    ctx.bezierCurveTo(-34, 6, -18, -22, 0, -56);
    ctx.closePath();

    const dropGrad = ctx.createLinearGradient(0, -56, 0, 62);
    dropGrad.addColorStop(0, '#7ce0ff');
    dropGrad.addColorStop(0.5, '#2bb8ff');
    dropGrad.addColorStop(1, '#0084e6');
    ctx.fillStyle = dropGrad;
    ctx.fill();

    // Contorno suave azul-escuro
    ctx.lineWidth = 3;
    ctx.strokeStyle = '#006bc2';
    ctx.stroke();

    // Brilho branco curvo na lateral esquerda da gota
    ctx.beginPath();
    ctx.ellipse(-12, 24, 6.5, 16, 0.28, 0, Math.PI * 2);
    ctx.fillStyle = '#e6f9ff';
    ctx.globalAlpha *= 0.9;
    ctx.fill();

    ctx.restore();
  });
}

// Olhos castanhos com brilho animado, piscada automática e sobrancelhas caídas de cansaço
function desenharOlhosQuentes(ctx, cx, eyeCenterY, eyeOffsetX, tempoMs) {
  const rx = 28;
  const ry = 42;

  // Piscada automática a cada ~3.6 segundos
  const cicloPiscada = tempoMs % 3600;
  let fatorAbertura = 1.0;
  if (cicloPiscada < 190) {
    fatorAbertura = Math.abs(cicloPiscada - 95) / 95;
  }

  const brilhoShiftX = Math.sin(tempoMs * 0.004) * 1.4;
  const brilhoShiftY = Math.cos(tempoMs * 0.003) * 1.6;

  [cx - eyeOffsetX, cx + eyeOffsetX].forEach((eyeX, idx) => {
    const dir = idx === 0 ? -1 : 1;
    ctx.save();

    // Sobrancelha caída para fora (expressão de exaustão/calor igual à referência)
    ctx.beginPath();
    ctx.moveTo(eyeX - dir * 16, eyeCenterY - 82);
    ctx.quadraticCurveTo(eyeX + dir * 4, eyeCenterY - 62, eyeX + dir * 32, eyeCenterY - 58);
    ctx.lineWidth = 11;
    ctx.lineCap = 'round';
    ctx.strokeStyle = '#3b1c03';
    ctx.stroke();

    // Linha da pálpebra fechada no ápice da piscada
    if (fatorAbertura < 0.12) {
      ctx.beginPath();
      ctx.moveTo(eyeX - rx - 2, eyeCenterY);
      ctx.quadraticCurveTo(eyeX, eyeCenterY + 10, eyeX + rx + 2, eyeCenterY);
      ctx.lineWidth = 6.5;
      ctx.lineCap = 'round';
      ctx.strokeStyle = '#3b1c03';
      ctx.stroke();
      ctx.restore();
      return;
    }

    ctx.translate(eyeX, eyeCenterY);
    ctx.scale(1, fatorAbertura);

    // Sombra suave da órbita
    ctx.beginPath();
    ctx.ellipse(0, 2, rx + 5, ry + 7, 0, 0, Math.PI * 2);
    const orbitGrad = ctx.createRadialGradient(0, 0, rx * 0.75, 0, 2, rx + 7);
    orbitGrad.addColorStop(0, '#822800');
    orbitGrad.addColorStop(1, '#f57c00');
    ctx.globalAlpha = 0.35;
    ctx.fillStyle = orbitGrad;
    ctx.fill();
    ctx.globalAlpha = 1.0;

    // Anel limbal escuro
    ctx.beginPath();
    ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
    ctx.fillStyle = '#241002';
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
    ctx.ellipse(0, 0, rx * 0.56, ry * 0.54, 0, 0, Math.PI * 2);
    ctx.fillStyle = '#0d0400';
    ctx.fill();

    // Brilho principal superior esquerdo
    ctx.beginPath();
    ctx.ellipse(-7 + brilhoShiftX, -12 + brilhoShiftY, 6.2, 10, -0.2, 0, Math.PI * 2);
    ctx.fillStyle = '#ffffff';
    ctx.fill();

    // Brilho secundário inferior direito
    ctx.beginPath();
    ctx.ellipse(6.5 - brilhoShiftX * 0.5, 13 - brilhoShiftY * 0.5, 3.2, 5.2, 0.2, 0, Math.PI * 2);
    ctx.fillStyle = '#ffffff';
    ctx.globalAlpha = 0.82;
    ctx.fill();
    ctx.globalAlpha = 1.0;

    // Contorno sutil
    ctx.beginPath();
    ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = '#592504';
    ctx.stroke();

    ctx.restore();
  });
}

// Desenha a língua rosa grande para fora (com vinco central escuro)
function desenharLinguaFora(ctx, cx, yTopo, largura, comprimento) {
  ctx.save();

  ctx.beginPath();
  ctx.moveTo(cx - largura, yTopo);
  ctx.lineTo(cx - largura, yTopo + comprimento * 0.55);
  ctx.quadraticCurveTo(cx - largura, yTopo + comprimento, cx, yTopo + comprimento);
  ctx.quadraticCurveTo(cx + largura, yTopo + comprimento, cx + largura, yTopo + comprimento * 0.55);
  ctx.lineTo(cx + largura, yTopo);
  ctx.closePath();

  const tongueGrad = ctx.createLinearGradient(cx, yTopo, cx, yTopo + comprimento);
  tongueGrad.addColorStop(0, '#ff3385');
  tongueGrad.addColorStop(0.5, '#ff4d94');
  tongueGrad.addColorStop(1, '#e62e75');
  ctx.fillStyle = tongueGrad;
  ctx.fill();

  // Vinco central escuro da língua
  ctx.beginPath();
  ctx.moveTo(cx, yTopo + 2);
  ctx.lineTo(cx, yTopo + comprimento * 0.56);
  ctx.lineWidth = 8.5;
  ctx.lineCap = 'round';
  ctx.strokeStyle = '#a30029';
  ctx.stroke();

  ctx.restore();
}

// Renderiza os 7 formatos de boca calibrados para a esfera 3D
function renderizarVisemaBoca(ctx, cx, cy, tipo, tempoMs) {
  ctx.save();

if (tipo === 'repouso') {
    // Boca ofegante bem maior e aberta com a língua longa para fora
    const wBoca = 62;
    const hBoca = 58;
    const yCentro = cy + 18;

    // Cavidade escura da boca
    ctx.beginPath();
    ctx.ellipse(cx, yCentro, wBoca, hBoca * 0.72, 0, Math.PI, 0, false);
    ctx.quadraticCurveTo(cx + wBoca, yCentro + hBoca * 0.85, cx, yCentro + hBoca * 0.85);
    ctx.quadraticCurveTo(cx - wBoca, yCentro + hBoca * 0.85, cx - wBoca, yCentro);
    ctx.closePath();
    ctx.fillStyle = '#3b2404';
    ctx.fill();

    // Lingua bem maior com leve movimento ofegante
    const ofego = Math.sin(tempoMs * 0.010) * 4.5;
    desenharLinguaFora(ctx, cx, yCentro - 18, 38, 168 + ofego);

  } else if (tipo === 'consoante') {
    const wBoca = 42;
    ctx.beginPath();
    ctx.moveTo(cx - wBoca, cy + 20);
    ctx.quadraticCurveTo(cx, cy + 6, cx + wBoca, cy + 20);
    ctx.lineWidth = 8;
    ctx.lineCap = 'round';
    ctx.strokeStyle = '#3b2404';
    ctx.stroke();

  } else if (tipo === 'bicoOU') {
    const rx = 22;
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

  const emFalaRecente = (agora - ultimoMomentoFalando) < TEMPO_ESPERA_LINGUA;
  const frameAlvo = (nomeFrame === 'repouso' && emFalaRecente) ? 'consoante' : nomeFrame;

  if (frameAlvo !== frameBocaVisivel) {
    if (frameBocaVisivel === '' || (agora - ultimaMudancaBoca >= TEMPO_MINIMO_VISEMA)) {
      frameBocaVisivel = frameAlvo;
      ultimaMudancaBoca = agora;
    }
  }

  frameBocaAtual = frameBocaVisivel;

  const w = 1024;
  const h = 1024;
  fCtx.clearRect(0, 0, w, h);

// 1. Base bem avermelhada de sol (degradê laranja-queimado para vermelho intenso)
  const bgGrad = fCtx.createRadialGradient(w * 0.5, h * 0.48, 50, w * 0.5, h * 0.5, 480);
  bgGrad.addColorStop(0, '#ff7b1a');
  bgGrad.addColorStop(0.5, '#ff3c00');
  bgGrad.addColorStop(0.85, '#d61a00');
  bgGrad.addColorStop(1, '#990d00');
  fCtx.fillStyle = bgGrad;
  fCtx.fillRect(0, 0, w, h);
  fCtx.fillStyle = bgGrad;
  fCtx.fillRect(0, 0, w, h);

  const cx = w * 0.5;
  const eyeOffsetX = 62;
  const eyeCenterY = h * 0.445;

  // 2. Bochechas vermelhas pulsantes
  desenharBochechasQuentes(fCtx, cx, eyeCenterY, eyeOffsetX, agora);

  // 3. Olhos cansados com sobrancelhas caídas e piscada
  desenharOlhosQuentes(fCtx, cx, eyeCenterY, eyeOffsetX, agora);

  // 4. Boca articulada (língua para fora no repouso)
  renderizarVisemaBoca(fCtx, cx, h * 0.585, frameBocaVisivel, agora);

  // 5. Gotas de suor escorrendo pelo rosto
  desenharGotasDeSuor(fCtx, cx, h * 0.5, agora);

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
  const ambientLight = new THREE.AmbientLight(0xffe8cc, 1.2);
  scene.add(ambientLight);

  const keyLight = new THREE.DirectionalLight(0xfff5e6, 0.68);
  keyLight.position.set(2.0, 3.5, 4.5);
  keyLight.castShadow = true;
  keyLight.shadow.mapSize.width = 1024;
  keyLight.shadow.mapSize.height = 1024;
  scene.add(keyLight);

  const fillLight = new THREE.PointLight(0xff8c1a, 0.45, 12);
  fillLight.position.set(-3.5, 1.5, 2.5);
  scene.add(fillLight);

  const rimLight = new THREE.DirectionalLight(0xffd6b3, 0.4);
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