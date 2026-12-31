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
let aberturaOlhoAtual = 1.0;

// Controle interno da piscada automática
let proximaPiscada = performance.now() + 2500;
let inicioPiscada = 0;
let piscando = false;
const DURACAO_PISCADA = 150;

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

function calcularAberturaOlho() {
  const agora = performance.now();

  if (!piscando && agora >= proximaPiscada) {
    piscando = true;
    inicioPiscada = agora;
  }

  if (piscando) {
    const progresso = (agora - inicioPiscada) / DURACAO_PISCADA;
    if (progresso >= 1.0) {
      piscando = false;
      proximaPiscada = agora + 2500 + Math.random() * 3000;
      return 1.0;
    }
    return Math.abs(Math.cos(progresso * Math.PI));
  }

  return 1.0;
}

// Mistura duas cores RGB (t de 0 a 1)
function misturarCor(c1, c2, t) {
  const r = Math.round(c1[0] + (c2[0] - c1[0]) * t);
  const g = Math.round(c1[1] + (c2[1] - c1[1]) * t);
  const b = Math.round(c1[2] + (c2[2] - c1[2]) * t);
  return `rgb(${r}, ${g}, ${b})`;
}

function obterFase(agora) {
  const t = (agora % CICLO_TOTAL) / 1000;
  // 0.0s -> 3.0s: olhos abertos (maior parte do ciclo)
  if (t < 3.0) return { nome: 'irritando', p: t / 3.0, intensidadeVermelho: 0.0 };
  // 3.0s -> 3.8s: transição rápida para brabo/vermelho (olhos fecham)
// 3.0s -> 3.8s: transição rápida para brabo/vermelho (olhos fecham)
  if (t < 3.8) {
    const p = (t - 3.0) / 0.8;
    return { nome: 'brabo', p, intensidadeVermelho: 0.2 + p * 0.8 };
  }
  // 3.8s -> 5.2s: segura vermelho e já volta a abrir
  const p = (t - 3.8) / 1.4;
  const vermelho = p < 0.75 ? 1.0 : 1.0 - ((p - 0.75) / 0.25) * 0.65;
  return { nome: 'vermelho', p, intensidadeVermelho: vermelho };
}

// Renderiza cada formato de boca correspondente aos 7 fonemas do audioManager
function renderizarVisemaBoca(ctx, cx, cy, tipo, faseNome) {
  ctx.save();

  if (tipo === 'repouso') {
    if (faseNome === 'irritando') {
      // Boca aberta de reclamação com língua rosada (image_0393fe)
      const rx = 34;
      const ry = 54;
      ctx.beginPath();
      ctx.ellipse(cx, cy + 12, rx, ry, 0, 0, Math.PI * 2);
      ctx.fillStyle = '#3b1c03';
      ctx.fill();

      ctx.save();
      ctx.clip();
      ctx.beginPath();
      ctx.ellipse(cx, cy + ry * 0.95, rx * 0.85, ry * 0.42, 0, 0, Math.PI * 2);
      ctx.fillStyle = '#eb7c8a';
      ctx.fill();
      ctx.restore();
} else {
      // Boca de raiva bem mais encurvada para baixo
      const wBoca = 66;
      ctx.beginPath();
      ctx.moveTo(cx - wBoca, cy + 54);
      ctx.quadraticCurveTo(cx, cy - 34, cx + wBoca, cy + 54);
      ctx.lineWidth = 18;
      ctx.lineCap = 'round';
      ctx.strokeStyle = '#3b1c03';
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
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.45)';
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

// Sobrancelhas inclinadas de raiva (descem conforme a raiva aumenta)
function desenharSobrancelhasRaiva(ctx, cx, eyeCenterY, eyeOffsetX, descida) {
  ctx.save();
  ctx.lineWidth = 12;
  ctx.lineCap = 'round';
  ctx.strokeStyle = '#3b1c03';

  // Esquerda: cai para o centro
  ctx.beginPath();
  ctx.moveTo(cx - eyeOffsetX - 32, eyeCenterY - 76 + descida * 0.5);
  ctx.lineTo(cx - eyeOffsetX + 24, eyeCenterY - 58 + descida);
  ctx.stroke();

  // Direita: cai para o centro
  ctx.beginPath();
  ctx.moveTo(cx + eyeOffsetX + 32, eyeCenterY - 76 + descida * 0.5);
  ctx.lineTo(cx + eyeOffsetX - 24, eyeCenterY - 58 + descida);
  ctx.stroke();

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

// Um único progresso (0 -> 1) sincroniza a descida da sobrancelha e o fechamento total do olho
            // 0 (alta) -> 38 (bem baixa)
// Fecha de uma vez assim que sai da fase 'irritando'
  const estaComRaiva = fase.nome !== 'irritando';

  const aberturaPiscada = calcularAberturaOlho();
  const aberturaOlho = estaComRaiva ? 0.0 : aberturaPiscada;
  const descidaSobrancelha = estaComRaiva ? 38 : 0;

  frameBocaAtual = frameBocaVisivel;
  aberturaOlhoAtual = aberturaOlho;

  // Vibração leve quando fica brabo/vermelho
  if (monkeyRoot) {
    if (fase.nome === 'vermelho') {
      monkeyRoot.position.x = Math.sin(agora * 0.06) * 0.025;
      monkeyRoot.position.y = monkeyBasePos.y + Math.cos(agora * 0.07) * 0.012;
    } else if (fase.nome === 'brabo') {
      monkeyRoot.position.x = Math.sin(agora * 0.04) * 0.01;
      monkeyRoot.position.y = monkeyBasePos.y;
    } else {
      monkeyRoot.position.x = 0;
      monkeyRoot.position.y = monkeyBasePos.y;
    }
  }

  const w = 1024;
  const h = 1024;
  fCtx.clearRect(0, 0, w, h);

  // 1. Base transicionando suavemente de amarelo para vermelho/laranja intenso de raiva
  const v = fase.intensidadeVermelho;
  const corCentro = misturarCor([249, 194, 17], [255, 138, 0], v);   // #f9c211 -> laranja quente
  const corMeio   = misturarCor([249, 194, 17], [242, 74, 0], v);    // #f9c211 -> laranja-avermelhado
  const corBorda  = misturarCor([223, 143, 0],  [214, 30, 0], v);    // #df8f00 -> vermelho forte

  const bgGrad = fCtx.createRadialGradient(w * 0.5, h * 0.45, 60, w * 0.5, h * 0.5, 470);
  bgGrad.addColorStop(0, corCentro);
  bgGrad.addColorStop(0.62, corMeio);
  bgGrad.addColorStop(1, corBorda);
  fCtx.fillStyle = bgGrad;
  fCtx.fillRect(0, 0, w, h);

  const cx = w * 0.5;
  const eyeOffsetX = 56;
  const eyeCenterY = h * 0.445;
  const rx = 26;
  const ry = 54;

  // 2. OLHOS ORIGINAIS COM PISCADA NATURAL

  [cx - eyeOffsetX, cx + eyeOffsetX].forEach((eyeX, idx) => {
    fCtx.save();

    // Recorte diagonal no topo do olho que acompanha a descida da sobrancelha
    const isEsq = idx === 0;
    const corteExternoY = eyeCenterY - 70 + descidaSobrancelha * 0.5;
    const corteInternoY = eyeCenterY - 52 + descidaSobrancelha;
    fCtx.beginPath();
    if (isEsq) {
      fCtx.moveTo(eyeX - 60, corteExternoY);
      fCtx.lineTo(eyeX + 60, corteInternoY);
    } else {
      fCtx.moveTo(eyeX - 60, corteInternoY);
      fCtx.lineTo(eyeX + 60, corteExternoY);
    }
    fCtx.lineTo(eyeX + 60, eyeCenterY + 120);
    fCtx.lineTo(eyeX - 60, eyeCenterY + 120);
    fCtx.closePath();
    fCtx.clip();

    fCtx.beginPath();
    fCtx.ellipse(eyeX, eyeCenterY + 2, rx + 5, ry + 8, 0, 0, Math.PI * 2);
    const orbitGrad = fCtx.createRadialGradient(eyeX, eyeCenterY, rx * 0.8, eyeX, eyeCenterY + 2, rx + 6);
    orbitGrad.addColorStop(0, 'rgba(130, 40, 0, 0.48)');
    orbitGrad.addColorStop(1, 'rgba(130, 40, 0, 0)');
    fCtx.fillStyle = orbitGrad;
    fCtx.fill();

    if (aberturaOlho > 0.12) {
      fCtx.save();
      fCtx.beginPath();
      fCtx.ellipse(eyeX, eyeCenterY, rx + 1, (ry + 1) * aberturaOlho, 0, 0, Math.PI * 2);
      fCtx.clip();

      fCtx.beginPath();
      fCtx.ellipse(eyeX, eyeCenterY, rx, ry, 0, 0, Math.PI * 2);
      fCtx.fillStyle = '#241002';
      fCtx.fill();

      fCtx.beginPath();
      fCtx.ellipse(eyeX, eyeCenterY, rx - 1.5, ry - 3, 0, 0, Math.PI * 2);
      const irisGrad = fCtx.createRadialGradient(eyeX, eyeCenterY, 4, eyeX, eyeCenterY, ry - 3);
      irisGrad.addColorStop(0, '#1f0c01');
      irisGrad.addColorStop(0.45, '#4a2106');
      irisGrad.addColorStop(0.78, '#7a3e10');
      irisGrad.addColorStop(0.94, '#4a2106');
      irisGrad.addColorStop(1.0, '#1f0c01');
      fCtx.fillStyle = irisGrad;
      fCtx.fill();

      fCtx.save();
      fCtx.translate(eyeX, eyeCenterY);
      fCtx.strokeStyle = 'rgba(210, 130, 45, 0.25)';
      fCtx.lineWidth = 1;
      for (let a = 0; a < Math.PI * 2; a += 0.2) {
        fCtx.beginPath();
        fCtx.moveTo(Math.cos(a) * 5, Math.sin(a) * 10);
        fCtx.lineTo(Math.cos(a) * (rx * 0.82), Math.sin(a) * (ry * 0.82));
        fCtx.stroke();
      }
      fCtx.restore();

      fCtx.beginPath();
      fCtx.ellipse(eyeX, eyeCenterY, rx * 0.56, ry * 0.54, 0, 0, Math.PI * 2);
      fCtx.fillStyle = '#0d0400';
      fCtx.fill();

      fCtx.beginPath();
      fCtx.ellipse(eyeX - 5.5, eyeCenterY - 17, 5.5, 11, -0.15, 0, Math.PI * 2);
      fCtx.fillStyle = '#ffffff';
      fCtx.fill();

      fCtx.beginPath();
      fCtx.ellipse(eyeX + 6, eyeCenterY + 18, 2.8, 5.6, 0.15, 0, Math.PI * 2);
      fCtx.fillStyle = 'rgba(255, 230, 180, 0.45)';
      fCtx.fill();

      fCtx.restore();

      fCtx.beginPath();
      fCtx.ellipse(eyeX, eyeCenterY, rx, ry * aberturaOlho, 0, 0, Math.PI * 2);
      fCtx.lineWidth = 2.5;
      fCtx.strokeStyle = '#6e3700';
      fCtx.stroke();
    } else {
      fCtx.beginPath();
      fCtx.moveTo(eyeX - rx, eyeCenterY);
      fCtx.quadraticCurveTo(eyeX, eyeCenterY + 12, eyeX + rx, eyeCenterY);
      fCtx.lineWidth = 6;
      fCtx.lineCap = 'round';
      fCtx.strokeStyle = '#4a2106';
      fCtx.stroke();
    }

    fCtx.restore();
  });

  // 3. SOBRANCELHAS DE RAIVA (descem mais sobre os olhos nas fases brabo/vermelho)

  desenharSobrancelhasRaiva(fCtx, cx, eyeCenterY, eyeOffsetX, descidaSobrancelha);

  // 4. BOCA ARTICULADA
  renderizarVisemaBoca(fCtx, cx, h * 0.565, frameBocaVisivel || 'repouso', fase.nome);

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