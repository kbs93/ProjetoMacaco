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
let ultimoMomentoFalando = 0;
const TEMPO_ESPERA_ZIPER = 450; // ms sem falar para o zíper voltar a aparecer
// Controle interno da piscada automática
let proximaPiscada = performance.now() + 2500;
let inicioPiscada = 0;
let piscando = false;
const DURACAO_PISCADA = 150;

function calcularAberturaOlho() {
  const agora = performance.now();

  if (!piscando && agora >= proximaPiscada) {
    piscando = true;
    inicioPiscada = agora;
  }

  if (piscando) {
    const progresso = (agora - inicioPiscada) / DURACAO_PISCADA;
    if (progresso >= 1.0) {
      piscando = false;
      proximaPiscada = agora + 2500 + Math.random() * 3000;
      return 1.0;
    }
    return Math.abs(Math.cos(progresso * Math.PI));
  }

  return 1.0;
}

// Ciclo do zíper abrindo e fechando no repouso (4,6s por ciclo)
const CICLO_ZIPER = 4600;

function calcularProgressoZiper(tempoMs) {
  const t = tempoMs % CICLO_ZIPER;
  // 0.0 -> 0.8s: boquinha neutra sem zíper
  if (t < 800) return 0.0;
  // 0.8s -> 1.8s: puxador desliza fechando o zíper da esquerda para a direita
  if (t < 1800) {
    const p = (t - 800) / 1000;
    return 1 - Math.pow(1 - p, 2);
  }
  // 1.8s -> 3.4s: segura o zíper totalmente fechado
  if (t < 3400) return 1.0;
  // 3.4s -> 4.2s: abre o zíper de volta
  if (t < 4200) {
    const p = (t - 3400) / 800;
    return 1.0 - p;
  }
  // 4.2s -> 4.6s: pausa na boquinha neutra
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


// Olhos originais do suplicando.js com brilho travado e piscada automática
function desenharOlhosSuplicantes(ctx, cx, eyeCenterY, eyeOffsetX) {
  const rx = 28;
  const ry = 46;
  const aberturaOlho = calcularAberturaOlho();

  [cx - eyeOffsetX, cx + eyeOffsetX].forEach((eyeX) => {
    ctx.save();

    // Sombra suave da órbita ocular
    ctx.beginPath();
    ctx.ellipse(eyeX, eyeCenterY + 2, rx + 5, ry + 8, 0, 0, Math.PI * 2);
    const orbitGrad = ctx.createRadialGradient(eyeX, eyeCenterY, rx * 0.8, eyeX, eyeCenterY + 2, rx + 6);
    orbitGrad.addColorStop(0, '#8244007a');
    orbitGrad.addColorStop(1, '#82440000');
    ctx.fillStyle = orbitGrad;
    ctx.fill();

    if (aberturaOlho > 0.12) {
      // Recorte dinâmico da pálpebra para piscar
      ctx.save();
      ctx.beginPath();
      ctx.ellipse(eyeX, eyeCenterY, rx + 1, (ry + 1) * aberturaOlho, 0, 0, Math.PI * 2);
      ctx.clip();

      // Borda escura (anel limbal)
      ctx.beginPath();
      ctx.ellipse(eyeX, eyeCenterY, rx, ry, 0, 0, Math.PI * 2);
      ctx.fillStyle = '#241002';
      ctx.fill();

      // Íris castanho-escura rica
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
      ctx.strokeStyle = '#d2822d40';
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

      // Brilho principal FIXO (parado)
      ctx.beginPath();
      ctx.ellipse(eyeX - 6, eyeCenterY - 18, 6.8, 13.5, -0.15, 0, Math.PI * 2);
      ctx.fillStyle = '#ffffff';
      ctx.fill();

      // Brilho secundário FIXO (parado)
      ctx.beginPath();
      ctx.ellipse(eyeX + 7, eyeCenterY + 20, 3.4, 6.8, 0.15, 0, Math.PI * 2);
      ctx.fillStyle = '#ffffffd9';
      ctx.fill();

      ctx.restore();

      // Contorno sutil da pálpebra
      ctx.beginPath();
      ctx.ellipse(eyeX, eyeCenterY, rx, ry * aberturaOlho, 0, 0, Math.PI * 2);
      ctx.lineWidth = 2.5;
      ctx.strokeStyle = '#6e3700';
      ctx.stroke();
    } else {
      // Olho fechado na piscada
      ctx.beginPath();
      ctx.moveTo(eyeX - rx, eyeCenterY);
      ctx.quadraticCurveTo(eyeX, eyeCenterY + 12, eyeX + rx, eyeCenterY);
      ctx.lineWidth = 6;
      ctx.lineCap = 'round';
      ctx.strokeStyle = '#4a2106';
      ctx.stroke();
    }

    ctx.restore();
  });
}



// Desenha o zíper cinza fechando progressivamente da esquerda para a direita zip
function desenharZiperBoca(ctx, cx, cy, progresso) {
  ctx.save();
  const escalaZiper = 1.30; // <-- 1.0 = normal | 1.25 = 25% maior | 1.4 = 40% maior
  ctx.translate(cx, cy);
  ctx.scale(escalaZiper, escalaZiper);
  ctx.translate(-cx, -cy);

  // Boquinha neutra pequena quando o zíper está aberto (progresso = 0)
  if (progresso <= 0.02) {
    ctx.beginPath();
    ctx.ellipse(cx, cy + 4, 24, 9, 0, 0, Math.PI * 2);
    ctx.fillStyle = '#3b2106';
    ctx.fill();
    ctx.restore();
    return;
  }

  // Boquinha neutra por baixo enquanto o zíper começa a fechar zip
  if (progresso < 0.85) {
    ctx.save();
    ctx.globalAlpha = 1.0 - progresso;
    ctx.beginPath();
    ctx.ellipse(cx, cy + 4, 24, 9, 0, 0, Math.PI * 2);
    ctx.fillStyle = '#3b2106';
    ctx.fill();
    ctx.restore();
  }

const xInicio = cx - 92; // <-- Mais negativo = vai mais para a esquerda (ex: -115)
  const xFim = cx + 68;    // <-- Mais positivo = vai mais para a direita (ex: +90)
  const larguraTotal = xFim - xInicio;
  const xAtual = xInicio + larguraTotal * progresso;

  const corZiper = '#595959';
  const corBorda = '#424242';
  const totalDentes = 19;
  const passo = larguraTotal / (totalDentes - 1);

  // Recorte progressivo para revelar os dentes conforme o puxador avança
  ctx.save();
  ctx.beginPath();
  ctx.rect(xInicio - 18, cy - 34, (xAtual - xInicio) + 22, 68);
  ctx.clip();

  // Barra central grossa do zíper
  ctx.strokeStyle = corZiper;
  ctx.lineWidth = 14;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(xInicio, cy);
  ctx.lineTo(xFim, cy);
  ctx.stroke();

  // Dentes alternados (cima e baixo)
  for (let i = 0; i < totalDentes; i++) {
    const dx = xInicio + i * passo;
    const cima = i % 2 === 0;
    const yDente = cima ? cy - 22 : cy + 6;

    ctx.fillStyle = corZiper;
    ctx.beginPath();
    ctx.roundRect(dx - 7, yDente, 14, 18, 4);
    ctx.fill();
  }

  ctx.restore();

  // Puxador (aba) do zíper acompanhando a ponta direita (xAtual)
  ctx.save();
  ctx.translate(xAtual, cy);
  const angulo = 0.25 + progresso * 0.45; // Inclina para baixo ao fechar
  ctx.rotate(angulo);

  // Haste que liga a barra ao puxador
  ctx.fillStyle = corZiper;
  ctx.beginPath();
  ctx.roundRect(-2, -6, 20, 12, 5);
  ctx.fill();

  // Corpo arredondado do puxador com furo no meio
  ctx.fillStyle = corZiper;
  ctx.strokeStyle = corBorda;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(14, -12, 34, 24, 9);
  ctx.fill();
  ctx.stroke();

  // Furo interno do puxador (mostra a cor amarela da pele)
  ctx.fillStyle = '#f9c211';
  ctx.beginPath();
  ctx.roundRect(22, -5.5, 18, 11, 4);
  ctx.fill();

  ctx.restore();
  ctx.restore();
}

// Renderiza o zíper no repouso e os visemas normais na fala
function renderizarVisemaBoca(ctx, cx, cy, tipo, progressoZiper) {
  ctx.save();

  if (tipo === 'repouso') {
    desenharZiperBoca(ctx, cx, cy + 8, progressoZiper);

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

    ctx.fillStyle = '#ffffff';
    ctx.fillRect(cx - wBoca - 4, yTopo - 6, (wBoca + 4) * 2, 24);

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

  if (nomeFrame !== 'repouso') {
    ultimoMomentoFalando = agora;
  }

  frameBocaAtual = frameBocaVisivel;
  const estaFalando = (agora - ultimoMomentoFalando) < TEMPO_ESPERA_ZIPER;
  const progressoZiper = estaFalando ? 0.0 : calcularProgressoZiper(agora);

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
  const eyeCenterY = h * 0.44;

  // 2. Olhos ovais limpos
// 2. Olhos originais do suplicando.js
  desenharOlhosSuplicantes(fCtx, cx, eyeCenterY, eyeOffsetX, agora);

  // 3. Boca com zíper animado no repouso (ou visemas na fala)
  renderizarVisemaBoca(fCtx, cx, h * 0.59, frameBocaVisivel, progressoZiper);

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