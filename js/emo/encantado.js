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

// Grupo e referências das 2 estrelas 3D no lugar dos olhos
let starsGroup;
let starMeshes = [];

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

// Cria a geometria 3D de uma estrela de 5 pontas arredondada
function criarGeometriaEstrela3D() {
  const shape = new THREE.Shape();
  const pontos = 5;
  const raioExterno = 0.62;
  const raioInterno = 0.28;

  for (let i = 0; i < pontos * 2; i++) {
    const raio = i % 2 === 0 ? raioExterno : raioInterno;
    const angulo = (i * Math.PI) / pontos + Math.PI / 2;
    const x = Math.cos(angulo) * raio;
    const y = Math.sin(angulo) * raio;
    if (i === 0) {
      shape.moveTo(x, y);
    } else {
      shape.lineTo(x, y);
    }
  }
  shape.closePath();

  const extrudeSettings = {
    depth: 0.06,
    bevelEnabled: true,
    bevelSegments: 4,
    steps: 1,
    bevelSize: 0.035,
    bevelThickness: 0.035
  };

  const geom = new THREE.ExtrudeGeometry(shape, extrudeSettings);
  geom.center();
  return geom;
}

// Constrói as 2 estrelas 3D posicionadas no lugar dos olhos, cada uma com material e cor própria
function buildStarEyes() {
  starsGroup = new THREE.Group();
  starMeshes = [];

  const starGeom = criarGeometriaEstrela3D();

  const matHighlight = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 0.55
  });

  // Cada estrela tem sua própria cor inicial (hueOffset) e velocidade de troca
  const configs = [
    { pos: [-0.46, 0.30, 0.84], rot: [-0.12, -0.32, 0.24], baseScale: 0.68, phase: 0.0, hueOffset: 0.0 },
    { pos: [0.46, 0.30, 0.84], rot: [-0.12, 0.32, -0.24], baseScale: 0.68, phase: 1.8, hueOffset: 0.28 }
  ];

  configs.forEach((cfg) => {
    const holder = new THREE.Group();
    holder.position.set(cfg.pos[0], cfg.pos[1], cfg.pos[2]);
    holder.rotation.set(cfg.rot[0], cfg.rot[1], cfg.rot[2]);
    holder.scale.setScalar(cfg.baseScale);

    // Material individual para cada estrela mudar para sua própria cor
    const matStar = new THREE.MeshStandardMaterial({
      color: new THREE.Color().setHSL(cfg.hueOffset, 0.92, 0.55),
      emissive: new THREE.Color().setHSL(cfg.hueOffset, 0.9, 0.14),
      roughness: 0.28,
      metalness: 0.08
    });

    const mesh = new THREE.Mesh(starGeom, matStar);
    mesh.castShadow = true;
    holder.add(mesh);

    // Reflexo claro na ponta superior da estrela (igual às imagens de referência)
    const brilho = new THREE.Mesh(new THREE.SphereGeometry(0.085, 16, 16), matHighlight);
    brilho.scale.set(0.55, 1.45, 0.35);
    brilho.position.set(-0.08, 0.26, 0.068);
    brilho.rotation.z = -0.25;
    holder.add(brilho);

    starsGroup.add(holder);
    starMeshes.push({
      mesh: holder,
      material: matStar,
      baseY: cfg.pos[1],
      baseScale: cfg.baseScale,
      phase: cfg.phase,
      hueOffset: cfg.hueOffset
    });
  });

  monkeyRoot.add(starsGroup);
}

// Atualiza a mudança de cor independente e a pulsação suave das 2 estrelas a cada frame
function animarEstrelas3D(tempoMs) {
  if (!starMeshes.length) return;
  const t = tempoMs * 0.0042;
  const tCor = tempoMs * 0.00028;

  starMeshes.forEach((item) => {
    // Pulsação suave e leve flutuação vertical
    const pulso = 1.0 + Math.sin(t + item.phase) * 0.09;
    const flutuacaoY = Math.sin(t * 0.85 + item.phase) * 0.02;
    item.mesh.scale.setScalar(item.baseScale * pulso);
    item.mesh.position.y = item.baseY + flutuacaoY;

    // Cada estrela cicla por uma cor própria independente (vermelho -> laranja -> roxo -> magenta -> azul...)
    const hue = (item.hueOffset + tCor) % 1.0;
    item.material.color.setHSL(hue, 0.92, 0.54);
    item.material.emissive.setHSL(hue, 0.90, 0.14);
  });
}

// Renderiza o rubor suave nas bochechas (as estrelas 3D ficam acima)
function desenharBochechasEstrela(ctx, cx, eyeCenterY, eyeOffsetX) {
  [-1, 1].forEach((dir) => {
    const cheekX = cx + dir * (eyeOffsetX + 26);
    const cheekY = eyeCenterY + 68;

    ctx.save();
    const cheekGrad = ctx.createRadialGradient(cheekX, cheekY, 4, cheekX, cheekY, 54);
    cheekGrad.addColorStop(0, 'rgba(244, 63, 94, 0.30)');
    cheekGrad.addColorStop(0.55, 'rgba(251, 113, 133, 0.14)');
    cheekGrad.addColorStop(1, 'rgba(251, 113, 133, 0)');
    ctx.fillStyle = cheekGrad;
    ctx.beginPath();
    ctx.ellipse(cheekX, cheekY, 54, 38, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  });
}

// Boca começa mostrando o sorriso aberto (igual à referência) e articula todos os 7 visemas na fala
function renderizarVisemaBoca(ctx, cx, cy, tipo) {
  ctx.save();


if (tipo === 'repouso') {
    const wBoca = 56;
    const espessura = 32;
    const alturaPonta = -16;
    const curvaCentro = 32;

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
    ctx.strokeStyle = 'rgba(140, 72, 0, 0.32)';
    ctx.stroke();

  } else if (tipo === 'bicoOU') {
    const rx = 30;
    const ry = 42;
    const yCentro = cy + 14;

    ctx.beginPath();
    ctx.ellipse(cx, yCentro, rx + 7, ry + 7, 0, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(166, 92, 0, 0.35)';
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
    ctx.clip();

    ctx.fillStyle = '#ffffff';
    ctx.fillRect(cx - wBoca, cy - 4, wBoca * 2, 22);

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
    ctx.quadraticCurveTo(cx, cy + 12, cx + wBoca, cy - 4);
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
    ctx.lineWidth = 3.5;
    ctx.strokeStyle = '#cbd5e1';
    ctx.stroke();

    ctx.lineWidth = 2;
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.45)';
    [-54, -27, 0, 27, 54].forEach((offset) => {
      ctx.beginPath();
      ctx.moveTo(cx + offset, cy - 6);
      ctx.lineTo(cx + offset, cy + hBoca + 6);
      ctx.stroke();
    });

    ctx.restore();

    ctx.beginPath();
    ctx.moveTo(cx - wBoca, cy - 4);
    ctx.quadraticCurveTo(cx, cy + 12, cx + wBoca, cy - 4);
    ctx.bezierCurveTo(cx + wBoca * 0.92, cy + hBoca, cx - wBoca * 0.92, cy + hBoca, cx - wBoca, cy - 4);
    ctx.closePath();
    ctx.lineWidth = 5;
    ctx.strokeStyle = '#7a3b0a';
    ctx.stroke();

  } else {
    const isGrande = tipo === 'abertaGrande';
    const wBoca = isGrande ? 64 : 55;
    const hBoca = isGrande ? 94 : 70;

    ctx.beginPath();
    ctx.moveTo(cx - wBoca, cy - 2);
    ctx.quadraticCurveTo(cx, cy + 14, cx + wBoca, cy - 2);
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

  if (nomeFrame !== frameBocaVisivel) {
    if (nomeFrame === 'repouso' || frameBocaVisivel === '' || (agora - ultimaMudancaBoca >= TEMPO_MINIMO_VISEMA)) {
      frameBocaVisivel = nomeFrame;
      ultimaMudancaBoca = agora;
    }
  }

  // Anima as cores independentes e a pulsação das 2 estrelas 3D continuamente
  animarEstrelas3D(agora);

  const bocaMudou = frameBocaVisivel !== frameBocaAtual;
  if (!bocaMudou && frameBocaAtual !== '') return;

  frameBocaAtual = frameBocaVisivel;

  const w = 1024;
  const h = 1024;
  fCtx.clearRect(0, 0, w, h);

  // 1. Base amarela uniforme e aveludada
  const bgGrad = fCtx.createRadialGradient(w * 0.5, h * 0.45, 60, w * 0.5, h * 0.5, 470);
  bgGrad.addColorStop(0, '#f9c211');
  bgGrad.addColorStop(0.65, '#f9c211');
  bgGrad.addColorStop(1, '#df8f00');
  fCtx.fillStyle = bgGrad;
  fCtx.fillRect(0, 0, w, h);

  const cx = w * 0.5;
  const eyeOffsetX = 56;
  const eyeCenterY = h * 0.435;

  // 2. BOCHECHAS CORADAS SUAVES
  desenharBochechasEstrela(fCtx, cx, eyeCenterY, eyeOffsetX);

  // 3. BOCA ARTICULADA (começa com sorriso aberto e acompanha a fala) altura da boca 
  renderizarVisemaBoca(fCtx, cx, h * 0.610, frameBocaVisivel);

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

  buildStarEyes();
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