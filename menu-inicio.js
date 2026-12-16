/**
 * CHRONO BULLET - PANTALLA DE INICIO CINEMATOGRÁFICA
 *
 * Módulo independiente (no modifica game.js). Se encarga de:
 *  - Escalar y proyectar el cartel TIENDA sobre el fondo.
 *  - Partículas ambientales flotando (canvas ligero que solo corre con el menú visible).
 *  - Panel de ajustes (volumen de música, efectos/ambiente, silencio).
 *  - Sonidos de hover/clic de los botones del menú.
 *  - Música y ambiente de inicio: una sola instancia, sin reinicios al ir a Tienda o Instrucciones.
 *
 * Los botones conservan sus ids y sus funciones originales (game.js los sigue controlando).
 */
(function () {
  'use strict';

  if (window.__chronoMenuInicioLoaded) return;
  window.__chronoMenuInicioLoaded = true;

  const screenMenu = document.getElementById('screen-main-menu');
  if (!screenMenu) return;

  const audio = window.chronoAudio || null;
  const BG_W = 1376;   // tamaño real de imagenes/fondo_inicio.jpg (base de las coordenadas del cartel)
  const BG_H = 768;
  const reducedMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const coarsePointer = window.matchMedia && window.matchMedia('(pointer: coarse)').matches;

  const $ = (id) => document.getElementById(id);

  // ------------------------------------------------------------------
  // 1. Escala del escenario (para que el cartel siga a la imagen de fondo)
  // ------------------------------------------------------------------
  const stage = $('menu-bg-stage');

  function updateStageScale() {
    if (!stage) return;
    const w = stage.clientWidth;
    if (w > 0) stage.style.setProperty('--k', (w / BG_W).toFixed(5));
  }

  if (stage) {
    if ('ResizeObserver' in window) new ResizeObserver(updateStageScale).observe(stage);
    window.addEventListener('resize', updateStageScale);
    updateStageScale();
  }

  // Paralaje suave del arma en primera persona al mover el ratón
  const weaponWrap = $('menu-weapon-wrap');
  if (weaponWrap && !reducedMotion && !coarsePointer) {
    screenMenu.addEventListener('pointermove', (e) => {
      if (e.pointerType === 'touch' || !screenMenu.classList.contains('active')) return;
      const nx = (e.clientX / Math.max(1, window.innerWidth)) - 0.5;
      const ny = (e.clientY / Math.max(1, window.innerHeight)) - 0.5;
      weaponWrap.style.setProperty('--wx', (-nx * 24).toFixed(1) + 'px');
      weaponWrap.style.setProperty('--wy', (-ny * 14).toFixed(1) + 'px');
    });
    screenMenu.addEventListener('pointerleave', () => {
      weaponWrap.style.setProperty('--wx', '0px');
      weaponWrap.style.setProperty('--wy', '0px');
    });
  }

  // ------------------------------------------------------------------
  // 2. Cartel TIENDA: proyección en perspectiva sobre el panel de la imagen
  // ------------------------------------------------------------------
  const SIGN_W = 560;
  const SIGN_H = 100;
  // Esquinas del panel del cartel en píxeles de la imagen (arriba-izq, arriba-der, abajo-der, abajo-izq)
  const SIGN_QUAD = [[950, 199], [1210, 87], [1210, 153], [950, 236]];

  // Resuelve la homografía que lleva un rectángulo a un cuadrilátero (eliminación gaussiana 8x8)
  function solveHomography(src, dst) {
    const n = 8;
    const A = [];
    for (let i = 0; i < 4; i++) {
      const x = src[i][0], y = src[i][1], u = dst[i][0], v = dst[i][1];
      A.push([x, y, 1, 0, 0, 0, -u * x, -u * y, u]);
      A.push([0, 0, 0, x, y, 1, -v * x, -v * y, v]);
    }
    for (let c = 0; c < n; c++) {
      let p = c;
      for (let r = c + 1; r < n; r++) if (Math.abs(A[r][c]) > Math.abs(A[p][c])) p = r;
      const tmp = A[c]; A[c] = A[p]; A[p] = tmp;
      const d = A[c][c];
      if (Math.abs(d) < 1e-12) return null;
      for (let k = c; k <= n; k++) A[c][k] /= d;
      for (let r = 0; r < n; r++) {
        if (r === c) continue;
        const f = A[r][c];
        if (!f) continue;
        for (let k = c; k <= n; k++) A[r][k] -= f * A[c][k];
      }
    }
    return A.map((row) => row[n]);
  }

  const signQuad = $('menu-sign-quad');
  if (signQuad) {
    const h = solveHomography([[0, 0], [SIGN_W, 0], [SIGN_W, SIGN_H], [0, SIGN_H]], SIGN_QUAD);
    if (h) {
      signQuad.style.transform =
        'matrix3d(' + [h[0], h[3], 0, h[6], h[1], h[4], 0, h[7], 0, 0, 1, 0, h[2], h[5], 0, 1].join(',') + ')';
    }
  }

  // El cartel abre la misma tienda que el botón TIENDA & ARSENAL (se reutiliza su función original)
  const signHit = $('menu-shop-sign');
  const btnShop = $('btn-open-shop');
  if (signHit && btnShop) {
    signHit.addEventListener('click', (e) => {
      e.stopPropagation(); // el clic del botón real ya reproduce el sonido de pulsación
      btnShop.click();
    });
  }

  // ------------------------------------------------------------------
  // 3. Partículas ambientales (solo se animan con la pantalla de inicio visible)
  // ------------------------------------------------------------------
  const particles = (function () {
    const canvas = $('menu-particles');
    if (!canvas) return { start() {}, stop() {} };
    const ctx = canvas.getContext('2d');
    if (!ctx) return { start() {}, stop() {} };

    function makeSprite(rgb) {
      const c = document.createElement('canvas');
      c.width = c.height = 32;
      const g = c.getContext('2d');
      const gr = g.createRadialGradient(16, 16, 0, 16, 16, 16);
      gr.addColorStop(0, 'rgba(' + rgb + ',1)');
      gr.addColorStop(0.35, 'rgba(' + rgb + ',0.45)');
      gr.addColorStop(1, 'rgba(' + rgb + ',0)');
      g.fillStyle = gr;
      g.fillRect(0, 0, 32, 32);
      return c;
    }
    const COLD = makeSprite('185,222,255');
    const WARM = makeSprite('255,214,140');

    let w = 0, h = 0, dpr = 1;
    let list = [];
    let running = false;
    let raf = 0;
    let last = 0;
    let time = 0;

    function targetCount() {
      let n = Math.round(Math.min(70, Math.max(26, (w * h) / 26000)));
      if (coarsePointer) n = Math.round(n * 0.55);
      if (reducedMotion) n = Math.min(n, 14);
      return n;
    }

    function spawn(initial) {
      return {
        x: Math.random() * w,
        y: initial ? Math.random() * h : h + 12 + Math.random() * 30,
        r: 2.0 + Math.random() * 4.8,
        vy: 10 + Math.random() * 24,
        vx: (Math.random() - 0.5) * 9,
        sway: 6 + Math.random() * 12,
        sp: 0.35 + Math.random() * 0.75,
        tw: 0.9 + Math.random() * 1.6,
        phase: Math.random() * Math.PI * 2,
        a: 0.32 + Math.random() * 0.52,
        warm: Math.random() < 0.32
      };
    }

    function resize() {
      const rect = canvas.getBoundingClientRect();
      w = Math.max(1, Math.round(rect.width));
      h = Math.max(1, Math.round(rect.height));
      dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const n = targetCount();
      while (list.length < n) list.push(spawn(true));
      if (list.length > n) list.length = n;
    }

    function frame(now) {
      if (!running) return;
      raf = requestAnimationFrame(frame);
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      time += dt;
      ctx.clearRect(0, 0, w, h);
      for (let i = 0; i < list.length; i++) {
        const p = list[i];
        p.y -= p.vy * dt;
        p.x += (p.vx + Math.sin(time * p.sp + p.phase) * p.sway) * dt;
        if (p.y < -12) { list[i] = spawn(false); continue; }
        if (p.x < -12) p.x = w + 8; else if (p.x > w + 12) p.x = -8;
        const alpha = p.a * (0.55 + 0.45 * Math.sin(time * p.tw + p.phase));
        ctx.globalAlpha = alpha;
        ctx.drawImage(p.warm ? WARM : COLD, p.x - p.r, p.y - p.r, p.r * 2, p.r * 2);
      }
      ctx.globalAlpha = 1;
    }

    window.addEventListener('resize', () => { if (running) resize(); });

    return {
      start() {
        if (running) return;
        running = true;
        resize();
        last = performance.now();
        raf = requestAnimationFrame(frame);
      },
      stop() {
        running = false;
        cancelAnimationFrame(raf);
        ctx.clearRect(0, 0, canvas.width, canvas.height);
      }
    };
  })();

  // ------------------------------------------------------------------
  // 4. Panel de ajustes (audio + color del juego)
  // ------------------------------------------------------------------
  const panel = $('menu-settings-panel');
  const btnSettings = $('btn-menu-settings');
  const btnSettingsClose = $('btn-menu-settings-close');
  const musicInput = $('menu-vol-music');
  const sfxInput = $('menu-vol-sfx');
  const musicOut = $('menu-vol-music-out');
  const sfxOut = $('menu-vol-sfx-out');
  const btnMute = $('btn-menu-mute');

  function isSettingsOpen() {
    return !!panel && panel.classList.contains('is-open');
  }

  function openSettings() {
    if (!panel) return;
    panel.classList.add('is-open');
    panel.setAttribute('aria-hidden', 'false');
    if (btnSettings) btnSettings.setAttribute('aria-expanded', 'true');
  }

  function closeSettings() {
    if (!panel) return;
    panel.classList.remove('is-open');
    panel.setAttribute('aria-hidden', 'true');
    if (btnSettings) btnSettings.setAttribute('aria-expanded', 'false');
  }

  function paintSlider(input, out) {
    if (!input) return;
    const v = Math.round(input.valueAsNumber);
    input.style.setProperty('--fill', v + '%');
    if (out) out.textContent = v + '%';
  }

  function refreshAudioUi() {
    if (!audio) return;
    const p = audio.getAudioPrefs();
    if (musicInput) { musicInput.value = Math.round(p.music * 100); paintSlider(musicInput, musicOut); }
    if (sfxInput) { sfxInput.value = Math.round(p.sfx * 100); paintSlider(sfxInput, sfxOut); }
    if (btnMute) {
      btnMute.setAttribute('aria-pressed', p.muted ? 'true' : 'false');
      const txt = btnMute.querySelector('.menu-toggle-txt');
      if (txt) txt.textContent = p.muted ? 'SONIDO SILENCIADO' : 'SONIDO ACTIVADO';
    }
  }

  if (btnSettings) {
    btnSettings.addEventListener('click', () => {
      if (isSettingsOpen()) closeSettings(); else openSettings();
    });
  }
  if (btnSettingsClose) btnSettingsClose.addEventListener('click', closeSettings);

  const logoutModal = $('menu-logout-modal');
  const btnLogoutOpen = $('btn-menu-logout-open');
  const btnLogoutCancel = $('btn-logout-cancel');
  const btnLogoutConfirm = $('btn-logout');

  function isLogoutOpen() {
    return !!logoutModal && logoutModal.classList.contains('is-open');
  }
  function openLogoutModal() {
    if (!logoutModal) return;
    closeSettings();
    logoutModal.classList.add('is-open');
    logoutModal.setAttribute('aria-hidden', 'false');
    if (btnLogoutCancel) btnLogoutCancel.focus();
  }
  function closeLogoutModal() {
    if (!logoutModal) return;
    logoutModal.classList.remove('is-open');
    logoutModal.setAttribute('aria-hidden', 'true');
  }

  if (btnLogoutOpen) btnLogoutOpen.addEventListener('click', openLogoutModal);
  if (btnLogoutCancel) btnLogoutCancel.addEventListener('click', closeLogoutModal);
  if (btnLogoutConfirm) btnLogoutConfirm.addEventListener('click', closeLogoutModal);
  if (logoutModal) {
    logoutModal.addEventListener('pointerdown', (e) => {
      if (e.target === logoutModal) closeLogoutModal();
    });
  }

  document.addEventListener('pointerdown', (e) => {
    if (!isSettingsOpen()) return;
    if (panel.contains(e.target) || (btnSettings && btnSettings.contains(e.target))) return;
    closeSettings();
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      if (isLogoutOpen()) closeLogoutModal();
      else if (isSettingsOpen()) closeSettings();
    }
  });

  if (musicInput && audio) {
    musicInput.addEventListener('input', () => {
      audio.setMusicVolume(musicInput.valueAsNumber / 100);
      paintSlider(musicInput, musicOut);
    });
  }
  if (sfxInput && audio) {
    let lastSfxSample = 0;
    sfxInput.addEventListener('input', () => {
      const val = sfxInput.valueAsNumber / 100;
      audio.setSfxVolume(val);
      paintSlider(sfxInput, sfxOut);
      const now = performance.now();
      if (val > 0 && now - lastSfxSample > 140) {
        lastSfxSample = now;
        audio.playUiHover();
      }
    });
    // Al soltar, un sonido de muestra con cuerpo para oír el nivel elegido
    sfxInput.addEventListener('change', () => audio.playUiClick('default'));
  }
  if (btnMute && audio) {
    btnMute.addEventListener('click', () => {
      audio.setMuted(!audio.getAudioPrefs().muted);
      refreshAudioUi();
    });
  }
  refreshAudioUi();

  // Mantener bloqueado JUGAR cuando tiene data-locked="true" (evita que preloadWeaponGLBModels lo reactive o cambie el texto)
  const btnStartLocked = $('btn-start-game');
  if (btnStartLocked && btnStartLocked.getAttribute('data-locked') === 'true') {
    const lockHtml = '<span class="menu-btn-ico"><svg viewBox="0 0 24 24"><polygon points="6 4 20 12 6 20 6 4" fill="currentColor" stroke="currentColor"></polygon></svg></span><span class="menu-btn-label">JUGAR</span>';
    let isEnforcing = false;
    const enforceLock = () => {
      if (isEnforcing || btnStartLocked.getAttribute('data-locked') !== 'true') return;
      isEnforcing = true;
      try {
        if (!btnStartLocked.disabled) btnStartLocked.disabled = true;
        const lbl = btnStartLocked.querySelector('.menu-btn-label');
        if (!lbl || lbl.textContent !== 'JUGAR') {
          btnStartLocked.innerHTML = lockHtml;
        }
      } finally {
        isEnforcing = false;
      }
    };
    enforceLock();
    if ('MutationObserver' in window) {
      new MutationObserver(enforceLock).observe(btnStartLocked, {
        attributes: true,
        attributeFilter: ['disabled'],
        childList: true
      });
    }
    btnStartLocked.addEventListener('click', (e) => {
      if (btnStartLocked.getAttribute('data-locked') === 'true') {
        e.preventDefault();
        e.stopImmediatePropagation();
      }
    }, true);
  }

  // ------------------------------------------------------------------
  // 5. Sonidos de los botones del menú
  // ------------------------------------------------------------------
  const SOUND_SEL = '.menu-btn, .menu-icon-btn, .menu-logout-btn, .menu-confirm-btn, .menu-sign-hit, .menu-toggle, .menu-settings-close, .palette-btn';

  if (audio) {
    screenMenu.addEventListener('pointerover', (e) => {
      if (e.pointerType === 'touch') return;
      const el = e.target.closest ? e.target.closest(SOUND_SEL) : null;
      if (!el || el.disabled) return;
      if (e.relatedTarget && el.contains(e.relatedTarget)) return;
      audio.playUiHover();
    });

    screenMenu.addEventListener('click', (e) => {
      const el = e.target.closest ? e.target.closest(SOUND_SEL) : null;
      if (!el || el.disabled) return;
      if (el.classList.contains('palette-btn')) return; // el selector de color ya tiene su propio sonido
      let kind = 'default';
      if (el.id === 'btn-start-game') kind = 'primary';
      else if (el.classList.contains('menu-toggle') || el.classList.contains('menu-settings-close') || el.id === 'btn-menu-settings') kind = 'soft';
      audio.playUiClick(kind);
    });
  }

  // ------------------------------------------------------------------
  // 6. Monitor de rendimiento: si el menú va lento recorta efectos por niveles
  //    (solo baja de nivel, nunca sube; se re-evalúa en cada sesión)
  // ------------------------------------------------------------------
  const perf = (function () {
    let level = 0;
    let active = false;
    let raf = 0;
    let startAt = 0;
    let winStart = 0;
    let lastNow = 0;
    let frames = 0;
    let bad = 0;

    function apply(l) {
      level = l;
      screenMenu.classList.toggle('fx-lite', l >= 1);
      screenMenu.classList.toggle('fx-min', l >= 2);
      try { sessionStorage.setItem('chrono_menu_fx', String(l)); } catch (e) {}
    }

    try { apply(Math.min(2, parseInt(sessionStorage.getItem('chrono_menu_fx'), 10) || 0)); } catch (e) {}

    function resetWindow(now) {
      winStart = now;
      frames = 0;
    }

    function loop(now) {
      if (!active) return;
      raf = requestAnimationFrame(loop);
      // Margen inicial: animación de entrada y carga de armas 3D no cuentan
      const startBtn = $('btn-start-game');
      if (now - startAt < 4000 || document.hidden || (startBtn && startBtn.disabled) || now - lastNow > 250) {
        lastNow = now;
        resetWindow(now);
        return;
      }
      lastNow = now;
      frames++;
      if (now - winStart >= 2000) {
        const fps = frames / ((now - winStart) / 1000);
        if (fps < 38 && level < 2) {
          bad++;
          if (bad >= 2) { apply(level + 1); bad = 0; }
        } else {
          bad = 0;
        }
        resetWindow(now);
      }
    }

    return {
      start() {
        if (active || level >= 2) return;
        active = true;
        startAt = lastNow = performance.now();
        bad = 0;
        resetWindow(startAt);
        raf = requestAnimationFrame(loop);
      },
      stop() {
        active = false;
        cancelAnimationFrame(raf);
      }
    };
  })();

  // ------------------------------------------------------------------
  // 7. Ciclo de vida: música, ambiente y partículas según la pantalla activa
  // ------------------------------------------------------------------
  const allScreens = Array.prototype.slice.call(document.querySelectorAll('.screen'));
  let lastActiveId = null;

  function activeScreenId() {
    for (let i = 0; i < allScreens.length; i++) {
      if (allScreens[i].classList.contains('active')) return allScreens[i].id;
    }
    return '';
  }

  function syncScreen() {
    const id = activeScreenId();
    if (id === lastActiveId) return;
    lastActiveId = id;

    if (id === 'screen-main-menu') {
      particles.start();
      perf.start();
      if (audio) {
        audio.startMenuMusic();
        audio.startMenuAmbience();
      }
      return;
    }

    particles.stop();
    perf.stop();
    closeSettings();
    closeLogoutModal();
    if (!audio) return;
    audio.stopMenuAmbience();
    // La música sigue sonando al pasar por Tienda e Instrucciones; se apaga en el acceso y en partida
    if (id !== 'screen-shop' && id !== 'screen-instructions') {
      audio.stopMenuMusic();
    }
  }

  if ('MutationObserver' in window) {
    const mo = new MutationObserver(syncScreen);
    allScreens.forEach((s) => mo.observe(s, { attributes: true, attributeFilter: ['class'] }));
  }
  syncScreen();
})();
