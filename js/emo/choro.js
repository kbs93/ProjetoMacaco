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

// Controle suave da transição entre "segurando o choro" (repouso) e "chorando alto" (falando)
let intensidadeChoro = 0; // 0 = olhos abertos marejados | 1 = olhos fechados com cachoeira de lágrimas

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



// 1. ESTÁGIO 1 (REPOUSO): Mesmo olho realista do sorriso_3.js + sobrancelha triste + lágrima
  function desenharOlhosMarejados(ctx, cx, eyeCenterY, eyeOffsetX, tempoMs) {
  const rx = 26;
  const ry = 54;
  const pulseGota = Math.sin(tempoMs * 0.005) * 1.5;

  [cx - eyeOffsetX, cx + eyeOffsetX].forEach((eyeX, idx) => {
    const dir = idx === 0 ? -1 : 1;
    ctx.save();

    // Sobrancelha caída de tristeza
    ctx.beginPath();
    ctx.moveTo(eyeX - dir * 22, eyeCenterY - 70);
    ctx.quadraticCurveTo(eyeX + dir * 2, eyeCenterY - 72, eyeX + dir * 24, eyeCenterY - 56);
    ctx.lineWidth = 8;
    ctx.lineCap = 'round';
    ctx.strokeStyle = '#4a2106';
    ctx.stroke();

    // Sombra suave da órbita/cavidade ocular (idêntica ao sorriso_3.js)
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

    // Íris castanho-escura rica (idêntica ao sorriso_3.js)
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

    // Fibras radiais sutis da íris
    ctx.save();
    ctx.translate(eyeX, eyeCenterY);
    ctx.strokeStyle = 'rgba(210, 130, 45, 0.25)';
    ctx.lineWidth = 1;
    for (let a = 0; a < Math.PI * 2; a += 0.2) {
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * 5, Math.sin(a) * 10);
      ctx.lineTo(Math.cos(a) * (rx * 0.82), Math.sin(a) * (ry * 0.82));
      ctx.stroke();
    }
    ctx.restore();

    // Pupila grande e profunda
    ctx.beginPath();
    ctx.ellipse(eyeX, eyeCenterY, rx * 0.56, ry * 0.54, 0, 0, Math.PI * 2);
    ctx.fillStyle = '#0d0400';
    ctx.fill();

    // Reflexo principal (superior esquerdo)
    ctx.beginPath();
    ctx.ellipse(eyeX - 4.5, eyeCenterY - 15, 4.5, 9, -0.15, 0, Math.PI * 2);
    ctx.fillStyle = '#ffffff';
    ctx.fill();

    // Reflexo secundário suave (inferior direito)
    ctx.beginPath();
    ctx.ellipse(eyeX + 5, eyeCenterY + 16, 2.5, 5, 0.15, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255, 230, 180, 0.42)';
    ctx.fill();

    // Contorno sutil da pálpebra
    ctx.beginPath();
    ctx.ellipse(eyeX, eyeCenterY, rx, ry, 0, 0, Math.PI * 2);
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = '#6e3700';
    ctx.stroke();

    // Gotinha azul de lágrima acumulada na base externa do olho
    const tearX = eyeX + dir * 11;
    const tearY = eyeCenterY + ry * 0.78;
    ctx.beginPath();
    ctx.ellipse(tearX, tearY, 7 + pulseGota * 0.4, 12 + pulseGota, dir * 0.25, 0, Math.PI * 2);
    ctx.fillStyle = '#0ea5e9';
    ctx.fill();

    // Brilho na gotinha
    ctx.beginPath();
    ctx.ellipse(tearX - 1.5, tearY - 3, 2, 4, 0, 0, Math.PI * 2);
    ctx.fillStyle = '#bae6fd';
    ctx.fill();

    ctx.restore();
  });
}



// 2. ESTÁGIO 2 (CHORANDO ALTO / FALANDO): Olhos fechados + cachoeiras de lágrimas + respingos
function desenharChorandoAlto(ctx, cx, eyeCenterY, eyeOffsetX, tempoMs, alpha) {
  ctx.save();
  ctx.globalAlpha = alpha;

  const fluxo = (tempoMs * 0.008) % (Math.PI * 2);
  const pulsePoca = Math.sin(fluxo) * 2.0;


  
  [cx - eyeOffsetX, cx + eyeOffsetX].forEach((eyeX, idx) => {
    const dir = idx === 0 ? -1 : 1;
    const topoY = eyeCenterY + 4;
    const baseY = 685;
    const largura = 13; // Proporcional à esfera UV sem esticar

    // Cachoeira de lágrima azul-celeste
    const tearGrad = ctx.createLinearGradient(eyeX, topoY, eyeX, baseY);
    tearGrad.addColorStop(0, '#38bdf8');
    tearGrad.addColorStop(0.6, '#0ea5e9');
    tearGrad.addColorStop(1, '#0284c7');

    ctx.fillStyle = tearGrad;
    ctx.beginPath();
    ctx.moveTo(eyeX - largura * 0.85, topoY);
    ctx.lineTo(eyeX + largura * 0.85, topoY);
    ctx.lineTo(eyeX + largura, baseY - 10);

    // Poça arredondada na base
    ctx.bezierCurveTo(
      eyeX + largura + 14 + pulsePoca, baseY - 6,
      eyeX + largura + 15 + pulsePoca, baseY + 14,
      eyeX + 4, baseY + 14
    );
    ctx.quadraticCurveTo(eyeX, baseY + 9, eyeX - 4, baseY + 14);
    ctx.bezierCurveTo(
      eyeX - largura - 15 - pulsePoca, baseY + 14,
      eyeX - largura - 14 - pulsePoca, baseY - 6,
      eyeX - largura, baseY - 10
    );
    ctx.closePath();
    ctx.fill();

    // Brilho vertical interno descendo
    const offsetBrilho = ((tempoMs * 0.09) % 55);
    ctx.strokeStyle = 'rgba(224, 242, 254, 0.65)';
    ctx.lineWidth = 2.8;
    ctx.lineCap = 'round';
    for (let y = topoY + 14 + offsetBrilho; y < baseY - 20; y += 55) {
      ctx.beginPath();
      ctx.moveTo(eyeX - dir * 3, y);
      ctx.lineTo(eyeX - dir * 3, y + 18);
      ctx.stroke();
    }

    // Gotinhas de respingo animadas nas laterais (igual à imagem 2 do Lottie)
    const bounceRespingo = Math.abs(Math.sin(tempoMs * 0.006 + idx)) * 8;
    ctx.beginPath();
    ctx.ellipse(
      eyeX + dir * 24,
      baseY - 4 - bounceRespingo,
      3.2,
      7.5,
      dir * 0.35,
      0,
      Math.PI * 2
    );
    ctx.fillStyle = '#0ea5e9';
    ctx.fill();

// Sobrancelha arqueada de choro
    ctx.beginPath();
    ctx.moveTo(eyeX - dir * 20, eyeCenterY - 52);
    ctx.quadraticCurveTo(eyeX + dir * 2, eyeCenterY - 48, eyeX + dir * 22, eyeCenterY - 30);
    ctx.lineWidth = 8.5;
    ctx.lineCap = 'round';
    ctx.strokeStyle = '#4a2106';
    ctx.stroke();

    // Olho fechado em arco curvo
    ctx.beginPath();
    ctx.moveTo(eyeX - 23, eyeCenterY + 6);
    ctx.quadraticCurveTo(eyeX, eyeCenterY - 14, eyeX + 23, eyeCenterY + 6);
    ctx.lineWidth = 9.5;
    ctx.lineCap = 'round';
    ctx.strokeStyle = '#3b1904';
    ctx.stroke();
  });

  ctx.restore();
}

// Renderiza os 7 formatos de boca calibrados para a esfera 3D
function renderizarVisemaBoca(ctx, cx, cy, tipo) {
  ctx.save();

  if (tipo === 'repouso') {
    // Boquinha fechada/sorrisinho tímido igual à imagem 1 do Lottie
    const wBoca = 28;
    const hBoca = 24;
    const yTopo = cy - 4;

    ctx.beginPath();
    ctx.moveTo(cx - wBoca, yTopo);
    ctx.quadraticCurveTo(cx, yTopo + 4, cx + wBoca, yTopo);
    ctx.bezierCurveTo(cx + wBoca * 0.85, yTopo + hBoca, cx - wBoca * 0.85, yTopo + hBoca, cx - wBoca, yTopo);
    ctx.closePath();

    ctx.fillStyle = '#3b1c03';
    ctx.fill();

  } else if (tipo === 'consoante') {
    const wBoca = 36;
    ctx.beginPath();
    ctx.moveTo(cx - wBoca, cy + 14);
    ctx.quadraticCurveTo(cx, cy - 2, cx + wBoca, cy + 14);
    ctx.lineWidth = 6.5;
    ctx.lineCap = 'round';
    ctx.strokeStyle = '#4a2106';
    ctx.stroke();

  } else if (tipo === 'bicoOU') {
    const rx = 20;
    const ry = 34;
    const yCentro = cy + 14;

    ctx.beginPath();
    ctx.ellipse(cx, yCentro, rx, ry, 0, 0, Math.PI * 2);
    ctx.fillStyle = '#3b1904';
    ctx.fill();
    ctx.lineWidth = 4.5;
    ctx.strokeStyle = '#6e3704';
    ctx.stroke();

  } else if (tipo === 'dentesLeve') {
    const wBoca = 28;
    const hBoca = 44;
    const yTopo = cy - 6;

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
    const wBoca = 32;
    const hBoca = 54;
    const yTopo = cy - 8;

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
    // abertaMedia e abertaGrande: Boca oval de choro igual à imagem 2 do Lottie
    const isGrande = tipo === 'abertaGrande';
    const wBoca = isGrande ? 28 : 24;
    const hBoca = isGrande ? 84 : 66;
    const yTopo = cy - 14;

    ctx.beginPath();
    ctx.ellipse(cx, yTopo + hBoca * 0.5, wBoca, hBoca * 0.52, 0, 0, Math.PI * 2);
    ctx.fillStyle = '#3b1904';
    ctx.fill();

    ctx.save();
    ctx.clip();

    // Dentes superiores brancos (igual à imagem 2)
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(cx - wBoca - 4, yTopo - 6, (wBoca + 4) * 2, 26);

    // Língua rosada sutil na base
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

  // Transição automática entre estágio 1 (repouso/marejado) e estágio 2 (chorando alto ao falar)
  const alvoChoro = (frameBocaVisivel === 'repouso') ? 0.0 : 1.0;
  intensidadeChoro += (alvoChoro - intensidadeChoro) * 0.22;

  const w = 1024;
  const h = 1024;
  fCtx.clearRect(0, 0, w, h);

  // 1. Base amarela uniforme e aveludada (mesma calibragem do sorriso_3.js) espaçamento dos olhos e boca calibrado para a esfera 3D
  const bgGrad = fCtx.createRadialGradient(w * 0.5, h * 0.45, 60, w * 0.5, h * 0.5, 470);
  bgGrad.addColorStop(0, '#f9c211');
  bgGrad.addColorStop(0.65, '#f9c211');
  bgGrad.addColorStop(1, '#df8f00');
  fCtx.fillStyle = bgGrad;
  fCtx.fillRect(0, 0, w, h);

  const cx = w * 0.5;
  const eyeOffsetX = 50;
  const eyeCenterY = h * 0.435;

  // 2. DESENHA OS OLHOS CONFORME O ESTADO (MAREJADO OU CHORANDO ALTO)
  if (intensidadeChoro < 0.5) {
    desenharOlhosMarejados(fCtx, cx, eyeCenterY, eyeOffsetX, agora);
  } else {
    desenharChorandoAlto(fCtx, cx, eyeCenterY, eyeOffsetX, agora, Math.min(1, (intensidadeChoro - 0.5) * 2 + 0.3));
  }

  // 3. BOCA ARTICULADA
  renderizarVisemaBoca(fCtx, cx, h * 0.565, frameBocaVisivel);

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