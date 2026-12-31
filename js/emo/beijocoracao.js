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
const TEMPO_ESPERA_BEIJO = 450; // ms sem falar para o beijo de coração voltar a aparecer

// Controle interno da piscadela sincronizada com o beijo de coração
let proximaPiscada = performance.now() + 2000;
let inicioPiscada = 0;
let piscando = false;
const DURACAO_PISCADA = 1100; // ms (fecha o olho, manda o coração e abre)

let matEmojiBody;
let matGlassesFrame, matLensLeft, matLensRight;
let heartMesh3D, matHeart3D;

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

// Calcula a abertura do olho que pisca e o progresso do coração (0 -> 1)
function calcularEstadoBeijo() {
  const agora = performance.now();

  if (!piscando && agora >= proximaPiscada) {
    piscando = true;
    inicioPiscada = agora;
  }

  if (piscando) {
    const p = (agora - inicioPiscada) / DURACAO_PISCADA;
    if (p >= 1.0) {
      piscando = false;
      proximaPiscada = agora + 2200 + Math.random() * 2500;
      return { aberturaDir: 1.0, progressoCoracao: -1 };
    }

    // 0 -> 0.16 fecha rápido | 0.16 -> 0.84 segura piscadela '<' mandando o coração | 0.84 -> 1.0 abre suave
    let abertura = 1.0;
    if (p < 0.16) {
      abertura = 1.0 - (p / 0.16);
    } else if (p < 0.84) {
      abertura = 0.0;
    } else {
      abertura = (p - 0.84) / 0.16;
    }

    return { aberturaDir: abertura, progressoCoracao: p };
  }

  return { aberturaDir: 1.0, progressoCoracao: -1 };
}

// Exatamente o mesmo olho realista padrão do piscandoolho.js
function desenharOlhoRealista(ctx, eyeX, eyeCenterY, rx, ry, abertura) {
  ctx.save();

  ctx.beginPath();
  ctx.ellipse(eyeX, eyeCenterY + 2, rx + 5, ry + 8, 0, 0, Math.PI * 2);
  const orbitGrad = ctx.createRadialGradient(eyeX, eyeCenterY, rx * 0.8, eyeX, eyeCenterY + 2, rx + 6);
  orbitGrad.addColorStop(0, '#8244007a');
  orbitGrad.addColorStop(1, '#82440000');
  ctx.fillStyle = orbitGrad;
  ctx.fill();

  ctx.save();
  ctx.beginPath();
  ctx.ellipse(eyeX, eyeCenterY, rx + 1, (ry + 1) * abertura, 0, 0, Math.PI * 2);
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
  ctx.ellipse(eyeX - 5, eyeCenterY - 16, 5.5, 11, -0.15, 0, Math.PI * 2);
  ctx.fillStyle = '#ffffff';
  ctx.fill();

  ctx.beginPath();
  ctx.ellipse(eyeX + 6, eyeCenterY + 18, 2.8, 5.6, 0.15, 0, Math.PI * 2);
  ctx.fillStyle = '#ffe6b473';
  ctx.fill();

  ctx.restore();

  ctx.beginPath();
  ctx.ellipse(eyeX, eyeCenterY, rx, ry * abertura, 0, 0, Math.PI * 2);
  ctx.lineWidth = 2.5;
  ctx.strokeStyle = '#6e3700';
  ctx.stroke();

  ctx.restore();
}

// Exatamente a mesma função de piscadela de um olho só do piscandoolho.js
function desenharOlhosPiscandoUm(ctx, cx, eyeCenterY, eyeOffsetX, aberturaDir) {
  const rx = 28;
  const ry = 46;

  // 1. OLHO ESQUERDO (sempre aberto + sobrancelha levemente levantada na piscada)
  const eyeLeftX = cx - eyeOffsetX;
  const levantaSobrancelha = (1.0 - aberturaDir) * 10;

  ctx.save();
  ctx.beginPath();
  ctx.moveTo(eyeLeftX - 24, eyeCenterY - 64 - levantaSobrancelha * 0.5);
  ctx.quadraticCurveTo(eyeLeftX - 2, eyeCenterY - 88 - levantaSobrancelha, eyeLeftX + 20, eyeCenterY - 84 - levantaSobrancelha);
  ctx.lineWidth = 10;
  ctx.lineCap = 'round';
  ctx.strokeStyle = '#3b1c03';
  ctx.stroke();
  ctx.restore();

  desenharOlhoRealista(ctx, eyeLeftX, eyeCenterY, rx, ry, 1.0);

  // 2. OLHO DIREITO (alterna entre aberto e piscadela em '<')
  const eyeRightX = cx + eyeOffsetX;

  if (aberturaDir > 0.25) {
    const desceSobrancelha = (1.0 - aberturaDir) * 28;
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(eyeRightX - 20, eyeCenterY - 84 + desceSobrancelha);
    ctx.quadraticCurveTo(eyeRightX + 2, eyeCenterY - 88 + desceSobrancelha, eyeRightX + 24, eyeCenterY - 64 + desceSobrancelha);
    ctx.lineWidth = 10;
    ctx.lineCap = 'round';
    ctx.strokeStyle = '#3b1c03';
    ctx.stroke();
    ctx.restore();

    desenharOlhoRealista(ctx, eyeRightX, eyeCenterY, rx, ry, aberturaDir);
  } else {
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(eyeRightX + 22, eyeCenterY - 26);
    ctx.quadraticCurveTo(eyeRightX - 4, eyeCenterY - 12, eyeRightX - 22, eyeCenterY + 2);
    ctx.quadraticCurveTo(eyeRightX - 2, eyeCenterY + 14, eyeRightX + 24, eyeCenterY + 24);
    ctx.lineWidth = 12;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = '#3b1c03';
    ctx.stroke();
    ctx.restore();
  }
}




// Cria o coração vermelho 3D com volume e brilho
function buildHeart3D() {
  const shape = new THREE.Shape();
  shape.moveTo(0, -0.14);
  shape.bezierCurveTo(-0.22, 0.02, -0.28, 0.24, -0.11, 0.29);
  shape.bezierCurveTo(-0.03, 0.31, 0, 0.22, 0, 0.18);
  shape.bezierCurveTo(0, 0.22, 0.03, 0.31, 0.11, 0.29);
  shape.bezierCurveTo(0.28, 0.24, 0.22, 0.02, 0, -0.14);

  const geom = new THREE.ExtrudeGeometry(shape, {
    depth: 0.09,
    bevelEnabled: true,
    bevelSegments: 5,
    steps: 1,
    bevelSize: 0.035,
    bevelThickness: 0.035
  });
  geom.center();
// cor do coracao
  matHeart3D = new THREE.MeshPhysicalMaterial({
    color: 0xef0000, // vermelho
    emissive: 0x991b1b,
    emissiveIntensity: 0.25,
    roughness: 0.2,
    metalness: 0.05,
    clearcoat: 0.9,
    clearcoatRoughness: 0.15,
    transparent: true,
    opacity: 0.0
  });

  heartMesh3D = new THREE.Mesh(geom, matHeart3D);
  heartMesh3D.visible = false;
  monkeyRoot.add(heartMesh3D);
}

// Atualiza posição, crescimento contínuo e fade-out do coração 3D
function atualizarCoracao3D(progresso, visivel) {
  if (!heartMesh3D || !matHeart3D) return;

  if (!visivel || progresso < 0.14 || progresso > 1.0) {
    heartMesh3D.visible = false;
    return;
  }

  const p = (progresso - 0.14) / 0.86; // 0 -> 1
  const escala = 0.25 + p * 1.45; // Começa pequeno e vai crescendo até desaparecer

  let alpha = 1.0;
  if (p < 0.12) {
    alpha = p / 0.12;
  } else if (p > 0.65) {
    alpha = 1.0 - ((p - 0.65) / 0.35);
  }

  heartMesh3D.visible = true;
  // Sai da boca (x: 0.18, y: -0.26, z: 0.98) para a direita, cima e frente
  heartMesh3D.position.set(
    0.18 + p * 0.68,
    -0.26 + p * 0.24,
    0.98 + p * 0.52
  );
  heartMesh3D.rotation.set(0.12 * p, -0.28 + p * 0.45, -0.25 + Math.sin(p * Math.PI) * 0.15);
  heartMesh3D.scale.set(escala, escala, escala);
  matHeart3D.opacity = Math.max(0, Math.min(1, alpha));
}

// Exatamente a mesma boca calibrada do piscandoolho.js (+ biquinho '3' durante o beijo)
function renderizarVisemaBoca(ctx, cx, cy, tipo, mandandoBeijo) {
  ctx.save();

  if (tipo === 'repouso' && mandandoBeijo) {
    // Biquinho de beijo em formato de '3' (igual à imagem de referência)
    ctx.beginPath();
    ctx.moveTo(cx - 18, cy - 16);
    ctx.quadraticCurveTo(cx + 22, cy - 16, cx + 18, cy + 2);
    ctx.quadraticCurveTo(cx + 12, cy + 12, cx - 2, cy + 10);
    ctx.quadraticCurveTo(cx + 18, cy + 12, cx + 22, cy + 28);
    ctx.quadraticCurveTo(cx + 22, cy + 44, cx - 18, cy + 42);
    ctx.lineWidth = 14;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = '#3b1c03';
    ctx.stroke();

  } else if (tipo === 'repouso') {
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
    ctx.strokeStyle = '#94a3b873';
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

  if (nomeFrame !== 'repouso') {
    ultimoMomentoFalando = agora;
  }

  if (nomeFrame !== frameBocaVisivel) {
    if (nomeFrame === 'repouso' || frameBocaVisivel === '' || (agora - ultimaMudancaBoca >= TEMPO_MINIMO_VISEMA)) {
      frameBocaVisivel = nomeFrame;
      ultimaMudancaBoca = agora;
    }
  }

  frameBocaAtual = frameBocaVisivel;
  const estaFalando = (agora - ultimoMomentoFalando) < TEMPO_ESPERA_BEIJO;
  const { aberturaDir, progressoCoracao } = calcularEstadoBeijo();
  const mandandoBeijo = !estaFalando && aberturaDir <= 0.25;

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
  const eyeCenterY = h * 0.445;
  const bocaY = h * 0.61;

  // 2. Olhos originais com piscadela de um olho só
  desenharOlhosPiscandoUm(fCtx, cx, eyeCenterY, eyeOffsetX, aberturaDir);

  // 3. Boca articulada (vira '3' enquanto pisca no repouso)
  renderizarVisemaBoca(fCtx, cx, bocaY, frameBocaVisivel, mandandoBeijo);

  // 4. Coração saindo da boca apenas quando não estiver falando
// 4. Coração 3D saindo da boca, crescendo e desaparecendo
  atualizarCoracao3D(progressoCoracao, !estaFalando);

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

  
buildHeart3D();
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