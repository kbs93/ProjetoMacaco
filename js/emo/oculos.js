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
let sorrisoAbertoAtual = false;

// Controle do sorriso automático no repouso (abre e volta a fechar)
let proximoSorriso = performance.now() + 3000;
let inicioSorriso = 0;
let sorrindoAuto = false;
const DURACAO_SORRISO = 2200; // Tempo que o sorriso fica aberto (2,2 segundos)

// Controle interno da piscada automática
let proximaPiscada = performance.now() + 2500;
let inicioPiscada = 0;
let piscando = false;
const DURACAO_PISCADA = 150;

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

// Desenha os óculos pretos de armação grossa (estilo nerd/sorriso da referência)
function desenharOculos(ctx, cx, eyeCenterY, eyeOffsetX) {
  ctx.save();

  const lensW = 92;
  const lensH = 98;
  const r = 24;
  const yTop = eyeCenterY - lensH * 0.54;
  const corArmacao = '#2b1a0c';

  // Hastes laterais indo para as extremidades do rosto
  ctx.strokeStyle = corArmacao;
  ctx.lineWidth = 14;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(cx - eyeOffsetX - lensW * 0.5, yTop + 14);
  ctx.lineTo(cx - eyeOffsetX - lensW * 0.5 - 56, yTop + 4);
  ctx.moveTo(cx + eyeOffsetX + lensW * 0.5, yTop + 14);
  ctx.lineTo(cx + eyeOffsetX + lensW * 0.5 + 56, yTop + 4);
  ctx.stroke();

  // Ponte central grossa entre as lentes
  ctx.lineWidth = 16;
  ctx.beginPath();
  ctx.moveTo(cx - eyeOffsetX + lensW * 0.45, yTop + 12);
  ctx.quadraticCurveTo(cx, yTop + 4, cx + eyeOffsetX - lensW * 0.45, yTop + 12);
  ctx.stroke();

  // Aros esquerdo e direito
  [cx - eyeOffsetX, cx + eyeOffsetX].forEach((eyeX) => {
    const xLeft = eyeX - lensW * 0.5;

    // Armação escura
    ctx.beginPath();
    ctx.roundRect(xLeft, yTop, lensW, lensH, r);
    ctx.lineWidth = 13;
    ctx.strokeStyle = corArmacao;
    ctx.stroke();

    // Reflexo sutil no canto da lente
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(xLeft + 7, yTop + 7, lensW - 14, lensH - 14, r - 6);
    ctx.clip();
    ctx.globalAlpha = 0.14;
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(xLeft, yTop + lensH * 0.65);
    ctx.lineTo(xLeft + lensW * 0.65, yTop);
    ctx.lineTo(xLeft + lensW * 0.85, yTop);
    ctx.lineTo(xLeft, yTop + lensH * 0.85);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  });

  ctx.restore();
}

// Renderiza cada formato de boca correspondente aos 7 fonemas do audioManager
function renderizarVisemaBoca(ctx, cx, cy, tipo, sorrindo) {
  ctx.save();

  if (tipo === 'repouso' && !sorrindo) {
    // Boca fechada em sorriso de meia-lua (igual à imagem de exemplo)
    const wBoca = 58;
    const espessura = 32;
    const yTopo = cy + 6;
    const curvaBaixo = cy + 44;

    ctx.beginPath();
    ctx.moveTo(cx - wBoca, yTopo);
    ctx.quadraticCurveTo(cx, yTopo + 12, cx + wBoca, yTopo);
    ctx.bezierCurveTo(
      cx + wBoca + 8, yTopo + 2,
      cx + wBoca + 6, yTopo + 14,
      cx + wBoca - 4, yTopo + 18
    );
    ctx.quadraticCurveTo(cx, curvaBaixo + espessura * 0.35, cx - wBoca + 4, yTopo + 18);
    ctx.bezierCurveTo(
      cx - wBoca - 6, yTopo + 14,
      cx - wBoca - 8, yTopo + 2,
      cx - wBoca, yTopo
    );
    ctx.closePath();

    ctx.fillStyle = '#2b1604';
    ctx.fill();

} else if (tipo === 'repouso' && sorrindo) {
    // Sorriso bem mais aberto para baixo
    const wBoca = 88;
    const hBoca = 112;
    const yTopo = cy - 10;

    ctx.beginPath();
    ctx.moveTo(cx - wBoca, yTopo);
    ctx.quadraticCurveTo(cx, yTopo + 14, cx + wBoca, yTopo);
    ctx.bezierCurveTo(
      cx + wBoca * 0.94, yTopo + hBoca * 1.18,
      cx - wBoca * 0.94, yTopo + hBoca * 1.18,
      cx - wBoca, yTopo
    );
    ctx.closePath();

    ctx.fillStyle = '#3b1904';
    ctx.fill();

    ctx.save();
    ctx.clip();

    // Fileira de dentes superiores brancos
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(cx - wBoca - 4, yTopo - 4);
    ctx.quadraticCurveTo(cx, yTopo + 12, cx + wBoca + 4, yTopo - 4);
    ctx.lineTo(cx + wBoca + 4, yTopo + 22);
    ctx.quadraticCurveTo(cx, yTopo + 30, cx - wBoca - 4, yTopo + 22);
    ctx.closePath();
    ctx.fill();

    // Língua rosada na base
    ctx.fillStyle = '#eb6b6b';
    ctx.beginPath();
    ctx.ellipse(cx, yTopo + hBoca * 0.92, wBoca * 0.56, hBoca * 0.42, 0, Math.PI, 0, false);
    ctx.fill();

    ctx.restore();

    // Contorno suave do sorriso
    ctx.beginPath();
    ctx.moveTo(cx - wBoca, yTopo);
    ctx.quadraticCurveTo(cx, yTopo + 14, cx + wBoca, yTopo);
    ctx.bezierCurveTo(
      cx + wBoca * 0.94, yTopo + hBoca * 1.18,
      cx - wBoca * 0.94, yTopo + hBoca * 1.18,
      cx - wBoca, yTopo
    );
    ctx.closePath();
    ctx.lineWidth = 4;
    ctx.strokeStyle = '#7a3b0a';
    ctx.stroke();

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

    ctx.save();
    ctx.globalAlpha = 0.32;
    ctx.beginPath();
    ctx.moveTo(cx - wBoca * 0.55, cy + 13);
    ctx.quadraticCurveTo(cx, cy + 21, cx + wBoca * 0.55, cy + 13);
    ctx.lineWidth = 5;
    ctx.strokeStyle = '#8c4800';
    ctx.stroke();
    ctx.restore();

  } else if (tipo === 'bicoOU') {
    const rx = 30;
    const ry = 42;
    const yCentro = cy + 14;

    ctx.save();
    ctx.globalAlpha = 0.35;
    ctx.beginPath();
    ctx.ellipse(cx, yCentro, rx + 7, ry + 7, 0, 0, Math.PI * 2);
    ctx.fillStyle = '#a65c00';
    ctx.fill();
    ctx.restore();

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

    ctx.save();
    ctx.globalAlpha = 0.45;
    ctx.lineWidth = 2;
    ctx.strokeStyle = '#94a3b8';
    [-34, -17, 0, 17, 34].forEach((offset) => {
      ctx.beginPath();
      ctx.moveTo(cx + offset, cy - 6);
      ctx.lineTo(cx + offset, cy + hBoca + 6);
      ctx.stroke();
    });
    ctx.restore();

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

export function desenharBoca(nomeFrame) {
  if (!fCtx) return;

  const agora = performance.now();

  if (nomeFrame !== frameBocaVisivel) {
    if (nomeFrame === 'repouso' || frameBocaVisivel === '' || (agora - ultimaMudancaBoca >= TEMPO_MINIMO_VISEMA)) {
      frameBocaVisivel = nomeFrame;
      ultimaMudancaBoca = agora;
    }
  }

// Controle do ciclo de sorriso no repouso
  if (frameBocaVisivel === 'repouso') {
    if (!sorrindoAuto && agora >= proximoSorriso) {
      sorrindoAuto = true;
      inicioSorriso = agora;
    } else if (sorrindoAuto && (agora - inicioSorriso >= DURACAO_SORRISO)) {
      sorrindoAuto = false;
      proximoSorriso = agora + 3500 + Math.random() * 2500;
    }
  } else {
    sorrindoAuto = false;
  }

  const aberturaOlho = calcularAberturaOlho();
  const olhoMudou = Math.abs(aberturaOlho - aberturaOlhoAtual) > 0.01;
  const bocaMudou = frameBocaVisivel !== frameBocaAtual;
  const sorrisoMudou = sorrindoAuto !== sorrisoAbertoAtual;

  if (!bocaMudou && !olhoMudou && !sorrisoMudou && frameBocaAtual !== '') return;

  frameBocaAtual = frameBocaVisivel;
  aberturaOlhoAtual = aberturaOlho;
  sorrisoAbertoAtual = sorrindoAuto;

  const w = 1024;
  const h = 1024;
  fCtx.clearRect(0, 0, w, h);

  // 1. Base amarela uniforme e aveludada
  const bgGrad = fCtx.createRadialGradient(w * 0.5, h * 0.45, 60, w * 0.5, h * 0.5, 470);
  bgGrad.addColorStop(0, '#ffe135');
  bgGrad.addColorStop(0.65, '#f9c211');
  bgGrad.addColorStop(1, '#df8f00');
  fCtx.fillStyle = bgGrad;
  fCtx.fillRect(0, 0, w, h);

  const cx = w * 0.5;
  const eyeOffsetX = 62;
  const eyeCenterY = h * 0.44;
  const rx = 26;
  const ry = 46;

  // 2. OLHOS COM ANIMAÇÃO DE PISCADA NATURAL (reaproveitado do sorriso.js)
  [cx - eyeOffsetX, cx + eyeOffsetX].forEach((eyeX) => {
    fCtx.save();

    fCtx.save();
    fCtx.globalAlpha = 0.42;
    fCtx.beginPath();
    fCtx.ellipse(eyeX, eyeCenterY + 2, rx + 5, ry + 8, 0, 0, Math.PI * 2);
    const orbitGrad = fCtx.createRadialGradient(eyeX, eyeCenterY, rx * 0.8, eyeX, eyeCenterY + 2, rx + 6);
    orbitGrad.addColorStop(0, '#824400');
    orbitGrad.addColorStop(1, '#f9c211');
    fCtx.fillStyle = orbitGrad;
    fCtx.fill();
    fCtx.restore();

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
      fCtx.globalAlpha = 0.25;
      fCtx.strokeStyle = '#d2822d';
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
      fCtx.ellipse(eyeX - 5.5, eyeCenterY - 14, 5.5, 10, -0.15, 0, Math.PI * 2);
      fCtx.fillStyle = '#ffffff';
      fCtx.fill();

      fCtx.save();
      fCtx.globalAlpha = 0.55;
      fCtx.beginPath();
      fCtx.ellipse(eyeX + 6, eyeCenterY + 15, 2.8, 5.2, 0.15, 0, Math.PI * 2);
      fCtx.fillStyle = '#ffe6b4';
      fCtx.fill();
      fCtx.restore();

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

// 4. BOCA ARTICULADA (alterna entre boca fechada e sorriso aberto no repouso)
  renderizarVisemaBoca(fCtx, cx, h * 0.610, frameBocaVisivel, sorrindoAuto);

  if (faceTexture) {
    faceTexture.needsUpdate = true;
  }
}



function buildOptionalGlasses() {
  glassesGroup = new THREE.Group();
  glassesGroup.visible = true; // Sempre visível neste emoji

  // Material da armação 3D escura (acetato) cor do oculos 
  matGlassesFrame = new THREE.MeshStandardMaterial({
    color: 0x24140a,
    roughness: 0.28,
    metalness: 0.12
  });

  // Lentes de vidro transparente com leve reflexo
  matLensLeft = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 0.16,
    roughness: 0.08,
    metalness: 0.0,
    clearcoat: 1.0,
    clearcoatRoughness: 0.06,
    depthWrite: false
  });

  matLensRight = matLensLeft.clone();
// ajustando as posições e dimensões para encaixar corretamente no rosto do emoji oculos

  const lensH = 0.46;
  const radius = 0.12;
  const depth = 0.06;
  const posY = 0.24;
  const posZ = 1.06;
const lensW = 0.70;      // Largura de cada lente (diminua para deixar mais estreita)
  const thickness = 0.040; // Grossura da borda da armação (diminua para afinar o aro)
  const offsetX = 0.50;    // Distância entre os dois aros (diminua para aproximar do nariz)

  // Cria o formato arredondado da armação com furo no meio para a lente
  function createRoundedRectShape(w, h, r) {
    const s = new THREE.Shape();
    const x = -w / 2;
    const y = -h / 2;
    s.moveTo(x + r, y);
    s.lineTo(x + w - r, y);
    s.quadraticCurveTo(x + w, y, x + w, y + r);
    s.lineTo(x + w, y + h - r);
    s.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    s.lineTo(x + r, y + h);
    s.quadraticCurveTo(x, y + h, x, y + h - r);
    s.lineTo(x, y + r);
    s.quadraticCurveTo(x, y, x + r, y);
    return s;
  }

  function createLensBox(mat, posX, rotY) {
    const group = new THREE.Group();
    group.position.set(posX, posY, posZ);
    group.rotation.y = rotY; // Acompanha suavemente a curva do rosto

    // Aro 3D extrudado com bordas arredondadas
    const outerShape = createRoundedRectShape(lensW + thickness * 2, lensH + thickness * 2, radius + 0.05);
    const holePath = createRoundedRectShape(lensW, lensH, radius);
    outerShape.holes.push(holePath);

    const frameGeom = new THREE.ExtrudeGeometry(outerShape, {
      depth: depth,
      bevelEnabled: true,
      bevelThickness: 0.02,
      bevelSize: 0.015,
      bevelSegments: 3
    });
    frameGeom.center();

    const frameMesh = new THREE.Mesh(frameGeom, matGlassesFrame);
    frameMesh.castShadow = true;
    group.add(frameMesh);

    // Lente transparente encaixada dentro do aro
    const lensShape = createRoundedRectShape(lensW, lensH, radius);
    const lensGeom = new THREE.ShapeGeometry(lensShape);
    const lensMesh = new THREE.Mesh(lensGeom, mat);
    lensMesh.position.z = 0;
    group.add(lensMesh);

    return group;
  }

  // Aro esquerdo e direito levemente angulados para acompanhar a esfera
  glassesGroup.add(
    createLensBox(matLensLeft, -offsetX, -0.14),
    createLensBox(matLensRight, offsetX, 0.14)
  );

  // Ponte central 3D entre os aros
  const bridge = new THREE.Mesh(
    new THREE.BoxGeometry(0.28, 0.11, depth + 0.01),
    matGlassesFrame
  );
  bridge.position.set(0, posY + 0.08, posZ + 0.04);
  bridge.castShadow = true;
  glassesGroup.add(bridge);

  // Hastes laterais 3D indo para trás da cabeça
  [-1, 1].forEach((dir) => {
    const temple = new THREE.Mesh(
      new THREE.BoxGeometry(0.08, 0.10, 0.95),
      matGlassesFrame
    );
    temple.position.set(dir * (offsetX + lensW * 0.62), posY + 0.10, posZ - 0.50);
    temple.rotation.y = dir * -0.16;
    temple.castShadow = true;
    glassesGroup.add(temple);
  });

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