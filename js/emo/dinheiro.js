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

let matEmojiBody, emojiMesh;
let matGlassesFrame, matLensLeft, matLensRight;

// Ciclo de 5.2s: neutra -> dinheiro ($ $) -> satisfeito (achatado) -> volta para neutra
const CICLO_TOTAL = 5200;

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
// tempo dos efeito  boca olhos 
/*0.0s – 1.8s: neutra (olhos abertos)   
1.8s – 3.4s: satisfeito (achatado com olhos fechados)  
 3.4s – 5.2s: dinheiro (olhos $ $ e língua verde)  
   */

function obterFase(agora) {
  const t = (agora % CICLO_TOTAL) / 1000; // em segundos
  if (t < 1.2) return { nome: 'neutra', p: t / 1.4 };
  if (t < 1.8) return { nome: 'satisfeito', p: (t - 1.8) / 1.6 };
  return { nome: 'dinheiro', p: (t - 3.4) / 1.8 };
}
// Olho realista padrão da coleção (fase neutra)
function desenharOlhoRealista(ctx, eyeX, eyeCenterY, rx, ry) {
  ctx.save();

  ctx.beginPath();
  ctx.ellipse(eyeX, eyeCenterY + 2, rx + 5, ry + 8, 0, 0, Math.PI * 2);
  const orbitGrad = ctx.createRadialGradient(eyeX, eyeCenterY, rx * 0.8, eyeX, eyeCenterY + 2, rx + 6);
  orbitGrad.addColorStop(0, 'rgba(130, 68, 0, 0.48)');
  orbitGrad.addColorStop(1, 'rgba(130, 68, 0, 0)');
  ctx.fillStyle = orbitGrad;
  ctx.fill();

  ctx.save();
  ctx.beginPath();
  ctx.ellipse(eyeX, eyeCenterY, rx + 1, ry + 1, 0, 0, Math.PI * 2);
  ctx.clip();

  ctx.beginPath();
  ctx.ellipse(eyeX, eyeCenterY, rx, ry, 0, 0, Math.PI * 2);
  ctx.fillStyle = '#241002';
  ctx.fill();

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

  ctx.beginPath();
  ctx.ellipse(eyeX, eyeCenterY, rx * 0.56, ry * 0.54, 0, 0, Math.PI * 2);
  ctx.fillStyle = '#0d0400';
  ctx.fill();

  ctx.beginPath();
  ctx.ellipse(eyeX - 5, eyeCenterY - 16, 5.5, 11, -0.15, 0, Math.PI * 2);
  ctx.fillStyle = '#ffffff';
  ctx.fill();

  ctx.beginPath();
  ctx.ellipse(eyeX + 6, eyeCenterY + 18, 2.8, 5.6, 0.15, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(255, 230, 180, 0.45)';
  ctx.fill();

  ctx.restore();

  ctx.beginPath();
  ctx.ellipse(eyeX, eyeCenterY, rx, ry, 0, 0, Math.PI * 2);
  ctx.lineWidth = 2.5;
  ctx.strokeStyle = '#6e3700';
  ctx.stroke();

  ctx.restore();
}

// Sobrancelhas arqueadas (iguais às imagens de referência)
function desenharSobrancelhas(ctx, cx, eyeCenterY, eyeOffsetX, deslocamentoY = 0) {
  ctx.save();
  ctx.lineWidth = 10;
  ctx.lineCap = 'round';
  ctx.strokeStyle = '#3b1c03';

  // Esquerda
  ctx.beginPath();
  ctx.moveTo(cx - eyeOffsetX - 24, eyeCenterY - 72 + deslocamentoY);
  ctx.quadraticCurveTo(cx - eyeOffsetX, eyeCenterY - 88 + deslocamentoY, cx - eyeOffsetX + 24, eyeCenterY - 76 + deslocamentoY);
  ctx.stroke();

  // Direita
  ctx.beginPath();
  ctx.moveTo(cx + eyeOffsetX - 24, eyeCenterY - 76 + deslocamentoY);
  ctx.quadraticCurveTo(cx + eyeOffsetX, eyeCenterY - 88 + deslocamentoY, cx + eyeOffsetX + 24, eyeCenterY - 72 + deslocamentoY);
  ctx.stroke();

  ctx.restore();
}

// Olhos de cifrao "$" (fase dinheiro)
function desenharOlhosCifrao(ctx, cx, eyeCenterY, eyeOffsetX) {
  ctx.save();
  ctx.font = 'bold 142px Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#3b1c03';

  [cx - eyeOffsetX, cx + eyeOffsetX].forEach((eyeX) => {
    ctx.save();
    ctx.translate(eyeX, eyeCenterY);
    // Compensa a curvatura da esfera para o $ ficar bem legível
    ctx.scale(0.86, 1.15);
    ctx.fillText('$', 0, 4);
    ctx.restore();
  });

  ctx.restore();
}

// Olhos fechados satisfeitos (fase satisfeito)
function desenharOlhosFechadosSatisfeito(ctx, cx, eyeCenterY, eyeOffsetX) {
  ctx.save();
  ctx.lineWidth = 13;
  ctx.lineCap = 'round';
  ctx.strokeStyle = '#3b1c03';

  // Esquerdo
  ctx.beginPath();
  ctx.moveTo(cx - eyeOffsetX - 30, eyeCenterY - 6);
  ctx.lineTo(cx - eyeOffsetX + 28, eyeCenterY + 6);
  ctx.stroke();

  // Direito
  ctx.beginPath();
  ctx.moveTo(cx + eyeOffsetX - 28, eyeCenterY + 6);
  ctx.lineTo(cx + eyeOffsetX + 30, eyeCenterY - 6);
  ctx.stroke();

  ctx.restore();
}

// Boca da fase dinheiro: sorriso largo + língua verde com cifrão "$"
function desenharBocaDinheiro(ctx, cx, cy) {
  ctx.save();

  // Cavidade da boca larga
  ctx.beginPath();
  ctx.moveTo(cx - 88, cy - 8);
  ctx.quadraticCurveTo(cx, cy + 4, cx + 88, cy - 8);
  ctx.bezierCurveTo(cx + 82, cy + 78, cx - 82, cy + 78, cx - 88, cy - 8);
  ctx.closePath();
  ctx.fillStyle = '#3b1c03';
  ctx.fill();

  // Lingua verde saliente
const lingW = 46;              // Largura da língua (ex: 52 ou 56 para mais larga)
  const lingTop = cy + 6;
  const lingBottom = cy + 288;   // Comprimento para baixo (ex: cy + 148 ou cy + 160)

  ctx.beginPath();
  ctx.moveTo(cx - lingW, lingTop);
  ctx.lineTo(cx + lingW, lingTop);
  ctx.lineTo(cx + lingW, lingBottom - 36);
  ctx.arc(cx, lingBottom - 36, lingW, 0, Math.PI, false);
  ctx.closePath();

  const lingGrad = ctx.createLinearGradient(cx, lingTop, cx, lingBottom);
  lingGrad.addColorStop(0, '#00c800');
  lingGrad.addColorStop(1, '#00e600');
  ctx.fillStyle = lingGrad;
  ctx.fill();

  // Sombra discreta no topo da língua
  ctx.fillStyle = 'rgba(0, 100, 0, 0.25)';
  ctx.fillRect(cx - lingW, lingTop, lingW * 2, 12);

  // Cifrao escuro dentro da lingua verde
  ctx.font = 'bold 104px Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#263238';
  ctx.save();
  ctx.translate(cx, lingTop + 62);
  ctx.scale(0.92, 1.08);
  ctx.fillText('$', 0, 0);
  ctx.restore();

  ctx.restore();
}

// Mesma boca articulada dos 7 fonemas do audioManager
function renderizarVisemaBoca(ctx, cx, cy, tipo) {
  ctx.save();

  if (tipo === 'repouso') {
    const wBoca = 50;
    const espessura = 34;
    const alturaPonta = -14;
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
    ctx.save();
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
  const fase = obterFase(agora);

  if (nomeFrame !== frameBocaVisivel) {
    if (nomeFrame === 'repouso' || frameBocaVisivel === '' || (agora - ultimaMudancaBoca >= TEMPO_MINIMO_VISEMA)) {
      frameBocaVisivel = nomeFrame;
      ultimaMudancaBoca = agora;
    }
  }
  frameBocaAtual = frameBocaVisivel;

  // Animação suave da esfera achatando na fase "satisfeito"
  if (emojiMesh) {
    if (fase.nome === 'satisfeito') {
      const a = Math.sin(fase.p * Math.PI);
      emojiMesh.scale.set(1.0 + a * 0.14, 1.0 - a * 0.16, 1.0);
    } else {
      emojiMesh.scale.set(1.0, 1.0, 1.0);
    }
  }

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
  const eyeOffsetX = 58;
  const eyeCenterY = h * 0.445;

  if (fase.nome === 'neutra') {
    desenharSobrancelhas(fCtx, cx, eyeCenterY, eyeOffsetX, 0);
    [cx - eyeOffsetX, cx + eyeOffsetX].forEach((eyeX) => {
      desenharOlhoRealista(fCtx, eyeX, eyeCenterY, 25, 54);
    });
    renderizarVisemaBoca(fCtx, cx, h * 0.565, frameBocaVisivel || 'repouso');

  } else if (fase.nome === 'dinheiro') {
    desenharSobrancelhas(fCtx, cx, eyeCenterY, eyeOffsetX, -8);
    desenharOlhosCifrao(fCtx, cx, eyeCenterY, eyeOffsetX);

    if (frameBocaVisivel && frameBocaVisivel !== 'repouso') {
      renderizarVisemaBoca(fCtx, cx, h * 0.565, frameBocaVisivel);
    } else {
      desenharBocaDinheiro(fCtx, cx, h * 0.565);
    }

  } else {
    desenharSobrancelhas(fCtx, cx, eyeCenterY, eyeOffsetX, 34);
    desenharOlhosFechadosSatisfeito(fCtx, cx, eyeCenterY + 12, eyeOffsetX);
    renderizarVisemaBoca(fCtx, cx, h * 0.565, frameBocaVisivel || 'repouso');
  }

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