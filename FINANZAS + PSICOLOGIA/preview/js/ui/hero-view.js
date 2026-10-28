import { store } from '../data/store.js';
import { calculateFullMetrics } from '../engine/calculator.js';

/**
 * Motor Reactivo: Scroll-Driven Background Video & Russell 60FPS Canvas Engine
 * Avanza y retrocede dinámicamente al bajar o subir en el HTML (Scroll Scrubbing).
 */
export function initHeroView() {
  const heroWrapper = document.getElementById('hero-stage-wrapper');
  const video = document.getElementById('hero-video');
  const btnToggleScrub = document.getElementById('btn-toggle-scrub');
  const btnToggleVideo = document.getElementById('btn-toggle-video');
  const btnToggleMute = document.getElementById('btn-toggle-mute');
  const btnToggleAmbient = document.getElementById('btn-toggle-ambient');
  const btnToggleMode = document.getElementById('btn-toggle-mode');
  const inputHeroVideo = document.getElementById('input-hero-video');
  const btnJumpStand = document.getElementById('btn-hero-jump-stand');
  const btnJumpSimulator = document.getElementById('btn-hero-jump-mobile');
  const btnJumpExpo = document.getElementById('btn-hero-jump-expo');
  const btnToggleHeroBanner = document.getElementById('btn-toggle-hero-banner');

  const scrollHudPhase = document.getElementById('scroll-scrub-phase');
  const scrollHudFill = document.getElementById('scroll-scrub-fill');

  const canvas = document.getElementById('circumpolar-canvas');
  if (!canvas || !heroWrapper) return;
  const ctx = canvas.getContext('2d');

  const btnPause = document.getElementById('btn-trigger-pause');
  const labelPauseBtn = document.getElementById('label-pause-btn');
  const statusTimer = document.getElementById('status-timer');
  const valIge = document.getElementById('val-ige');
  const subIge = document.getElementById('sub-ige');
  const valRegret = document.getElementById('val-regret');
  const subRegret = document.getElementById('sub-regret');
  const valBudget = document.getElementById('val-budget');
  const subBudget = document.getElementById('sub-budget');

  // -------------------------------------------------------------------------
  // A. ESTADO CONDUCTUAL Y PROGRESO DE SCROLL (0.0 ARRIBA -> 1.0 ABAJO)
  // -------------------------------------------------------------------------
  const STATE = {
    isConsciousPause: false,
    pauseRemaining: 0,
    pauseDuration: 10.0,
    isScrollScrubEnabled: true,
    targetScroll: 0,
    smoothScroll: 0,
    IGE: 84.2,
    regretCostCOP: 48500
  };

  function updateScrollProgress() {
    const docEl = document.documentElement;
    const scrollTop = window.scrollY || docEl.scrollTop || 0;
    const maxScroll = Math.max(1, docEl.scrollHeight - window.innerHeight);
    STATE.targetScroll = Math.min(1, Math.max(0, scrollTop / maxScroll));
  }

  window.addEventListener('scroll', updateScrollProgress, { passive: true });
  updateScrollProgress();

  // -------------------------------------------------------------------------
  // B. CONTROLADOR DE VIDEO HERO (SCROLL-SCRUBBING & CARGA MP4/WEBM)
  // -------------------------------------------------------------------------
  if (btnToggleScrub) {
    btnToggleScrub.addEventListener('click', () => {
      STATE.isScrollScrubEnabled = !STATE.isScrollScrubEnabled;
      btnToggleScrub.textContent = STATE.isScrollScrubEnabled
        ? 'Scroll-Video: Activo'
        : 'Scroll-Video: Loop';
      btnToggleScrub.classList.toggle('active', STATE.isScrollScrubEnabled);

      if (video && video.readyState >= 2) {
        if (STATE.isScrollScrubEnabled) {
          video.pause();
          if (btnToggleVideo) btnToggleVideo.textContent = 'Video: Scrub';
        } else {
          video.play().catch(() => {});
          if (btnToggleVideo) btnToggleVideo.textContent = 'Video: Stop';
        }
      }
    });
  }

  if (video && btnToggleVideo) {
    video.muted = true;
    video.addEventListener('loadedmetadata', () => {
      if (STATE.isScrollScrubEnabled) {
        video.pause();
        btnToggleVideo.textContent = 'Video: Scrub';
      } else {
        video.play().then(() => {
          btnToggleVideo.textContent = 'Video: Stop';
        }).catch(() => {});
      }
    });

    btnToggleVideo.addEventListener('click', () => {
      if (!video.duration || isNaN(video.duration)) {
        if (inputHeroVideo) inputHeroVideo.click();
        return;
      }
      // Si pulsa Play/Stop manualmente, alternar reproducción continua
      if (video.paused) {
        STATE.isScrollScrubEnabled = false;
        if (btnToggleScrub) {
          btnToggleScrub.textContent = 'Scroll-Video: Loop';
          btnToggleScrub.classList.remove('active');
        }
        video.play().then(() => {
          btnToggleVideo.textContent = 'Video: Stop';
        }).catch(() => {});
      } else {
        video.pause();
        btnToggleVideo.textContent = 'Video: Play';
      }
    });
  }

  if (inputHeroVideo && video) {
    inputHeroVideo.addEventListener('change', (e) => {
      const file = e.target.files && e.target.files[0];
      if (!file) return;
      const fileUrl = URL.createObjectURL(file);
      video.src = fileUrl;
      video.load();
    });
  }

  if (btnToggleMute && video) {
    btnToggleMute.addEventListener('click', () => {
      video.muted = !video.muted;
      btnToggleMute.textContent = video.muted ? 'Audio: Mute' : 'Audio: On';
      btnToggleMute.classList.toggle('active', !video.muted);
    });
  }

  if (btnToggleAmbient) {
    btnToggleAmbient.addEventListener('click', () => {
      document.body.classList.toggle('ambient-mode');
      btnToggleAmbient.classList.toggle('active');
    });
  }

  let isMobileSim = false;
  if (btnToggleMode) {
    btnToggleMode.addEventListener('click', () => {
      isMobileSim = !isMobileSim;
      heroWrapper.classList.toggle('view-mobile-sim', isMobileSim);
      btnToggleMode.textContent = isMobileSim ? 'Marco Hero: Móvil' : 'Marco Hero: Pantalla Completa';
      btnToggleMode.classList.toggle('active', isMobileSim);
      setTimeout(resizeCanvas, 50);
    });
  }

  if (btnToggleHeroBanner) {
    btnToggleHeroBanner.addEventListener('click', () => {
      const collapsed = heroWrapper.classList.toggle('hero-collapsed');
      btnToggleHeroBanner.textContent = collapsed ? '🎬 Mostrar Cabecera Hero' : '🎬 Ocultar Hero';
      setTimeout(updateScrollProgress, 50);
    });
  }

  if (btnJumpStand) {
    btnJumpStand.addEventListener('click', () => {
      const modeStandBtn = document.getElementById('mode-btn-stand');
      if (modeStandBtn) modeStandBtn.click();
      const workspace = document.getElementById('workspace-anchor');
      if (workspace) workspace.scrollIntoView({ behavior: 'smooth' });
    });
  }

  if (btnJumpSimulator) {
    btnJumpSimulator.addEventListener('click', () => {
      const modeMobileBtn = document.getElementById('mode-btn-mobile');
      if (modeMobileBtn) modeMobileBtn.click();
      const workspace = document.getElementById('workspace-anchor');
      if (workspace) workspace.scrollIntoView({ behavior: 'smooth' });
    });
  }

  if (btnJumpExpo) {
    btnJumpExpo.addEventListener('click', () => {
      const modeExpoBtn = document.getElementById('mode-btn-expo');
      if (modeExpoBtn) modeExpoBtn.click();
      const workspace = document.getElementById('workspace-anchor');
      if (workspace) workspace.scrollIntoView({ behavior: 'smooth' });
    });
  }

  // -------------------------------------------------------------------------
  // C. SINCRONIZACIÓN CON EL STORE DE FINANZAS CONDUCTUALES
  // -------------------------------------------------------------------------
  function syncWithLiveStore() {
    if (STATE.isConsciousPause) return;
    const expenses = store.getExpenses();
    const threshold = store.getThreshold();
    const accounts = store.getAccounts();
    const metrics = calculateFullMetrics(expenses, threshold, accounts);

    const liveIgePct = metrics.H > 0 ? Number((metrics.IGE * 100).toFixed(1)) : 84.2;
    const liveCA = metrics.CA > 0 ? metrics.CA : 48500;
    const accCount = metrics.budget ? metrics.budget.accounts.length : accounts.length;
    const totalIncome = metrics.budget ? (metrics.budget.totalIncome || 0) : 0;

    STATE.IGE = liveIgePct;
    STATE.regretCostCOP = liveCA;

    if (valIge) valIge.textContent = liveIgePct.toFixed(1);
    if (subIge) {
      subIge.textContent = liveIgePct >= 50
        ? 'Alta activación / Negativo (Tensión & Estrés)'
        : 'Balance afectivo controlado en gastos hormiga';
    }
    if (valRegret) valRegret.textContent = `$ ${liveCA.toLocaleString('es-CO')}`;
    if (subRegret) {
      subRegret.textContent = `Gasto hormiga total H: $ ${metrics.H.toLocaleString('es-CO')} COP`;
    }
    if (valBudget) valBudget.textContent = `${accCount} ${accCount === 1 ? 'Cuenta' : 'Cuentas'}`;
    if (subBudget) {
      subBudget.textContent = `Ingreso mensual: $ ${totalIncome.toLocaleString('es-CO')} COP`;
    }
  }

  store.subscribe(() => {
    syncWithLiveStore();
  });
  syncWithLiveStore();

  // -------------------------------------------------------------------------
  // D. MOTOR GENERATIVO CANALIZADO POR SCROLL (60 FPS)
  // -------------------------------------------------------------------------
  let width = 0;
  let height = 0;
  let dpr = 1;

  function resizeCanvas() {
    dpr = window.devicePixelRatio || 1;
    width = window.innerWidth;
    height = window.innerHeight;
    canvas.width = width * dpr;
    canvas.height = height * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    updateScrollProgress();
  }

  window.addEventListener('resize', resizeCanvas);
  resizeCanvas();

  const PARTICLE_COUNT = 95;
  const particles = [];

  const QUADRANTS = [
    { name: 'ESTRÉS / IMPULSO REACTIVO', valence: -0.6, arousal: 0.6 },
    { name: 'EUFORIA / DERROCHE', valence: 0.6, arousal: 0.6 },
    { name: 'APATÍA / DESCONEXIÓN', valence: -0.5, arousal: -0.5 },
    { name: 'CALMA / DECISIÓN SOBERANA', valence: 0.5, arousal: -0.6 }
  ];

  class MicroImpulse {
    constructor(index) {
      this.index = index;
      this.reset(true);
    }

    reset(initial = false) {
      this.x = initial ? Math.random() * width : width / 2;
      this.y = initial ? Math.random() * height : height / 2;
      this.radius = Math.random() * 2.2 + 1;

      const angle = Math.random() * Math.PI * 2;
      const speed = Math.random() * 2.8 + 1.2;
      this.vx = Math.cos(angle) * speed;
      this.vy = Math.sin(angle) * speed;

      this.quadrantIndex = this.index % QUADRANTS.length;
      this.quadrantTarget = QUADRANTS[this.quadrantIndex];
      this.orbitAngle = (this.index / PARTICLE_COUNT) * Math.PI * 2;
      this.orbitRadiusOffset = (Math.random() - 0.5) * 38;
      this.alpha = Math.random() * 0.5 + 0.2;
    }

    update(orderFactor, scrollAngle) {
      const centerX = width / 2;
      const centerY = height / 2;
      const maxRadius = Math.min(width, height) * (0.36 + STATE.smoothScroll * 0.12);

      // Posición meta en el cuadrante u órbita estructurada según el progreso de scroll / pausa
      const qTargetX = centerX + (this.quadrantTarget.valence * maxRadius) + Math.cos(this.orbitAngle + scrollAngle) * (26 + this.orbitRadiusOffset);
      const qTargetY = centerY - (this.quadrantTarget.arousal * maxRadius) + Math.sin(this.orbitAngle + scrollAngle) * (26 + this.orbitRadiusOffset);

      if (orderFactor <= 0.05) {
        // Arriba del todo y sin pausa: movimiento caótico browniano (impulso hormiga)
        this.x += this.vx;
        this.y += this.vy;

        if (this.x < 0 || this.x > width) this.vx *= -1;
        if (this.y < 0 || this.y > height) this.vy *= -1;

        this.vx += (Math.random() - 0.5) * 0.35;
        this.vy += (Math.random() - 0.5) * 0.35;

        const currentSpeed = Math.hypot(this.vx, this.vy);
        if (currentSpeed > 4.2) {
          this.vx = (this.vx / currentSpeed) * 4.2;
          this.vy = (this.vy / currentSpeed) * 4.2;
        }
      } else {
        // Interpolación fluida impulsada por el Scroll o la Pausa Consciente
        const dx = qTargetX - this.x;
        const dy = qTargetY - this.y;

        const chaosWeight = 1 - orderFactor;
        this.vx = this.vx * (0.92 - orderFactor * 0.08) + dx * (0.045 * orderFactor) + (Math.random() - 0.5) * 0.25 * chaosWeight;
        this.vy = this.vy * (0.92 - orderFactor * 0.08) + dy * (0.045 * orderFactor) + (Math.random() - 0.5) * 0.25 * chaosWeight;

        this.x += this.vx;
        this.y += this.vy;
      }
    }

    draw(orderFactor) {
      ctx.beginPath();
      ctx.arc(this.x, this.y, this.radius, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(250, 250, 250, ${this.alpha})`;
      ctx.fill();

      if (orderFactor > 0.15) {
        ctx.beginPath();
        ctx.moveTo(this.x, this.y);
        ctx.lineTo(this.x - this.vx * (2 + orderFactor * 3), this.y - this.vy * (2 + orderFactor * 3));
        ctx.strokeStyle = `rgba(180, 180, 180, ${this.alpha * 0.45 * orderFactor})`;
        ctx.stroke();
      }
    }
  }

  for (let i = 0; i < PARTICLE_COUNT; i++) {
    particles.push(new MicroImpulse(i));
  }

  function drawScrollDrivenCircumplex(scrollProg, orderFactor) {
    const cx = width / 2;
    const cy = height / 2;
    const zoomScale = 1 + scrollProg * 0.35;
    const maxR = Math.min(width, height) * 0.36 * zoomScale;
    const rot = scrollProg * Math.PI * 0.5;

    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(rot);

    // Anillos concéntricos con efecto túnel al hacer scroll
    const ringCount = 5;
    for (let r = 1; r <= ringCount; r++) {
      const ratio = ((r / ringCount) + scrollProg * 0.6) % 1;
      const radius = Math.max(12, ratio * maxR);
      const alpha = (1 - ratio) * 0.16;
      ctx.strokeStyle = `rgba(255, 255, 255, ${alpha.toFixed(3)})`;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(0, 0, radius, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Ejes ortogonales cartesianos que rotan suavemente con el scroll
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.09)';
    ctx.beginPath();
    ctx.moveTo(-maxR - 30, 0);
    ctx.lineTo(maxR + 30, 0);
    ctx.moveTo(0, -maxR - 30);
    ctx.lineTo(0, maxR + 30);
    ctx.stroke();

    ctx.restore();

    // Etiquetas fijas de los ejes y cuadrantes
    ctx.font = '9px "IBM Plex Mono", monospace';
    ctx.fillStyle = 'rgba(255, 255, 255, 0.32)';
    ctx.textAlign = 'center';
    ctx.fillText('+ ACTIVACIÓN (AROUSAL)', cx, cy - maxR - 22);
    ctx.fillText('- DESACTIVACIÓN', cx, cy + maxR + 28);
    ctx.textAlign = 'left';
    ctx.fillText('+ VALENCIA (PLACER)', cx + maxR + 20, cy + 3);
    ctx.textAlign = 'right';
    ctx.fillText('- VALENCIA (DISGUSTO)', cx - maxR - 20, cy + 3);

    if (orderFactor > 0.25) {
      ctx.font = '8px "IBM Plex Mono", monospace';
      ctx.fillStyle = `rgba(255, 255, 255, ${(0.28 * orderFactor).toFixed(2)})`;
      ctx.textAlign = 'center';
      ctx.fillText('Q1: ANSIEDAD / GASTO REACTIVO', cx - maxR * 0.52, cy - maxR * 0.52);
      ctx.fillText('Q2: EUFORIA / SESGO RECOMPENSA', cx + maxR * 0.52, cy - maxR * 0.52);
      ctx.fillText('Q3: ABURRIMIENTO / FUGA PASIVA', cx - maxR * 0.52, cy + maxR * 0.52);
      ctx.fillText('Q4: BALANCE CONDUCTUAL', cx + maxR * 0.52, cy + maxR * 0.52);
    }
  }

  // -------------------------------------------------------------------------
  // E. LÓGICA DE LA PAUSA CONSCIENTE (10 SEGUNDOS)
  // -------------------------------------------------------------------------
  function triggerConsciousPause() {
    if (STATE.isConsciousPause) return;

    STATE.isConsciousPause = true;
    STATE.pauseRemaining = STATE.pauseDuration;
    if (btnPause) btnPause.classList.add('active-pause');

    const targetIGE = 22.0;
    const targetRegret = 12000;
    const startIGE = STATE.IGE;
    const startRegret = STATE.regretCostCOP;

    const interval = setInterval(() => {
      STATE.pauseRemaining -= 0.1;
      const progress = 1 - (STATE.pauseRemaining / STATE.pauseDuration);

      STATE.IGE = startIGE - (startIGE - targetIGE) * progress;
      STATE.regretCostCOP = Math.round(startRegret - (startRegret - targetRegret) * progress);

      if (valIge) valIge.textContent = STATE.IGE.toFixed(1);
      if (valRegret) valRegret.textContent = `$ ${STATE.regretCostCOP.toLocaleString('es-CO')}`;

      if (labelPauseBtn) {
        labelPauseBtn.textContent = `Pausa Consciente: ${Math.max(0, STATE.pauseRemaining).toFixed(1)}s`;
      }
      if (statusTimer) {
        statusTimer.textContent = `EN CURSO: ${Math.max(0, STATE.pauseRemaining).toFixed(1)}s`;
      }

      if (STATE.pauseRemaining <= 0) {
        clearInterval(interval);
        STATE.isConsciousPause = false;
        if (btnPause) btnPause.classList.remove('active-pause');
        if (labelPauseBtn) labelPauseBtn.textContent = 'Reiniciar Pausa Consciente (10s)';
        if (statusTimer) statusTimer.textContent = 'Soberanía Restablecida (Thaler Pass)';
      }
    }, 100);
  }

  if (btnPause) {
    btnPause.addEventListener('click', triggerConsciousPause);
  }

  // -------------------------------------------------------------------------
  // F. BUCLE DE RENDERIZADO 60 FPS + SCROLL VIDEO SCRUBBING
  // -------------------------------------------------------------------------
  function renderLoop() {
    // 1. Interpolación suave del scroll (Damping suizo)
    STATE.smoothScroll += (STATE.targetScroll - STATE.smoothScroll) * 0.1;

    // 2. Si hay video cargado y Scroll-Scrub está activo, sincronizar fotograma con el scroll
    if (
      video &&
      STATE.isScrollScrubEnabled &&
      video.readyState >= 2 &&
      video.duration > 0 &&
      !isNaN(video.duration)
    ) {
      const desiredTime = STATE.smoothScroll * (video.duration - 0.05);
      if (Math.abs(video.currentTime - desiredTime) > 0.03) {
        video.currentTime = desiredTime;
      }
    }

    // 3. Actualizar HUD de Scroll-Scrubbing
    const pct = Math.round(STATE.smoothScroll * 100);
    if (scrollHudFill) {
      scrollHudFill.style.width = `${pct}%`;
    }
    if (scrollHudPhase) {
      let phaseLabel = 'IMPULSO CAÓTICO';
      if (STATE.isConsciousPause || pct >= 65) {
        phaseLabel = 'SOBERANÍA PRESUPUESTAL';
      } else if (pct >= 20) {
        phaseLabel = 'REGULACIÓN AFECTIVA';
      }
      scrollHudPhase.textContent = `SCROLL: ${pct}% · ${phaseLabel}`;
    }

    // 4. Factor de ordenamiento combinando Pausa Consciente (1.0) o progreso de Scroll (0.0 -> 1.0)
    const orderFactor = STATE.isConsciousPause ? 1.0 : Math.min(1, STATE.smoothScroll * 1.25);
    const scrollAngle = STATE.smoothScroll * Math.PI * 1.5;

    ctx.clearRect(0, 0, width, height);
    drawScrollDrivenCircumplex(STATE.smoothScroll, orderFactor);

    for (let i = 0; i < particles.length; i++) {
      particles[i].update(orderFactor, scrollAngle);
      particles[i].draw(orderFactor);
    }

    requestAnimationFrame(renderLoop);
  }

  requestAnimationFrame(renderLoop);
}
