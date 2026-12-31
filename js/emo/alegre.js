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

const CICLO_ALEGRIA = 2800;

function calcularEstadoAlegria(tempoMs) {
  const t = tempoMs % CICLO_ALEGRIA;

  // 0.0 -> 0.5s: olhos fechados em arco ('⌒ ⌒') + sorriso leve (bem curto)
  if (t < 500) {
    return 0.0;
  }
  // 0.5 -> 0.7s: abre rápido para o sorrisão (200 ms)
  if (t < 700) {
    return (t - 500) / 200;
  }
  // 0.7 -> 3.3s: segura bastante tempo de olhos abertos + sorrisão (2,6 s)
  if (t < 3300) {
    return 1.0;
  }
  // 3.3 -> 3.5s: fecha rápido de volta para o arco (200 ms)
  if (t < 2500) {
    return 1.0 - (t - 3300) / 200;
  }
  // 3.5 -> 3.8s: pausa curta antes de reabrir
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

// Olhos originais do sorriso.js (com fibras radiais e proporção rx=26 / ry=54) alternando com arco ('⌒ ⌒')
function desenharOlhosAlegre(ctx, cx, eyeCenterY, eyeOffsetX, alegria) {
  const rx = 26;
  const ry = 44;

  [cx - eyeOffsetX, cx + eyeOffsetX].forEach((eyeX) => {
    ctx.save();

    if (alegria < 0.35) {
      // Expressão 1: olho fechado feliz em arco para cima ('⌒ ⌒')
      ctx.beginPath();
      ctx.moveTo(eyeX - rx - 8, eyeCenterY + 10);
      ctx.quadraticCurveTo(eyeX, eyeCenterY - 22, eyeX + rx + 8, eyeCenterY + 10);
      ctx.lineWidth = 14;
      ctx.lineCap = 'round';
      ctx.strokeStyle = '#3b1c03';
      ctx.stroke();
      ctx.restore();
      return;
    }

    const aberturaOlho = Math.min(1.0, (alegria - 0.35) / 0.65);

    ctx.beginPath();
    ctx.ellipse(eyeX, eyeCenterY + 2, rx + 5, ry + 8, 0, 0, Math.PI * 2);
    const orbitGrad = ctx.createRadialGradient(eyeX, eyeCenterY, rx * 0.8, eyeX, eyeCenterY + 2, rx + 6);
    orbitGrad.addColorStop(0, '#8244007a');
    orbitGrad.addColorStop(1, '#82440000');
    ctx.fillStyle = orbitGrad;
    ctx.fill();

    ctx.save();
    ctx.beginPath();
    ctx.ellipse(eyeX, eyeCenterY, rx + 1, (ry + 1) * aberturaOlho, 0, 0, Math.PI * 2);
    ctx.clip();

    ctx.beginPath();
    ctx.ellipse(eyeX, eyeCenterY, rx, ry, 0, 0, Math.PI * 2);
    ctx.fillStyle = '#241002';
    ctx.fill();

    ctx.beginPath();
    ctx.ellipse(eyeX, eyeCenterY, rx - 1.5, ry - 3, 0, 0, Math.PI * 2);
    const irisGrad = ctx.createRadialGradient(eyeX, eyeCenterY, 4, eyeX, eyeCenterY, ry - 3);
    irisGrad.addColorStop(0, '#1f0c01');
    irisGrad.addColorStop(0.45, '#4a2106');
    irisGrad.addColorStop(0.78, '#7a3e10');
    irisGrad.addColorStop(0.94, '#4a2106');
    irisGrad.addColorStop(1.0, '#1f0c01');
    ctx.fillStyle = irisGrad;
    ctx.fill();

    ctx.save();
    ctx.translate(eyeX, eyeCenterY);
    ctx.strokeStyle = '#d2822d40';
    ctx.lineWidth = 1;
    for (let a = 0; a < Math.PI * 2; a += 0.2) {
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * 5, Math.sin(a) * 10);
      ctx.lineTo(Math.cos(a) * (rx * 0.82), Math.sin(a) * (ry * 0.82));
      ctx.stroke();
    }
    ctx.restore();

    ctx.beginPath();
    ctx.ellipse(eyeX, eyeCenterY, rx * 0.56, ry * 0.54, 0, 0, Math.PI * 2);
    ctx.fillStyle = '#0d0400';
    ctx.fill();

    ctx.beginPath();
    ctx.ellipse(eyeX - 5.5, eyeCenterY - 17, 5.5, 11, -0.15, 0, Math.PI * 2);
    ctx.fillStyle = '#ffffff';
    ctx.fill();

    ctx.beginPath();
    ctx.ellipse(eyeX + 6, eyeCenterY + 18, 2.8, 5.6, 0.15, 0, Math.PI * 2);
    ctx.fillStyle = '#ffe6b473';
    ctx.fill();

    ctx.restore();

    ctx.beginPath();
    ctx.ellipse(eyeX, eyeCenterY, rx, ry * aberturaOlho, 0, 0, Math.PI * 2);
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = '#6e3700';
    ctx.stroke();

    ctx.restore();
  });
}

// Boca alternando entre sorriso leve e sorrisão aberto no repouso, e visemas normais na fala
function renderizarVisemaBoca(ctx, cx, cy, tipo, alegria) {
  ctx.save();

  if (tipo === 'repouso') {
    if (alegria < 0.35) {
      // Expressão 1: sorriso leve fechado (image_86e49e.png)
      const wBoca = 35;
      const espessura = 28;
      const alturaPonta = -12;
      const curvaCentro = 30;

      ctx.beginPath();
      ctx.moveTo(cx - wBoca, cy + alturaPonta);
      ctx.quadraticCurveTo(cx, cy + curvaCentro, cx + wBoca, cy + alturaPonta);
      ctx.bezierCurveTo(
        cx + wBoca + 10, cy + alturaPonta + 2,
        cx + wBoca + 8, cy + alturaPonta + 14,
        cx + wBoca - 3, cy + alturaPonta + 17
      );
      ctx.quadraticCurveTo(cx, cy + curvaCentro + espessura, cx - wBoca + 3, cy + alturaPonta + 17);
      ctx.bezierCurveTo(
        cx - wBoca - 8, cy + alturaPonta + 14,
        cx - wBoca - 10, cy + alturaPonta + 2,
        cx - wBoca, cy + alturaPonta
      );
      ctx.closePath();

      ctx.fillStyle = '#3b1c03';
      ctx.fill();
    } else {



// Expressão 2: sorrisão largo aberto com cantos arredondados sorriso
      const p = Math.min(1.0, (alegria - 0.35) / 0.65);
      const wBoca = 46 + p * 38;
      const hBoca = 90 + p * 74;
      const yTopo = cy - 30;
      const rCanto = 18 * p + 4; // Arredondamento dos dois cantos superiores

      const tracarSorrisao = () => {
        ctx.beginPath();
        // Começa logo após o canto arredondado esquerdo
        ctx.moveTo(cx - wBoca + rCanto, yTopo + 4);
        // Curva superior suave
        ctx.quadraticCurveTo(cx, yTopo + 22, cx + wBoca - rCanto, yTopo + 4);
        // Canto superior direito arredondado
        ctx.quadraticCurveTo(cx + wBoca + 4, yTopo + 2, cx + wBoca + 2, yTopo + rCanto + 6);
        // Curva de baixo do sorrisão
        ctx.bezierCurveTo(
          cx + wBoca * 0.94, yTopo + hBoca * 1.22,
          cx - wBoca * 0.94, yTopo + hBoca * 1.22,
          cx - wBoca - 2, yTopo + rCanto + 6
        );
        // Canto superior esquerdo arredondado
        ctx.quadraticCurveTo(cx - wBoca - 4, yTopo + 2, cx - wBoca + rCanto, yTopo + 4);
        ctx.closePath();
      };

      tracarSorrisao();
      ctx.fillStyle = '#3b1c03';
      ctx.fill();

      ctx.save();
      tracarSorrisao();
      ctx.clip();

      // Faixa de dentes superiores brancos
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.moveTo(cx - wBoca - 10, yTopo - 6);
      ctx.quadraticCurveTo(cx, yTopo + 20, cx + wBoca + 10, yTopo - 6);
      ctx.lineTo(cx + wBoca + 10, yTopo + 24);
      ctx.quadraticCurveTo(cx, yTopo + 42, cx - wBoca - 10, yTopo + 24);
      ctx.closePath();
      ctx.fill();

      // Língua rosada na base do sorrisão
      const linguaGrad = ctx.createRadialGradient(
        cx, yTopo + hBoca * 0.92, 6,
        cx, yTopo + hBoca * 0.92, 68
      );
      linguaGrad.addColorStop(0, '#ff8da1');
      linguaGrad.addColorStop(1, '#e25167');

      ctx.fillStyle = linguaGrad;
      ctx.beginPath();
      ctx.ellipse(cx, yTopo + hBoca * 0.98, wBoca * 0.45, hBoca * 0.42, 0, Math.PI, 0, false);
      ctx.fill();

      ctx.restore();

      // Contorno labial fino acompanhando os cantos arredondados
      tracarSorrisao();
      ctx.lineWidth = 6;
      ctx.strokeStyle = '#d97706';
      ctx.stroke();


    }

  } else if (tipo === 'consoante') {
    const wBoca = 66;

    ctx.beginPath();
    ctx.moveTo(cx - wBoca, cy + 4);
    ctx.quadraticCurveTo(cx - wBoca * 0.35, cy - 2, cx, cy + 3);
    ctx.quadraticCurveTo(cx + wBoca * 0.35, cy - 2, cx + wBoca, cy + 4);
    ctx.lineWidth = 7.5;
    ctx.lineCap = 'round';
    ctx.strokeStyle = '#5c2b06';
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(cx - wBoca * 0.55, cy + 13);
    ctx.quadraticCurveTo(cx, cy + 21, cx + wBoca * 0.55, cy + 13);
    ctx.lineWidth = 5;
    ctx.strokeStyle = '#8c480052';
    ctx.stroke();

  } else if (tipo === 'bicoOU') {
    const rx = 30;
    const ry = 42;
    const yCentro = cy + 14;

    ctx.beginPath();
    ctx.ellipse(cx, yCentro, rx + 7, ry + 7, 0, 0, Math.PI * 2);
    ctx.fillStyle = '#a65c0059';
    ctx.fill();

    ctx.beginPath();
    ctx.ellipse(cx, yCentro, rx, ry, 0, 0, Math.PI * 2);
    ctx.fillStyle = '#3b1904';
    ctx.fill();

    ctx.save();
    ctx.clip();
    ctx.beginPath();
    ctx.ellipse(cx, yCentro + ry * 0.72, rx * 0.65, ry * 0.45, 0, 0, Math.PI * 2);
    ctx.fillStyle = '#d95368';
    ctx.fill();
    ctx.restore();

    ctx.beginPath();
    ctx.ellipse(cx, yCentro, rx, ry, 0, 0, Math.PI * 2);
    ctx.lineWidth = 5.5;
    ctx.strokeStyle = '#7a3b0a';
    ctx.stroke();

  } else if (tipo === 'dentesLeve') {
    const wBoca = 48;
    const hBoca = 34;

    ctx.beginPath();
    ctx.moveTo(cx - wBoca, cy);
    ctx.quadraticCurveTo(cx, cy + 8, cx + wBoca, cy);
    ctx.bezierCurveTo(cx + wBoca * 0.85, cy + hBoca, cx - wBoca * 0.85, cy + hBoca, cx - wBoca, cy);
    ctx.closePath();

    ctx.fillStyle = '#3b1904';
    ctx.fill();

    ctx.save();
    ctx.clip();
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(cx - wBoca, cy - 4, wBoca * 2, 18);
    ctx.restore();

    ctx.beginPath();
    ctx.moveTo(cx - wBoca, cy);
    ctx.quadraticCurveTo(cx, cy + 8, cx + wBoca, cy);
    ctx.bezierCurveTo(cx + wBoca * 0.85, cy + hBoca, cx - wBoca * 0.85, cy + hBoca, cx - wBoca, cy);
    ctx.closePath();
    ctx.lineWidth = 4.5;
    ctx.strokeStyle = '#7a3b0a';
    ctx.stroke();

  } else if (tipo === 'dentes') {
    const wBoca = 56;
    const hBoca = 52;

    ctx.beginPath();
    ctx.moveTo(cx - wBoca, cy - 4);
    ctx.quadraticCurveTo(cx, cy + 10, cx + wBoca, cy - 4);
    ctx.bezierCurveTo(cx + wBoca * 0.92, cy + hBoca, cx - wBoca * 0.92, cy + hBoca, cx - wBoca, cy - 4);
    ctx.closePath();

    ctx.fillStyle = '#3b1904';
    ctx.fill();

    ctx.save();
    ctx.clip();
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(cx - wBoca, cy - 8, wBoca * 2, hBoca + 16);

    ctx.beginPath();
    ctx.moveTo(cx - wBoca, cy + hBoca * 0.42);
    ctx.quadraticCurveTo(cx, cy + hBoca * 0.54, cx + wBoca, cy + hBoca * 0.42);
    ctx.lineWidth = 3;
    ctx.strokeStyle = '#cbd5e1';
    ctx.stroke();

    ctx.lineWidth = 2;
    ctx.strokeStyle = '#94a3b873';
    [-34, -17, 0, 17, 34].forEach((offset) => {
      ctx.beginPath();
      ctx.moveTo(cx + offset, cy - 6);
      ctx.lineTo(cx + offset, cy + hBoca + 6);
      ctx.stroke();
    });
    ctx.restore();

    ctx.beginPath();
    ctx.moveTo(cx - wBoca, cy - 4);
    ctx.quadraticCurveTo(cx, cy + 10, cx + wBoca, cy - 4);
    ctx.bezierCurveTo(cx + wBoca * 0.92, cy + hBoca, cx - wBoca * 0.92, cy + hBoca, cx - wBoca, cy - 4);
    ctx.closePath();
    ctx.lineWidth = 4.5;
    ctx.strokeStyle = '#7a3b0a';
    ctx.stroke();

  } else {
    // abertaMedia e abertaGrande
    const isGrande = tipo === 'abertaGrande';
    const wBoca = isGrande ? 58 : 50;
    const hBoca = isGrande ? 84 : 62;

    ctx.beginPath();
    ctx.moveTo(cx - wBoca, cy - 2);
    ctx.quadraticCurveTo(cx, cy + 12, cx + wBoca, cy - 2);
    ctx.bezierCurveTo(
      cx + wBoca * 0.94, cy + hBoca * 1.25,
      cx - wBoca * 0.94, cy + hBoca * 1.25,
      cx - wBoca, cy - 2
    );
    ctx.closePath();

    ctx.fillStyle = '#3b1904';
    ctx.fill();

    ctx.save();
    ctx.clip();

    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(cx - wBoca - 4, cy - 4);
    ctx.quadraticCurveTo(cx, cy + 10, cx + wBoca + 4, cy - 4);
    ctx.lineTo(cx + wBoca + 4, cy + 18);
    ctx.quadraticCurveTo(cx, cy + 26, cx - wBoca - 4, cy + 18);
    ctx.closePath();
    ctx.fill();

    const linguaGrad = ctx.createRadialGradient(
      cx, cy + hBoca * 0.85, 6,
      cx, cy + hBoca * 0.85, 65
    );
    linguaGrad.addColorStop(0, '#ff8da1');
    linguaGrad.addColorStop(1, '#e25167');

    ctx.fillStyle = linguaGrad;
    ctx.beginPath();
    ctx.ellipse(cx, cy + hBoca * 0.92, wBoca * 0.58, hBoca * 0.48, 0, Math.PI, 0, false);
    ctx.fill();

    ctx.restore();

    ctx.beginPath();
    ctx.moveTo(cx - wBoca, cy - 2);
    ctx.quadraticCurveTo(cx, cy + 14, cx + wBoca, cy - 2);
    ctx.bezierCurveTo(
      cx + wBoca * 0.94, cy + hBoca * 1.25,
      cx - wBoca * 0.94, cy + hBoca * 1.25,
      cx - wBoca, cy - 2
    );
    ctx.closePath();
    ctx.lineWidth = 5;
    ctx.strokeStyle = '#7a3b0a';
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
  const alegria = calcularEstadoAlegria(agora);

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
  const eyeOffsetX = 64;
  const eyeCenterY = h * 0.445;

  // 2. Olhos alternando entre arco ('⌒ ⌒') e abertos redondos
  desenharOlhosAlegre(fCtx, cx, eyeCenterY, eyeOffsetX, alegria);

  // 3. Boca alternando entre sorriso leve e sorrisão aberto no repouso, e visemas na fala
  renderizarVisemaBoca(fCtx, cx, h * 0.61, frameBocaVisivel, alegria);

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