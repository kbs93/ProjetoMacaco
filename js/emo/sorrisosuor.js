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

// Controle interno do ciclo: olho fecha em curvinha ('^ ^') enquanto o suor desce
let proximoCiclo = performance.now() + 2000;
let inicioCiclo = 0;
let animandoSuor = false;
const DURACAO_CICLO = 1350; // ms (tempo dos olhos fecharem em arco e a gota escorrer de cima para baixo)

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

// Retorna o estado sincronizado: abertura dos olhos (1 -> 0 -> 1) e progresso da gota de suor (0 -> 1)
function calcularEstadoSuor() {
  const agora = performance.now();

  if (!animandoSuor && agora >= proximoCiclo) {
    animandoSuor = true;
    inicioCiclo = agora;
  }

  if (animandoSuor) {
    const p = (agora - inicioCiclo) / DURACAO_CICLO;
    if (p >= 1.0) {
      animandoSuor = false;
      proximoCiclo = agora + 2400 + Math.random() * 2500;
      return { aberturaOlho: 1.0, progressoSuor: -1 };
    }

    // 0 -> 0.16 fecha olhos | 0.16 -> 0.84 segura curvinha '^ ^' enquanto suor desce | 0.84 -> 1.0 abre olhos
    let abertura = 1.0;
    if (p < 0.16) {
      abertura = 1.0 - (p / 0.16);
    } else if (p < 0.84) {
      abertura = 0.0;
    } else {
      abertura = (p - 0.84) / 0.16;
    }

    return { aberturaOlho: abertura, progressoSuor: p };
  }

  return { aberturaOlho: 1.0, progressoSuor: -1 };
}

// Desenha um olho realista padrão da coleção (quando aberto)
function desenharOlhoRealista(ctx, eyeX, eyeCenterY, rx, ry, abertura) {
  ctx.save();

  // Sombra suave da órbita ocular
  ctx.beginPath();
  ctx.ellipse(eyeX, eyeCenterY + 2, rx + 5, ry + 8, 0, 0, Math.PI * 2);
  const orbitGrad = ctx.createRadialGradient(eyeX, eyeCenterY, rx * 0.8, eyeX, eyeCenterY + 2, rx + 6);
  orbitGrad.addColorStop(0, 'rgba(130, 68, 0, 0.48)');
  orbitGrad.addColorStop(1, 'rgba(130, 68, 0, 0)');
  ctx.fillStyle = orbitGrad;
  ctx.fill();

  // Recorte dinâmico da pálpebra
  ctx.save();
  ctx.beginPath();
  ctx.ellipse(eyeX, eyeCenterY, rx + 1, (ry + 1) * abertura, 0, 0, Math.PI * 2);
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

  // Brilho principal
  ctx.beginPath();
  ctx.ellipse(eyeX - 5, eyeCenterY - 16, 5.5, 11, -0.15, 0, Math.PI * 2);
  ctx.fillStyle = '#ffffff';
  ctx.fill();

  // Brilho secundário
  ctx.beginPath();
  ctx.ellipse(eyeX + 6, eyeCenterY + 18, 2.8, 5.6, 0.15, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(255, 230, 180, 0.45)';
  ctx.fill();

  ctx.restore();

  // Contorno sutil da pálpebra
  ctx.beginPath();
  ctx.ellipse(eyeX, eyeCenterY, rx, ry * abertura, 0, 0, Math.PI * 2);
  ctx.lineWidth = 2.5;
  ctx.strokeStyle = '#6e3700';
  ctx.stroke();

  ctx.restore();
}

// Desenha os dois olhos: abertos em repouso ou fechando em curvinha alegre ('^ ^') igual à imagem
function desenharOlhosSorrisoSuor(ctx, cx, eyeCenterY, eyeOffsetX, abertura) {
  const rx = 25;
  const ry = 54;

  [cx - eyeOffsetX, cx + eyeOffsetX].forEach((eyeX) => {
    if (abertura > 0.22) {
      desenharOlhoRealista(ctx, eyeX, eyeCenterY, rx, ry, abertura);
    } else {
      // Olho fechado em curvinha alegre ('^') marrom grosso (igual à imagem de referência)
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(eyeX - 24, eyeCenterY + 8);
      ctx.quadraticCurveTo(eyeX, eyeCenterY - 26, eyeX + 24, eyeCenterY + 8);
      ctx.lineWidth = 13;
      ctx.lineCap = 'round';
      ctx.strokeStyle = '#3b1c03';
      ctx.stroke();
      ctx.restore();
    }
  });
}

// Desenha a gota de suor azul descendo de cima para baixo na lateral direita do rosto
function desenharGotaSuor(ctx, cx, eyeCenterY, eyeOffsetX, progresso) {
  if (progresso < 0 || progresso > 1) return;

  // Fade-in no topo (0 -> 0.15) e fade-out na parte inferior (0.82 -> 1.0)
  let alpha = 1.0;
  if (progresso < 0.15) {
    alpha = progresso / 0.15;
  } else if (progresso > 0.82) {
    alpha = 1.0 - ((progresso - 0.82) / 0.18);
  }

  // Posição X na lateral direita (próximo ao canto do olho/bochecha, igual à imagem)
// Posição na borda superior direita da testa (exatamente onde você marcou na imagem)
  const dropX = cx + eyeOffsetX + 34;

  // Começa bem no topo da testa e escorre pela lateral direita do rosto
  const yInicio = eyeCenterY - 135;
  const yFim = eyeCenterY + 115;
  const dropY = yInicio + (yFim - yInicio) * progresso;

  // Gota grande e bem visível suor azul-celeste vibrante (igual à imagem de referência)
 // Gota grande e bem visível
  const wDrop = 42; // Aumente aqui para deixar mais larga (ex: 42 ou 48)
  const hDrop = 115; // Aumente aqui para deixar mais comprida (ex: 115 ou 130)

  ctx.save();
  ctx.globalAlpha = Math.max(0, Math.min(1, alpha));

  // Sombra sutil sob a gota
  ctx.beginPath();
  ctx.moveTo(dropX, dropY - hDrop * 0.55 + 3);
  ctx.bezierCurveTo(
    dropX + wDrop * 1.15, dropY + hDrop * 0.05 + 3,
    dropX + wDrop * 1.05, dropY + hDrop * 0.55 + 3,
    dropX, dropY + hDrop * 0.55 + 3
  );
  ctx.bezierCurveTo(
    dropX - wDrop * 1.05, dropY + hDrop * 0.55 + 3,
    dropX - wDrop * 1.15, dropY + hDrop * 0.05 + 3,
    dropX, dropY - hDrop * 0.55 + 3
  );
  ctx.closePath();
  ctx.fillStyle = 'rgba(130, 68, 0, 0.25)';
  ctx.fill();

  // Corpo principal da gota de suor com gradiente azul-celeste vibrante
  const gradSuor = ctx.createLinearGradient(dropX - wDrop, dropY - hDrop * 0.5, dropX + wDrop, dropY + hDrop * 0.5);
  gradSuor.addColorStop(0, '#38bdf8');
  gradSuor.addColorStop(0.55, '#0ea5e9');
  gradSuor.addColorStop(1, '#0284c7');

  ctx.beginPath();
  ctx.moveTo(dropX, dropY - hDrop * 0.55); // Ponta superior da gota
  ctx.bezierCurveTo(
    dropX + wDrop * 1.15, dropY + hDrop * 0.05,
    dropX + wDrop * 1.05, dropY + hDrop * 0.55,
    dropX, dropY + hDrop * 0.55
  );
  ctx.bezierCurveTo(
    dropX - wDrop * 1.05, dropY + hDrop * 0.55,
    dropX - wDrop * 1.15, dropY + hDrop * 0.05,
    dropX, dropY - hDrop * 0.55
  );
  ctx.closePath();
  ctx.fillStyle = gradSuor;
  ctx.fill();

// Reflexo branco curvo proporcional à gota grande suor (igual à imagem de referência)
  ctx.beginPath();
  ctx.ellipse(dropX - wDrop * 0.36, dropY + hDrop * 0.14, 5.0, 17, -0.18, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(224, 242, 254, 0.88)';
  ctx.fill();
  ctx.restore();
}

// Exatamente a mesma boca calibrada do piscandoolho.js (começa fechada em repouso e articula na fala)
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

  frameBocaAtual = frameBocaVisivel;
  const { aberturaOlho, progressoSuor } = calcularEstadoSuor();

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

  // 2. OLHOS FECHANDO EM CURVINHA ('^ ^')
  desenharOlhosSorrisoSuor(fCtx, cx, eyeCenterY, eyeOffsetX, aberturaOlho);

  // 3. BOCA ARTICULADA (COMEÇA FECHADA EM REPOUSO)
  // 3. BOCA ARTICULADA (em repouso, abre um sorriso largo quando os olhos fecham)
  const visemaParaDesenhar = (frameBocaVisivel === 'repouso' && aberturaOlho <= 0.22)
    ? 'abertaMedia'
    : frameBocaVisivel;
  renderizarVisemaBoca(fCtx, cx, h * 0.61, visemaParaDesenhar);

  // 4. GOTA DE SUOR DESCENDO DE CIMA PARA BAIXO SINCRONIZADA COM OS OLHOS
  desenharGotaSuor(fCtx, cx, eyeCenterY, eyeOffsetX, progressoSuor);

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