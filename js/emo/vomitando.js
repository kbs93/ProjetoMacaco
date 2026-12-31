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

const CICLO_TOTAL = 5200; // 5.2s por ciclo completo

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

// Mistura duas cores RGB (t de 0 a 1)
function misturarCor(c1, c2, t) {
  const r = Math.round(c1[0] + (c2[0] - c1[0]) * t);
  const g = Math.round(c1[1] + (c2[1] - c1[1]) * t);
  const b = Math.round(c1[2] + (c2[2] - c1[2]) * t);
  return `rgb(${r}, ${g}, ${b})`;
}

// Calcula a fase atual da animação
function obterFase(agora) {
  const t = (agora % CICLO_TOTAL) / 1000;
  if (t < 1.8) return { nome: 'enjoado', p: t / 1.8, intensidadeVerde: 0.0 };
  if (t < 3.4) {
    const p = (t - 1.8) / 1.6;
    const verde = p < 0.75 ? p / 0.75 : 1.0;
    return { nome: 'verde', p, intensidadeVerde: verde };
  }
  const p = (t - 3.4) / 1.8;
  return { nome: 'vomitando', p, intensidadeVerde: Math.max(0, 1.0 - p * 4.0) };
}

// Bochechas rosadas suaves
function desenharBochechas(ctx, cx, eyeCenterY, eyeOffsetX, raio, opacidade) {
  if (opacidade <= 0) return;
  [cx - eyeOffsetX - 38, cx + eyeOffsetX + 38].forEach((bx) => {
    const by = eyeCenterY + 115;
    const grad = ctx.createRadialGradient(bx, by, 8, bx, by, raio);
    grad.addColorStop(0, `rgba(244, 114, 94, ${opacidade})`);
    grad.addColorStop(1, 'rgba(244, 114, 94, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(bx, by, raio, 0, Math.PI * 2);
    ctx.fill();
  });
}

// Sobrancelhas caídas de enjoo
function desenharSobrancelhasEnjoo(ctx, cx, eyeCenterY, eyeOffsetX) {
  ctx.save();
  ctx.lineWidth = 10.5;
  ctx.lineCap = 'round';
  ctx.strokeStyle = '#3b1c03';

  [cx - eyeOffsetX, cx + eyeOffsetX].forEach((eyeX, idx) => {
    const dir = idx === 0 ? -1 : 1;
    ctx.beginPath();
    ctx.moveTo(eyeX - dir * 14, eyeCenterY - 98);
    ctx.quadraticCurveTo(eyeX + dir * 2, eyeCenterY - 70, eyeX + dir * 28, eyeCenterY - 64);
    ctx.stroke();
  });
  ctx.restore();
}

// Olhos originais da coleção (padrão do lagrimas.js)
function desenharOlhosOriginais(ctx, cx, eyeCenterY, eyeOffsetX, tempoMs, corteTopo) {
  const rx = 28;
  const ry = 58;
  const brilhoShiftX = Math.sin(tempoMs * 0.0045) * 1.4;
  const brilhoShiftY = Math.cos(tempoMs * 0.0035) * 1.8;

  [cx - eyeOffsetX, cx + eyeOffsetX].forEach((eyeX) => {
    ctx.save();

    if (corteTopo > 0) {
      ctx.beginPath();
      ctx.rect(eyeX - rx - 10, eyeCenterY - ry + corteTopo, (rx + 10) * 2, ry * 2 + 20);
      ctx.clip();
    }

    ctx.beginPath();
    ctx.ellipse(eyeX, eyeCenterY + 2, rx + 5, ry + 8, 0, 0, Math.PI * 2);
    const orbitGrad = ctx.createRadialGradient(eyeX, eyeCenterY, rx * 0.8, eyeX, eyeCenterY + 2, rx + 6);
    orbitGrad.addColorStop(0, 'rgba(130, 68, 0, 0.48)');
    orbitGrad.addColorStop(1, 'rgba(130, 68, 0, 0)');
    ctx.fillStyle = orbitGrad;
    ctx.fill();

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
      ctx.moveTo(Math.cos(a) * 6, Math.sin(a) * 12);
      ctx.lineTo(Math.cos(a) * (rx * 0.82), Math.sin(a) * (ry * 0.82));
      ctx.stroke();
    }
    ctx.restore();

    ctx.beginPath();
    ctx.ellipse(eyeX, eyeCenterY, rx * 0.58, ry * 0.56, 0, 0, Math.PI * 2);
    ctx.fillStyle = '#0d0400';
    ctx.fill();

    ctx.beginPath();
    ctx.ellipse(eyeX - 6 + brilhoShiftX, eyeCenterY - 16 + brilhoShiftY, 8.5, 13.5, -0.15, 0, Math.PI * 2);
    ctx.fillStyle = '#ffffff';
    ctx.fill();

    ctx.beginPath();
    ctx.ellipse(eyeX + 6, eyeCenterY + 18, 3.2, 6.2, 0.15, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
    ctx.fill();

    ctx.beginPath();
    ctx.ellipse(eyeX, eyeCenterY, rx, ry, 0, 0, Math.PI * 2);
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = '#6e3700';
    ctx.stroke();

    ctx.restore();
  });
}

// Olhos fechados em "> <" na hora do vômito (image_0e6206)
function desenharOlhosFechadosVomito(ctx, cx, eyeCenterY, eyeOffsetX) {
  ctx.save();
  ctx.strokeStyle = '#3b1c03';
  ctx.lineWidth = 14;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  // Esquerdo: ">"
  ctx.beginPath();
  ctx.moveTo(cx - eyeOffsetX - 30, eyeCenterY - 22);
  ctx.lineTo(cx - eyeOffsetX + 22, eyeCenterY);
  ctx.lineTo(cx - eyeOffsetX - 30, eyeCenterY + 22);
  ctx.stroke();

  // Direito: "<"
  ctx.beginPath();
  ctx.moveTo(cx + eyeOffsetX + 30, eyeCenterY - 22);
  ctx.lineTo(cx + eyeOffsetX - 22, eyeCenterY);
  ctx.lineTo(cx + eyeOffsetX + 30, eyeCenterY + 22);
  ctx.stroke();

  ctx.restore();
}

// Boca da fase enjoado (image_0e5f02)
function desenharBocaEnjoado(ctx, cx, cy) {
  ctx.save();
  ctx.strokeStyle = '#3b1c03';
  ctx.lineWidth = 12;
  ctx.lineCap = 'round';

  // Arco central para baixo
  ctx.beginPath();
  ctx.moveTo(cx - 42, cy + 28);
  ctx.quadraticCurveTo(cx, cy - 10, cx + 42, cy + 28);
  ctx.stroke();

  // Cantos curvados ") ("
  ctx.beginPath();
  ctx.moveTo(cx - 58, cy + 4);
  ctx.quadraticCurveTo(cx - 34, cy + 24, cx - 50, cy + 46);
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(cx + 58, cy + 4);
  ctx.quadraticCurveTo(cx + 34, cy + 24, cx + 50, cy + 46);
  ctx.stroke();

  ctx.restore();
}

// Boca da fase verde segurando (image_0e5f5b): ")—("
function desenharBocaSegurando(ctx, cx, cy) {
  ctx.save();
  ctx.strokeStyle = '#3b1c03';
  ctx.lineWidth = 12;
  ctx.lineCap = 'round';

  ctx.beginPath();
  ctx.moveTo(cx - 36, cy + 22);
  ctx.lineTo(cx + 36, cy + 22);
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(cx - 52, cy - 12);
  ctx.quadraticCurveTo(cx - 26, cy + 22, cx - 52, cy + 56);
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(cx + 52, cy - 12);
  ctx.quadraticCurveTo(cx + 26, cy + 22, cx + 52, cy + 56);
  ctx.stroke();

  ctx.restore();
}

// Boca da fase vomitando com jato verde animado (image_0e6206)
function desenharBocaVomitando(ctx, cx, cy, p) {
  ctx.save();
  const wBoca = 84;
  const yTopo = cy - 18;
  const yBase = cy + 92;

  // Cavidade da boca
  ctx.beginPath();
  ctx.moveTo(cx - wBoca, yBase);
  ctx.quadraticCurveTo(cx - wBoca, yTopo, cx, yTopo);
  ctx.quadraticCurveTo(cx + wBoca, yTopo, cx + wBoca, yBase);
  ctx.closePath();
  ctx.fillStyle = '#3b1c03';
  ctx.fill();

  // Dentes superiores brancos
  ctx.save();
  ctx.clip();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.moveTo(cx - wBoca, yTopo + 44);
  ctx.quadraticCurveTo(cx, yTopo - 10, cx + wBoca, yTopo + 44);
  ctx.lineTo(cx + wBoca, yTopo - 20);
  ctx.lineTo(cx - wBoca, yTopo - 20);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  // Jato de vômito verde saindo e descendo
  const descida = Math.min(1.0, p * 2.5);
  const wJatoTop = 44;
  const wJatoBot = 62;
  const yJatoIni = yTopo + 40;
  const yJatoFim = yJatoIni + 190 * descida;

  ctx.fillStyle = '#6ec62d';
  ctx.beginPath();
  ctx.moveTo(cx - wJatoTop, yJatoIni);
  ctx.lineTo(cx + wJatoTop, yJatoIni);
  ctx.lineTo(cx + wJatoBot, yJatoFim);
  ctx.lineTo(cx - wJatoBot, yJatoFim);
  ctx.closePath();
  ctx.fill();

  // Manchas escuras animadas caindo dentro do jato
  ctx.save();
  ctx.clip();
  ctx.fillStyle = '#3e7d19';
  const desloc = (p * 260) % 120;
  const gotas = [
    [-22, 20, 9, 20],
    [16, 48, 7, 14],
    [-4, 82, 8, 18],
    [24, 110, 6, 12],
    [-20, 140, 10, 22]
  ];
  gotas.forEach(([gx, gy, rx, ry]) => {
    ctx.beginPath();
    ctx.ellipse(cx + gx, yJatoIni + ((gy + desloc) % 190), rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
  });
  ctx.restore();

  // Poça verde na base quando o jato chega embaixo
  if (descida > 0.6) {
    ctx.fillStyle = '#6ec62d';
    ctx.beginPath();
    ctx.ellipse(cx, yJatoFim, 110, 18, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}

// Renderiza os 7 formatos de boca calibrados para a esfera 3D (durante a fala)
function renderizarVisemaBoca(ctx, cx, cy, tipo) {
  ctx.save();

  if (tipo === 'consoante') {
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
  const fase = obterFase(agora);

  if (nomeFrame !== frameBocaVisivel) {
    if (nomeFrame === 'repouso' || frameBocaVisivel === '' || (agora - ultimaMudancaBoca >= TEMPO_MINIMO_VISEMA)) {
      frameBocaVisivel = nomeFrame;
      ultimaMudancaBoca = agora;
    }
  }
  frameBocaAtual = frameBocaVisivel;

  // Tremidinha leve na fase de vômito
  if (monkeyRoot) {
    if (fase.nome === 'vomitando') {
      monkeyRoot.position.x = Math.sin(agora * 0.05) * 0.015;
      monkeyRoot.position.y = monkeyBasePos.y - Math.abs(Math.sin(agora * 0.02)) * 0.02;
    } else {
      monkeyRoot.position.x = 0;
      monkeyRoot.position.y = monkeyBasePos.y;
    }
  }

  const w = 1024;
  const h = 1024;
  fCtx.clearRect(0, 0, w, h);

  // 1. Base transicionando de amarelo para verde enjoado
// 1. Base transicionando de amarelo para verde forte (visível também no centro)
const v = fase.intensidadeVerde;
  const corCentro = misturarCor([249, 194, 17], [40, 110, 18], v);
  const corMeio   = misturarCor([249, 194, 17], [30, 90, 14],  v);
  const corBorda  = misturarCor([223, 143, 0],  [18, 60, 8],   v);

  const bgGrad = fCtx.createRadialGradient(w * 0.5, h * 0.45, 60, w * 0.5, h * 0.5, 470);
  bgGrad.addColorStop(0, corCentro);
  bgGrad.addColorStop(0.65, corMeio);
  bgGrad.addColorStop(1, corBorda);
  fCtx.fillStyle = bgGrad;
  fCtx.fillRect(0, 0, w, h);

  const cx = w * 0.5;
  const eyeOffsetX = 56;
  const eyeCenterY = h * 0.445;

  // 2. Bochechas rosadas
  const opBochecha = fase.nome === 'enjoado' ? 0.55 : fase.nome === 'verde' ? 0.78 : 0.0;
  const rBochecha = fase.nome === 'verde' ? 56 : 44;
  desenharBochechas(fCtx, cx, eyeCenterY, eyeOffsetX, rBochecha, opBochecha);

  // 3. Sobrancelhas caídas
  desenharSobrancelhasEnjoo(fCtx, cx, eyeCenterY, eyeOffsetX);

  // 4. Olhos conforme a fase
  if (fase.nome === 'enjoado') {
    desenharOlhosOriginais(fCtx, cx, eyeCenterY, eyeOffsetX, agora, 26);
  } else if (fase.nome === 'verde') {
    desenharOlhosOriginais(fCtx, cx, eyeCenterY, eyeOffsetX, agora, 0);
  } else {
    desenharOlhosFechadosVomito(fCtx, cx, eyeCenterY, eyeOffsetX);
  }

  // 5. Boca: fala com os 7 visemas quando houver áudio; em repouso, mostra a fase do vômito
  if (frameBocaVisivel && frameBocaVisivel !== 'repouso') {
    renderizarVisemaBoca(fCtx, cx, h * 0.575, frameBocaVisivel);
  } else if (fase.nome === 'enjoado') {
    desenharBocaEnjoado(fCtx, cx, h * 0.575);
  } else if (fase.nome === 'verde') {
    desenharBocaSegurando(fCtx, cx, h * 0.575);
  } else {
    desenharBocaVomitando(fCtx, cx, h * 0.56, fase.p);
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