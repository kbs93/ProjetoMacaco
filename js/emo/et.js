export let scene, camera, renderer, controls;
export let monkeyRoot, glassesGroup, muzzleMesh;
export let isTracking = true;
export let glassesOn = false;
export let mouseTarget = { x: 0, y: 0 };
export let monkeyBasePos = { x: 0, y: 0.15, z: 0 };

let muzzleCanvas, mCtx, muzzleTexture;
const imagensBoca = {};
let frameBocaAtual = '';

let matAlienSkin, matAlienInnerEar, matEyeIris, matEyelid;
let matGlassesFrame, matLensLeft, matLensRight;

// Controle da textura animada do olho (parte bege cobrindo o preto suavemente)
let irisCanvas, irisCtx, irisTextureAnimada;
const raiosIris = [];
let proximoPiscar = performance.now() + 2200;
let inicioPiscar = 0;
let piscando = false;

export function setTracking(val) { isTracking = val; }
export function setGlassesOn(val) { 
  glassesOn = val; 
  if (glassesGroup) glassesGroup.visible = glassesOn;
}

export function getCSSColor(varName) {
  return getComputedStyle(document.documentElement).getPropertyValue(varName).trim();
}

function getAlienBaseColor() {
  return getCSSColor('--cor-pele-et') || '#9db37e';
}

// Gera uma textura procedural estática de poros e micro-relevo orgânico para a pele do ET
function criarTexturaPeleOrgânicaET() {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  // Base neutra média para o bumpMap
  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, size, size);

  // 1. Variação orgânica suave da derme (manchas sutis de relevo)
  for (let i = 0; i < 420; i++) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    const r = 6 + Math.random() * 18;
    const claro = Math.random() > 0.5;

    const grad = ctx.createRadialGradient(x, y, 0, x, y, r);
    grad.addColorStop(0, claro ? 'rgba(152, 152, 152, 0.16)' : 'rgba(104, 104, 104, 0.16)');
    grad.addColorStop(1, 'rgba(128, 128, 128, 0)');

    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // 2. Micro-poros distribuídos naturalmente pela pele
  for (let i = 0; i < 3200; i++) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    const raioPoro = 0.6 + Math.random() * 1.4;

    // Cavidade do poro (mais escura no mapa de relevo)
    ctx.fillStyle = 'rgba(72, 72, 72, 0.32)';
    ctx.beginPath();
    ctx.arc(x, y, raioPoro, 0, Math.PI * 2);
    ctx.fill();

    // Borda sutil elevada ao redor do poro
    ctx.strokeStyle = 'rgba(162, 162, 162, 0.18)';
    ctx.lineWidth = 0.7;
    ctx.stroke();
  }

  // 3. Micro-granulação fina para eliminar o aspecto liso de plástico
  const imgData = ctx.getImageData(0, 0, size, size);
  const data = imgData.data;
  for (let i = 0; i < data.length; i += 4) {
    const ruido = (Math.random() - 0.5) * 14;
    const val = Math.min(255, Math.max(0, data[i] + ruido));
    data[i] = val;
    data[i + 1] = val;
    data[i + 2] = val;
  }
  ctx.putImageData(imgData, 0, 0);

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(4, 4);
  return tex;
}

// Prepara o canvas da íris para animar a parte bege fechando suavemente sobre o preto
function criarTexturaIrisET() {
  const size = 512;
  irisCanvas = document.createElement('canvas');
  irisCanvas.width = size;
  irisCanvas.height = size;
  irisCtx = irisCanvas.getContext('2d');

  const irisRadius = size * 0.34;
  raiosIris.length = 0;
  for (let i = 0; i < 180; i++) {
    raiosIris.push({
      ang: (i / 180) * Math.PI * 2,
      len: irisRadius * (0.45 + Math.random() * 0.48),
      cor: i % 2 === 0 ? 'rgba(165, 155, 118, 0.25)' : 'rgba(20, 22, 16, 0.35)'
    });
  }

  irisTextureAnimada = new THREE.CanvasTexture(irisCanvas);
  irisTextureAnimada.colorSpace = THREE.SRGBColorSpace;

  desenharFrameOlhoET(0);
  return irisTextureAnimada;
}

// Desenha o olho com a parte bege estriada avançando suavemente sobre o preto
function desenharFrameOlhoET(progresso) {
  if (!irisCtx || !irisTextureAnimada) return;

  const size = 512;
  const cx = size / 2;
  const cy = size / 2;

  irisCtx.clearRect(0, 0, size, size);

  // 1. Fundo bege/acinzentado (esclera)
  const scleraGrad = irisCtx.createRadialGradient(cx, cy, size * 0.18, cx, cy, size * 0.5);
  scleraGrad.addColorStop(0, '#e8e4d8');
  scleraGrad.addColorStop(0.75, '#c4bca6');
  scleraGrad.addColorStop(1, '#7a725e');
  irisCtx.fillStyle = scleraGrad;
  irisCtx.fillRect(0, 0, size, size);

  // 2. Anel externo da íris
  const irisRadius = size * 0.34;
  const irisGrad = irisCtx.createRadialGradient(cx, cy, size * 0.08, cx, cy, irisRadius);
  irisGrad.addColorStop(0, '#141812');
  irisGrad.addColorStop(0.55, '#4b4532');
  irisGrad.addColorStop(0.85, '#6b6349');
  irisGrad.addColorStop(1, '#1c1d16');

  irisCtx.beginPath();
  irisCtx.arc(cx, cy, irisRadius, 0, Math.PI * 2);
  irisCtx.fillStyle = irisGrad;
  irisCtx.fill();

  // 3. Pupila preta central (estreita suavemente conforme a parte bege avança)
  const raioPupilaX = size * 0.19;
  const raioPupilaY = Math.max(2, size * 0.19 * (1 - progresso * 0.92));

  irisCtx.beginPath();
  irisCtx.ellipse(cx, cy, raioPupilaX, raioPupilaY, 0, 0, Math.PI * 2);
  irisCtx.fillStyle = '#040505';
  irisCtx.fill();

  // 4. Camada bege estriada em cima e embaixo deslizando suavemente sobre o preto
  if (progresso > 0.005) {
    const limiteSuperior = cy - raioPupilaY * 0.85;
    const limiteInferior = cy + raioPupilaY * 0.85;

    const gradSup = irisCtx.createLinearGradient(0, cy - irisRadius, 0, limiteSuperior);
    gradSup.addColorStop(0, '#b5ad96');
    gradSup.addColorStop(0.82, '#9e957d');
    gradSup.addColorStop(1, '#6b6349');
    irisCtx.fillStyle = gradSup;
    irisCtx.beginPath();
    irisCtx.ellipse(cx, cy - irisRadius * 0.95 + (irisRadius * 0.95) * progresso, irisRadius * 1.15, irisRadius * 0.98, 0, 0, Math.PI * 2);
    irisCtx.fill();

    const gradInf = irisCtx.createLinearGradient(0, limiteInferior, 0, cy + irisRadius);
    gradInf.addColorStop(0, '#6b6349');
    gradInf.addColorStop(0.18, '#9e957d');
    gradInf.addColorStop(1, '#b5ad96');
    irisCtx.fillStyle = gradInf;
    irisCtx.beginPath();
    irisCtx.ellipse(cx, cy + irisRadius * 0.95 - (irisRadius * 0.95) * progresso, irisRadius * 1.15, irisRadius * 0.98, 0, 0, Math.PI * 2);
    irisCtx.fill();
  }

  // 5. Estrias radiais da textura bege
  irisCtx.save();
  irisCtx.translate(cx, cy);
  for (let i = 0; i < raiosIris.length; i++) {
    const r = raiosIris[i];
    irisCtx.rotate(r.ang);
    irisCtx.beginPath();
    irisCtx.moveTo(raioPupilaY * 0.95, 0);
    irisCtx.lineTo(r.len, 0);
    irisCtx.strokeStyle = r.cor;
    irisCtx.lineWidth = 1.4;
    irisCtx.stroke();
    irisCtx.rotate(-r.ang);
  }
  irisCtx.restore();

  // 6. Brilhos especulares do olho
  const opacidadeBrilho = 1 - progresso * 0.75;
  irisCtx.fillStyle = `rgba(255, 255, 255, ${0.85 * opacidadeBrilho})`;
  irisCtx.beginPath();
  irisCtx.ellipse(cx - 36, cy - 38, 22, 15, -0.45, 0, Math.PI * 2);
  irisCtx.fill();

  irisCtx.fillStyle = `rgba(255, 255, 255, ${0.40 * opacidadeBrilho})`;
  irisCtx.beginPath();
  irisCtx.arc(cx + 38, cy + 34, 9, 0, Math.PI * 2);
  irisCtx.fill();

  irisTextureAnimada.needsUpdate = true;
}

export function atualizarCoresDoCSS() {
  const corBase = getAlienBaseColor();

  if (matAlienSkin) matAlienSkin.color.set(corBase);
  if (matEyelid) matEyelid.color.set(corBase);
  if (matGlassesFrame) matGlassesFrame.color.set(getCSSColor('--cor-oculos-armacao'));
  if (matLensLeft) matLensLeft.color.set(getCSSColor('--cor-lente-esquerda'));
  if (matLensRight) matLensRight.color.set(getCSSColor('--cor-lente-direita'));

  if (frameBocaAtual) {
    const temp = frameBocaAtual;
    frameBocaAtual = '';
    desenharBoca(temp);
  }

  const corFundo = getCSSColor('--cor-fundo-tela');
  if (scene && renderer) {
    scene.background.set(corFundo);
    renderer.setClearColor(new THREE.Color(corFundo), 1.0);
  }
}

export function desenharBoca(nomeFrame) {
  if (nomeFrame === frameBocaAtual) return;
  if (!mCtx || !imagensBoca[nomeFrame] || !imagensBoca[nomeFrame].complete) return;

  frameBocaAtual = nomeFrame;
  const imgAtiva = imagensBoca[nomeFrame];
  const corBaseET = getAlienBaseColor();

  const larguraBoca = 1024;
  const alturaBoca = 512;
  const posX = 0;
  const posY = 0;

  mCtx.clearRect(0, 0, 1024, 512);

  const tempCanvas = document.createElement('canvas');
  tempCanvas.width = larguraBoca;
  tempCanvas.height = alturaBoca;
  const tCtx = tempCanvas.getContext('2d');

  // Mantém a região dos lábios visível (corta apenas os 18% do topo)
  const corteTopo = imgAtiva.naturalHeight * 0.18;
  const alturaUtil = imgAtiva.naturalHeight - corteTopo;
  tCtx.drawImage(
    imgAtiva,
    0, corteTopo, imgAtiva.naturalWidth, alturaUtil,
    0, 0, larguraBoca, alturaBoca
  );

  // Harmoniza o tom ao redor dos lábios com o verde do ET
  tCtx.save();
  tCtx.globalCompositeOperation = 'color';
  tCtx.fillStyle = corBaseET;
  tCtx.fillRect(0, 0, larguraBoca, alturaBoca);
  tCtx.restore();

  // Máscara elíptica estreita na vertical para apagar a borda reta do topo e o queixo peludo de baixo
  tCtx.save();
  tCtx.globalCompositeOperation = 'destination-in';
  tCtx.translate(larguraBoca / 2, alturaBoca * 0.46);
  tCtx.scale(0.82, 0.28);

  const raio = larguraBoca * 0.48;
  const gradiente = tCtx.createRadialGradient(0, 0, raio * 0.20, 0, 0, raio * 0.90);
  gradiente.addColorStop(0, 'rgba(0, 0, 0, 1)');
  gradiente.addColorStop(0.45, 'rgba(0, 0, 0, 1)');
  gradiente.addColorStop(0.95, 'rgba(0, 0, 0, 0)');
  gradiente.addColorStop(1, 'rgba(0, 0, 0, 0)');

  tCtx.fillStyle = gradiente;
  tCtx.fillRect(-larguraBoca, -alturaBoca * 3, larguraBoca * 2, alturaBoca * 6);
  tCtx.restore();

  mCtx.drawImage(tempCanvas, posX, posY);

  if (muzzleTexture) {
    muzzleTexture.needsUpdate = true;
  }
}

function build3DGGlasses() {
  glassesGroup = new THREE.Group();

  matGlassesFrame = new THREE.MeshStandardMaterial({
    color: new THREE.Color(getCSSColor('--cor-oculos-armacao') || '#2c2929'),
    roughness: 0.25,
    metalness: 0.02
  });

  matLensLeft = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(getCSSColor('--cor-lente-esquerda') || '#000000'),
    transparent: false,
    roughness: 0.1,
    clearcoat: 0.85,
    clearcoatRoughness: 0.08,
    reflectivity: 0.5,
    side: THREE.DoubleSide
  });

  matLensRight = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(getCSSColor('--cor-lente-direita') || '#040508'),
    transparent: false,
    roughness: 0.1,
    clearcoat: 0.85,
    clearcoatRoughness: 0.08,
    reflectivity: 0.5,
    side: THREE.DoubleSide
  });

  const lensW = 0.56;
  const lensH = 0.40;
  const borderThickness = 0.08;
  const depth = 0.07;
  const frameOuterW = lensW + borderThickness * 2;
  const frameOuterH = lensH + borderThickness * 2;

  function createEyeBox(lensMaterial, posX) {
    const eyeBox = new THREE.Group();
    eyeBox.position.set(posX, 0.16, 1.06);

    const lensGeom = new THREE.PlaneGeometry(lensW, lensH);
    const lensMesh = new THREE.Mesh(lensGeom, lensMaterial);
    lensMesh.position.z = depth * 0.15;
    eyeBox.add(lensMesh);

    const topBar = new THREE.Mesh(new THREE.BoxGeometry(frameOuterW, borderThickness, depth), matGlassesFrame);
    topBar.position.set(0, (lensH / 2) + (borderThickness / 2), 0);
    eyeBox.add(topBar);

    const btmBar = new THREE.Mesh(new THREE.BoxGeometry(frameOuterW, borderThickness, depth), matGlassesFrame);
    btmBar.position.set(0, -((lensH / 2) + (borderThickness / 2)), 0);
    eyeBox.add(btmBar);

    const leftSide = new THREE.Mesh(new THREE.BoxGeometry(borderThickness, lensH, depth), matGlassesFrame);
    leftSide.position.set(-((lensW / 2) + (borderThickness / 2)), 0, 0);
    eyeBox.add(leftSide);

    const rightSide = new THREE.Mesh(new THREE.BoxGeometry(borderThickness, lensH, depth), matGlassesFrame);
    rightSide.position.set(((lensW / 2) + (borderThickness / 2)), 0, 0);
    eyeBox.add(rightSide);

    return eyeBox;
  }

  glassesGroup.add(createEyeBox(matLensLeft, -0.54), createEyeBox(matLensRight, 0.54));

  const centerBridge = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.07, depth), matGlassesFrame);
  centerBridge.position.set(0, 0.16, 1.06);
  glassesGroup.add(centerBridge);

  const leftArmCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.82, 0.34, 1.02),
    new THREE.Vector3(-1.00, 0.40, 0.50),
    new THREE.Vector3(-1.08, 0.42, 0.02)
  ]);
  const rightArmCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.82, 0.34, 1.02),
    new THREE.Vector3(1.00, 0.40, 0.50),
    new THREE.Vector3(1.08, 0.42, 0.02)
  ]);

  glassesGroup.add(
    new THREE.Mesh(new THREE.TubeGeometry(leftArmCurve, 24, 0.03, 10, false), matGlassesFrame),
    new THREE.Mesh(new THREE.TubeGeometry(rightArmCurve, 24, 0.03, 10, false), matGlassesFrame)
  );

  monkeyRoot.add(glassesGroup);
}

// Função matemática que calcula o formato exato da cabeça do ET
function aplicarEsculturaET(x, y, z) {
  if (y > 0) {
    const fatorTopo = Math.sin((y / 1.06) * (Math.PI * 0.62));
    x *= 1.0 + fatorTopo * 0.16;
    z *= 1.0 + fatorTopo * 0.08;
    y *= 1.12;
  } else {
    const fatorQueixo = Math.abs(y) / 1.06;
    x *= 1.0 - fatorQueixo * 0.36;
    z *= 1.0 - fatorQueixo * 0.24;
    y *= 1.06;
  }

  // Cristas na testa
  if (y > 0.42 && z > -0.25) {
    const ondaCristas = Math.cos(x * 13.5);
    if (ondaCristas > 0) {
      const pesoCrista = Math.pow(Math.max(0, ondaCristas), 2.2) * Math.sin(Math.min(1, (y - 0.42) / 0.65) * Math.PI);
      const fatorFrente = Math.max(0, 1 - Math.abs(z - 0.35) / 0.75);
      const relevo = pesoCrista * fatorFrente * 0.055;
      x += (x >= 0 ? 1 : -1) * relevo * 0.3;
      y += relevo;
      z += relevo * 0.7;
    }
  }

  // Órbitas dos olhos, arcada, nariz e maçãs do rosto
  if (z > 0.35) {
    const distOlhoEsq = Math.hypot((x + 0.43) * 1.15, (y - 0.14) * 1.25);
    const distOlhoDir = Math.hypot((x - 0.43) * 1.15, (y - 0.14) * 1.25);
    const distMinOlho = Math.min(distOlhoEsq, distOlhoDir);

    if (distMinOlho < 0.38) {
      const profundidadeOrbita = Math.cos((distMinOlho / 0.38) * (Math.PI / 2));
      z -= profundidadeOrbita * 0.19;
    }

    const distArcadaEsq = Math.hypot((x + 0.42) * 0.95, (y - 0.38) * 2.2);
    const distArcadaDir = Math.hypot((x - 0.42) * 0.95, (y - 0.38) * 2.2);
    const distArcada = Math.min(distArcadaEsq, distArcadaDir);
    if (distArcada < 0.34) {
      const elevacao = Math.cos((distArcada / 0.34) * (Math.PI / 2));
      z += elevacao * 0.085;
      y += elevacao * 0.025;
    }

    // Nariz com ponte nasal alongada e ponta arredondada sem degrau abrupto
    const distNarizX = Math.abs(x);
    if (distNarizX < 0.25 && y > -0.26 && y < 0.24) {
      const cosNarizX = Math.max(0, Math.cos((distNarizX / 0.25) * (Math.PI / 2)));
      const perfilNarizX = Math.pow(cosNarizX, 1.5);
      const perfilNarizY = Math.cos(((y + 0.03) / 0.27) * (Math.PI / 2));
      if (perfilNarizY > 0) {
        const pontaExtra = Math.exp(-Math.pow((y + 0.105) / 0.075, 2)) * 0.042;
        z += perfilNarizX * (perfilNarizY * 0.08 + pontaExtra);
        y -= perfilNarizX * perfilNarizY * 0.012;
      }
    }

    const distMacaEsq = Math.hypot(x + 0.52, y + 0.12);
    const distMacaDir = Math.hypot(x - 0.52, y + 0.12);
    const distMaca = Math.min(distMacaEsq, distMacaDir);
    if (distMaca < 0.32) {
      const elevMaca = Math.cos((distMaca / 0.32) * (Math.PI / 2));
      z += elevMaca * 0.075;
      x += (x >= 0 ? 1 : -1) * elevMaca * 0.04;
    }
  }

  return { x: x * 0.98, y: y * 1.0, z: z * 0.92 };
}

// Controla o tempo suave da piscada (parte bege estriada fechando sobre o preto)
export function atualizarPiscadaReptil(agora = performance.now()) {
  if (!piscando && agora >= proximoPiscar) {
    piscando = true;
    inicioPiscar = agora;
  }

  if (piscando) {
    const duracaoTotal = 420; // Movimento suave de fechar e abrir (420ms)
    const decorrido = agora - inicioPiscar;

    if (decorrido >= duracaoTotal) {
      piscando = false;
      desenharFrameOlhoET(0);
      proximoPiscar = agora + 2400 + Math.random() * 3200;
    } else {
      const progresso = Math.sin((decorrido / duracaoTotal) * Math.PI);
      desenharFrameOlhoET(progresso);
    }
  }
}

function createETCharacter() {
  monkeyRoot = new THREE.Group();

  const corBase = getAlienBaseColor();
  const peleBumpTexture = criarTexturaPeleOrgânicaET();

  // Pele orgânica com micro-poros e relevo estático (sem piscar e sem brilho plástico)
  matAlienSkin = new THREE.MeshStandardMaterial({
    color: new THREE.Color(corBase),
    bumpMap: peleBumpTexture,
    bumpScale: 0.008,
    roughnessMap: peleBumpTexture,
    roughness: 0.88,
    metalness: 0.0
  });

  matAlienInnerEar = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#687d4f'),
    bumpMap: peleBumpTexture,
    bumpScale: 0.006,
    roughness: 0.90
  });

  matEyelid = new THREE.MeshStandardMaterial({
    color: new THREE.Color(corBase),
    bumpMap: peleBumpTexture,
    bumpScale: 0.006,
    roughness: 0.88
  });

  // 1. ESCULTURA DA CABEÇA DO ET (somente a cabeça, sem pescoço)
  const headGeom = new THREE.SphereGeometry(1.06, 96, 96);
  const hPos = headGeom.attributes.position;

  for (let i = 0; i < hPos.count; i++) {
    const p = aplicarEsculturaET(hPos.getX(i), hPos.getY(i), hPos.getZ(i));
    hPos.setXYZ(i, p.x, p.y, p.z);
  }
  headGeom.computeVertexNormals();

  const headMesh = new THREE.Mesh(headGeom, matAlienSkin);
  headMesh.position.set(0, 0.04, 0);
  monkeyRoot.add(headMesh);

  // 2. ORELHAS PONTUDAS DE ET
  function criarOrelhaET(lado) {
    const earGroup = new THREE.Group();

    const earShape = new THREE.Shape();
    earShape.moveTo(0, -0.22);
    earShape.bezierCurveTo(0.18, -0.22, 0.42, -0.02, 0.48, 0.24);
    earShape.bezierCurveTo(0.32, 0.26, 0.12, 0.22, 0, 0.16);
    earShape.closePath();

    const earGeom = new THREE.ExtrudeGeometry(earShape, {
      depth: 0.06,
      bevelEnabled: true,
      bevelSegments: 4,
      steps: 1,
      bevelSize: 0.025,
      bevelThickness: 0.025,
      curveSegments: 20
    });

    const ePos = earGeom.attributes.position;
    for (let i = 0; i < ePos.count; i++) {
      const ex = ePos.getX(i);
      let ez = ePos.getZ(i);
      ez -= Math.pow(Math.max(0, ex), 1.6) * 0.22;
      ePos.setZ(i, ez);
    }
    earGeom.computeVertexNormals();

    const outerMesh = new THREE.Mesh(earGeom, matAlienSkin);
    const innerMesh = new THREE.Mesh(earGeom, matAlienInnerEar);
    innerMesh.scale.set(0.72, 0.72, 0.6);
    innerMesh.position.set(0.04, -0.02, 0.025);

    earGroup.add(outerMesh, innerMesh);

    if (lado === -1) {
      earGroup.scale.x = -1;
    }

    earGroup.position.set(lado * 0.96, 0.05, -0.08);
    earGroup.rotation.set(0.06, lado * -0.25, lado * 0.08);
    return earGroup;
  }

  monkeyRoot.add(criarOrelhaET(-1), criarOrelhaET(1));

  // 3. NARINAS (ajustadas na base da ponta do nariz)
  const matNostril = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#2c3820'),
    roughness: 0.9
  });
  const nostrilGeom = new THREE.SphereGeometry(0.024, 16, 16);
  nostrilGeom.scale(0.85, 1.1, 0.42);

  const nostrilL = new THREE.Mesh(nostrilGeom, matNostril);
  nostrilL.position.set(-0.072, -0.15, 0.975);
  nostrilL.rotation.set(0.32, -0.22, 0.42);

  const nostrilR = new THREE.Mesh(nostrilGeom, matNostril);
  nostrilR.position.set(0.072, -0.15, 0.975);
  nostrilR.rotation.set(0.32, 0.22, -0.42);
  monkeyRoot.add(nostrilL, nostrilR);

  // 4. OLHOS GRANDES COM ÍRIS ANIMADA E PÁLPEBRAS 3D
  const irisTexture = criarTexturaIrisET();
  matEyeIris = new THREE.MeshPhysicalMaterial({
    map: irisTexture,
    roughness: 0.06,
    metalness: 0.05,
    clearcoat: 1.0,
    clearcoatRoughness: 0.04
  });

  function criarOlhoETCompleto(lado) {
    const eyeContainer = new THREE.Group();

    const eyeballGeom = new THREE.SphereGeometry(0.25, 32, 32);
    eyeballGeom.rotateY(-Math.PI / 2);
    eyeballGeom.scale(1.06, 0.98, 0.92);
    const eyeballMesh = new THREE.Mesh(eyeballGeom, matEyeIris);
    eyeContainer.add(eyeballMesh);

    const upperLidGeom = new THREE.TorusGeometry(0.245, 0.036, 14, 32, Math.PI * 1.06);
    const upperLid = new THREE.Mesh(upperLidGeom, matEyelid);
    upperLid.position.set(0, 0.02, 0.07);
    upperLid.rotation.set(0.32, 0, -0.08);
    eyeContainer.add(upperLid);

    const lowerLidGeom = new THREE.TorusGeometry(0.245, 0.032, 14, 32, Math.PI * 1.02);
    const lowerLid = new THREE.Mesh(lowerLidGeom, matEyelid);
    lowerLid.position.set(0, -0.02, 0.07);
    lowerLid.rotation.set(-0.35, 0, Math.PI + 0.05);
    eyeContainer.add(lowerLid);

    eyeContainer.position.set(lado * 0.42, 0.14, 0.73);
    eyeContainer.rotation.set(-0.04, lado * 0.22, lado * 0.14);
    return eyeContainer;
  }

  monkeyRoot.add(criarOlhoETCompleto(-1), criarOlhoETCompleto(1));

  // 5. BOCA COM AS SUAS IMAGENS COLADA NA CURVATURA EXATA DO ROSTO
  muzzleCanvas = document.createElement('canvas');
  muzzleCanvas.width = 1024;
  muzzleCanvas.height = 512;
  mCtx = muzzleCanvas.getContext('2d');

  muzzleTexture = new THREE.CanvasTexture(muzzleCanvas);
  muzzleTexture.colorSpace = THREE.SRGBColorSpace;
  muzzleTexture.wrapS = THREE.ClampToEdgeWrapping;
  muzzleTexture.wrapT = THREE.ClampToEdgeWrapping;

  const listaArquivos = {
    repouso: 'img/et2.png',
    consoante: 'img/et5.png',
    dentesLeve: 'img/et6.png',
    dentes: 'img/et1.png',
    bicoOU: 'img/et7.png',
    abertaMedia: 'img/et3.png',
    abertaGrande: 'img/et4.png'
  };

  for (const [chave, path] of Object.entries(listaArquivos)) {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.src = path;
    img.onload = () => {
      if (chave === 'repouso') desenharBoca('repouso');
    };
    imagensBoca[chave] = img;
  }

  const muzzleCustomMat = new THREE.MeshStandardMaterial({
    map: muzzleTexture,
    transparent: true,
    depthWrite: false,
    depthTest: true,
    polygonOffset: true,
    polygonOffsetFactor: -20,
    polygonOffsetUnits: -20,
    roughness: 0.88,
    metalness: 0.0
  });

  // Malha 3D curva 48x36 moldada na região da boca abaixo do nariz
  const mouthPatchGeom = new THREE.PlaneGeometry(1, 1, 48, 36);
  const mPos = mouthPatchGeom.attributes.position;

  for (let i = 0; i < mPos.count; i++) {
    const u = mPos.getX(i); // -0.5 a 0.5
    const v = mPos.getY(i); // -0.5 a 0.5

    // Proporção natural (menos esticada nos lados) e posicionada mais para baixo no queixo
    const phi = u * 0.86;
    const theta = 2.13 - v * 0.56;
    const r = 1.06;
    const sx = r * Math.sin(theta) * Math.sin(phi);
    const sy = r * Math.cos(theta);
    const sz = r * Math.sin(theta) * Math.cos(phi);

    // Aplica a mesma escultura da cabeça + offset maior para não atravessar a ponta do nariz nem o queixo
    const p = aplicarEsculturaET(sx, sy, sz);
    const len = Math.hypot(p.x, p.y, p.z) || 1;
    const offset = 0.032;
    mPos.setXYZ(
      i,
      p.x + (p.x / len) * offset,
      p.y + (p.y / len) * offset,
      p.z + (p.z / len) * offset
    );
  }
  mouthPatchGeom.computeVertexNormals();

  muzzleMesh = new THREE.Mesh(mouthPatchGeom, muzzleCustomMat);
  muzzleMesh.position.set(0, 0.04, 0);
  muzzleMesh.renderOrder = 2;
  monkeyRoot.add(muzzleMesh);

  // Óculos 3D (oculto por padrão, ativável pelo botão do painel)
  build3DGGlasses();
  glassesGroup.visible = glassesOn;

  monkeyRoot.position.set(0, 0.15, 0);
  scene.add(monkeyRoot);
}

function setupLighting() {
  const ambientLight = new THREE.AmbientLight(0xf6f9ee, 0.88);
  scene.add(ambientLight);

  const keyLight = new THREE.DirectionalLight(0xfffdf5, 1.5);
  keyLight.position.set(3.8, 5.5, 4.8);
  scene.add(keyLight);

  const fillLight = new THREE.PointLight(0x9be15d, 0.45, 15);
  fillLight.position.set(-4.5, 2.0, 3.0);
  scene.add(fillLight);

  const rimLight = new THREE.DirectionalLight(0xe0f2fe, 1.0);
  rimLight.position.set(-1.5, 3.5, -4.5);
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
  renderer.shadowMap.enabled = false;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  container.appendChild(renderer.domElement);

  controls = new THREE.OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.dampingFactor = 0.05;
  controls.minDistance = 2.0;
  controls.maxDistance = 20.0;
  controls.maxPolarAngle = Math.PI * 0.85;
  controls.target.set(0, 0.15, 0);

  setupLighting();
  createETCharacter();

  // Loop leve dedicado para garantir a piscada suave automaticamente
  function loopPiscada(agora) {
    atualizarPiscadaReptil(agora);
    requestAnimationFrame(loopPiscada);
  }
  requestAnimationFrame(loopPiscada);
}

export function onWindowResize() {
  const container = document.getElementById('canvas-container');
  const width = container.clientWidth;
  const height = container.clientHeight;
  camera.aspect = width / height;
  camera.updateProjectionMatrix();
  renderer.setSize(width, height);
}