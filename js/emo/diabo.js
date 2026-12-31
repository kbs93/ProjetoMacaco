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

// Chifres 3D roxos
let hornsGroup;

// Ciclo de transformação: amarelo fofo -> roxo diabinho -> segura -> volta
const CICLO_DIABO = 5600;
const INICIO_TRANS = 1400;
const FIM_TRANS = 2100;
const FIM_SEGURAR = 3900;
const FIM_VOLTAR = 4500;

function calcularFatorDiabo(tempoMs) {
  const t = tempoMs % CICLO_DIABO;
  if (t >= INICIO_TRANS && t < FIM_TRANS) {
    return (t - INICIO_TRANS) / (FIM_TRANS - INICIO_TRANS);
  }
  if (t >= FIM_TRANS && t < FIM_SEGURAR) {
    return 1.0;
  }
  if (t >= FIM_SEGURAR && t < FIM_VOLTAR) {
    return 1.0 - (t - FIM_SEGURAR) / (FIM_VOLTAR - FIM_SEGURAR);
  }
  return 0.0;
}

function misturarHex(hexA, hexB, fator) {
  const a = parseInt(hexA.slice(1), 16);
  const b = parseInt(hexB.slice(1), 16);
  const r = Math.round(((a >> 16) & 255) + (((b >> 16) & 255) - ((a >> 16) & 255)) * fator);
  const g = Math.round(((a >> 8) & 255) + (((b >> 8) & 255) - ((a >> 8) & 255)) * fator);
  const bl = Math.round((a & 255) + ((b & 255) - (a & 255)) * fator);
  return `#${((1 << 24) + (r << 16) + (g << 8) + bl).toString(16).slice(1)}`;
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



// Cria os dois chifres 3D roxos no topo da cabeça
// Cria um chifre 3D encurvado afinando da base até a ponta
function criarGeometriaChifreCurvo(lado) {
const curva = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(lado * 0.22, 0.16, 0.02),
    new THREE.Vector3(lado * 0.36, 0.36, 0.04),
    new THREE.Vector3(lado * 0.34, 0.54, 0.02)
  ]);

  const tubularSegments = 28;
  const radialSegments = 16;
  const raioBase = 0.23;

  const geom = new THREE.TubeGeometry(curva, tubularSegments, raioBase, radialSegments, false);
  const pos = geom.attributes.position;
  const centro = new THREE.Vector3();
  const vertice = new THREE.Vector3();

  // Afina o tubo progressivamente até formar a ponta do chifre
  for (let i = 0; i <= tubularSegments; i++) {
    const t = i / tubularSegments;
    curva.getPointAt(t, centro);
    const escala = Math.pow(1.0 - t, 0.85); // 1.0 na base -> 0.0 na ponta

    for (let j = 0; j <= radialSegments; j++) {
      const idx = i * (radialSegments + 1) + j;
      vertice.fromBufferAttribute(pos, idx);
      vertice.sub(centro).multiplyScalar(escala).add(centro);
      pos.setXYZ(idx, vertice.x, vertice.y, vertice.z);
    }
  }

  geom.computeVertexNormals();
  return geom;
}

// Cria os dois chifres 3D roxos encurvados no topo da cabeça
function criarChifres() {
  hornsGroup = new THREE.Group();

  const hornMat = new THREE.MeshStandardMaterial({
    color: 0x7e22ce,
    emissive: 0x3b0764,
    emissiveIntensity: 0.25,
    roughness: 0.35,
    metalness: 0.08
  });

  const leftHorn = new THREE.Mesh(criarGeometriaChifreCurvo(-1), hornMat);
  leftHorn.position.set(-0.62, 0.72, 0.08);
  leftHorn.rotation.z = 0.12;
  leftHorn.castShadow = true;

  const rightHorn = new THREE.Mesh(criarGeometriaChifreCurvo(1), hornMat);
  rightHorn.position.set(0.62, 0.72, 0.08);
  rightHorn.rotation.z = -0.12;
  rightHorn.castShadow = true;

  hornsGroup.add(leftHorn, rightHorn);
  hornsGroup.scale.set(0.01, 0.01, 0.01);
  hornsGroup.visible = false;
  monkeyRoot.add(hornsGroup);
}

// Faz os chifres crescerem suavemente conforme a transformação
function atualizarChifres(fatorDiabo) {
  if (!hornsGroup) return;
  if (fatorDiabo <= 0.02) {
    hornsGroup.visible = false;
    return;
  }
  hornsGroup.visible = true;
  const s = 0.01 + fatorDiabo * 0.99;
  hornsGroup.scale.set(s, s, s);
}
function desenharOlhosDiabo(ctx, cx, eyeCenterY, eyeOffsetX, tempoMs, fatorDiabo) {
  const rx = 28;
  const ry = 36;

  // Piscada automática a cada ~3.4 segundos (220ms de duração)
  const cicloPiscada = tempoMs % 2000;
  let fatorAbertura = 1.0;
  if (cicloPiscada < 120) {
    fatorAbertura = Math.abs(cicloPiscada - 110) / 110;
  }

  const brilhoShiftX = Math.sin(tempoMs * 0.004) * 1.2;
  const brilhoShiftY = Math.cos(tempoMs * 0.003) * 1.4;

  [cx - eyeOffsetX, cx + eyeOffsetX].forEach((eyeX, idx) => {
    const dir = idx === 0 ? -1 : 1; // -1 = esquerdo, +1 = direito
    ctx.save();

    // Recorte da piscada (apenas no globo ocular; a sobrancelha fica fora)
    ctx.save();
    ctx.beginPath();
    ctx.ellipse(eyeX, eyeCenterY, rx + 8, Math.max(2, (ry + 8) * fatorAbertura), 0, 0, Math.PI * 2);
    ctx.clip();

   

    // Sombra suave da órbita
    ctx.save();
    ctx.globalAlpha = 0.35;
    ctx.beginPath();
    ctx.ellipse(eyeX, eyeCenterY + 2, rx + 5, ry + 6, 0, 0, Math.PI * 2);
    const corOrbita = misturarHex('#824400', '#4a044e', fatorDiabo);
    const corBase = misturarHex('#f9c211', '#d946ef', fatorDiabo);
    const orbitGrad = ctx.createRadialGradient(eyeX, eyeCenterY, rx * 0.8, eyeX, eyeCenterY + 2, rx + 6);
    orbitGrad.addColorStop(0, corOrbita);
    orbitGrad.addColorStop(1, corBase);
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
    ctx.ellipse(eyeX, eyeCenterY, rx - 1.5, ry - 2.5, 0, 0, Math.PI * 2);
    const irisGrad = ctx.createRadialGradient(eyeX, eyeCenterY, 5, eyeX, eyeCenterY, ry - 2);
    irisGrad.addColorStop(0, '#1f0c01');
    irisGrad.addColorStop(0.5, '#4a2106');
    irisGrad.addColorStop(0.85, '#7a3e10');
    irisGrad.addColorStop(1.0, '#1f0c01');
    ctx.fillStyle = irisGrad;
    ctx.fill();

    // Pupila profunda
    ctx.beginPath();
    ctx.ellipse(eyeX, eyeCenterY, rx * 0.56, ry * 0.56, 0, 0, Math.PI * 2);
    ctx.fillStyle = '#0d0400';
    ctx.fill();

    // Brilho principal superior esquerdo
    ctx.beginPath();
    ctx.ellipse(eyeX - 6 + brilhoShiftX, eyeCenterY - 10 + brilhoShiftY, 5.5, 8.5, -0.15, 0, Math.PI * 2);
    ctx.fillStyle = '#ffffff';
    ctx.fill();

    // Brilho secundário inferior
// Brilho secundário inferior
    ctx.save();
    ctx.globalAlpha = 0.8;
    ctx.beginPath();
    ctx.ellipse(eyeX + 6 - brilhoShiftX * 0.5, eyeCenterY + 10 - brilhoShiftY * 0.5, 2.8, 4.2, 0.15, 0, Math.PI * 2);
    ctx.fillStyle = '#ffffff';
    ctx.fill();
    ctx.restore();

    ctx.restore(); // Fim do recorte da piscada (mantém a sobrancelha visível)

    // Sobrancelha brava que surge e inclina para o centro junto com a transformação
    if (fatorDiabo > 0.05) {
      ctx.save();
      ctx.globalAlpha = Math.min(fatorDiabo * 1.15, 1.0);
      ctx.beginPath();
      const yFora = eyeCenterY - 52 - fatorDiabo * 10;
      const yCentro = eyeCenterY - 30 + fatorDiabo * 12;
      ctx.moveTo(eyeX + dir * 32, yFora);
      ctx.lineTo(eyeX - dir * 24, yCentro);
      ctx.lineWidth = 14;
      ctx.lineCap = 'round';
      ctx.strokeStyle = '#3b1c03';
      ctx.stroke();
      ctx.restore();
    }

    ctx.restore();
  });
}

function renderizarVisemaBoca(ctx, cx, cy, tipo, fatorDiabo) {
  ctx.save();

if (tipo === 'repouso') {
    // Transiciona do sorriso doce (amarelo) para o sorriso largo/travesso (roxo)
    const wBoca = 34 + fatorDiabo * 10;
    const yTopo = cy + 6 + fatorDiabo * 4;
    const curvaCentro = yTopo + 20 + fatorDiabo * 18;
    const espessura = 20 + fatorDiabo * 8;

    ctx.beginPath();
    ctx.moveTo(cx - wBoca, yTopo);
    ctx.quadraticCurveTo(cx, curvaCentro, cx + wBoca, yTopo);
    ctx.lineWidth = espessura;
    ctx.lineCap = 'round';
    ctx.strokeStyle = '#3b1c03';
    ctx.stroke();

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
  const frameAlvo = (nomeFrame === 'repouso' && emFalaRecente && frameBocaVisivel !== '')
    ? frameBocaVisivel
    : nomeFrame;

  if (frameAlvo !== frameBocaVisivel) {
    if (frameBocaVisivel === '' || (agora - ultimaMudancaBoca >= TEMPO_MINIMO_VISEMA)) {
      frameBocaVisivel = frameAlvo;
      ultimaMudancaBoca = agora;
    }
  }

  const fatorDiabo = calcularFatorDiabo(agora);
  atualizarChifres(fatorDiabo);

  frameBocaAtual = frameBocaVisivel;

  const w = 1024;
  const h = 1024;
  fCtx.clearRect(0, 0, w, h);

  // 1. Base que transiciona suavemente do amarelo para roxo/magenta
  const corCentro = misturarHex('#ffe135', '#f026d8', fatorDiabo);
  const corMeio = misturarHex('#f9c211', '#750d83', fatorDiabo);
  const corBorda = misturarHex('#df8f00', '#701a75', fatorDiabo);

  const bgGrad = fCtx.createRadialGradient(w * 0.5, h * 0.45, 60, w * 0.5, h * 0.5, 470);
  bgGrad.addColorStop(0, corCentro);
  bgGrad.addColorStop(0.65, corMeio);
  bgGrad.addColorStop(1, corBorda);
  fCtx.fillStyle = bgGrad;
  fCtx.fillRect(0, 0, w, h);

  const cx = w * 0.5;
  const eyeOffsetX = 58;
  const eyeCenterY = h * 0.46;

  // 2. Olhos e sobrancelhas bravas
  desenharOlhosDiabo(fCtx, cx, eyeCenterY, eyeOffsetX, agora, fatorDiabo);

  // 3. Boca articulada
  renderizarVisemaBoca(fCtx, cx, h * 0.59, frameBocaVisivel, fatorDiabo);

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

  criarChifres();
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