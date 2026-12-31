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

let matEmojiBody;
let emojiMeshInteira, emojiMeshCortada;
let explosionGroup;
let smokeParticles = [];
let smokeTexture;
const QTD_PARTICULAS_EXPLOSAO = 42;
let matGlassesFrame, matLensLeft, matLensRight;

const CICLO_TOTAL = 4200; // 6.2s por ciclo completo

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

// Calcula a fase atual da animação (0 a 1 dentro de 6.2s)
function obterFase(agora) {
  const t = (agora % CICLO_TOTAL) / 1000; // em segundos
  if (t < 1.6) return { nome: 'neutra', p: t / 1.6 };
  if (t < 2.6) return { nome: 'pressao', p: (t - 1.6) / 1.0 };
  if (t < 3.4) return { nome: 'explosao', p: (t - 2.6) / 0.8 };
  return { nome: 'dissipa', p: (t - 3.4) / 0.8 };
}

// Renderiza cada formato de boca correspondente aos 7 fonemas do audioManager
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

// Boca da fase 2 (dentes trincados com grade cinza)
function desenharBocaTrincada(ctx, cx, cy) {
  const w = 132;
  const h = 76;
  const y = cy - 10;

  ctx.save();
  ctx.beginPath();
  ctx.roundRect(cx - w / 2, y, w, h, 30);
  ctx.fillStyle = '#ffffff';
  ctx.fill();
  ctx.lineWidth = 6;
  ctx.strokeStyle = '#d96b00';
  ctx.stroke();

  ctx.clip();
  ctx.strokeStyle = '#a3a8ae';
  ctx.lineWidth = 8;

  ctx.beginPath();
  ctx.moveTo(cx - w / 2, y + h / 2);
  ctx.lineTo(cx + w / 2, y + h / 2);
  ctx.stroke();

  for (let i = -2; i <= 2; i++) {
    const x = cx + i * 24;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x, y + h);
    ctx.stroke();
  }
  ctx.restore();
}

// Atualiza a geometria 3D (esfera inteira vs meia-esfera + nuvem/raios/confetes)
function atualizarEfeitos3D(fase) {
  if (!emojiMeshInteira || !emojiMeshCortada || !explosionGroup) return;

  if (fase.nome === 'neutra') {
    emojiMeshInteira.visible = true;
    emojiMeshCortada.visible = false;
    explosionGroup.visible = false;
    emojiMeshInteira.scale.set(1, 1, 1);

  } else if (fase.nome === 'pressao') {
    emojiMeshInteira.visible = true;
    emojiMeshCortada.visible = false;
    explosionGroup.visible = false;
    const vib = Math.sin(fase.p * Math.PI * 12) * 0.02;
    const achataY = 1.0 - fase.p * 0.48 + vib;
    const esticaX = 1.0 + fase.p * 0.16 - vib;
    emojiMeshInteira.scale.set(esticaX, achataY, 1.0);


} else if (fase.nome === 'explosao') {
    emojiMeshInteira.visible = false;
    emojiMeshCortada.visible = true;
    explosionGroup.visible = true;

    // Progresso contínuo da erupção (0 -> 0.5 na explosão)
    atualizarFumacaCabeca(fase.p * 0.5);

  } else {
    emojiMeshInteira.visible = false;
    emojiMeshCortada.visible = true;
    explosionGroup.visible = true;

    // Continua subindo e abrindo no topo (0.5 -> 1.0 na dissipação)
    atualizarFumacaCabeca(0.5 + fase.p * 0.5);
  }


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

  const aberturaOlho = calcularAberturaOlho();
  aberturaOlhoAtual = aberturaOlho;

  atualizarEfeitos3D(fase);

  const w = 1024;
  const h = 1024;
  fCtx.clearRect(0, 0, w, h);

  // 1. Base amarela
  const bgGrad = fCtx.createRadialGradient(w * 0.5, h * 0.45, 60, w * 0.5, h * 0.5, 470);
  bgGrad.addColorStop(0, '#f9c211');
  bgGrad.addColorStop(0.65, '#f9c211');
  bgGrad.addColorStop(1, '#df8f00');
  fCtx.fillStyle = bgGrad;
  fCtx.fillRect(0, 0, w, h);

  const cx = w * 0.5;
  const eyeOffsetX = 62;

  if (fase.nome === 'neutra') {
    // Olhos originais do sorriso.js (com íris, fibras radiais, brilho e piscada)
    const eyeCenterY = h * 0.435;
    const rx = 26;
    const ry = 54;

    [cx - 56, cx + 56].forEach((eyeX) => {
      fCtx.save();

      fCtx.beginPath();
      fCtx.ellipse(eyeX, eyeCenterY + 2, rx + 5, ry + 8, 0, 0, Math.PI * 2);
      const orbitGrad = fCtx.createRadialGradient(eyeX, eyeCenterY, rx * 0.8, eyeX, eyeCenterY + 2, rx + 6);
      orbitGrad.addColorStop(0, 'rgba(130, 68, 0, 0.48)');
      orbitGrad.addColorStop(1, 'rgba(130, 68, 0, 0)');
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


    // boca mais pra baixo, para não encostar na base da nuvem de fumaça
    renderizarVisemaBoca(fCtx, cx, h * 0.610, frameBocaVisivel || 'repouso');

  } else if (fase.nome === 'pressao') {
    // Olhos apertados em "> <"
    const eyeY = h * 0.41;
    fCtx.strokeStyle = '#3b1c03';
    fCtx.lineWidth = 14;
    fCtx.lineCap = 'round';
    fCtx.lineJoin = 'round';

    fCtx.beginPath();
    fCtx.moveTo(cx - eyeOffsetX - 24, eyeY - 18);
    fCtx.lineTo(cx - eyeOffsetX + 18, eyeY);
    fCtx.lineTo(cx - eyeOffsetX - 24, eyeY + 18);
    fCtx.stroke();

    fCtx.beginPath();
    fCtx.moveTo(cx + eyeOffsetX + 24, eyeY - 18);
    fCtx.lineTo(cx + eyeOffsetX - 18, eyeY);
    fCtx.lineTo(cx + eyeOffsetX + 24, eyeY + 18);
    fCtx.stroke();

    desenharBocaTrincada(fCtx, cx, h * 0.55);

  } else {
    // Explosão e dissipação: olhos brancos bem arregalados + boca "O"

    const eyeY = h * 0.14;
    [cx - 68, cx + 68].forEach((ex) => {
      fCtx.beginPath();
      fCtx.ellipse(ex, eyeY, 46, 110, 0, 0, Math.PI * 2);
      fCtx.fillStyle = '#ffffff';
      fCtx.fill();

      fCtx.beginPath();
      fCtx.ellipse(ex, eyeY + 8, 20, 48, 0, 0, Math.PI * 2);
      fCtx.fillStyle = '#3b1c03';
      fCtx.fill();
    });

    if (frameBocaVisivel && frameBocaVisivel !== 'repouso') {
      renderizarVisemaBoca(fCtx, cx, h * 0.40, frameBocaVisivel);
    } else {
      fCtx.beginPath();
      fCtx.ellipse(cx, h * 0.44, 40, 82, 0, 0, Math.PI * 2);
      fCtx.fillStyle = '#3b1c03';
      fCtx.fill();
    }
  }

  if (faceTexture) {
    faceTexture.needsUpdate = true;
  }
}


// Constrói a nuvem de cogumelo azul, os raios laranja, confetes e bolhas de fumaça
// Cria apenas o grupo da erupção de fumaça (sem raios e sem confetes)
function buildExplosionEffects3D() {
  explosionGroup = new THREE.Group();
  explosionGroup.visible = false;
  criarFumacaCabeca();
  monkeyRoot.add(explosionGroup);
}

// Textura radial macia de vapor branco (mesma do zangado.js)
function criarTexturaVaporExplosao() {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');

  const grad = ctx.createRadialGradient(128, 128, 10, 128, 128, 120);
  grad.addColorStop(0.0, '#ffffff');
  grad.addColorStop(0.35, '#ffffff');
  grad.addColorStop(0.7, '#ffffff88');
  grad.addColorStop(1.0, '#ffffff00');

  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);

  const tex = new THREE.CanvasTexture(canvas);
  tex.anisotropy = 4;
  return tex;
}

// Cria as partículas de fumaça que saem do topo da cabeça
function criarFumacaCabeca() {
  smokeTexture = criarTexturaVaporExplosao();
  smokeParticles = [];

  for (let i = 0; i < QTD_PARTICULAS_EXPLOSAO; i++) {
    const mat = new THREE.SpriteMaterial({
      map: smokeTexture,
      color: 0xffffff,
      transparent: true,
      opacity: 0.0,
      depthWrite: false,
      depthTest: true,
      toneMapped: false
    });
    const sprite = new THREE.Sprite(mat);
    sprite.visible = false;
    explosionGroup.add(sprite);




// Distribui as partículas de forma contínua da esquerda até a direita, passando pelo centro (0)
    const lado = ((i % 7) - 3) / 3; // valores entre -1, -0.66, -0.33, 0, +0.33, +0.66, +1



    smokeParticles.push({
      sprite,
      lado,
      desvioZ: ((i % 3) - 1) * 0.12,
      velocidadeY: 1.05 + (i % 4) * 0.18,
      atraso: (i / QTD_PARTICULAS_EXPLOSAO) * 0.45,
      giroBase: (i * 0.9) % (Math.PI * 2)
    });
  }
}

function esconderFumacaCabeca() {
  smokeParticles.forEach((p) => {
    p.sprite.visible = false;
  });
}

// Erupção de vulcão: base larga cobrindo a cabeça e abrindo mais no topo
function atualizarFumacaCabeca(progressoGeral) {
  smokeParticles.forEach((p) => {
    const vida = (progressoGeral - p.atraso) / 0.55;

    if (vida <= 0.0 || vida >= 1.0) {
      p.sprite.visible = false;
      return;
    }

    p.sprite.visible = true;

    const subida = 1 - Math.pow(1 - vida, 2.2);
    // Base já nasce mais larga (0.35) e abre ainda mais no topo
    // Base já nasce preenchida e sobe unida, sem abrir um buraco no meio
    const aberturaTopo = 0.40 + Math.pow(vida, 1.35) * 0.55;

    const posX = p.lado * aberturaTopo * 0.95;
    const posY = 0.02 + subida * p.velocidadeY * 1.45;
    const posZ = p.desvioZ * aberturaTopo;

    // Nuvens maiores já na base (0.45)
    const escala = 0.45 + subida * 1.05;
    p.sprite.position.set(posX, posY, posZ);
    p.sprite.scale.set(escala, escala, 1);
    p.sprite.material.rotation = p.giroBase + vida * 1.5;

    const fadeIn = Math.min(vida * 6.0, 1.0);
    const fadeOut = Math.pow(1.0 - vida, 1.4);
    p.sprite.material.opacity = fadeIn * fadeOut * 0.95;
  });
}


function buildOptionalGlasses() {
  glassesGroup = new THREE.Group();
  glassesGroup.visible = glassesOn;

  matGlassesFrame = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.25, metalness: 0.1 });
  matLensLeft = new THREE.MeshPhysicalMaterial({ color: 0x090d16, roughness: 0.1, clearcoat: 0.9 });
  matLensRight = matLensLeft.clone();

  const lensW = 0.54, lensH = 0.38, border = 0.08, depth = 0.07;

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
    metalness: 0.0,
    side: THREE.DoubleSide
  });

  const sphereGeomInteira = new THREE.SphereGeometry(1.08, 64, 64);
  sphereGeomInteira.rotateY(-Math.PI / 2);
  sphereGeomInteira.scale(1.0, 1.0, 0.92);

  emojiMeshInteira = new THREE.Mesh(sphereGeomInteira, matEmojiBody);
  emojiMeshInteira.castShadow = true;
  emojiMeshInteira.receiveShadow = true;
  monkeyRoot.add(emojiMeshInteira);

  const sphereGeomCortada = new THREE.SphereGeometry(1.08, 64, 32, 0, Math.PI * 2, Math.PI * 0.48, Math.PI * 0.52);
  sphereGeomCortada.rotateY(-Math.PI / 2);
  sphereGeomCortada.scale(1.0, 1.0, 0.92);

  emojiMeshCortada = new THREE.Mesh(sphereGeomCortada, matEmojiBody);
  emojiMeshCortada.castShadow = true;
  emojiMeshCortada.receiveShadow = true;
  emojiMeshCortada.visible = false;
  monkeyRoot.add(emojiMeshCortada);

  buildExplosionEffects3D();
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