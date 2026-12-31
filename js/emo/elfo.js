export let scene, camera, renderer, controls;
export let monkeyRoot, glassesGroup, muzzleMesh;
export let isTracking = true;
export let glassesOn = false;
export let mouseTarget = { x: 0, y: 0 };
export let monkeyBasePos = { x: 0, y: 0.15, z: 0 };

let muzzleCanvas, mCtx, muzzleTexture;
let frameBocaAtual = '';

let matElfoSkin, matElfoInnerEar, matEyeIris, matEyelid, matBrow;
let matHairSilver, matHairHighlight, matLeafCrown, matGoldRing;
let matGlassesFrame, matLensLeft, matLensRight;

// Controle da textura animada do olho
let irisCanvas, irisCtx, irisTextureAnimada;
const raiosIris = [];
let proximoPiscar = performance.now() + 2600;
let inicioPiscar = 0;
let piscando = false;
let cacheCoresOlho = '';

export function setTracking(val) { isTracking = val; }
export function setGlassesOn(val) { 
  glassesOn = val; 
  if (glassesGroup) glassesGroup.visible = glassesOn;
}

export function getCSSColor(varName) {
  return getComputedStyle(document.documentElement).getPropertyValue(varName).trim();
}

function getElfoColors() {
  return {
    pele: getCSSColor('--cor-pele-elfo') || '#dcc3ae',
    orelhaInterna: getCSSColor('--cor-orelha-interna-elfo') || '#c49b87',
    cabelo: getCSSColor('--cor-cabelo-elfo') || '#dde1e7',
    cabeloMecha: getCSSColor('--cor-cabelo-mecha-elfo') || '#f4f6f9',
    folhas: getCSSColor('--cor-coroa-folhas-elfo') || '#3f6236',
    argola: getCSSColor('--cor-argola-elfo') || '#d4af37',
    sobrancelha: getCSSColor('--cor-sobrancelha-elfo') || '#7c6f63',
    iris: getCSSColor('--cor-iris-elfo') || '#10b981',
    irisBorda: getCSSColor('--cor-iris-borda-elfo') || '#064e3b',
    esclera: getCSSColor('--cor-esclera-elfo') || '#f8fafc',
    labios: getCSSColor('--cor-labios-elfo') || '#c4736c',
    pupila: getCSSColor('--cor-pupila') || '#0a0a0a'
  };
}

// Textura procedural estática de poros finos e pele natural
function criarTexturaPeleElfa() {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, size, size);

  for (let i = 0; i < 380; i++) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    const r = 8 + Math.random() * 20;
    const claro = Math.random() > 0.5;

    const grad = ctx.createRadialGradient(x, y, 0, x, y, r);
    grad.addColorStop(0, claro ? 'rgba(142, 142, 142, 0.11)' : 'rgba(116, 116, 116, 0.11)');
    grad.addColorStop(1, 'rgba(128, 128, 128, 0)');

    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  for (let i = 0; i < 2600; i++) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    const raioPoro = 0.4 + Math.random() * 0.85;

    ctx.fillStyle = 'rgba(96, 96, 96, 0.20)';
    ctx.beginPath();
    ctx.arc(x, y, raioPoro, 0, Math.PI * 2);
    ctx.fill();
  }

  const imgData = ctx.getImageData(0, 0, size, size);
  const data = imgData.data;
  for (let i = 0; i < data.length; i += 4) {
    const ruido = (Math.random() - 0.5) * 8;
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

// Textura procedural estriada de fios de cabelo prateado
function criarTexturaFiosCabelo() {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#d4d8df';
  ctx.fillRect(0, 0, size, size);

  for (let i = 0; i < 950; i++) {
    const y = Math.random() * size;
    const espessura = 0.6 + Math.random() * 1.6;
    const claro = Math.random() > 0.45;
    ctx.strokeStyle = claro ? 'rgba(255, 255, 255, 0.36)' : 'rgba(135, 142, 154, 0.30)';
    ctx.lineWidth = espessura;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.bezierCurveTo(
      size * 0.33, y + (Math.random() - 0.5) * 5,
      size * 0.66, y + (Math.random() - 0.5) * 5,
      size, y
    );
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 6);
  return tex;
}

// Prepara o canvas da íris humana/élfica
function criarTexturaIrisElfo() {
  const size = 512;
  irisCanvas = document.createElement('canvas');
  irisCanvas.width = size;
  irisCanvas.height = size;
  irisCtx = irisCanvas.getContext('2d');

  const irisRadius = size * 0.145;
  raiosIris.length = 0;
  for (let i = 0; i < 180; i++) {
    raiosIris.push({
      ang: (i / 180) * Math.PI * 2,
      len: irisRadius * (0.40 + Math.random() * 0.55),
      fatorClaro: i % 2 === 0
    });
  }

  irisTextureAnimada = new THREE.CanvasTexture(irisCanvas);
  irisTextureAnimada.colorSpace = THREE.SRGBColorSpace;

  desenharFrameOlhoElfo(0);
  return irisTextureAnimada;
}

// Desenha o olho humano/élfico amendoado usando as cores do CSS
function desenharFrameOlhoElfo(progresso) {
  if (!irisCtx || !irisTextureAnimada) return;

  const size = 512;
  const cx = size / 2;
  const cy = size / 2;
  const cores = getElfoColors();

  irisCtx.clearRect(0, 0, size, size);

  // 1. Esclera natural com sombreamento anatômico nas bordas
  const scleraGrad = irisCtx.createRadialGradient(cx, cy, size * 0.10, cx, cy, size * 0.44);
  scleraGrad.addColorStop(0, cores.esclera);
  scleraGrad.addColorStop(0.62, cores.esclera);
  scleraGrad.addColorStop(1, '#94a3b8');
  irisCtx.fillStyle = scleraGrad;
  irisCtx.fillRect(0, 0, size, size);

  // 2. Íris circular com gradiente da cor do CSS
  const irisRadius = size * 0.145;
  const irisGrad = irisCtx.createRadialGradient(cx, cy, size * 0.025, cx, cy, irisRadius);
  irisGrad.addColorStop(0, cores.irisBorda);
  irisGrad.addColorStop(0.45, cores.iris);
  irisGrad.addColorStop(0.84, cores.irisBorda);
  irisGrad.addColorStop(1, '#051b14');

  irisCtx.beginPath();
  irisCtx.arc(cx, cy, irisRadius, 0, Math.PI * 2);
  irisCtx.fillStyle = irisGrad;
  irisCtx.fill();

  // 3. Estrias radiais da íris
  irisCtx.save();
  irisCtx.translate(cx, cy);
  for (let i = 0; i < raiosIris.length; i++) {
    const r = raiosIris[i];
    irisCtx.rotate(r.ang);
    irisCtx.beginPath();
    irisCtx.moveTo(irisRadius * 0.32, 0);
    irisCtx.lineTo(r.len, 0);
    irisCtx.strokeStyle = r.fatorClaro ? 'rgba(255, 255, 255, 0.26)' : 'rgba(0, 0, 0, 0.34)';
    irisCtx.lineWidth = 1.2;
    irisCtx.stroke();
    irisCtx.rotate(-r.ang);
  }
  irisCtx.restore();

  // 4. Pupila preta proporcional
  irisCtx.beginPath();
  irisCtx.arc(cx, cy, size * 0.056, 0, Math.PI * 2);
  irisCtx.fillStyle = cores.pupila;
  irisCtx.fill();

  // 5. Sombra suave projetada pela pálpebra superior sobre o topo da íris
  const topShadow = irisCtx.createLinearGradient(0, cy - irisRadius * 1.1, 0, cy);
  topShadow.addColorStop(0, 'rgba(15, 23, 42, 0.42)');
  topShadow.addColorStop(1, 'rgba(15, 23, 42, 0)');
  irisCtx.fillStyle = topShadow;
  irisCtx.fillRect(0, 0, size, cy);

  // 6. Reflexos especulares realistas
  const opacidadeBrilho = 1 - progresso * 0.95;
  irisCtx.fillStyle = `rgba(255, 255, 255, ${0.95 * opacidadeBrilho})`;
  irisCtx.beginPath();
  irisCtx.ellipse(cx - 14, cy - 16, 9, 6, -0.45, 0, Math.PI * 2);
  irisCtx.fill();

  irisCtx.fillStyle = `rgba(255, 255, 255, ${0.48 * opacidadeBrilho})`;
  irisCtx.beginPath();
  irisCtx.arc(cx + 14, cy + 13, 3.8, 0, Math.PI * 2);
  irisCtx.fill();

  // 7. Pálpebra da cor da pele do CSS deslizando apenas durante a piscada
  if (progresso > 0.005) {
    const limiteSup = (cy - irisRadius * 1.05) + (irisRadius * 1.65) * progresso;
    const limiteInf = (cy + irisRadius * 1.05) - (irisRadius * 0.55) * progresso;

    irisCtx.fillStyle = cores.pele;
    irisCtx.fillRect(0, 0, size, limiteSup);

    irisCtx.strokeStyle = '#1c1917';
    irisCtx.lineWidth = 6;
    irisCtx.beginPath();
    irisCtx.moveTo(0, limiteSup);
    irisCtx.lineTo(size, limiteSup);
    irisCtx.stroke();

    irisCtx.fillStyle = cores.pele;
    irisCtx.fillRect(0, limiteInf, size, size - limiteInf);
  }

  irisTextureAnimada.needsUpdate = true;
}

export function atualizarCoresDoCSS() {
  const cores = getElfoColors();

  if (matElfoSkin) matElfoSkin.color.set(cores.pele);
  if (matEyelid) matEyelid.color.set(cores.pele);
  if (matElfoInnerEar) matElfoInnerEar.color.set(cores.orelhaInterna);
  if (matHairSilver) matHairSilver.color.set(cores.cabelo);
  if (matHairHighlight) matHairHighlight.color.set(cores.cabeloMecha);
  if (matLeafCrown) matLeafCrown.color.set(cores.folhas);
  if (matGoldRing) matGoldRing.color.set(cores.argola);
  if (matBrow) matBrow.color.set(cores.sobrancelha);

  if (matGlassesFrame) matGlassesFrame.color.set(getCSSColor('--cor-oculos-armacao'));
  if (matLensLeft) matLensLeft.color.set(getCSSColor('--cor-lente-esquerda'));
  if (matLensRight) matLensRight.color.set(getCSSColor('--cor-lente-direita'));

  const assinaturaOlho = `${cores.pele}|${cores.iris}|${cores.irisBorda}|${cores.esclera}|${cores.pupila}`;
  if (!piscando && assinaturaOlho !== cacheCoresOlho) {
    cacheCoresOlho = assinaturaOlho;
    desenharFrameOlhoElfo(0);
  }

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

// Desenha os lábios humanos/élficos proceduralmente em alta resolução (100% livre das imagens do ET)
export function desenharBoca(nomeFrame) {
  if (nomeFrame === frameBocaAtual) return;
  if (!mCtx) return;

  frameBocaAtual = nomeFrame;
  const cores = getElfoColors();

  const w = 1024;
  const h = 512;
  const cx = w / 2;
  const cy = h * 0.48;

  mCtx.clearRect(0, 0, w, h);

  // Parâmetros de abertura e largura para cada fonema/visema
  const estados = {
    repouso:      { largura: 205, abertura: 0,  arcoSup: 34, volumeInf: 44, dentes: 0.0 },
    consoante:    { largura: 190, abertura: 6,  arcoSup: 32, volumeInf: 40, dentes: 0.0 },
    dentesLeve:   { largura: 225, abertura: 24, arcoSup: 34, volumeInf: 42, dentes: 0.7 },
    dentes:       { largura: 245, abertura: 36, arcoSup: 36, volumeInf: 44, dentes: 1.0 },
    bicoOU:       { largura: 135, abertura: 38, arcoSup: 38, volumeInf: 46, dentes: 0.1 },
    abertaMedia:  { largura: 215, abertura: 54, arcoSup: 35, volumeInf: 46, dentes: 0.5 },
    abertaGrande: { largura: 230, abertura: 86, arcoSup: 36, volumeInf: 50, dentes: 0.6 }
  };

  const st = estados[nomeFrame] || estados.repouso;
  const halfW = st.largura;
  const halfOpen = st.abertura / 2;

  // Sombra suave da pele ao redor da boca (sulco mentolabial e cantos)
  const auraPele = mCtx.createRadialGradient(cx, cy + 12, halfW * 0.35, cx, cy + 12, halfW * 1.55);
  auraPele.addColorStop(0, 'rgba(90, 55, 45, 0.22)');
  auraPele.addColorStop(0.65, 'rgba(90, 55, 45, 0.06)');
  auraPele.addColorStop(1, 'rgba(90, 55, 45, 0)');
  mCtx.fillStyle = auraPele;
  mCtx.fillRect(0, 0, w, h);

  // 1. Interior da boca (quando aberta)
  if (st.abertura > 2) {
    mCtx.save();
    mCtx.beginPath();
    mCtx.moveTo(cx - halfW * 0.88, cy);
    mCtx.quadraticCurveTo(cx, cy - halfOpen * 1.15, cx + halfW * 0.88, cy);
    mCtx.quadraticCurveTo(cx, cy + halfOpen * 1.25, cx - halfW * 0.88, cy);
    mCtx.closePath();

    const cavidadeGrad = mCtx.createRadialGradient(cx, cy, 10, cx, cy, halfW * 0.85);
    cavidadeGrad.addColorStop(0, '#2a080a');
    cavidadeGrad.addColorStop(0.75, '#190405');
    cavidadeGrad.addColorStop(1, '#0d0202');
    mCtx.fillStyle = cavidadeGrad;
    mCtx.fill();
    mCtx.clip();

    // Língua sutil no fundo inferior
    if (st.abertura > 30) {
      const tongueGrad = mCtx.createRadialGradient(cx, cy + halfOpen * 0.95, 10, cx, cy + halfOpen * 0.95, halfW * 0.65);
      tongueGrad.addColorStop(0, '#b85d64');
      tongueGrad.addColorStop(1, '#6e282e');
      mCtx.fillStyle = tongueGrad;
      mCtx.beginPath();
      mCtx.ellipse(cx, cy + halfOpen * 0.92, halfW * 0.56, halfOpen * 0.65, 0, 0, Math.PI * 2);
      mCtx.fill();
    }

    // Fileira superior de dentes naturais
    if (st.dentes > 0.05) {
      const alturaDente = Math.min(26, st.abertura * 0.42) * st.dentes;
      const teethGrad = mCtx.createLinearGradient(0, cy - halfOpen, 0, cy - halfOpen + alturaDente);
      teethGrad.addColorStop(0, '#e2e8f0');
      teethGrad.addColorStop(0.65, '#f8fafc');
      teethGrad.addColorStop(1, '#cbd5e1');

      mCtx.fillStyle = teethGrad;
      mCtx.beginPath();
      mCtx.roundRect(cx - halfW * 0.66, cy - halfOpen - 4, halfW * 1.32, alturaDente + 4, 8);
      mCtx.fill();

      // Divisórias sutis entre os dentes
      mCtx.strokeStyle = 'rgba(100, 116, 139, 0.25)';
      mCtx.lineWidth = 1.5;
      for (let d = -3; d <= 3; d++) {
        const dx = cx + d * (halfW * 0.18);
        mCtx.beginPath();
        mCtx.moveTo(dx, cy - halfOpen);
        mCtx.lineTo(dx, cy - halfOpen + alturaDente);
        mCtx.stroke();
      }
    }

    mCtx.restore();
  }

  // 2. Lábio Superior com Arco do Cupido élfico
  mCtx.save();
  mCtx.beginPath();
  mCtx.moveTo(cx - halfW, cy);
  // Contorno externo superior (com arco do cupido central)
  mCtx.bezierCurveTo(
    cx - halfW * 0.52, cy - st.arcoSup * 0.55,
    cx - halfW * 0.24, cy - st.arcoSup * 1.18,
    cx - halfW * 0.10, cy - st.arcoSup * 1.05
  );
  mCtx.quadraticCurveTo(cx, cy - st.arcoSup * 0.82, cx + halfW * 0.10, cy - st.arcoSup * 1.05);
  mCtx.bezierCurveTo(
    cx + halfW * 0.24, cy - st.arcoSup * 1.18,
    cx + halfW * 0.52, cy - st.arcoSup * 0.55,
    cx + halfW, cy
  );
  // Linha interna superior
  mCtx.quadraticCurveTo(cx, cy - halfOpen * 1.05 + 4, cx - halfW, cy);
  mCtx.closePath();

  const supGrad = mCtx.createLinearGradient(0, cy - st.arcoSup * 1.15, 0, cy - halfOpen * 0.4);
  supGrad.addColorStop(0, cores.labios);
  supGrad.addColorStop(0.55, cores.labios);
  supGrad.addColorStop(1, '#7a3b37');
  mCtx.fillStyle = supGrad;
  mCtx.filter = 'blur(1.8px)';
  mCtx.fill();
  mCtx.restore();

  // 3. Lábio Inferior volumoso com brilho natural
  mCtx.save();
  mCtx.beginPath();
  mCtx.moveTo(cx - halfW, cy);
  mCtx.quadraticCurveTo(cx, cy + halfOpen * 1.05 - 3, cx + halfW, cy);
  mCtx.bezierCurveTo(
    cx + halfW * 0.62, cy + halfOpen + st.volumeInf * 0.95,
    cx - halfW * 0.62, cy + halfOpen + st.volumeInf * 0.95,
    cx - halfW, cy
  );
  mCtx.closePath();

  const infGrad = mCtx.createLinearGradient(0, cy + halfOpen * 0.6, 0, cy + halfOpen + st.volumeInf);
  infGrad.addColorStop(0, '#8f4742');
  infGrad.addColorStop(0.35, cores.labios);
  infGrad.addColorStop(0.85, cores.labios);
  infGrad.addColorStop(1, 'rgba(160, 100, 90, 0.35)');
  mCtx.fillStyle = infGrad;
  mCtx.filter = 'blur(2.0px)';
  mCtx.fill();

  // Brilho especular suave no centro do lábio inferior
  mCtx.filter = 'blur(3.5px)';
  mCtx.fillStyle = 'rgba(255, 245, 242, 0.28)';
  mCtx.beginPath();
  mCtx.ellipse(cx, cy + halfOpen + st.volumeInf * 0.42, halfW * 0.42, st.volumeInf * 0.22, 0, 0, Math.PI * 2);
  mCtx.fill();
  mCtx.restore();

  // 4. Linha central de contato dos lábios (quando fechada/repouso)
  if (st.abertura <= 6) {
    mCtx.save();
    mCtx.strokeStyle = 'rgba(58, 22, 20, 0.72)';
    mCtx.lineWidth = 4.5;
    mCtx.lineCap = 'round';
    mCtx.filter = 'blur(1.2px)';
    mCtx.beginPath();
    mCtx.moveTo(cx - halfW * 0.96, cy);
    mCtx.quadraticCurveTo(cx - halfW * 0.25, cy + 5, cx, cy + 2);
    mCtx.quadraticCurveTo(cx + halfW * 0.25, cy + 5, cx + halfW * 0.96, cy);
    mCtx.stroke();
    mCtx.restore();
  }

  // 5. Máscara elíptica suave nas bordas para fundir perfeitamente na pele 3D
  mCtx.save();
  mCtx.globalCompositeOperation = 'destination-in';
  mCtx.translate(cx, cy + 6);
  mCtx.scale(1.0, 0.56);

  const raioMask = w * 0.42;
  const maskGrad = mCtx.createRadialGradient(0, 0, raioMask * 0.35, 0, 0, raioMask * 0.95);
  maskGrad.addColorStop(0, 'rgba(0, 0, 0, 1)');
  maskGrad.addColorStop(0.65, 'rgba(0, 0, 0, 1)');
  maskGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');

  mCtx.fillStyle = maskGrad;
  mCtx.fillRect(-w, -h * 2, w * 2, h * 4);
  mCtx.restore();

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

  const lensW = 0.46;
  const lensH = 0.32;
  const borderThickness = 0.055;
  const depth = 0.06;
  const frameOuterW = lensW + borderThickness * 2;
  const frameOuterH = lensH + borderThickness * 2;

  function createEyeBox(lensMaterial, posX) {
    const eyeBox = new THREE.Group();
    eyeBox.position.set(posX, 0.13, 0.96);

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

  glassesGroup.add(createEyeBox(matLensLeft, -0.42), createEyeBox(matLensRight, 0.42));

  const centerBridge = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.055, depth), matGlassesFrame);
  centerBridge.position.set(0, 0.13, 0.96);
  glassesGroup.add(centerBridge);

  const leftArmCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.66, 0.27, 0.92),
    new THREE.Vector3(-0.86, 0.31, 0.44),
    new THREE.Vector3(-0.90, 0.33, 0.0)
  ]);
  const rightArmCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.66, 0.27, 0.92),
    new THREE.Vector3(0.86, 0.31, 0.44),
    new THREE.Vector3(0.90, 0.33, 0.0)
  ]);

  glassesGroup.add(
    new THREE.Mesh(new THREE.TubeGeometry(leftArmCurve, 24, 0.024, 10, false), matGlassesFrame),
    new THREE.Mesh(new THREE.TubeGeometry(rightArmCurve, 24, 0.024, 10, false), matGlassesFrame)
  );

  monkeyRoot.add(glassesGroup);
}

// Escultura matemática do rosto élfico delicado
function aplicarEsculturaElfo(x, y, z) {
  if (y > 0) {
    const fatorTopo = Math.sin((y / 1.04) * (Math.PI * 0.55));
    x *= 0.91 - fatorTopo * 0.05;
    z *= 0.95;
    y *= 1.04;
  } else {
    const fatorQueixo = Math.abs(y) / 1.04;
    x *= 0.91 - Math.pow(fatorQueixo, 1.15) * 0.44;
    z *= 0.95 - fatorQueixo * 0.22;
    y *= 1.06;
  }

  if (z > 0.28) {
    // Órbitas oculares profundas para encaixar olhos humanos amendoados
    const distOlhoEsq = Math.hypot((x + 0.34) * 1.45, (y - 0.12) * 1.85);
    const distOlhoDir = Math.hypot((x - 0.34) * 1.45, (y - 0.12) * 1.85);
    const distMinOlho = Math.min(distOlhoEsq, distOlhoDir);

    if (distMinOlho < 0.31) {
      const profundidadeOrbita = Math.cos((distMinOlho / 0.31) * (Math.PI / 2));
      z -= profundidadeOrbita * 0.18;
    }

    // Arcada superciliar arqueada
    const arcoY = 0.265 + Math.sin(Math.min(1, Math.abs(x) / 0.54) * Math.PI) * 0.04;
    const distArcadaEsq = Math.hypot((x + 0.34) * 1.05, (y - arcoY) * 3.2);
    const distArcadaDir = Math.hypot((x - 0.34) * 1.05, (y - arcoY) * 3.2);
    const distArcada = Math.min(distArcadaEsq, distArcadaDir);
    if (distArcada < 0.27) {
      const elevacao = Math.cos((distArcada / 0.27) * (Math.PI / 2));
      z += elevacao * 0.046;
      y += elevacao * 0.012;
    }

    // Nariz élfico fino, reto e delicado
    const distNarizX = Math.abs(x);
    if (distNarizX < 0.16 && y > -0.24 && y < 0.21) {
      const cosNarizX = Math.max(0, Math.cos((distNarizX / 0.16) * (Math.PI / 2)));
      const perfilNarizX = Math.pow(cosNarizX, 1.6);
      const perfilNarizY = Math.cos(((y + 0.02) / 0.24) * (Math.PI / 2));
      if (perfilNarizY > 0) {
        const pontaFina = Math.exp(-Math.pow((y + 0.115) / 0.058, 2)) * 0.052;
        z += perfilNarizX * (perfilNarizY * 0.082 + pontaFina);
        y -= perfilNarizX * perfilNarizY * 0.01;
      }
    }

    // Maçãs do rosto altas e suaves
    const distMacaEsq = Math.hypot(x + 0.45, y + 0.05);
    const distMacaDir = Math.hypot(x - 0.45, y + 0.05);
    const distMaca = Math.min(distMacaEsq, distMacaDir);
    if (distMaca < 0.27) {
      const elevMaca = Math.cos((distMaca / 0.27) * (Math.PI / 2));
      z += elevMaca * 0.058;
      x += (x >= 0 ? 1 : -1) * elevMaca * 0.026;
    }
  }

  return { x: x * 0.94, y: y * 1.0, z: z * 0.89 };
}

// Controla o tempo suave da piscada
export function atualizarPiscadaReptil(agora = performance.now()) {
  if (!piscando && agora >= proximoPiscar) {
    piscando = true;
    inicioPiscar = agora;
  }

  if (piscando) {
    const duracaoTotal = 250;
    const decorrido = agora - inicioPiscar;

    if (decorrido >= duracaoTotal) {
      piscando = false;
      desenharFrameOlhoElfo(0);
      proximoPiscar = agora + 2800 + Math.random() * 3400;
    } else {
      const progresso = Math.sin((decorrido / duracaoTotal) * Math.PI);
      desenharFrameOlhoElfo(progresso);
    }
  }
}

// Constrói o cabelo prateado orgânico com mechas afiladas, trança dupla e coroa de folhas
function criarCabeloECoroaElfa() {
  const hairGroup = new THREE.Group();

  // Calota traseira e superior do cabelo (recortada na frente para nunca invadir o rosto)
  const capGeom = new THREE.SphereGeometry(1.00, 72, 72);
  const cPos = capGeom.attributes.position;
  for (let i = 0; i < cPos.count; i++) {
    let vx = cPos.getX(i);
    let vy = cPos.getY(i);
    let vz = cPos.getZ(i);

    if (vz > 0) {
      const alturaNorm = Math.max(0, Math.min(1, (vy + 0.3) / 1.34));
      const limiteZ = -0.25 + Math.pow(alturaNorm, 1.8) * 0.90;
      if (vz > limiteZ) {
        vz = limiteZ;
      }
    }

    if (vy > 0.65 && vz > 0.0) {
      const distCentro = Math.abs(vx);
      if (distCentro < 0.14) {
        vy -= (1 - distCentro / 0.14) * 0.04;
      }
    }

    vx *= 0.91;
    vy *= 1.07;
    vz *= 0.92;
    cPos.setXYZ(i, vx, vy, vz);
  }
  capGeom.computeVertexNormals();
  const hairCapMesh = new THREE.Mesh(capGeom, matHairSilver);
  hairCapMesh.position.set(0, 0.07, -0.05);
  hairGroup.add(hairCapMesh);

  function criarMechaAfilada(pontos, raioMax, material, afinarRaiz = true) {
    const curve = new THREE.CatmullRomCurve3(pontos);
    const tubeGeom = new THREE.TubeGeometry(curve, 44, raioMax, 12, false);
    const tPos = tubeGeom.attributes.position;
    const tUv = tubeGeom.attributes.uv;

    for (let i = 0; i < tPos.count; i++) {
      const u = tUv.getX(i);
      const centro = curve.getPointAt(u);

      const fatorRaiz = afinarRaiz ? Math.sin(Math.min(1, u * 6) * (Math.PI / 2)) : 1.0;
      const fatorPonta = 1.0 - Math.pow(u, 1.35) * 0.96;
      const escala = Math.max(0.02, fatorRaiz * fatorPonta);

      tPos.setXYZ(
        i,
        centro.x + (tPos.getX(i) - centro.x) * escala,
        centro.y + (tPos.getY(i) - centro.y) * escala,
        centro.z + (tPos.getZ(i) - centro.z) * escala
      );
    }
    tubeGeom.computeVertexNormals();
    return new THREE.Mesh(tubeGeom, material);
  }

  for (const lado of [-1, 1]) {
    // Mechas frontais delicadas partindo da risca central
    hairGroup.add(criarMechaAfilada([
      new THREE.Vector3(lado * 0.02, 1.06, 0.40),
      new THREE.Vector3(lado * 0.28, 0.98, 0.54),
      new THREE.Vector3(lado * 0.56, 0.74, 0.54),
      new THREE.Vector3(lado * 0.73, 0.26, 0.44),
      new THREE.Vector3(lado * 0.76, -0.32, 0.32),
      new THREE.Vector3(lado * 0.70, -0.88, 0.20)
    ], 0.046, matHairHighlight, true));

    hairGroup.add(criarMechaAfilada([
      new THREE.Vector3(lado * 0.05, 1.08, 0.33),
      new THREE.Vector3(lado * 0.41, 0.94, 0.46),
      new THREE.Vector3(lado * 0.66, 0.58, 0.42),
      new THREE.Vector3(lado * 0.78, 0.02, 0.30),
      new THREE.Vector3(lado * 0.78, -0.58, 0.18),
      new THREE.Vector3(lado * 0.72, -0.96, 0.10)
    ], 0.056, matHairSilver, true));

    // Camadas laterais e traseiras caindo atrás das orelhas
    hairGroup.add(criarMechaAfilada([
      new THREE.Vector3(lado * 0.12, 1.11, 0.15),
      new THREE.Vector3(lado * 0.60, 0.88, 0.17),
      new THREE.Vector3(lado * 0.82, 0.32, -0.02),
      new THREE.Vector3(lado * 0.86, -0.36, -0.14),
      new THREE.Vector3(lado * 0.80, -0.98, -0.20)
    ], 0.092, matHairSilver, true));

    hairGroup.add(criarMechaAfilada([
      new THREE.Vector3(lado * 0.16, 1.09, -0.14),
      new THREE.Vector3(lado * 0.66, 0.78, -0.34),
      new THREE.Vector3(lado * 0.80, 0.16, -0.44),
      new THREE.Vector3(lado * 0.76, -0.52, -0.42),
      new THREE.Vector3(lado * 0.66, -1.04, -0.36)
    ], 0.115, matHairSilver, true));

    // Trança entrelaçada contínua (dupla hélice)
    const pontosFioA = [];
    const pontosFioB = [];
    const baseTranca = new THREE.CatmullRomCurve3([
      new THREE.Vector3(lado * 0.14, 1.08, 0.28),
      new THREE.Vector3(lado * 0.54, 0.84, 0.36),
      new THREE.Vector3(lado * 0.76, 0.36, 0.25),
      new THREE.Vector3(lado * 0.78, -0.28, 0.17),
      new THREE.Vector3(lado * 0.72, -0.88, 0.13)
    ]);

    const passosTranca = 28;
    for (let s = 0; s <= passosTranca; s++) {
      const t = s / passosTranca;
      const centro = baseTranca.getPointAt(t);
      const amp = 0.025 * (1 - t * 0.45);
      const fase = t * Math.PI * 9;

      pontosFioA.push(new THREE.Vector3(
        centro.x + Math.cos(fase) * amp,
        centro.y,
        centro.z + Math.sin(fase) * amp
      ));
      pontosFioB.push(new THREE.Vector3(
        centro.x - Math.cos(fase) * amp,
        centro.y,
        centro.z - Math.sin(fase) * amp
      ));
    }

    hairGroup.add(
      criarMechaAfilada(pontosFioA, 0.027, matHairSilver, true),
      criarMechaAfilada(pontosFioB, 0.027, matHairHighlight, true)
    );

    // Folhas verdes da coroa élfica
    const leafShape = new THREE.Shape();
    leafShape.moveTo(0, 0);
    leafShape.quadraticCurveTo(0.036, 0.045, 0, 0.12);
    leafShape.quadraticCurveTo(-0.036, 0.045, 0, 0);

    const leafGeom = new THREE.ShapeGeometry(leafShape, 8);
    for (let f = 2; f <= 9; f++) {
      const t = f / 22;
      const pt = baseTranca.getPointAt(t);
      const folha = new THREE.Mesh(leafGeom, matLeafCrown);
      folha.position.set(pt.x + lado * 0.025, pt.y + 0.015, pt.z + 0.025);
      folha.rotation.set(0.25, lado * 0.45, lado * (-0.50 + (f % 2) * 0.42));
      folha.scale.setScalar(0.85);
      hairGroup.add(folha);
    }
  }

  return hairGroup;
}

function createElfoCharacter() {
  monkeyRoot = new THREE.Group();

  const cores = getElfoColors();
  const peleBumpTexture = criarTexturaPeleElfa();
  const cabeloTextura = criarTexturaFiosCabelo();

  matElfoSkin = new THREE.MeshStandardMaterial({
    color: new THREE.Color(cores.pele),
    bumpMap: peleBumpTexture,
    bumpScale: 0.0035,
    roughness: 0.76,
    metalness: 0.0
  });

  matElfoInnerEar = new THREE.MeshStandardMaterial({
    color: new THREE.Color(cores.orelhaInterna),
    roughness: 0.80
  });

  matEyelid = new THREE.MeshStandardMaterial({
    color: new THREE.Color(cores.pele),
    roughness: 0.76
  });

  matHairSilver = new THREE.MeshStandardMaterial({
    color: new THREE.Color(cores.cabelo),
    map: cabeloTextura,
    bumpMap: cabeloTextura,
    bumpScale: 0.006,
    roughness: 0.48,
    metalness: 0.08
  });

  matHairHighlight = new THREE.MeshStandardMaterial({
    color: new THREE.Color(cores.cabeloMecha),
    map: cabeloTextura,
    bumpMap: cabeloTextura,
    bumpScale: 0.005,
    roughness: 0.42,
    metalness: 0.10
  });

  matLeafCrown = new THREE.MeshStandardMaterial({
    color: new THREE.Color(cores.folhas),
    roughness: 0.62,
    side: THREE.DoubleSide
  });

  matGoldRing = new THREE.MeshStandardMaterial({
    color: new THREE.Color(cores.argola),
    roughness: 0.25,
    metalness: 0.85
  });

  matBrow = new THREE.MeshStandardMaterial({
    color: new THREE.Color(cores.sobrancelha),
    roughness: 0.85
  });

  // 1. ESCULTURA DA CABEÇA DA ELFA (somente a cabeça, sem pescoço)
  const headGeom = new THREE.SphereGeometry(1.04, 96, 96);
  const hPos = headGeom.attributes.position;

  for (let i = 0; i < hPos.count; i++) {
    const p = aplicarEsculturaElfo(hPos.getX(i), hPos.getY(i), hPos.getZ(i));
    hPos.setXYZ(i, p.x, p.y, p.z);
  }
  headGeom.computeVertexNormals();

  const headMesh = new THREE.Mesh(headGeom, matElfoSkin);
  headMesh.position.set(0, 0.04, 0);
  monkeyRoot.add(headMesh);

  // 2. ORELHAS ÉLFICAS LONGAS E PONTUDAS COM ARGOLAS METÁLICAS
  function criarOrelhaElfo(lado) {
    const earGroup = new THREE.Group();

    const earShape = new THREE.Shape();
    earShape.moveTo(0, -0.18);
    earShape.bezierCurveTo(0.16, -0.16, 0.48, 0.04, 0.58, 0.32);
    earShape.bezierCurveTo(0.36, 0.28, 0.14, 0.20, 0, 0.14);
    earShape.closePath();

    const earGeom = new THREE.ExtrudeGeometry(earShape, {
      depth: 0.045,
      bevelEnabled: true,
      bevelSegments: 4,
      steps: 1,
      bevelSize: 0.02,
      bevelThickness: 0.02,
      curveSegments: 20
    });

    const ePos = earGeom.attributes.position;
    for (let i = 0; i < ePos.count; i++) {
      const ex = ePos.getX(i);
      let ez = ePos.getZ(i);
      ez -= Math.pow(Math.max(0, ex), 1.5) * 0.24;
      ePos.setZ(i, ez);
    }
    earGeom.computeVertexNormals();

    const outerMesh = new THREE.Mesh(earGeom, matElfoSkin);
    const innerMesh = new THREE.Mesh(earGeom, matElfoInnerEar);
    innerMesh.scale.set(0.70, 0.70, 0.55);
    innerMesh.position.set(0.03, -0.01, 0.02);

    const ring1 = new THREE.Mesh(new THREE.TorusGeometry(0.034, 0.005, 10, 24), matGoldRing);
    ring1.position.set(0.32, 0.06, 0.0);
    ring1.rotation.set(0.4, 0.3, 0.2);

    const ring2 = new THREE.Mesh(new THREE.TorusGeometry(0.028, 0.0045, 10, 24), matGoldRing);
    ring2.position.set(0.38, 0.11, -0.02);
    ring2.rotation.set(0.4, 0.3, 0.2);

    earGroup.add(outerMesh, innerMesh, ring1, ring2);

    if (lado === -1) {
      earGroup.scale.x = -1;
    }

    earGroup.position.set(lado * 0.83, 0.05, -0.05);
    earGroup.rotation.set(0.05, lado * -0.28, lado * 0.12);
    return earGroup;
  }

  monkeyRoot.add(criarOrelhaElfo(-1), criarOrelhaElfo(1));

  // 3. NARINAS DELICADAS
  const matNostril = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#8c6b5d'),
    roughness: 0.85
  });
  const nostrilGeom = new THREE.SphereGeometry(0.014, 16, 16);
  nostrilGeom.scale(0.85, 1.0, 0.38);

  const nostrilL = new THREE.Mesh(nostrilGeom, matNostril);
  nostrilL.position.set(-0.046, -0.145, 0.915);
  nostrilL.rotation.set(0.30, -0.20, 0.38);

  const nostrilR = new THREE.Mesh(nostrilGeom, matNostril);
  nostrilR.position.set(0.046, -0.145, 0.915);
  nostrilR.rotation.set(0.30, 0.20, -0.38);
  monkeyRoot.add(nostrilL, nostrilR);

  // 4. SOBRANCELHAS DELICADAS E AFILADAS NAS PONTAS
  for (const lado of [-1, 1]) {
    const browCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(lado * 0.13, 0.255, 0.875),
      new THREE.Vector3(lado * 0.32, 0.300, 0.825),
      new THREE.Vector3(lado * 0.50, 0.275, 0.705)
    ]);
    const browGeom = new THREE.TubeGeometry(browCurve, 28, 0.013, 8, false);
    const bPos = browGeom.attributes.position;
    const bUv = browGeom.attributes.uv;

    for (let i = 0; i < bPos.count; i++) {
      const u = bUv.getX(i);
      const centro = browCurve.getPointAt(u);
      const escala = Math.max(0.08, Math.sin(u * Math.PI) * 1.15);
      bPos.setXYZ(
        i,
        centro.x + (bPos.getX(i) - centro.x) * escala,
        centro.y + (bPos.getY(i) - centro.y) * escala * 0.65,
        centro.z + (bPos.getZ(i) - centro.z) * escala
      );
    }
    browGeom.computeVertexNormals();
    monkeyRoot.add(new THREE.Mesh(browGeom, matBrow));
  }

  // 5. OLHOS HUMANOS AMENDOADOS (recuados na órbita, sem olho saltado de ET)
  const irisTexture = criarTexturaIrisElfo();
  matEyeIris = new THREE.MeshPhysicalMaterial({
    map: irisTexture,
    roughness: 0.05,
    metalness: 0.03,
    clearcoat: 1.0,
    clearcoatRoughness: 0.03
  });

  const matLash = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#1c1917'),
    roughness: 0.55
  });

  function criarOlhoElfoCompleto(lado) {
    const eyeContainer = new THREE.Group();

    // Globo ocular esférico recuado dentro da órbita (não esticado para não achatar a íris)
    const eyeballGeom = new THREE.SphereGeometry(0.165, 36, 36);
    eyeballGeom.rotateY(-Math.PI / 2);
    const eyeballMesh = new THREE.Mesh(eyeballGeom, matEyeIris);
    eyeContainer.add(eyeballMesh);

    // Pálpebra superior envolvente que molda o formato amendoado humano
    const upperLidGeom = new THREE.SphereGeometry(0.172, 32, 16, 0, Math.PI, 0.15, 0.85);
    upperLidGeom.rotateY(-Math.PI / 2);
    upperLidGeom.rotateX(0.22);
    const upperLid = new THREE.Mesh(upperLidGeom, matEyelid);
    eyeContainer.add(upperLid);

    // Linha de cílios superiores escuros arqueados
    const lashCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.145, -0.015, 0.085),
      new THREE.Vector3(-0.070, 0.042, 0.155),
      new THREE.Vector3(0.010,  0.048, 0.168),
      new THREE.Vector3(0.085,  0.035, 0.150),
      new THREE.Vector3(0.150, -0.010, 0.080)
    ]);
    const lashGeom = new THREE.TubeGeometry(lashCurve, 24, 0.0075, 8, false);
    const upperLash = new THREE.Mesh(lashGeom, matLash);
    eyeContainer.add(upperLash);

    // Pálpebra inferior envolvente que cobre a base do globo ocular
    const lowerLidGeom = new THREE.SphereGeometry(0.171, 32, 16, 0, Math.PI, 2.15, 0.85);
    lowerLidGeom.rotateY(-Math.PI / 2);
    lowerLidGeom.rotateX(-0.18);
    const lowerLid = new THREE.Mesh(lowerLidGeom, matEyelid);
    eyeContainer.add(lowerLid);

    // Posição recuada na órbita para encaixar naturalmente no rosto
    eyeContainer.position.set(lado * 0.32, 0.125, 0.675);
    eyeContainer.rotation.set(-0.02, lado * 0.18, lado * 0.04);
    return eyeContainer;
  }

  monkeyRoot.add(criarOlhoElfoCompleto(-1), criarOlhoElfoCompleto(1));

  // 6. CABELO PRATEADO, TRANÇAS E COROA DE FOLHAS
  monkeyRoot.add(criarCabeloECoroaElfa());

  // 7. BOCA PROCEDURAL HUMANA/ÉLFICA COLADA NA CURVATURA DO ROSTO
  muzzleCanvas = document.createElement('canvas');
  muzzleCanvas.width = 1024;
  muzzleCanvas.height = 512;
  mCtx = muzzleCanvas.getContext('2d');

  muzzleTexture = new THREE.CanvasTexture(muzzleCanvas);
  muzzleTexture.colorSpace = THREE.SRGBColorSpace;
  muzzleTexture.wrapS = THREE.ClampToEdgeWrapping;
  muzzleTexture.wrapT = THREE.ClampToEdgeWrapping;

  desenharBoca('repouso');

  const muzzleCustomMat = new THREE.MeshStandardMaterial({
    map: muzzleTexture,
    transparent: true,
    depthWrite: false,
    depthTest: true,
    polygonOffset: true,
    polygonOffsetFactor: -20,
    polygonOffsetUnits: -20,
    roughness: 0.72,
    metalness: 0.0
  });

  const mouthPatchGeom = new THREE.PlaneGeometry(1, 1, 48, 36);
  const mPos = mouthPatchGeom.attributes.position;

  for (let i = 0; i < mPos.count; i++) {
    const u = mPos.getX(i);
    const v = mPos.getY(i);

    const phi = u * 0.88;
    const theta = 2.09 - v * 0.52;
    const r = 1.04;
    const sx = r * Math.sin(theta) * Math.sin(phi);
    const sy = r * Math.cos(theta);
    const sz = r * Math.sin(theta) * Math.cos(phi);

    const p = aplicarEsculturaElfo(sx, sy, sz);
    const len = Math.hypot(p.x, p.y, p.z) || 1;
    const offset = 0.024;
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
  const ambientLight = new THREE.AmbientLight(0xfff7ed, 0.78);
  scene.add(ambientLight);

  const keyLight = new THREE.DirectionalLight(0xfffaf0, 1.35);
  keyLight.position.set(3.2, 4.8, 4.5);
  scene.add(keyLight);

  const fillLight = new THREE.PointLight(0xfde68a, 0.38, 15);
  fillLight.position.set(-4.0, 1.8, 3.2);
  scene.add(fillLight);

  const rimLight = new THREE.DirectionalLight(0xe0f2fe, 1.05);
  rimLight.position.set(-1.5, 3.8, -4.5);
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
  renderer.toneMappingExposure = 1.02;
  container.appendChild(renderer.domElement);

  controls = new THREE.OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.dampingFactor = 0.05;
  controls.minDistance = 2.0;
  controls.maxDistance = 20.0;
  controls.maxPolarAngle = Math.PI * 0.85;
  controls.target.set(0, 0.15, 0);

  setupLighting();
  createElfoCharacter();

  // Loop dedicado da piscada suave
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