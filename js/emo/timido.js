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

// Ciclo de timidez no repouso: fecha de baixo pra cima, segura encurvado e abre
const CICLO_TIMIDEZ = 5200; // Repete a cada 5,2 segundos
const INICIO_FECHAR = 1500; // Começa a fechar em 1,5s
const FIM_FECHAR = 1750;    // Termina de fechar em 1,75s
const FIM_SEGURAR = 3450;   // Segura o olho encurvado e a boca em U até 3,45s (~1,7s parado)
const FIM_ABRIR = 3700;     // Abre novamente em 3,7s

function calcularFatorTimidez(tempoMs) {
  const t = tempoMs % CICLO_TIMIDEZ;
  if (t >= INICIO_FECHAR && t < FIM_FECHAR) {
    return (t - INICIO_FECHAR) / (FIM_FECHAR - INICIO_FECHAR);
  }
  if (t >= FIM_FECHAR && t < FIM_SEGURAR) {
    return 1.0; // Fica encurvado e com a boca em U
  }
  if (t >= FIM_SEGURAR && t < FIM_ABRIR) {
    return 1.0 - (t - FIM_SEGURAR) / (FIM_ABRIR - FIM_SEGURAR);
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

// Bochechas rosadas suaves com leve pulsação
// Bochechas rosadas arredondadas com efeito de sombra suave/esfumaçada (shadow/airbrush style)
function desenharBochechasRosadas(ctx, cx, eyeCenterY, eyeOffsetX, tempoMs, fatorTimidez) {
  const pulso = 0.90 + Math.sin(tempoMs * 0.003) * 0.10;
  
  // Posicionamento arredondado ligeiramente mais abaixo do olho e para fora
  const cheekY = eyeCenterY + 86;
  const cheekOffsetX = eyeOffsetX + 38;

  // Tamanho bem circular/arredondado (raios quase iguais)
  const raioBase = 46 + fatorTimidez * 10;
  const raioX = raioBase;
  const raioY = raioBase * 0.92; // Praticamente circular

  // Intensidade suave de aerógrafo / shadow blush
  const opacidadeMax = (0.42 + fatorTimidez * 0.46) * pulso;

  [cx - cheekOffsetX, cx + cheekOffsetX].forEach((cheekX) => {
    ctx.save();

    // Sombra/esfumaçado externo sutil (efeito shadow/blur)
    ctx.shadowColor = 'rgba(255, 30, 80, 0.28)';
    ctx.shadowBlur = 18;

    // Gradiente radial múltiplo para transição super suave (aerógrafo)
    const grad = ctx.createRadialGradient(
      cheekX, cheekY, 2,
      cheekX, cheekY, raioX
    );
    grad.addColorStop(0.0, '#ff1a4cee');        // Centro rosado intenso
    grad.addColorStop(0.35, '#ff4d73');       // Vermelho/rosa suave
    grad.addColorStop(0.68, 'rgba(255, 110, 139, 0.6)'); // Esfumaçado
    grad.addColorStop(0.92, 'rgba(249, 194, 17, 0.12)'); // Mescla suave com o amarelo do rosto
    grad.addColorStop(1.0, 'rgba(249, 194, 17, 0.0)');   // Desaparece sem borda dura

    ctx.globalAlpha = Math.min(opacidadeMax, 0.92);
    ctx.fillStyle = grad;

    ctx.beginPath();
    ctx.ellipse(cheekX, cheekY, raioX, raioY, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  });
}

function desenharOlhosTimidos(ctx, cx, eyeCenterY, eyeOffsetX, tempoMs, fatorTimidez) {
  const rx = 28;
  const ry = 46;

  // Quando fatorTimidez = 1.0, fatorAbertura = 0.0 (olho fica fechado/encurvado)
  const fatorAbertura = 1.0 - fatorTimidez;

  const brilhoShiftX = Math.sin(tempoMs * 0.004) * 1.2;
  const brilhoShiftY = Math.cos(tempoMs * 0.003) * 1.4;

  [cx - eyeOffsetX, cx + eyeOffsetX].forEach((eyeX, idx) => {
    const dir = idx === 0 ? -1 : 1;
    ctx.save();

    // Sobrancelha levemente erguida e suave de timidez
    ctx.beginPath();
    ctx.moveTo(eyeX - dir * 18, eyeCenterY - 82);
    ctx.quadraticCurveTo(eyeX + dir * 2, eyeCenterY - 94, eyeX + dir * 28, eyeCenterY - 76);
    ctx.lineWidth = 11.5;
    ctx.lineCap = 'round';
    ctx.strokeStyle = '#3b1c03';
    ctx.stroke();

  // No ápice da piscada (olho fechado de baixo para cima), desenha o arco feliz/tímido
    if (fatorAbertura < 0.16) {
      ctx.beginPath();
      ctx.moveTo(eyeX - rx - 4, eyeCenterY + 10);
      ctx.quadraticCurveTo(eyeX, eyeCenterY - 62, eyeX + rx + 4, eyeCenterY + 10);
      ctx.lineWidth = 11;
      ctx.lineCap = 'round';
      ctx.strokeStyle = '#3b1c03';
      ctx.stroke();
      ctx.restore();
      return;
    }

    // Recorte que fecha de BAIXO para CIMA (mantém o topo fixo e sobe a base)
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

    ctx.restore(); // Fim do recorte de baixo para cima
    ctx.restore();
  });
}

function renderizarVisemaBoca(ctx, cx, cy, tipo, fatorTimidez) {
  ctx.save();

  if (tipo === 'repouso') {
    // Efeito da boca fazendo o "U" em sincronia com o olho encurvado
    const wBoca = 46 + fatorTimidez * 14;         // Abre um pouco mais pros lados
    const yTopo = cy + 4 - fatorTimidez * 8;      // Sobe as pontas do sorriso
    const curvaCentro = yTopo + 12 + fatorTimidez * 24; // Afunda o meio formando o U
    const curvaBaixo = cy + 34 + fatorTimidez * 26;     // Curva inferior acompanha o U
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

const fatorTimidez = calcularFatorTimidez(agora, emFalaRecente);

  // 2. Bochechas rosadas
  // 2. Bochechas rosadas (mais fortes quando o olho encurva e a boca faz o "U")
  desenharBochechasRosadas(fCtx, cx, eyeCenterY, eyeOffsetX, agora, fatorTimidez);
  // 3. Olhos tímidos (fecham de baixo para cima e seguram encurvados)
  desenharOlhosTimidos(fCtx, cx, eyeCenterY, eyeOffsetX, agora, fatorTimidez);

  // 4. Boca articulada (fazendo o "U" sincronizado no repouso)
  renderizarVisemaBoca(fCtx, cx, h * 0.610, frameBocaVisivel, fatorTimidez);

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