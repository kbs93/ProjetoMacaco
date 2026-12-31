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
const TEMPO_ESPERA_REPOUSO = 400;

// Ciclo da festa: olhos abertos -> fecha em '^ ^', sopra a língua de sogra e solta confetes
const CICLO_FESTA = 4200;

function calcularEstadoFesta(tempoMs) {
  const t = tempoMs % CICLO_FESTA;

  // 0.0 -> 0.7s: olhos abertos, apito enrolado
  if (t < 700) return { aberturaOlho: 1.0, sopro: 0.0, confete: -1 };
  // 0.7s -> 1.1s: fecha olhos em '^ ^' e começa a soprar
// 0.7s -> 0.82s: fecha olhos rápido em '^ ^' e começa a soprar
  if (t < 820) {
    const p = (t - 700) / 120;
    return { aberturaOlho: 1.0 - p, sopro: p, confete: p * 0.2 };
  }
  // 1.1s -> 2.9s: segura olhos fechados, apito esticado e confetes voando
  if (t < 2900) {
    const pConfete = (t - 1100) / 1800;
    return { aberturaOlho: 0.0, sopro: 1.0, confete: 0.2 + pConfete * 0.8 };
  }
// 2.9s -> 3.05s: recolhe o apito e abre os olhos rápido
  if (t < 3050) {
    const p = (t - 2900) / 150;
    return { aberturaOlho: p, sopro: 1.0 - p, confete: -1 };
  }
  // 3.4s -> 4.2s: pausa com olhos abertos
  return { aberturaOlho: 1.0, sopro: 0.0, confete: -1 };
}

let matEmojiBody;
let matGlassesFrame, matLensLeft, matLensRight;
let partyHatGroup;
let apitoGroup3D, apitoCorpo3D, apitoPonta3D;
let confetes3D = [];
let boca3D;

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

// Reaproveita os olhos originais do razao.js (abertos) e fecha em arco feliz ('^ ^')
function desenharOlhosFesta(ctx, cx, eyeCenterY, eyeOffsetX, estado) {
  const rx = 28;
  const ry = 46;
  const aberturaOlho = estado.aberturaOlho;

  [cx - eyeOffsetX, cx + eyeOffsetX].forEach((eyeX) => {
    ctx.save();

    if (aberturaOlho > 0.14) {
      // Sombra suave da órbita ocular
      ctx.beginPath();
      ctx.ellipse(eyeX, eyeCenterY + 2, rx + 5, ry + 8, 0, 0, Math.PI * 2);
      const orbitGrad = ctx.createRadialGradient(eyeX, eyeCenterY, rx * 0.8, eyeX, eyeCenterY + 2, rx + 6);
      orbitGrad.addColorStop(0, '#8244007a');
      orbitGrad.addColorStop(1, '#82440000');
      ctx.fillStyle = orbitGrad;
      ctx.fill();

      // Recorte dinâmico da pálpebra
      ctx.save();
      ctx.beginPath();
      ctx.ellipse(eyeX, eyeCenterY, rx + 1, (ry + 1) * aberturaOlho, 0, 0, Math.PI * 2);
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
      ctx.strokeStyle = '#d2822d40';
      ctx.lineWidth = 1;
      for (let a = 0; a < Math.PI * 2; a += 0.2) {
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * 6, Math.sin(a) * 12);
        ctx.lineTo(Math.cos(a) * (rx * 0.82), Math.sin(a) * (ry * 0.82));
        ctx.stroke();
      }
      ctx.restore();

      // Pupila grande e profunda
      ctx.beginPath();
      ctx.ellipse(eyeX, eyeCenterY, rx * 0.58, ry * 0.56, 0, 0, Math.PI * 2);
      ctx.fillStyle = '#0d0400';
      ctx.fill();

      // Brilho principal FIXO
      ctx.beginPath();
      ctx.ellipse(eyeX - 6, eyeCenterY - 18, 6.8, 13.5, -0.15, 0, Math.PI * 2);
      ctx.fillStyle = '#ffffff';
      ctx.fill();

      // Brilho secundário FIXO
      ctx.beginPath();
      ctx.ellipse(eyeX + 7, eyeCenterY + 20, 3.4, 6.8, 0.15, 0, Math.PI * 2);
      ctx.fillStyle = '#ffffffd9';
      ctx.fill();

      ctx.restore();

      // Contorno sutil da pálpebra
      ctx.beginPath();
      ctx.ellipse(eyeX, eyeCenterY, rx, ry * aberturaOlho, 0, 0, Math.PI * 2);
      ctx.lineWidth = 2.5;
      ctx.strokeStyle = '#6e3700';
      ctx.stroke();
    } else {
      // Olho fechado feliz para cima ('^')
      ctx.beginPath();
      ctx.moveTo(eyeX - 30, eyeCenterY + 12);
      ctx.quadraticCurveTo(eyeX, eyeCenterY - 34, eyeX + 30, eyeCenterY + 12);
      ctx.lineWidth = 14;
      ctx.lineCap = 'round';
      ctx.strokeStyle = '#3b1c03';
      ctx.stroke();
    }

    ctx.restore();
  });
}

// Bochecha rosada discreta na esquerda durante o sopro
function desenharBochechaFesta(ctx, cx, cy, sopro) {
  if (sopro <= 0.05) return;
  ctx.save();
  ctx.globalAlpha = sopro * 0.55;
  const grad = ctx.createRadialGradient(cx - 102, cy + 8, 6, cx - 102, cy + 8, 44);
  grad.addColorStop(0, '#f43f5e');
  grad.addColorStop(1, '#f43f5e00');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(cx - 102, cy + 8, 44, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}




// Cria o biquinho '3' em 3D com relevo para o apito sair de dentro dele
function buildBoca3D() {
  const matBoca = new THREE.MeshStandardMaterial({
    color: 0x3b1c03,
    roughness: 0.45,
    metalness: 0.05
  });

  // Curva em formato de '3' com profundidade em Z (relevo)
const pontos = [
    new THREE.Vector3(-0.07,  0.095, 0.0),
    new THREE.Vector3( 0.05,  0.090, 0.015),
    new THREE.Vector3( 0.06,  0.030, 0.02),
    new THREE.Vector3( 0.01,  0.000, 0.015),
    new THREE.Vector3( 0.07, -0.035, 0.02),
    new THREE.Vector3( 0.06, -0.095, 0.015),
    new THREE.Vector3(-0.07, -0.100, 0.0)
  ];

  const curva = new THREE.CatmullRomCurve3(pontos);
  const geom = new THREE.TubeGeometry(curva, 48, 0.028, 14, false);

  boca3D = new THREE.Mesh(geom, matBoca);
  // Posicionada ligeiramente à frente do bocal roxo (z = 0.92)
  boca3D.position.set(0.0, -0.43, 0.92);
  boca3D.visible = false;
  monkeyRoot.add(boca3D);
}

// Cria a língua de sogra 3D saindo da boca para a direita
function buildApito3D() {

  apitoGroup3D = new THREE.Group();

  // Encaixa o bocal roxo exatamente dentro da abertura da boca '3'
// Bocal roxo visível, logo abaixo do relevo da boca '3' (boca3D está em z = 0.92)
  apitoGroup3D.position.set(0.05, -0.43, 0.90);
  apitoGroup3D.rotation.set(0.0, 0.0, 0.0);

  // Bocal roxo mais fino para caber dentro da abertura do '3'
  const bocalGeom = new THREE.CylinderGeometry(0.032, 0.032, 0.24, 16);
  bocalGeom.rotateZ(Math.PI / 2);
  const bocalMat = new THREE.MeshStandardMaterial({ color: 0x7e22ce, roughness: 0.35 });
  const bocal = new THREE.Mesh(bocalGeom, bocalMat);
  bocal.position.x = 0.12;
  apitoGroup3D.add(bocal);

  // Corpo azul acompanhando a espessura do bocal
  const corpoGeom = new THREE.CylinderGeometry(0.028, 0.032, 1.0, 16);
  corpoGeom.rotateZ(Math.PI / 2);
  corpoGeom.translate(0.5, 0, 0); // Pivô na ponta esquerda
  const corpoMat = new THREE.MeshStandardMaterial({
    color: 0x0ea5e9,
    roughness: 0.3,
    metalness: 0.1
  });
  apitoCorpo3D = new THREE.Mesh(corpoGeom, corpoMat);
  apitoCorpo3D.position.x = 0.22;
  apitoGroup3D.add(apitoCorpo3D);

  // Ponta enrolada (torus) quando recolhido
// Ponta em espiral 3D enrolada para cima igual à imagem de referência
  const pontosEspiral = [];
  const voltas = 2.15;
  const segmentos = 48;
  for (let i = 0; i <= segmentos; i++) {
    const t = i / segmentos;
    const angulo = -Math.PI / 2 + t * Math.PI * 2 * voltas;
    const raio = 0.19 * (1 - t * 0.72);
    pontosEspiral.push(new THREE.Vector3(
      Math.cos(angulo) * raio,
      Math.sin(angulo) * raio + 0.19,
      0
    ));
  }
  const curvaEspiral = new THREE.CatmullRomCurve3(pontosEspiral);
  const pontaGeom = new THREE.TubeGeometry(curvaEspiral, 48, 0.038, 12, false);
  apitoPonta3D = new THREE.Mesh(pontaGeom, corpoMat);
  apitoPonta3D.position.set(0.45, 0, 0);
  apitoGroup3D.add(apitoPonta3D);

  apitoGroup3D.visible = false;
  monkeyRoot.add(apitoGroup3D);
}

// Cria os confetes 3D caindo de cima para baixo (fora da pele do rosto)
function buildConfetes3D() {
  const cores = [0xec4899, 0x0ea5e9, 0x22c55e, 0xf43f5e, 0xfacc15, 0x2563eb];
  const geom = new THREE.BoxGeometry(0.11, 0.045, 0.014);

  for (let i = 0; i < 18; i++) {
    const mat = new THREE.MeshStandardMaterial({
      color: cores[i % cores.length],
      roughness: 0.4,
      transparent: true,
      opacity: 0.0
    });
    const mesh = new THREE.Mesh(geom, mat);
    mesh.visible = false;
    monkeyRoot.add(mesh);

    confetes3D.push({
      mesh,
      mat,
      xBase: -1.15 + Math.random() * 2.3,
      zBase: 0.65 + Math.random() * 0.75,
      atraso: Math.random() * 0.35,
      velocidade: 0.85 + Math.random() * 0.45,
      balanco: 0.08 + Math.random() * 0.14,
      rotX: Math.random() * Math.PI,
      rotY: Math.random() * Math.PI,
      rotZ: Math.random() * Math.PI
    });
  }
}

// Atualiza animação 3D do apito e queda dos confetes
function atualizarApitoEConfetes3D(estado, visivel) {
if (boca3D) boca3D.visible = visivel;

  if (apitoGroup3D && apitoCorpo3D && apitoPonta3D) {
    if (!visivel) {
      apitoGroup3D.visible = false;
    } else {
      apitoGroup3D.visible = true;
      const comp = 0.25 + estado.sopro * 0.85;
      apitoCorpo3D.scale.set(comp, 1, 1);

      const enrolado = Math.max(0, 1.0 - estado.sopro);
      apitoPonta3D.visible = enrolado > 0.08;
     apitoPonta3D.position.set(0.22 + comp - 0.03, 0, 0);
      const escPonta = 0.45 + enrolado * 0.75;
      apitoPonta3D.scale.set(escPonta, escPonta, escPonta);
    }
  }

  confetes3D.forEach((c) => {
    if (!visivel || estado.confete < 0) {
      c.mesh.visible = false;
      return;
    }

    const p = (estado.confete - c.atraso) * c.velocidade;
    if (p <= 0 || p >= 1.0) {
      c.mesh.visible = false;
      return;
    }

    c.mesh.visible = true;
    // Cai de cima (y = +1.75) até embaixo (y = -1.35) balançando suavemente
    c.mesh.position.set(
      c.xBase + Math.sin(p * Math.PI * 3 + c.rotZ) * c.balanco,
      1.75 - p * 3.1,
      c.zBase
    );
    c.mesh.rotation.set(
      c.rotX + p * 5.0,
      c.rotY + p * 4.0,
      c.rotZ + p * 3.2
    );

    let alpha = 1.0;
    if (p < 0.12) alpha = p / 0.12;
    else if (p > 0.75) alpha = 1.0 - ((p - 0.75) / 0.25);
    c.mat.opacity = Math.max(0, Math.min(1, alpha));
  });
}

// Renderiza o biquinho '3' no repouso e os visemas normais na fala
function renderizarVisemaBoca(ctx, cx, cy, tipo, soprando) {
  ctx.save();

if (tipo === 'repouso' && soprando) {
    // A boca '3' agora é desenhada em 3D com relevo (buildBoca3D)
    ctx.restore();
    return;

  } else if (tipo === 'repouso') {
    const wBoca = 48;
    const espessura = 46;
    const alturaPonta = -10;
    const curvaCentro = 46;

    ctx.beginPath();
    ctx.moveTo(cx - wBoca, cy + alturaPonta);
    ctx.quadraticCurveTo(cx, cy + curvaCentro, cx + wBoca, cy + alturaPonta);
    ctx.bezierCurveTo(
      cx + wBoca + 8, cy + alturaPonta + 2,
      cx + wBoca + 6, cy + alturaPonta + 12,
      cx + wBoca - 3, cy + alturaPonta + 15
    );
    ctx.quadraticCurveTo(cx, cy + curvaCentro + espessura, cx - wBoca + 3, cy + alturaPonta + 15);
    ctx.bezierCurveTo(
      cx - wBoca - 6, cy + alturaPonta + 12,
      cx - wBoca - 8, cy + alturaPonta + 2,
      cx - wBoca, cy + alturaPonta
    );
    ctx.closePath();

    ctx.fillStyle = '#3b1c03';
    ctx.fill();

  } else if (tipo === 'consoante') {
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
    // abertaMedia e abertaGrande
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

  frameBocaAtual = frameBocaVisivel;
  const estaFalando = emFalaRecente;
  const estado = calcularEstadoFesta(agora);
  const soprando = !estaFalando && estado.aberturaOlho <= 0.25;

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
  const eyeCenterY = h * 0.445;
  const bocaY = h * 0.61;

  // 2. Bochecha rosada suave no sopro
  if (!estaFalando) {
    desenharBochechaFesta(fCtx, cx, bocaY - 26, estado.sopro);
  }

  // 3. Olhos originais fechando em '^ ^'
  desenharOlhosFesta(fCtx, cx, eyeCenterY, eyeOffsetX, estado);

  // 4. Boca articulada
  renderizarVisemaBoca(fCtx, cx, bocaY, frameBocaVisivel, soprando);

  // 5. Apito de festa e confetes apenas no repouso
// 5. Apito de festa 3D e confetes 3D caindo de cima para baixo
  atualizarApitoEConfetes3D(estado, !estaFalando && soprando);
  if (faceTexture) {
    faceTexture.needsUpdate = true;
  }
}

// Cria o chapéu de festa 3D listrado com pompom
function buildPartyHat3D() {
  partyHatGroup = new THREE.Group();

  const hatCanvas = document.createElement('canvas');
  hatCanvas.width = 256;
  hatCanvas.height = 256;
  const hCtx = hatCanvas.getContext('2d');
  hCtx.fillStyle = '#fb7185';
  hCtx.fillRect(0, 0, 256, 256);
  hCtx.fillStyle = '#e11d48';
  for (let y = 0; y < 256; y += 52) {
    hCtx.fillRect(0, y, 256, 24);
  }

  const hatTexture = new THREE.CanvasTexture(hatCanvas);
  const coneGeom = new THREE.ConeGeometry(0.46, 0.92, 32);
  const coneMat = new THREE.MeshStandardMaterial({
    map: hatTexture,
    roughness: 0.6,
    metalness: 0.05
  });
  const cone = new THREE.Mesh(coneGeom, coneMat);
  cone.castShadow = true;
  partyHatGroup.add(cone);

  const pomGeom = new THREE.SphereGeometry(0.11, 20, 20);
  const pomMat = new THREE.MeshStandardMaterial({
    color: 0xb91c1c,
    roughness: 0.8
  });
  const pom = new THREE.Mesh(pomGeom, pomMat);
  pom.position.y = 0.48;
  partyHatGroup.add(pom);

  partyHatGroup.scale.set(1.35, 1.35, 1.35); // Aumente ou diminua aqui (1.0 = tamanho atual)
  partyHatGroup.position.set(0.60, 1.12, 0.14); // Subi um pouco o Y e X para encaixar melhor
  partyHatGroup.rotation.z = -0.46;
  partyHatGroup.rotation.x = 0.12;
  monkeyRoot.add(partyHatGroup);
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

buildPartyHat3D();
  buildBoca3D();
  buildApito3D();
  buildConfetes3D();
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