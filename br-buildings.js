/**
 * CHRONO-BULLET — PAQUETE ARQUITECTÓNICO 2D REALISTA + PUERTAS Y MUEBLES 3D (v3)
 * Módulo independiente (window.ChronoBRBuildingPack) — optimizado con static batching.
 *
 * Filosofía híbrida (estilo Free Fire / Blood Strike):
 *  - CASAS EN 2D HD (512×512): fachadas planas ligeras con altísimo detalle 2D pintado
 *    (estuco, ladrillo, ventanas decorativas con reflejo y cortinas, contraventanas pintadas,
 *    molduras, zócalo, cimiento de piedra, manchas de lluvia y papel tapiz/madera interior).
 *  - PUERTAS EN 3D REALES: hoja de puerta con textura 2D de tableros de madera/acero,
 *    manija metálica 3D y bisagra articulada que se abre suavemente al acercarse jugador o bots.
 *  - MUEBLES EN 3D REALES (todo en batch -> 0 draw calls extra): sillas, mesas de comedor,
 *    escritorios de oficina, sofás, camas, estanterías de tienda, mostradores y bancos de parque.
 */
(function (global) {
  'use strict';

  let _packCache = null;

  function mulberry32(seed) {
    let a = seed >>> 0;
    return function () {
      a |= 0;
      a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function makeCanvas(w, h) {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    return c;
  }

  function toTex(canvas, rx = 1, ry = 1, isMobile = false) {
    const t = new THREE.CanvasTexture(canvas);
    t.wrapS = THREE.RepeatWrapping;
    t.wrapT = THREE.RepeatWrapping;
    if (rx !== 1 || ry !== 1) t.repeat.set(rx, ry);
    t.anisotropy = isMobile ? 2 : 4;
    t.encoding = THREE.LinearEncoding;
    t.needsUpdate = true;
    return t;
  }

  // ------------------------------------------------------------
  // 1. FACHADAS DE CASAS EN 2D HD (512×512) — DETALLE 2D COMPLETO
  //    (estuco, molduras, ventanas pintadas con persianas/cortinas,
  //     contraventanas 2D, zócalo, cimiento de piedra y bajante)
  // ------------------------------------------------------------
  function createHouseFacadeCanvas(opts) {
    const S = 512;
    const c = makeCanvas(S, S);
    const ctx = c.getContext('2d');
    const r = mulberry32(opts.seed || 101);

    // Base de estuco con degradado natural
    const grad = ctx.createLinearGradient(0, 0, 0, S);
    grad.addColorStop(0.0, opts.wallTop);
    grad.addColorStop(0.62, opts.wallMid);
    grad.addColorStop(1.0, opts.wallBot);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, S, S);

    // Textura fina de yeso/estuco + manchas suaves de sol y lluvia
    for (let i = 0; i < 2200; i++) {
      ctx.fillStyle = r() > 0.48 ? 'rgba(255,255,255,0.068)' : 'rgba(58,44,30,0.064)';
      ctx.fillRect(r() * S, r() * (S - 110), 2 + r() * 9, 2 + r() * 7);
    }
    for (let i = 0; i < 12; i++) {
      const gx = r() * S, gy = 60 + r() * 240, rad = 26 + r() * 52;
      const g = ctx.createRadialGradient(gx, gy, 2, gx, gy, rad);
      g.addColorStop(0, 'rgba(65,50,35,0.075)');
      g.addColorStop(1, 'rgba(65,50,35,0)');
      ctx.fillStyle = g;
      ctx.fillRect(gx - rad, gy - rad, rad * 2, rad * 2);
    }

    // Cornisa superior 2D con sombra profunda de alero, banda y dentículos
    ctx.fillStyle = 'rgba(18, 16, 14, 0.42)';
    ctx.fillRect(0, 0, S, 20);
    ctx.fillStyle = opts.trimColor;
    ctx.fillRect(0, 18, S, 20);
    ctx.fillStyle = 'rgba(250,246,238,0.85)';
    for (let dx = 6; dx < S; dx += 18) ctx.fillRect(dx, 24, 9, 10);
    ctx.fillStyle = '#f6f1e7';
    ctx.fillRect(0, 38, S, 7);
    ctx.fillStyle = 'rgba(0,0,0,0.24)';
    ctx.fillRect(0, 45, S, 6);

    // Escurrimientos sutiles de lluvia
    for (let x = 14; x < S; x += 22) {
      if (r() < 0.5) {
        const len = 30 + r() * 82;
        const sg = ctx.createLinearGradient(0, 48, 0, 48 + len);
        sg.addColorStop(0, 'rgba(40,34,26,0.15)');
        sg.addColorStop(1, 'rgba(40,34,26,0)');
        ctx.fillStyle = sg;
        ctx.fillRect(x, 48, 3 + r() * 5, len);
      }
    }

    // Esquineros de piedra labrada 2D
    const drawQuoin = (alignRight) => {
      for (let y = 54; y < 386; y += 34) {
        const bw = (Math.floor(y / 34) % 2 === 0) ? 26 : 18;
        const x = alignRight ? (S - bw) : 0;
        ctx.fillStyle = 'rgba(246, 241, 232, 0.65)';
        ctx.fillRect(x, y, bw, 30);
        ctx.fillStyle = 'rgba(255,255,255,0.28)';
        ctx.fillRect(x, y, bw, 4);
        ctx.strokeStyle = 'rgba(45, 40, 34, 0.36)';
        ctx.lineWidth = 2;
        ctx.strokeRect(x, y, bw, 30);
      }
    };
    drawQuoin(false);
    drawQuoin(true);

    // Ventanita arquitectónica pintada en 2D (con marco, contraventanas de lamas, cristal, cortina y macetero)
    // Aporta gran realismo 2D sin añadir geometría 3D en las paredes de la casa!
    const drawPaintedWindow = (wx, wy, ww, wh) => {
      // Sombra proyectada por la ventana y contraventanas
      ctx.fillStyle = 'rgba(0,0,0,0.20)';
      ctx.fillRect(wx - 28, wy + 4, ww + 60, wh + 14);
      // Contraventanas 2D izquierda y derecha
      const shW = 28;
      for (const sx of [wx - shW - 2, wx + ww + 2]) {
        ctx.fillStyle = opts.shutterColor || '#2c4a3c';
        ctx.fillRect(sx, wy, shW, wh);
        ctx.strokeStyle = '#182920';
        ctx.lineWidth = 2;
        ctx.strokeRect(sx, wy, shW, wh);
        ctx.fillStyle = 'rgba(0,0,0,0.32)';
        for (let ly = wy + 8; ly < wy + wh - 6; ly += 8) ctx.fillRect(sx + 4, ly, shW - 8, 3);
      }
      // Cristal con reflejo de cielo + cortina interior
      const wg = ctx.createLinearGradient(wx, wy, wx + ww, wy + wh);
      wg.addColorStop(0.0, '#1e3a56');
      wg.addColorStop(0.45, '#4c86b2');
      wg.addColorStop(0.65, '#7cb8dd');
      wg.addColorStop(1.0, '#182b3e');
      ctx.fillStyle = wg;
      ctx.fillRect(wx, wy, ww, wh);
      // Cortinas cálidas interiores
      ctx.fillStyle = 'rgba(248,236,210,0.42)';
      ctx.fillRect(wx + 3, wy + 3, 18, wh - 6);
      ctx.fillRect(wx + ww - 21, wy + 3, 18, wh - 6);
      // Reflejo diagonal del cristal
      ctx.fillStyle = 'rgba(255,255,255,0.22)';
      ctx.beginPath();
      ctx.moveTo(wx + 12, wy); ctx.lineTo(wx + 32, wy);
      ctx.lineTo(wx + 14, wy + wh); ctx.lineTo(wx, wy + wh);
      ctx.closePath(); ctx.fill();
      // Marco blanco y cruz central
      ctx.strokeStyle = '#f3eee4';
      ctx.lineWidth = 5;
      ctx.strokeRect(wx, wy, ww, wh);
      ctx.fillStyle = '#f3eee4';
      ctx.fillRect(wx + ww * 0.5 - 2, wy, 4, wh);
      ctx.fillRect(wx, wy + wh * 0.48 - 2, ww, 4);
      // Alféizar de piedra y macetero 2D con flores
      ctx.fillStyle = '#d8d2c6';
      ctx.fillRect(wx - 8, wy + wh, ww + 16, 10);
      ctx.fillStyle = '#8f472d';
      ctx.fillRect(wx + 6, wy + wh + 6, ww - 12, 16);
      ctx.fillStyle = '#3b7a32';
      for (let fx = wx + 12; fx < wx + ww - 12; fx += 14) {
        ctx.beginPath(); ctx.arc(fx, wy + wh + 6, 8, Math.PI, 0); ctx.fill();
      }
      ctx.fillStyle = '#f43f5e';
      for (let fx = wx + 18; fx < wx + ww - 16; fx += 22) {
        ctx.beginPath(); ctx.arc(fx, wy + wh + 3, 3, 0, Math.PI * 2); ctx.fill();
      }
    };
    if (opts.withPaintedWindows !== false) {
      drawPaintedWindow(118, 102, 86, 104);
      drawPaintedWindow(312, 102, 86, 104);
    }

    // Zócalo medio con paneles rebajados
    ctx.fillStyle = opts.wainscotColor;
    ctx.fillRect(0, 314, S, 88);
    ctx.fillStyle = '#f5f0e6';
    ctx.fillRect(0, 306, S, 9);
    ctx.fillStyle = 'rgba(0,0,0,0.24)';
    ctx.fillRect(0, 315, S, 5);

    for (let px = 38; px < S - 46; px += 112) {
      ctx.strokeStyle = 'rgba(255,255,255,0.26)';
      ctx.lineWidth = 2;
      ctx.strokeRect(px, 328, 92, 56);
      ctx.strokeStyle = 'rgba(0,0,0,0.20)';
      ctx.strokeRect(px + 2, 330, 92, 56);
    }

    // Cimiento de piedra con musgo en la base
    ctx.fillStyle = '#4e5359';
    ctx.fillRect(0, 402, S, 110);
    ctx.fillStyle = '#2d3238';
    ctx.fillRect(0, 398, S, 6);
    for (let row = 0; row < 4; row++) {
      const y = 406 + row * 26;
      const off = (row % 2) * 24;
      for (let x = -24; x < S + 24; x += 48) {
        const shade = Math.floor(94 + (r() - 0.5) * 34);
        ctx.fillStyle = `rgb(${shade + 7},${shade + 4},${shade})`;
        ctx.fillRect(x + off + 2, y + 2, 44, 22);
        ctx.fillStyle = 'rgba(255,255,255,0.14)';
        ctx.fillRect(x + off + 2, y + 2, 44, 4);
      }
    }
    const baseG = ctx.createLinearGradient(0, 464, 0, S);
    baseG.addColorStop(0, 'rgba(30,42,22,0)');
    baseG.addColorStop(1, 'rgba(26,40,18,0.50)');
    ctx.fillStyle = baseG;
    ctx.fillRect(0, 464, S, 48);

    // Bajante metálica lateral 2D
    ctx.fillStyle = '#444e59';
    ctx.fillRect(S - 42, 42, 10, 468);
    ctx.fillStyle = 'rgba(255,255,255,0.24)';
    ctx.fillRect(S - 40, 42, 3, 468);
    return c;
  }

  // Fachada de casa de ladrillo 2D HD
  function createResidentialBrickCanvas() {
    const S = 512;
    const c = makeCanvas(S, S);
    const ctx = c.getContext('2d');
    const r = mulberry32(414);

    ctx.fillStyle = '#bcb2a4';
    ctx.fillRect(0, 0, S, S);

    const rows = 18, bh = 398 / rows, bw = 48;
    for (let row = 0; row < rows; row++) {
      const y = row * bh, off = (row % 2) * (bw * 0.5);
      for (let x = -bw; x < S + bw; x += bw) {
        const v = (r() - 0.5) * 34;
        ctx.fillStyle = `rgb(${Math.min(220, Math.max(95, Math.round(154 + v)))},${Math.min(140, Math.max(46, Math.round(70 + v * 0.48)))},${Math.min(120, Math.max(38, Math.round(54 + v * 0.36)))})`;
        ctx.fillRect(x + off + 2, y + 2, bw - 4, bh - 4);
        ctx.fillStyle = 'rgba(255,255,255,0.09)';
        ctx.fillRect(x + off + 2, y + 2, bw - 4, 3);
      }
    }
    ctx.fillStyle = 'rgba(15,15,15,0.35)'; ctx.fillRect(0, 0, S, 18);
    ctx.fillStyle = '#eae4d8'; ctx.fillRect(0, 16, S, 20);
    ctx.fillStyle = 'rgba(0,0,0,0.22)'; ctx.fillRect(0, 36, S, 6);

    // 2 ventanas urbanas 2D con dintel de piedra
    for (const wx of [92, 314]) {
      ctx.fillStyle = '#dcd5c6'; ctx.fillRect(wx - 8, 92, 112, 12);
      ctx.fillStyle = '#dcd5c6'; ctx.fillRect(wx - 8, 224, 112, 10);
      const wg = ctx.createLinearGradient(wx, 104, wx + 96, 224);
      wg.addColorStop(0, '#1e3a54'); wg.addColorStop(0.5, '#4b86b4'); wg.addColorStop(1, '#182b3e');
      ctx.fillStyle = wg; ctx.fillRect(wx, 104, 96, 120);
      ctx.strokeStyle = '#efeae0'; ctx.lineWidth = 5; ctx.strokeRect(wx, 104, 96, 120);
      ctx.fillStyle = '#efeae0'; ctx.fillRect(wx + 46, 104, 4, 120); ctx.fillRect(wx, 162, 96, 4);
    }

    ctx.fillStyle = '#6c7074'; ctx.fillRect(0, 398, S, 114);
    ctx.fillStyle = '#dcd5c6'; ctx.fillRect(0, 390, S, 10);
    for (let row = 0; row < 4; row++) {
      const y = 404 + row * 27, off = (row % 2) * 32;
      for (let x = -32; x < S + 32; x += 64) {
        const s = Math.floor(114 + (r() - 0.5) * 28);
        ctx.fillStyle = `rgb(${s + 4},${s + 2},${s})`;
        ctx.fillRect(x + off + 2, y + 2, 60, 23);
      }
    }
    return c;
  }

  // ------------------------------------------------------------
  // 2. FACHADAS URBANAS DE CIUDAD CRONAL (CRISTAL, OFICINA, TIENDA, HOSPITAL, HOTEL)
  // ------------------------------------------------------------
  function createUrbanBuildingCanvas(accentHex = '#38bdf8', labelText = null) {
    const S = 512;
    const c = makeCanvas(S, S);
    const ctx = c.getContext('2d');
    const r = mulberry32(204);

    const g = ctx.createLinearGradient(0, 0, 0, S);
    g.addColorStop(0, '#d6dde5'); g.addColorStop(0.55, '#bac4cf'); g.addColorStop(1, '#7c8792');
    ctx.fillStyle = g; ctx.fillRect(0, 0, S, S);

    for (let row = 0; row < 4; row++) {
      for (let col = 0; col < 4; col++) {
        const x = col * 128, y = row * 128;
        ctx.strokeStyle = 'rgba(30,40,50,0.44)'; ctx.lineWidth = 3;
        ctx.strokeRect(x + 2, y + 2, 124, 124);
      }
    }

    for (let col = 0; col < 4; col++) {
      const wx = col * 128 + 16, wy = 66, ww = 96, wh = 86;
      const wg = ctx.createLinearGradient(wx, wy, wx + ww, wy + wh);
      wg.addColorStop(0, '#1d3a54'); wg.addColorStop(0.45, '#3b739c'); wg.addColorStop(0.58, '#6cb2db'); wg.addColorStop(1, '#182b3d');
      ctx.fillStyle = wg; ctx.fillRect(wx, wy, ww, wh);
      ctx.fillStyle = 'rgba(255,255,255,0.22)';
      ctx.beginPath(); ctx.moveTo(wx + 10, wy); ctx.lineTo(wx + 32, wy); ctx.lineTo(wx + 12, wy + wh); ctx.lineTo(wx, wy + wh); ctx.closePath(); ctx.fill();
      if (col % 2 === 0) { ctx.fillStyle = 'rgba(245,215,150,0.24)'; ctx.fillRect(wx + 4, wy + 4, ww - 8, 28); }
      ctx.strokeStyle = '#25313e'; ctx.lineWidth = 4; ctx.strokeRect(wx, wy, ww, wh);
      ctx.fillStyle = '#25313e'; ctx.fillRect(wx + ww * 0.5 - 2, wy, 4, wh);
    }

    for (let i = 0; i < 1000; i++) {
      ctx.fillStyle = r() > 0.5 ? 'rgba(255,255,255,0.05)' : 'rgba(25,32,40,0.06)';
      ctx.fillRect(r() * S, r() * S, 2 + r() * 5, 2 + r() * 4);
    }

    ctx.fillStyle = '#222d3a'; ctx.fillRect(0, 0, S, 38);
    ctx.fillStyle = accentHex; ctx.fillRect(0, 38, S, 7);
    if (labelText) {
      ctx.fillStyle = '#0f253a'; ctx.fillRect(54, 180, S - 108, 62);
      ctx.strokeStyle = accentHex; ctx.lineWidth = 4; ctx.strokeRect(54, 180, S - 108, 62);
      ctx.fillStyle = '#f0f9ff'; ctx.font = 'bold 30px sans-serif'; ctx.textAlign = 'center';
      ctx.fillText(labelText, S * 0.5, 222);
    }

    ctx.fillStyle = '#2b3948'; ctx.fillRect(0, 354, S, 42);
    ctx.fillStyle = '#e5a928'; ctx.fillRect(0, 348, S, 6);
    ctx.fillStyle = '#47515c'; ctx.fillRect(0, 396, S, 116);
    for (let x = 0; x < S; x += 64) {
      ctx.strokeStyle = 'rgba(18,24,30,0.45)'; ctx.lineWidth = 2; ctx.strokeRect(x, 398, 64, 112);
    }
    return c;
  }

  function createUrbanGlassCanvas() {
    const S = 512;
    const c = makeCanvas(S, S);
    const ctx = c.getContext('2d');
    const r = mulberry32(808);
    ctx.fillStyle = '#1e2c3a'; ctx.fillRect(0, 0, S, S);
    const cols = 4, rows = 4, cw = S / cols, rh = 380 / rows;
    for (let row = 0; row < rows; row++) {
      for (let col = 0; col < cols; col++) {
        const x = col * cw + 6, y = 24 + row * rh + 6, w = cw - 12, h = rh - 12;
        const g = ctx.createLinearGradient(x, y, x + w, y + h);
        const lit = r() < 0.35;
        g.addColorStop(0.0, lit ? '#3d6988' : '#244766');
        g.addColorStop(0.45, lit ? '#7ec3e6' : '#4a8ab8');
        g.addColorStop(0.65, lit ? '#cbe8f8' : '#73b3dc');
        g.addColorStop(1.0, '#18324a');
        ctx.fillStyle = g; ctx.fillRect(x, y, w, h);
        ctx.fillStyle = 'rgba(255,255,255,0.20)';
        ctx.beginPath(); ctx.moveTo(x + 8, y); ctx.lineTo(x + 36, y); ctx.lineTo(x + 14, y + h); ctx.lineTo(x, y + h); ctx.closePath(); ctx.fill();
        if (lit) { ctx.fillStyle = 'rgba(255,220,145,0.28)'; ctx.fillRect(x + 6, y + h * 0.52, w - 12, h * 0.38); }
        ctx.fillStyle = '#2c3d4f'; ctx.fillRect(x, y + h * 0.5 - 2, w, 4);
      }
      ctx.fillStyle = '#334454'; ctx.fillRect(0, 24 + row * rh - 3, S, 8);
    }
    ctx.fillStyle = '#15202b'; ctx.fillRect(0, 0, S, 24);
    ctx.fillStyle = '#38e8ff'; ctx.fillRect(0, 20, S, 4);
    ctx.fillStyle = '#53606e'; ctx.fillRect(0, 404, S, 108);
    return c;
  }

  function createUrbanShopCanvas(title = 'CHRONO MARKET', accent = '#38e8ff') {
    const S = 512;
    const c = makeCanvas(S, S);
    const ctx = c.getContext('2d');
    const r = mulberry32(519);
    ctx.fillStyle = '#e7dfd0'; ctx.fillRect(0, 0, S, S);
    for (let i = 0; i < 1200; i++) {
      ctx.fillStyle = r() > 0.5 ? 'rgba(255,255,255,0.07)' : 'rgba(65,55,40,0.06)';
      ctx.fillRect(r() * S, r() * 340, 3 + r() * 8, 2 + r() * 6);
    }
    ctx.fillStyle = '#1f2937'; ctx.fillRect(0, 0, S, 44);
    ctx.fillStyle = '#f59e0b'; ctx.fillRect(0, 44, S, 8);
    ctx.fillStyle = '#0f2942'; ctx.fillRect(34, 76, S - 68, 74);
    ctx.strokeStyle = accent; ctx.lineWidth = 4; ctx.strokeRect(34, 76, S - 68, 74);
    ctx.fillStyle = '#e6fbff'; ctx.font = 'bold 32px sans-serif'; ctx.textAlign = 'center';
    ctx.fillText(title, S * 0.5, 125);
    ctx.fillStyle = '#c8d6df'; ctx.fillRect(0, 340, S, 172);
    ctx.strokeStyle = 'rgba(40,60,78,0.28)'; ctx.lineWidth = 2;
    for (let y = 340; y < S; y += 34) for (let x = 0; x < S; x += 64) ctx.strokeRect(x, y, 64, 34);
    ctx.fillStyle = '#374151'; ctx.fillRect(0, 476, S, 36);
    return c;
  }

  // ------------------------------------------------------------
  // 3. CABAÑA DE TRONCOS 2D HD + TEJAS + PUERTAS 3D TEXTURIZADAS
  // ------------------------------------------------------------
  function createCabinLogsCanvas() {
    const S = 512;
    const c = makeCanvas(S, S);
    const ctx = c.getContext('2d');
    const r = mulberry32(733);
    const logH = 42;
    for (let row = 0; row < 10; row++) {
      const y = row * logH, tone = (r() - 0.5) * 18;
      const g = ctx.createLinearGradient(0, y, 0, y + logH);
      g.addColorStop(0.00, '#2a160a');
      g.addColorStop(0.10, `rgb(${132 + tone},${80 + tone * 0.6},${42 + tone * 0.4})`);
      g.addColorStop(0.32, `rgb(${182 + tone},${122 + tone * 0.6},${70 + tone * 0.4})`);
      g.addColorStop(0.68, `rgb(${140 + tone},${88 + tone * 0.6},${46 + tone * 0.4})`);
      g.addColorStop(0.92, '#4a2a14');
      g.addColorStop(1.00, '#201106');
      ctx.fillStyle = g; ctx.fillRect(0, y, S, logH);
      ctx.fillStyle = 'rgba(225, 210, 182, 0.30)'; ctx.fillRect(0, y + logH - 2, S, 2);
      for (let k = 0; k < 14; k++) {
        ctx.fillStyle = r() > 0.35 ? 'rgba(42,20,6,0.18)' : 'rgba(255,222,178,0.12)';
        ctx.fillRect(r() * S, y + 6 + r() * (logH - 12), 28 + r() * 88, 2);
      }
    }
    for (const sx of [0, S - 30]) {
      ctx.fillStyle = '#4e2e16'; ctx.fillRect(sx, 0, 30, 420);
      ctx.strokeStyle = '#241408'; ctx.lineWidth = 3; ctx.strokeRect(sx + 1, 1, 28, 418);
    }
    ctx.fillStyle = '#56554e'; ctx.fillRect(0, 420, S, 92);
    for (let row = 0; row < 3; row++) {
      const y = 424 + row * 29, off = (row % 2) * 26;
      for (let x = -26; x < S + 26; x += 52) {
        const v = Math.floor(110 + (r() - 0.5) * 38);
        ctx.fillStyle = `rgb(${v + 8},${v + 4},${v - 4})`;
        ctx.fillRect(x + off + 3, y + 2, 46, 24);
        ctx.strokeStyle = '#2f2e2a'; ctx.lineWidth = 2; ctx.strokeRect(x + off + 3, y + 2, 46, 24);
      }
    }
    return c;
  }

  function createClayTilesCanvas(slateMode = false) {
    const S = 512;
    const c = makeCanvas(S, S);
    const ctx = c.getContext('2d');
    const r = mulberry32(slateMode ? 699 : 621);
    ctx.fillStyle = slateMode ? '#2b323b' : '#54241a'; ctx.fillRect(0, 0, S, S);
    const rows = 14, cols = 12, rh = S / rows, cw = S / cols;
    for (let row = 0; row < rows; row++) {
      const y = row * rh, off = (row % 2) * (cw * 0.5);
      for (let col = -1; col <= cols; col++) {
        const x = col * cw + off, v = Math.floor((r() - 0.5) * 30);
        const tg = ctx.createLinearGradient(x, y, x + cw, y);
        if (slateMode) {
          tg.addColorStop(0.0, `rgb(${54 + v},${62 + v},${74 + v})`);
          tg.addColorStop(0.5, `rgb(${78 + v},${88 + v},${102 + v})`);
          tg.addColorStop(1.0, `rgb(${48 + v},${56 + v},${68 + v})`);
        } else {
          tg.addColorStop(0.0, `rgb(${94 + v},${42 + Math.floor(v * 0.5)},${30 + Math.floor(v * 0.4)})`);
          tg.addColorStop(0.45, `rgb(${160 + v},${74 + Math.floor(v * 0.5)},${48 + Math.floor(v * 0.4)})`);
          tg.addColorStop(1.0, `rgb(${84 + v},${36 + Math.floor(v * 0.5)},${26 + Math.floor(v * 0.4)})`);
        }
        ctx.fillStyle = tg; ctx.fillRect(x + 1, y + 1, cw - 2, rh - 3);
      }
      ctx.fillStyle = 'rgba(18, 8, 4, 0.50)'; ctx.fillRect(0, y + rh - 4, S, 4);
    }
    return c;
  }

  // Textura 2D para hojas de PUERTA 3D (madera clásica con paneles rebajados o puerta urbana moderna con vidrio)
  function createDoorLeafCanvas(modern = false) {
    const c = makeCanvas(256, 512);
    const ctx = c.getContext('2d');
    if (modern) {
      const g = ctx.createLinearGradient(0, 0, 256, 512);
      g.addColorStop(0, '#364656'); g.addColorStop(0.5, '#283644'); g.addColorStop(1, '#1c2630');
      ctx.fillStyle = g; ctx.fillRect(0, 0, 256, 512);
      ctx.strokeStyle = '#64748b'; ctx.lineWidth = 10; ctx.strokeRect(5, 5, 246, 502);
      // Cristal superior moderno
      const wg = ctx.createLinearGradient(34, 34, 222, 260);
      wg.addColorStop(0, '#2a5678'); wg.addColorStop(0.5, '#73bce0'); wg.addColorStop(1, '#1d3c56');
      ctx.fillStyle = wg; ctx.fillRect(34, 36, 188, 220);
      ctx.strokeStyle = '#cbd5e1'; ctx.lineWidth = 4; ctx.strokeRect(34, 36, 188, 220);
      // Panel metálico inferior con placa de empuje
      ctx.fillStyle = '#1f2b36'; ctx.fillRect(34, 286, 188, 186);
      ctx.strokeStyle = '#475569'; ctx.lineWidth = 4; ctx.strokeRect(34, 286, 188, 186);
      ctx.fillStyle = '#cbd5e1'; ctx.fillRect(24, 464, 208, 32);
    } else {
      const g = ctx.createLinearGradient(0, 0, 256, 0);
      g.addColorStop(0, '#6a3e22'); g.addColorStop(0.5, '#8c5530'); g.addColorStop(1, '#5e351c');
      ctx.fillStyle = g; ctx.fillRect(0, 0, 256, 512);
      ctx.strokeStyle = '#3b2110'; ctx.lineWidth = 12; ctx.strokeRect(6, 6, 244, 500);
      // 4 paneles tallados clásicos de puerta residencial
      const panels = [[28, 34, 88, 195], [140, 34, 88, 195], [28, 272, 88, 198], [140, 272, 88, 198]];
      for (const [px, py, pw, ph] of panels) {
        ctx.fillStyle = '#754424'; ctx.fillRect(px, py, pw, ph);
        ctx.strokeStyle = '#3d2210'; ctx.lineWidth = 5; ctx.strokeRect(px, py, pw, ph);
        ctx.strokeStyle = 'rgba(255,210,165,0.22)'; ctx.lineWidth = 3; ctx.strokeRect(px + 5, py + 5, pw - 10, ph - 10);
      }
      // Mirilla dorada arriba
      ctx.fillStyle = '#eab308'; ctx.beginPath(); ctx.arc(128, 128, 8, 0, Math.PI * 2); ctx.fill();
    }
    return c;
  }

  // Esfera de reloj gigante para la Torre del Reloj de Ciudad Cronal
  function createClockFaceCanvas() {
    const S = 256;
    const c = makeCanvas(S, S);
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#111b2e'; ctx.fillRect(0, 0, S, S);
    ctx.beginPath(); ctx.arc(128, 128, 114, 0, Math.PI * 2);
    ctx.fillStyle = '#f8f1dc'; ctx.fill();
    ctx.lineWidth = 14; ctx.strokeStyle = '#d99b26'; ctx.stroke();
    ctx.strokeStyle = '#1e293b'; ctx.lineWidth = 5;
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(128 + Math.cos(a) * 84, 128 + Math.sin(a) * 84);
      ctx.lineTo(128 + Math.cos(a) * 102, 128 + Math.sin(a) * 102);
      ctx.stroke();
    }
    // Manecillas en 10:10
    ctx.strokeStyle = '#0f172a'; ctx.lineWidth = 10; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(128, 128); ctx.lineTo(84, 96); ctx.stroke();
    ctx.lineWidth = 7;
    ctx.beginPath(); ctx.moveTo(128, 128); ctx.lineTo(186, 86); ctx.stroke();
    ctx.fillStyle = '#eab308'; ctx.beginPath(); ctx.arc(128, 128, 11, 0, Math.PI * 2); ctx.fill();
    return c;
  }

  function createInteriorTileCanvas() {
    const S = 256;
    const c = makeCanvas(S, S);
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#8f969c'; ctx.fillRect(0, 0, S, S);
    for (let y = 0; y < 4; y++) {
      for (let x = 0; x < 4; x++) {
        ctx.fillStyle = (x + y) % 2 === 0 ? '#cec9bd' : '#bab5a8';
        ctx.fillRect(x * 64 + 2, y * 64 + 2, 60, 60);
      }
    }
    return c;
  }

  function createBrickChimneyCanvas() {
    const S = 256;
    const c = makeCanvas(S, S);
    const ctx = c.getContext('2d');
    const r = mulberry32(991);
    ctx.fillStyle = '#6c625a'; ctx.fillRect(0, 0, S, S);
    for (let row = 0; row < 10; row++) {
      const y = row * 26, off = (row % 2) * 24;
      for (let x = -24; x < S + 24; x += 48) {
        const v = Math.floor((r() - 0.5) * 30);
        ctx.fillStyle = `rgb(${140 + v},${64 + Math.floor(v * 0.5)},${50 + Math.floor(v * 0.4)})`;
        ctx.fillRect(x + off + 2, y + 2, 44, 22);
      }
    }
    return c;
  }

  function getMaterials(isMobile = false) {
    if (_packCache) return _packCache;

    const houseCreamTex = toTex(createHouseFacadeCanvas({
      seed: 101, wallTop: '#f0e6d2', wallMid: '#e1d4bc', wallBot: '#c8b89d',
      trimColor: '#9c412d', wainscotColor: '#cab99e', shutterColor: '#2d4a3a'
    }), 2, 1, isMobile);

    const houseBlueTex = toTex(createHouseFacadeCanvas({
      seed: 202, wallTop: '#dde8f0', wallMid: '#c6d6e2', wallBot: '#a7b8c8',
      trimColor: '#2c4f6e', wainscotColor: '#9eb5c6', shutterColor: '#213a52'
    }), 2, 1, isMobile);

    const houseOchreTex = toTex(createHouseFacadeCanvas({
      seed: 303, wallTop: '#eed9af', wallMid: '#ddba84', wallBot: '#c1a270',
      trimColor: '#4c6142', wainscotColor: '#c8a572', shutterColor: '#4a3524'
    }), 2, 1, isMobile);

    const houseSageTex = toTex(createHouseFacadeCanvas({
      seed: 404, wallTop: '#dce6d4', wallMid: '#c4d4b8', wallBot: '#a6b89a',
      trimColor: '#5c422c', wainscotColor: '#a2b695', shutterColor: '#3d2a1b'
    }), 2, 1, isMobile);

    const houseBrickTex    = toTex(createResidentialBrickCanvas(), 2, 1, isMobile);
    const urbanTex         = toTex(createUrbanBuildingCanvas('#38bdf8', null), 2, 1, isMobile);
    const urbanHospitalTex = toTex(createUrbanBuildingCanvas('#ef4444', 'HOSPITAL +'), 2, 1, isMobile);
    const urbanPoliceTex   = toTex(createUrbanBuildingCanvas('#3b82f6', 'POLICIA'), 2, 1, isMobile);
    const urbanGlassTex    = toTex(createUrbanGlassCanvas(), 2, 1, isMobile);
    const urbanShopTex     = toTex(createUrbanShopCanvas('CHRONO MARKET', '#38e8ff'), 2, 1, isMobile);
    const urbanHotelTex    = toTex(createUrbanShopCanvas('HOTEL CRONAL', '#fbbf24'), 2, 1, isMobile);
    const cabinTex         = toTex(createCabinLogsCanvas(), 2, 1, isMobile);
    const clayTilesTex     = toTex(createClayTilesCanvas(false), 2, 2, isMobile);
    const slateRoofTex     = toTex(createClayTilesCanvas(true), 2, 2, isMobile);
    const floorTileTex     = toTex(createInteriorTileCanvas(), 3, 3, isMobile);
    const chimneyTex       = toTex(createBrickChimneyCanvas(), 1, 2, isMobile);
    const doorWoodTex      = toTex(createDoorLeafCanvas(false), 1, 1, isMobile);
    const doorModernTex    = toTex(createDoorLeafCanvas(true), 1, 1, isMobile);
    const clockFaceTex     = toTex(createClockFaceCanvas(), 1, 1, isMobile);

    _packCache = {
      houseCream:    new THREE.MeshLambertMaterial({ map: houseCreamTex }),
      houseBlue:     new THREE.MeshLambertMaterial({ map: houseBlueTex }),
      houseOchre:    new THREE.MeshLambertMaterial({ map: houseOchreTex }),
      houseSage:     new THREE.MeshLambertMaterial({ map: houseSageTex }),
      houseBrick:    new THREE.MeshLambertMaterial({ map: houseBrickTex }),
      urbanWall:     new THREE.MeshLambertMaterial({ map: urbanTex }),
      urbanHospital: new THREE.MeshLambertMaterial({ map: urbanHospitalTex }),
      urbanPolice:   new THREE.MeshLambertMaterial({ map: urbanPoliceTex }),
      urbanGlass:    new THREE.MeshLambertMaterial({ map: urbanGlassTex }),
      urbanShop:     new THREE.MeshLambertMaterial({ map: urbanShopTex }),
      urbanHotel:    new THREE.MeshLambertMaterial({ map: urbanHotelTex }),
      cabinWall:     new THREE.MeshLambertMaterial({ map: cabinTex }),
      clayRoof:      new THREE.MeshLambertMaterial({ map: clayTilesTex }),
      slateRoof:     new THREE.MeshLambertMaterial({ map: slateRoofTex }),
      interiorFloor: new THREE.MeshLambertMaterial({ map: floorTileTex }),
      chimney:       new THREE.MeshLambertMaterial({ map: chimneyTex }),
      doorWood:      new THREE.MeshLambertMaterial({ map: doorWoodTex }),
      doorModern:    new THREE.MeshLambertMaterial({ map: doorModernTex }),
      doorKnob:      new THREE.MeshLambertMaterial({ color: 0xeab308 }),
      clockFace:     new THREE.MeshBasicMaterial({ map: clockFaceTex }),
      awning:        new THREE.MeshLambertMaterial({ color: 0x913528 }),
      awningBlue:    new THREE.MeshLambertMaterial({ color: 0x1e5a7a }),
      porchLamp:     new THREE.MeshBasicMaterial({ color: 0xffdf80 }),
      acUnit:        new THREE.MeshLambertMaterial({ color: 0xd8dee4 }),
      acVent:        new THREE.MeshLambertMaterial({ color: 0x262f38 }),
      // Materiales de MUEBLES 3D (todo en batch -> 0 draw calls extra)
      furnWood:      new THREE.MeshLambertMaterial({ color: 0x7c4f2b }),
      furnWoodDark:  new THREE.MeshLambertMaterial({ color: 0x4b2e19 }),
      furnSofaRed:   new THREE.MeshLambertMaterial({ color: 0x8e3333 }),
      furnSofaBlue:  new THREE.MeshLambertMaterial({ color: 0x2c4e6c }),
      furnMattress:  new THREE.MeshLambertMaterial({ color: 0xebe6dc }),
      furnBlanket:   new THREE.MeshLambertMaterial({ color: 0x3b6ea5 }),
      furnMetal:     new THREE.MeshLambertMaterial({ color: 0x45505c }),
      furnCounter:   new THREE.MeshLambertMaterial({ color: 0xd8d3c8 }),
      furnShelfGood: new THREE.MeshLambertMaterial({ color: 0xd97706 })
    };
    return _packCache;
  }

  // ------------------------------------------------------------
  // 4. MUEBLES 3D REALES (SILLAS, MESAS, SOFÁS, CAMAS, ESTANTES, BANCOS)
  //    Todo se añade al static batcher (addBatchedBox) para rendimiento 60 FPS!
  // ------------------------------------------------------------
  function addChair3D(addBatchedBox, x, y, z, rotY, mats, office = false) {
    const legM = office ? mats.furnMetal : mats.furnWoodDark;
    const seatM = office ? mats.furnSofaBlue : mats.furnWood;
    const c = Math.cos(rotY), s = Math.sin(rotY);
    const off = (lx, lz) => [x + lx * c + lz * s, z - lx * s + lz * c];
    // 4 patas
    for (const [lx, lz] of [[-0.20, -0.20], [0.20, -0.20], [-0.20, 0.20], [0.20, 0.20]]) {
      const [px, pz] = off(lx, lz);
      addBatchedBox(px, y, pz, 0.06, 0.45, 0.06, legM, false, null, rotY);
    }
    // Asiento + Respaldo
    addBatchedBox(x, y + 0.45, z, 0.48, 0.07, 0.48, seatM, false, null, rotY);
    const [bx, bz] = off(0, -0.21);
    addBatchedBox(bx, y + 0.50, bz, 0.48, 0.50, 0.06, seatM, false, null, rotY);
  }

  function addTable3D(addBatchedBox, x, y, z, w, d, rotY, mats, withChairs = true, office = false) {
    const legM = office ? mats.furnMetal : mats.furnWoodDark;
    const topM = office ? mats.furnCounter : mats.furnWood;
    const c = Math.cos(rotY), s = Math.sin(rotY);
    const off = (lx, lz) => [x + lx * c + lz * s, z - lx * s + lz * c];
    const hw = w * 0.42, hd = d * 0.42;
    for (const [lx, lz] of [[-hw, -hd], [hw, -hd], [-hw, hd], [hw, hd]]) {
      const [px, pz] = off(lx, lz);
      addBatchedBox(px, y, pz, 0.09, 0.76, 0.09, legM, false, null, rotY);
    }
    // Tablero de mesa (sólido para cobertura táctica!)
    addBatchedBox(x, y + 0.76, z, w, 0.09, d, topM, true, null, rotY);
    if (withChairs) {
      const [c1x, c1z] = off(0, -d * 0.5 - 0.32);
      addChair3D(addBatchedBox, c1x, y, c1z, rotY, mats, office);
      if (!office) {
        const [c2x, c2z] = off(0, d * 0.5 + 0.32);
        addChair3D(addBatchedBox, c2x, y, c2z, rotY + Math.PI, mats, office);
      }
    }
  }

  function addSofa3D(addBatchedBox, x, y, z, rotY, mats, blue = false) {
    const bodyM = blue ? mats.furnSofaBlue : mats.furnSofaRed;
    const c = Math.cos(rotY), s = Math.sin(rotY);
    const off = (lx, lz) => [x + lx * c + lz * s, z - lx * s + lz * c];
    addBatchedBox(x, y, z, 2.0, 0.42, 0.85, bodyM, true, null, rotY);
    const [bx, bz] = off(0, -0.32);
    addBatchedBox(bx, y + 0.42, bz, 2.0, 0.52, 0.22, bodyM, false, null, rotY);
    for (const sx of [-0.90, 0.90]) {
      const [ax, az] = off(sx, 0);
      addBatchedBox(ax, y + 0.42, az, 0.20, 0.26, 0.85, bodyM, false, null, rotY);
    }
  }

  function addBed3D(addBatchedBox, x, y, z, rotY, mats) {
    const c = Math.cos(rotY), s = Math.sin(rotY);
    const off = (lx, lz) => [x + lx * c + lz * s, z - lx * s + lz * c];
    // Base de madera + colchón + almohada + cobija
    addBatchedBox(x, y, z, 1.35, 0.30, 2.10, mats.furnWoodDark, true, null, rotY);
    addBatchedBox(x, y + 0.30, z, 1.28, 0.24, 2.00, mats.furnMattress, false, null, rotY);
    const [hx, hz] = off(0, -1.02);
    addBatchedBox(hx, y, hz, 1.38, 0.96, 0.10, mats.furnWoodDark, false, null, rotY);
    const [px, pz] = off(0, -0.74);
    addBatchedBox(px, y + 0.54, pz, 0.88, 0.14, 0.38, mats.furnMattress, false, null, rotY);
    const [blx, blz] = off(0, 0.28);
    addBatchedBox(blx, y + 0.53, blz, 1.30, 0.08, 1.25, mats.furnBlanket, false, null, rotY);
  }

  function addShelfCounter3D(addBatchedBox, x, y, z, w, rotY, mats) {
    addBatchedBox(x, y, z, w, 0.95, 0.65, mats.furnCounter, true, null, rotY);
    addBatchedBox(x, y + 0.95, z, w + 0.08, 0.07, 0.72, mats.furnWood, false, null, rotY);
  }

  function addMarketShelf3D(addBatchedBox, x, y, z, w, rotY, mats) {
    addBatchedBox(x, y, z, w, 1.85, 0.55, mats.furnMetal, true, null, rotY);
    for (const sy of [0.45, 0.95, 1.45]) {
      addBatchedBox(x, y + sy, z, w - 0.18, 0.28, 0.44, mats.furnShelfGood, false, null, rotY);
    }
  }

  function addParkBench3D(addBatchedBox, x, y, z, rotY, mats) {
    const c = Math.cos(rotY), s = Math.sin(rotY);
    const off = (lx, lz) => [x + lx * c + lz * s, z - lx * s + lz * c];
    addBatchedBox(x, y + 0.42, z, 2.1, 0.09, 0.55, mats.furnWood, true, null, rotY);
    const [bx, bz] = off(0, -0.24);
    addBatchedBox(bx, y + 0.52, bz, 2.1, 0.44, 0.08, mats.furnWood, false, null, rotY);
    for (const lx of [-0.85, 0.85]) {
      const [px, pz] = off(lx, 0);
      addBatchedBox(px, y, pz, 0.10, 0.44, 0.52, mats.furnMetal, false, null, rotY);
    }
  }

  // Amuebla automáticamente el interior de cada casa/edificio dejando pasillos y puertas 100 % despejados!
  function furnishInterior3D(addBatchedBox, cx, y, cz, w, d, opts, mats) {
    if (w < 6.8 || d < 6.0) return;
    const innerX = w * 0.5 - 1.35;
    const innerZ = d * 0.5 - 1.35;
    const style = opts.furnishStyle || (opts.isModernUrban ? 'office' : 'home');

    if (style === 'shop') {
      // Tienda: mostrador lateral + estantería con productos + mesa pequeña con silla
      addShelfCounter3D(addBatchedBox, cx - innerX + 0.55, y, cz + 0.6, 2.4, Math.PI / 2, mats);
      addMarketShelf3D(addBatchedBox, cx + innerX - 0.45, y, cz - 0.5, 2.6, Math.PI / 2, mats);
      addChair3D(addBatchedBox, cx - innerX + 1.3, y, cz + 0.6, Math.PI / 2, mats, true);
    } else if (style === 'office') {
      // Oficina/Edificio urbano: 2 escritorios con sillas de oficina en esquinas + sofá de espera
      addTable3D(addBatchedBox, cx - innerX + 0.9, y, cz - innerZ + 0.6, 1.75, 0.85, 0, mats, true, true);
      addTable3D(addBatchedBox, cx + innerX - 0.9, y, cz + innerZ - 0.6, 1.75, 0.85, Math.PI, mats, true, true);
      addSofa3D(addBatchedBox, cx + innerX - 0.6, y, cz - innerZ + 0.7, -Math.PI / 2, mats, true);
    } else if (style === 'hospital') {
      // Hospital: 2 camillas + escritorio de recepción con silla
      addBed3D(addBatchedBox, cx - innerX + 0.85, y, cz - innerZ + 1.15, 0, mats);
      addBed3D(addBatchedBox, cx + innerX - 0.85, y, cz - innerZ + 1.15, 0, mats);
      addTable3D(addBatchedBox, cx - innerX + 0.95, y, cz + innerZ - 0.55, 1.7, 0.8, Math.PI, mats, true, true);
    } else {
      // Casa / Cabaña: mesa de comedor con 2 sillas en una esquina + cama o sofá en otra (centro y puertas libres!)
      addTable3D(addBatchedBox, cx - innerX + 0.95, y, cz + innerZ - 0.9, 1.55, 0.95, 0, mats, true, false);
      if (w >= 9.0) {
        addBed3D(addBatchedBox, cx + innerX - 0.80, y, cz - innerZ + 1.15, 0, mats);
        addSofa3D(addBatchedBox, cx - innerX + 0.60, y, cz - innerZ + 1.05, Math.PI / 2, mats, false);
      } else {
        addSofa3D(addBatchedBox, cx + innerX - 0.60, y, cz - innerZ + 1.05, -Math.PI / 2, mats, false);
      }
    }
  }

  // ------------------------------------------------------------
  // 5. DECORACIÓN EXTERIOR LIGERA (CASAS EN 2D + DETALLES CLAVE)
  //    Como las ventanas/contraventanas ya vienen pintadas en 2D HD,
  //    solo añadimos escalón, farol, marquesina, chimenea / AC y muebles 3D!
  // ------------------------------------------------------------
  function decorateHouse(addBatchedBox, cx, y, cz, w, d, h, opts, mats) {
    const doorW = 2.3;
    const doorH = 2.55;

    // 1. Escalón de entrada, farol cálido y marquesina sobre la puerta Sur (+Z)
    addBatchedBox(cx, y - 0.06, cz + d * 0.5 + 0.44, doorW + 0.70, 0.16, 0.88, mats.interiorFloor, false);
    addBatchedBox(cx + doorW * 0.5 + 0.42, y + 2.08, cz + d * 0.5 + 0.10, 0.18, 0.28, 0.18, mats.porchLamp, false);
    addBatchedBox(cx + doorW * 0.5 + 0.42, y + 2.36, cz + d * 0.5 + 0.10, 0.24, 0.08, 0.24, mats.acVent, false);

    if (!opts.hasPorch) {
      const awnMat = opts.isModernUrban ? mats.awningBlue : mats.awning;
      addBatchedBox(cx, y + doorH + 0.18, cz + d * 0.5 + 0.56, doorW + 0.90, 0.13, 1.15, awnMat, false, null, 0, 0.18, 0);
    }

    // 2. Chimenea en techos a dos aguas o equipos AC en azoteas urbanas
    if (opts.pitchedRoof) {
      const chX = cx + w * 0.26, chZ = cz - d * 0.24;
      addBatchedBox(chX, y + h + 0.35, chZ, 0.88, 2.05, 0.88, mats.chimney, false);
      addBatchedBox(chX, y + h + 2.38, chZ, 1.06, 0.16, 1.06, mats.acVent, false);
    } else if (opts.rooftopParapet) {
      const ry = y + h + 0.32;
      addBatchedBox(cx - w * 0.32, ry, cz - d * 0.30, 1.28, 0.88, 0.96, mats.acUnit, true);
      addBatchedBox(cx - w * 0.32, ry + 0.18, cz - d * 0.30 + 0.50, 0.72, 0.52, 0.05, mats.acVent, false);
    }

    // 3. MUEBLES 3D EN EL INTERIOR (sillas, mesas, sofás, camas, mostradores!)
    if (opts.furnish !== false) {
      furnishInterior3D(addBatchedBox, cx, y, cz, w, d, opts, mats);
    }
  }

  // ------------------------------------------------------------
  // 6. PUERTA 3D ARTICULADA (SE ABRE SOLA AL ACERCARSE JUGADOR O BOTS)
  // ------------------------------------------------------------
  let _doorGeoCache = null;
  function createInteractiveDoor3D(x, y, z, width, height, modern, mats, sideSign = 1) {
    if (!_doorGeoCache) {
      _doorGeoCache = {
        leaf: new THREE.BoxGeometry(1, 1, 0.085),
        knob: new THREE.SphereGeometry(0.055, 8, 6)
      };
    }
    // Pivote colocado en la bisagra izquierda de la puerta
    const pivot = new THREE.Group();
    const leafW = Math.min(1.18, width * 0.52); // hoja ancha estilizada (deja la otra mitad o doble hoja)
    const leafH = height - 0.06;

    // Puerta doble 3D en entradas anchas (>= 2.0 m) o simple: usamos 1 hoja grande de 1.25 m + marco fijo lateral
    // Mejor aún: 2 hojas batientes ligeras (solo 2 mallas) que se abren hacia adentro/afuera como puerta real!
    const halfW = (width - 0.10) * 0.5;
    const mat = modern ? mats.doorModern : mats.doorWood;

    const leftPivot = new THREE.Group();
    leftPivot.position.set(x - width * 0.5 + 0.05, y, z);
    const leafL = new THREE.Mesh(_doorGeoCache.leaf, mat);
    leafL.scale.set(halfW, leafH, 1);
    leafL.position.set(halfW * 0.5, leafH * 0.5, 0);
    const knobL = new THREE.Mesh(_doorGeoCache.knob, mats.doorKnob);
    knobL.position.set(halfW - 0.14, 1.08, 0.065 * sideSign);
    leftPivot.add(leafL, knobL);

    const rightPivot = new THREE.Group();
    rightPivot.position.set(x + width * 0.5 - 0.05, y, z);
    const leafR = new THREE.Mesh(_doorGeoCache.leaf, mat);
    leafR.scale.set(halfW, leafH, 1);
    leafR.position.set(-halfW * 0.5, leafH * 0.5, 0);
    const knobR = new THREE.Mesh(_doorGeoCache.knob, mats.doorKnob);
    knobR.position.set(-halfW + 0.14, 1.08, 0.065 * sideSign);
    rightPivot.add(leafR, knobR);

    pivot.add(leftPivot, rightPivot);
    return {
      group: pivot,
      leftPivot,
      rightPivot,
      x, y, z,
      openAngle: 0,
      targetAngle: 0,
      openHold: 0,
      swingDir: -sideSign // abre hacia el interior del edificio
    };
  }

  global.ChronoBRBuildingPack = {
    getMaterials,
    decorateHouse,
    furnishInterior3D,
    createInteractiveDoor3D,
    addChair3D,
    addTable3D,
    addSofa3D,
    addBed3D,
    addParkBench3D
  };
})(window);
