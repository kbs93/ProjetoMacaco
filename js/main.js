import { 
  initScene, scene, camera, renderer, controls, 
  monkeyRoot, muzzleMesh, isTracking, setTracking, 
  glassesOn, setGlassesOn, mouseTarget, monkeyBasePos, 
  desenharBoca, atualizarCoresDoCSS, onWindowResize 
} from './emo/alegre.js';

import { 
  audioElement, audioCtx, analyserNode, formatarSegundos, 
  aplicarTaxaAudio, alternarVelocidadeAudio, setIndiceVozAtual, 
  analisarAudioEspectro, initAudioPipeline, masterVoiceGain 
} from './audioManager.js'; 

import { 
  speechBubble, speechText, captionScriptInput, captionCurrentLiveInput, 
  listaFrases, indiceFraseAtual, autoFitTextoNoBalao, 
  renderizarFraseComPalavras, atualizarListaFrases, exibirFraseAtual, 
  avancarPalavraComSincronia, voltarPalavraComSincronia, 
  reproduzirDestaquePeloTempo, resetarDestaqueVisual, 
  resetAcumuladoresAudio, voltarAoInicioRoteiro
} from './subtitleManager.js';
import { 
  isRecording, mediaRecorder, recordCanvas, recordCtx, 
  renderizarBalaoNoGravador, toggleRecording 
} from './gravacao.js';

const clock = new THREE.Clock();
const tempoBaseBoca = 0.05;
let ultimaTrocaBocaTempo = 0;

let isDraggingMonkey = false;
let prevMouseMonkey = { x: 0, y: 0 };

const playerProgress = document.getElementById('player-progress');
const playerTimeCurrent = document.getElementById('player-time-current');
const playerTimeTotal = document.getElementById('player-time-total');
const playerMasterPlayBtn = document.getElementById('player-master-play-btn');
const playerStopBtn = document.getElementById('player-stop-btn');
const playerRwBtn = document.getElementById('player-rw-btn');
const playerFfBtn = document.getElementById('player-ff-btn');
const playerSpeedBadge = document.getElementById('player-speed-badge');
const playerVolume = document.getElementById('player-volume');

function atualizarEstadoPlayBtn(tocando) {
  playerMasterPlayBtn.textContent = tocando ? '❚❚' : '▶';
}

function togglePlayPauseGlobal() {
  initAudioPipeline();

  if (audioElement.src === "" && !audioElement.currentSrc) {
    document.getElementById('audio-input').click();
    return;
  }

  if (audioElement.paused) {
    if (audioCtx && audioCtx.state === 'suspended') {
      audioCtx.resume();
    }
    aplicarTaxaAudio();

 audioElement.play().then(() => {
      atualizarEstadoPlayBtn(true);
    }).catch(err => {
      console.error("Erro ao tocar áudio:", err);
    });
  } else {
    audioElement.pause();
    atualizarEstadoPlayBtn(false);
  }
}

function tornarElementoArrastavel(elemento) {
  if (!elemento) return;
  let posInicialX = 0, posInicialY = 0, mouseX = 0, mouseY = 0;

  elemento.style.cursor = 'grab';
const iniciarArrasto = (e) => {
    // Nunca permite arrastar o painel no modo mobile
    if (window.innerWidth <= 768) return;

    // Ignora cliques em botões, inputs ou ícones dentro de botões (ex: ícone X)
    if (e.target.closest('INPUT, BUTTON, SELECT, TEXTAREA, LABEL, A')) return;

    e.preventDefault();

    e.preventDefault();
    mouseX = e.clientX || (e.touches && e.touches[0].clientX);
    mouseY = e.clientY || (e.touches && e.touches[0].clientY);

    const rect = elemento.getBoundingClientRect();
    posInicialX = rect.left;
    posInicialY = rect.top;

    elemento.style.bottom = 'auto';
    elemento.style.right = 'auto';
    elemento.style.left = `${posInicialX}px`;
    elemento.style.top = `${posInicialY}px`;
    elemento.style.cursor = 'grabbing';

    window.addEventListener('mousemove', moverElemento);
    window.addEventListener('mouseup', pararArrasto);
    window.addEventListener('touchmove', moverElemento, { passive: false });
    window.addEventListener('touchend', pararArrasto);
  };

  const moverElemento = (e) => {
    const clientX = e.clientX || (e.touches && e.touches[0].clientX);
    const clientY = e.clientY || (e.touches && e.touches[0].clientY);
    const deltaX = clientX - mouseX;
    const deltaY = clientY - mouseY;

    elemento.style.left = `${posInicialX + deltaX}px`;
    elemento.style.top = `${posInicialY + deltaY}px`;
  };

  const pararArrasto = () => {
    elemento.style.cursor = 'grab';
    window.removeEventListener('mousemove', moverElemento);
    window.removeEventListener('mouseup', pararArrasto);
    window.removeEventListener('touchmove', moverElemento);
    window.removeEventListener('touchend', pararArrasto);
  };

  elemento.addEventListener('mousedown', iniciarArrasto);
  elemento.addEventListener('touchstart', iniciarArrasto, { passive: false });
}

function setupEventListeners() {
 window.addEventListener('resize', () => {
    onWindowResize();
    // Se trocar de desktop para mobile sem atualizar a tela, traz o balão de volta para a área visível
    if (window.innerWidth <= 768) {
      const rect = speechBubble.getBoundingClientRect();
      if (rect.right > window.innerWidth || rect.left < 0 || rect.top < 0 || rect.bottom > window.innerHeight) {
        speechBubble.style.left = '50%';
        speechBubble.style.top = '14%';
      }
    }
  }, false);
  
  window.addEventListener('pointerdown', (event) => {
  if (
      event.target.closest('#studio-panel') ||
      event.target.closest('#mobile-panel-toggle') ||
      event.target.closest('#speech-bubble')
    ) return;
    const container = document.getElementById('canvas-container');
    const rect = container.getBoundingClientRect();
    const xRelativo = event.clientX - rect.left;
    const yRelativo = event.clientY - rect.top;

    mouseTarget.x = Math.max(-1.5, Math.min(1.5, (xRelativo / rect.width) * 2 - 1));
    mouseTarget.y = Math.max(-1.5, Math.min(1.5, -(yRelativo / rect.height) * 2 + 1));
  }, false);

  document.getElementById('record-video-btn').addEventListener('click', () => {
    toggleRecording(togglePlayPauseGlobal);
  });

  const trackBtn = document.getElementById('toggle-track-btn');
  trackBtn.addEventListener('click', () => {
    setTracking(!isTracking);
    trackBtn.textContent = isTracking ? 'Olhar Clique: Ativo' : 'Olhar Clique: Pausado';
    trackBtn.classList.toggle('bg-indigo-600', isTracking);
    trackBtn.classList.toggle('bg-slate-700', !isTracking);
  });

  playerMasterPlayBtn.addEventListener('click', togglePlayPauseGlobal);

playerStopBtn.addEventListener('click', () => {
    audioElement.pause();
    audioElement.currentTime = 0;
    atualizarEstadoPlayBtn(false);
    desenharBoca('repouso');
    
    // Volta para a primeira frase com segurança
    voltarAoInicioRoteiro();

    if (isRecording && mediaRecorder && mediaRecorder.state !== 'inactive') {
      mediaRecorder.stop();
    }
  });

  playerRwBtn.addEventListener('click', () => {
    audioElement.currentTime = Math.max(0, audioElement.currentTime - 5);
  });
  playerFfBtn.addEventListener('click', () => {
    audioElement.currentTime = Math.min(audioElement.duration || 0, audioElement.currentTime + 5);
  });

  playerVolume.addEventListener('input', (e) => {
    audioElement.volume = parseFloat(e.target.value);
  });

  playerProgress.addEventListener('input', (e) => {
    if (audioElement.duration) {
      audioElement.currentTime = (parseFloat(e.target.value) / 100) * audioElement.duration;
    }
  });

  audioElement.addEventListener('timeupdate', () => {
    if (audioElement.duration) {
      const tempoAtual = audioElement.currentTime;
      const duracaoTotal = audioElement.duration;
      playerProgress.value = (tempoAtual / duracaoTotal) * 100;
      playerTimeCurrent.textContent = formatarSegundos(tempoAtual);
      playerTimeTotal.textContent = formatarSegundos(duracaoTotal);
    }
  });

  audioElement.addEventListener('loadedmetadata', () => {
    playerTimeTotal.textContent = formatarSegundos(audioElement.duration);
    aplicarTaxaAudio();
  });

audioElement.addEventListener('play', () => {
    aplicarTaxaAudio();
  });

  const loadBtn = document.getElementById('load-file-btn');
  const audioInput = document.getElementById('audio-input');

  loadBtn.addEventListener('click', () => audioInput.click());

  audioInput.addEventListener('change', (e) => {
    const file = e.target.files[0];
    if (file) {
      resetAcumuladoresAudio();
      initAudioPipeline();
      audioElement.src = URL.createObjectURL(file);
      audioElement.load();
      if (audioCtx && audioCtx.state === 'suspended') {
        audioCtx.resume();
      }
 audioElement.play().then(() => {
        aplicarTaxaAudio();
        atualizarEstadoPlayBtn(true);
      }).catch(() => {
        aplicarTaxaAudio();
      });
    }
  });

audioElement.addEventListener('ended', () => {
    atualizarEstadoPlayBtn(false);
    desenharBoca('repouso');
    resetarDestaqueVisual();
    if (isRecording && mediaRecorder && mediaRecorder.state !== 'inactive') {
      mediaRecorder.stop();
    }
  });

  playerSpeedBadge.addEventListener('click', () => {
    const rate = alternarVelocidadeAudio();
    playerSpeedBadge.textContent = `VEL: ${rate.toFixed(2)}x ▾`;
  });

  const voiceEffectSelect = document.getElementById('voice-effect-select');
  voiceEffectSelect.addEventListener('change', (e) => {
    setIndiceVozAtual(parseInt(e.target.value, 10));
    aplicarTaxaAudio();
  });

  const resetBtn = document.getElementById('reset-cam-btn');
  resetBtn.addEventListener('click', () => {
    camera.position.set(0, 0.15, 3.8);
    controls.target.set(0, 0.15, 0);
    controls.update();
    mouseTarget.x = 0;
    mouseTarget.y = 0;
  });

  const glassesBtn = document.getElementById('toggle-glasses-btn');
  glassesBtn.addEventListener('click', () => {
    setGlassesOn(!glassesOn);
    glassesBtn.textContent = glassesOn ? 'Tirar Óculos' : 'Colocar Óculos';
  });

  const toggleBubbleBtn = document.getElementById('toggle-bubble-btn');
  toggleBubbleBtn.addEventListener('click', () => {
    const isHidden = speechBubble.style.display === 'none';
    speechBubble.style.display = isHidden ? 'flex' : 'none';
    toggleBubbleBtn.textContent = isHidden ? 'Ocultar Balão' : 'Mostrar Balão';
  });

 
  

  captionCurrentLiveInput.addEventListener('input', (e) => {
    const novoTexto = e.target.value;
    listaFrases[indiceFraseAtual] = novoTexto;
    captionScriptInput.value = listaFrases.join('\n');
    renderizarFraseComPalavras(novoTexto);
    autoFitTextoNoBalao();
  });

  captionScriptInput.addEventListener('input', () => {
    atualizarListaFrases();
  });




  window.addEventListener('keydown', (e) => {
    const estaDigitando = ['TEXTAREA', 'INPUT'].includes(document.activeElement.tagName);
    if (estaDigitando) return;

    if (e.key === 'ArrowRight') {
      avancarPalavraComSincronia();
    } else if (e.key === 'ArrowLeft') {
      voltarPalavraComSincronia();
    }
  });

  const capFontFamily = document.getElementById('cap-font-family');
  const capFontSize = document.getElementById('cap-font-size');
  const capFontSizeVal = document.getElementById('cap-font-size-val');
  const capTextColor = document.getElementById('cap-text-color');
 const capHighlightColor = document.getElementById('cap-highlight-color');
  const capStrokeSize = document.getElementById('cap-stroke-size');
  const capStrokeVal = document.getElementById('cap-stroke-val');
  const screenBgColor = document.getElementById('screen-bg-color');
  const capBoldBtn = document.getElementById('cap-bold-btn');
  const capItalicBtn = document.getElementById('cap-italic-btn');


  let isBold = true;
  let isItalic = false;

  capFontFamily.addEventListener('change', (e) => {
    speechText.style.fontFamily = e.target.value;
    autoFitTextoNoBalao();
  });

  capFontSize.addEventListener('input', (e) => {
    const sz = e.target.value;
    capFontSizeVal.textContent = `${sz}px`;
    autoFitTextoNoBalao();
  });

  capTextColor.addEventListener('input', (e) => {
    document.documentElement.style.setProperty('--cor-texto-balao', e.target.value);
    speechText.style.color = e.target.value;
  });

capHighlightColor.addEventListener('input', (e) => {
    document.documentElement.style.setProperty('--cor-destaque-palavra', e.target.value);
  });

  if (capStrokeSize) {
    capStrokeSize.addEventListener('input', (e) => {
      const valor = `${e.target.value}px`;
      document.documentElement.style.setProperty('--espessura-contorno-texto', valor);
      if (capStrokeVal) capStrokeVal.textContent = valor;
    });
  }

  screenBgColor.addEventListener('input', (e) => {

    document.documentElement.style.setProperty('--cor-fundo-tela', e.target.value);
    atualizarCoresDoCSS();
  });

  capBoldBtn.addEventListener('click', () => {
    isBold = !isBold;
    speechText.style.fontWeight = isBold ? '800' : '400';
    capBoldBtn.classList.toggle('bg-cyan-600', isBold);
    capBoldBtn.classList.toggle('text-white', isBold);
    capBoldBtn.classList.toggle('bg-slate-800', !isBold);
    capBoldBtn.classList.toggle('text-slate-300', !isBold);
    autoFitTextoNoBalao();
  });

  capItalicBtn.addEventListener('click', () => {
    isItalic = !isItalic;
    speechText.style.fontStyle = isItalic ? 'italic' : 'normal';
    capItalicBtn.classList.toggle('bg-cyan-600', isItalic);
    capItalicBtn.classList.toggle('text-white', isItalic);
    capItalicBtn.classList.toggle('bg-slate-800', !isItalic);
    capItalicBtn.classList.toggle('text-slate-300', !isItalic);
    autoFitTextoNoBalao();
  });

let isDraggingBubble = false;
  let startX = 0, startY = 0, initialLeft = 0, initialTop = 0;

  speechBubble.style.touchAction = 'none';

speechBubble.addEventListener('pointerdown', (e) => {
    e.stopPropagation();
    isDraggingBubble = true;
    startX = e.clientX;
    startY = e.clientY;
    const rect = speechBubble.getBoundingClientRect();
    initialLeft = rect.left;
    initialTop = rect.top;
    speechBubble.style.marginLeft = '0px';
    speechBubble.style.left = `${initialLeft}px`;
    speechBubble.style.top = `${initialTop}px`;
    speechBubble.style.cursor = 'grabbing';
    speechBubble.setPointerCapture(e.pointerId);
  });

  window.addEventListener('pointermove', (e) => {
    if (!isDraggingBubble) return;
    e.preventDefault();
    speechBubble.style.left = `${initialLeft + (e.clientX - startX)}px`;
    speechBubble.style.top = `${initialTop + (e.clientY - startY)}px`;
  }, { passive: false });

  const pararArrastoBalao = () => {
    if (!isDraggingBubble) return;
    isDraggingBubble = false;
    speechBubble.style.cursor = 'grab';
  };

  window.addEventListener('pointerup', pararArrastoBalao);
  window.addEventListener('pointercancel', pararArrastoBalao);

  const bubbleScale = document.getElementById('bubble-scale');
  const bubbleScaleVal = document.getElementById('bubble-scale-val');
  bubbleScale.addEventListener('input', (e) => {
    const escala = parseFloat(e.target.value);
    speechBubble.style.transform = `scale(${escala})`;
    speechBubble.style.transformOrigin = 'center center';
    bubbleScaleVal.textContent = `${escala.toFixed(2)}x`;
  });

// Arrasta o painel unificado inteiro no desktop
  if (window.innerWidth > 768) {
    tornarElementoArrastavel(document.getElementById('studio-panel'));
  }

// Barra lateral + gaveta (estilo Clipchamp)
  const tabButtons = document.querySelectorAll('.studio-tab');
  const tabPanes = document.querySelectorAll('.tab-pane');
  const studioDrawer = document.getElementById('studio-drawer');
  const drawerTitle = document.getElementById('studio-drawer-title');
  const drawerCloseBtn = document.getElementById('studio-drawer-close');

  const titulosAbas = {
    'tab-roteiro': 'Roteiro',
    'tab-estilo': 'Estilo',
    'tab-cena': 'Audio'
  };

  tabButtons.forEach((btn) => {
    btn.addEventListener('click', () => {
      const targetId = btn.dataset.tab;
      const jaEstavaAtiva = btn.classList.contains('active');
      const gavetaAberta = studioDrawer && !studioDrawer.classList.contains('drawer-closed');

      // Se clicar na mesma aba já aberta no desktop, recolhe a gaveta
      if (jaEstavaAtiva && gavetaAberta && window.innerWidth > 768) {
        studioDrawer.classList.add('drawer-closed');
        btn.classList.remove('active');
        return;
      }

      if (studioDrawer) studioDrawer.classList.remove('drawer-closed');
      if (drawerTitle && titulosAbas[targetId]) {
        drawerTitle.textContent = titulosAbas[targetId];
      }

      tabButtons.forEach((b) => b.classList.toggle('active', b === btn));
      tabPanes.forEach((p) => p.classList.toggle('active', p.dataset.tabContent === targetId));
    });
  });

  if (drawerCloseBtn && studioDrawer) {
    drawerCloseBtn.addEventListener('click', () => {
      studioDrawer.classList.add('drawer-closed');
      tabButtons.forEach((b) => b.classList.remove('active'));
    });
  }

  // Abrir / fechar Bottom Sheet no mobile
  const studioPanel = document.getElementById('studio-panel');
  const mobileToggleBtn = document.getElementById('mobile-panel-toggle');
  const mobileCloseBtn = document.getElementById('mobile-close-panel');

  if (mobileToggleBtn && studioPanel) {
    mobileToggleBtn.addEventListener('click', () => {
      studioPanel.classList.add('mobile-open');
      mobileToggleBtn.style.display = 'none';
    });
  }
  if (mobileCloseBtn && studioPanel && mobileToggleBtn) {
    mobileCloseBtn.addEventListener('click', () => {
      studioPanel.classList.remove('mobile-open');
      mobileToggleBtn.style.display = 'flex';
    });
  }


const canvasContainer = document.getElementById('canvas-container');
  if (canvasContainer) {
    canvasContainer.style.cursor = 'grab';
    canvasContainer.style.touchAction = 'none';
  }

  const deveIgnorarArrasto = (target) => {
    return (
      target.closest('#studio-panel') ||
      target.closest('#mobile-panel-toggle') ||
      target.closest('#speech-bubble') ||
      target.closest('button') ||
      target.closest('input') ||
      target.closest('select') ||
      target.closest('textarea')
    );
  };

  const iniciarArrastoEmoji = (clientX, clientY) => {
    isDraggingMonkey = true;
    prevMouseMonkey.x = clientX;
    prevMouseMonkey.y = clientY;
    if (canvasContainer) canvasContainer.style.cursor = 'grabbing';
    if (controls) controls.enabled = false;
  };

  const moverArrastoEmoji = (clientX, clientY) => {
    if (!isDraggingMonkey) return;
    const deltaX = clientX - prevMouseMonkey.x;
    const deltaY = clientY - prevMouseMonkey.y;

    // Move o emoji proporcionalmente à tela
    monkeyBasePos.x += deltaX * 0.008;
    monkeyBasePos.y -= deltaY * 0.008;

    prevMouseMonkey.x = clientX;
    prevMouseMonkey.y = clientY;
  };

  const pararArrastoEmoji = () => {
    if (isDraggingMonkey) {
      isDraggingMonkey = false;
      if (canvasContainer) canvasContainer.style.cursor = 'grab';
      if (controls) controls.enabled = true;
    }
  };

// Controle de 1 dedo (arrastar) e 2 dedos (aumentar/diminuir - pinça)
  const ponteirosAtivos = new Map();
  let distanciaPinçaInicial = null;
  let distanciaCameraInicial = null;

  const obterDistanciaEntrePonteiros = () => {
    const valores = Array.from(ponteirosAtivos.values());
    if (valores.length < 2) return 0;
    const dx = valores[0].x - valores[1].x;
    const dy = valores[0].y - valores[1].y;
    return Math.hypot(dx, dy);
  };

  canvasContainer.addEventListener('pointerdown', (e) => {
    if (deveIgnorarArrasto(e.target)) return;

    if (e.button === 0 || e.button === 2 || e.pointerType === 'touch') {
      e.stopPropagation();
      ponteirosAtivos.set(e.pointerId, { x: e.clientX, y: e.clientY });

      if (ponteirosAtivos.size === 1) {
        // 1 dedo ou mouse: arrasta o emoji
        iniciarArrastoEmoji(e.clientX, e.clientY);
      } else if (ponteirosAtivos.size === 2) {
        // 2 dedos: para o arraste e inicia o zoom (pinça)
        isDraggingMonkey = false;
        distanciaPinçaInicial = obterDistanciaEntrePonteiros();
        distanciaCameraInicial = camera.position.length();
        if (controls) controls.enabled = false;
      }
    }
  }, { capture: true });

  window.addEventListener('pointermove', (e) => {
    if (!ponteirosAtivos.has(e.pointerId)) return;

    ponteirosAtivos.set(e.pointerId, { x: e.clientX, y: e.clientY });

    if (ponteirosAtivos.size === 1 && isDraggingMonkey) {
      e.preventDefault();
      moverArrastoEmoji(e.clientX, e.clientY);
    } else if (ponteirosAtivos.size === 2 && distanciaPinçaInicial > 0) {
      e.preventDefault();
      const distanciaAtual = obterDistanciaEntrePonteiros();
      const fator = distanciaPinçaInicial / distanciaAtual;

      // Ajusta a distância da câmera respeitando os limites do OrbitControls
      const novaDistancia = Math.max(2.0, Math.min(20.0, distanciaCameraInicial * fator));
      const direcao = camera.position.clone().sub(controls.target).normalize();
      camera.position.copy(controls.target).add(direcao.multiplyScalar(novaDistancia));
      controls.update();
    }
  }, { passive: false });

  const encerrarPonteiro = (e) => {
    ponteirosAtivos.delete(e.pointerId);

    if (ponteirosAtivos.size < 2) {
      distanciaPinçaInicial = null;
    }

    if (ponteirosAtivos.size === 0) {
      pararArrastoEmoji();
    } else if (ponteirosAtivos.size === 1) {
      // Se tirou um dedo mas manteve o outro na tela, volta a arrastar suavemente
      const restante = Array.from(ponteirosAtivos.values())[0];
      iniciarArrastoEmoji(restante.x, restante.y);
    }
  };

  window.addEventListener('pointerup', encerrarPonteiro);
  window.addEventListener('pointercancel', encerrarPonteiro);
  window.addEventListener('contextmenu', (e) => {
    if (isDraggingMonkey) e.preventDefault();
  });


}

function animate() {
  requestAnimationFrame(animate);

  atualizarCoresDoCSS();

  const tempoAgora = clock.getElapsedTime();
  let volumeAtual = 0;
  let gravesAtuais = 0;
if (analyserNode && !audioElement.paused) {
    const taxaEfetiva = tempoBaseBoca / (audioElement.playbackRate || 1.0);
    const analise = analisarAudioEspectro();
    volumeAtual = analise.volume;
    gravesAtuais = analise.fGrave;

    // A cor de fundo do texto agora recebe o volume exato da boca
    reproduzirDestaquePeloTempo(audioElement.currentTime, volumeAtual);

    if (tempoAgora - ultimaTrocaBocaTempo >= taxaEfetiva) {
      let bocaEscolhida = 'repouso';

      if (analise.volume < 0.05) {
        bocaEscolhida = 'repouso';
      } else if (analise.volume < 0.12 && analise.fGrave < 0.15) {
        bocaEscolhida = 'consoante';
      } else if (analise.fAgudo > 0.22 && analise.fAgudo > analise.fVogalAberta * 0.9) {
        bocaEscolhida = (analise.volume > 0.40 || analise.fAgudo > 0.35) ? 'dentes' : 'dentesLeve';
      } else if (analise.fGrave > 0.20 && analise.fAgudo < 0.16) {
        bocaEscolhida = 'bicoOU';
      } else if (analise.fVogalAberta > 0.24) {
        bocaEscolhida = (analise.volume > 0.50 || analise.fVogalAberta > 0.38) ? 'abertaGrande' : 'abertaMedia';
      } else {
        bocaEscolhida = 'abertaMedia';
      }

      desenharBoca(bocaEscolhida);
      ultimaTrocaBocaTempo = tempoAgora;
    }
  } else {
    desenharBoca('repouso');
  }

  if (muzzleMesh) {
    const targetScaleY = 0.88 + (volumeAtual * 0.08);
    const targetScaleX = 1.16 - (volumeAtual * 0.05);
    const lerpFactor = 0.25;

    muzzleMesh.scale.y += (targetScaleY - muzzleMesh.scale.y) * lerpFactor;
    muzzleMesh.scale.x += (targetScaleX - muzzleMesh.scale.x) * lerpFactor;
  }

  if (monkeyRoot) {
    const velocidadeSuavizacao = 0.12;

    const idleRotX = Math.sin(tempoAgora * 1.4) * 0.025;
    const idleRotY = Math.cos(tempoAgora * 0.9) * 0.035;
    const idleRotZ = Math.sin(tempoAgora * 1.1) * 0.015;
    const respiracaoY = Math.sin(tempoAgora * 2.2) * 0.02;

    const tiltFalaZ = Math.sin(tempoAgora * 3.2) * (volumeAtual * 0.11);
    const acenoGravesX = Math.abs(Math.sin(tempoAgora * 4.5)) * (gravesAtuais * 0.06);

    if (isTracking) {
      const targetRotY = (mouseTarget.x * 0.65) + idleRotY;
      const targetRotX = (-mouseTarget.y * 0.40) + acenoGravesX + idleRotX;
      const targetRotZ = (-mouseTarget.x * 0.07) + tiltFalaZ + idleRotZ;

      monkeyRoot.rotation.y += (targetRotY - monkeyRoot.rotation.y) * velocidadeSuavizacao;
      monkeyRoot.rotation.x += (targetRotX - monkeyRoot.rotation.x) * velocidadeSuavizacao;
      monkeyRoot.rotation.z += (targetRotZ - monkeyRoot.rotation.z) * velocidadeSuavizacao;
    } else {
      monkeyRoot.rotation.y += (idleRotY - monkeyRoot.rotation.y) * velocidadeSuavizacao;
      monkeyRoot.rotation.x += ((acenoGravesX + idleRotX) - monkeyRoot.rotation.x) * velocidadeSuavizacao;
      monkeyRoot.rotation.z += ((tiltFalaZ + idleRotZ) - monkeyRoot.rotation.z) * velocidadeSuavizacao;
    }

    const bounceGravesY = gravesAtuais * 0.02;
    monkeyRoot.position.x = monkeyBasePos.x;
    monkeyRoot.position.y = monkeyBasePos.y + respiracaoY + bounceGravesY;
    monkeyRoot.position.z = monkeyBasePos.z;
  }

  controls.update();
  renderer.render(scene, camera);

  if (isRecording) {
    recordCtx.drawImage(renderer.domElement, 0, 0);
    renderizarBalaoNoGravador();
  }
}

window.onload = function () {
  initScene();
  setupEventListeners();
  atualizarListaFrases();
  animate();
};
// Inicializa o seletor visual idêntico ao da imagem com suporte a transparência
const pickrBalao = Pickr.create({
  el: '#picker-balao',
  theme: 'monolith',
  default: '#ffffff',
  swatches: [
    '#ffffff', '#000000', '#fde047', '#38bdf8', '#ef4444', '#22c55e'
  ],
  components: {
    preview: true,
    opacity: true, // Barra de transparência lateral
    hue: true,     // Barra colorida de espectro

    interaction: {
      hex: true,
      rgba: true,
      input: true,
      clear: false,
      save: true
    }
  }
});

// Atualiza o balão em tempo real conforme você arrasta a cor ou a transparência
pickrBalao.on('change', (color) => {
  const corRgba = color.toRGBA().toString(0); // gera rgba(r, g, b, a)
  document.documentElement.style.setProperty('--cor-fundo-balao', corRgba);

  // Se a opacidade for zero, oculta o bico do balão para não sobrar triângulo na tela
  const alpha = color.toRGBA()[3];
  const balao = document.getElementById('speech-bubble');
  if (balao) {
    if (alpha === 0) {
      balao.classList.add('balao-transparente');
    } else {
      balao.classList.remove('balao-transparente');
    }
  }
});

playerVolume?.addEventListener('input', (e) => {
  const valor = parseFloat(e.target.value);

  // O audioElement fica limitado a 1.0 para não dar erro nativo
  audioElement.volume = Math.min(1.0, valor);

  // O masterVoiceGain multiplica a onda digital até o valor total (ex: 2.5x)
  if (masterVoiceGain && audioCtx) {
    masterVoiceGain.gain.setTargetAtTime(valor, audioCtx.currentTime, 0.05);
  }
});