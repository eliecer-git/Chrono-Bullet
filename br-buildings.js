/**
 * CHRONO-BULLET — PAQUETE ARQUITECTÓNICO 2D HD + PUERTAS Y MUEBLES 3D (v4 — UVs PERFECTAS)
 * Módulo independiente (window.ChronoBRBuildingPack) — optimizado con static batching.
 *
 * Diseñado para trabajar con `applyBuildingUV(geom, yBase, wallH, uScale)`:
 *  - Cada textura 2D (512×512) se mapea por altura real (v = 0 en el piso, v = 1 en el techo)
 *    y por metros en horizontal, por lo que dinteles de puerta y antepechos de ventana
 *    continúan el patrón EXACTAMENTE sin aplastar ni cortar nada.
 *  - Pisos interiores en tonos piedra cálida / madera (nunca blanco quemado).
 *  - Puertas 3D reales de doble hoja articuladas + Muebles 3D en batch (sillas, mesas,
 *    sofás, camas, mostradores, estanterías y bancos de parque).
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
    t.wrapT = THREE.ClampToEdgeWrapping; // Vertical alineado 0..1 del piso al techo (sin repetir en dinteles!)
    if (rx !== 1 || ry !== 1) t.repeat.set(rx, ry);
    t.anisotropy = isMobile ? 2 : 8;
    t.encoding = THREE.LinearEncoding;
    t.needsUpdate = true;
    return t;
  }

  function toTileTex(canvas, rx = 1, ry = 1, isMobile = false) {
    const t = new THREE.CanvasTexture(canvas);
    t.wrapS = THREE.RepeatWrapping;
    t.wrapT = THREE.RepeatWrapping;
    if (rx !== 1 || ry !== 1) t.repeat.set(rx, ry);
    t.anisotropy = isMobile ? 2 : 8;
    t.encoding = THREE.LinearEncoding;
    t.needsUpdate = true;
    return t;
  }

  // ------------------------------------------------------------
  // 1. FACHADAS DE CASAS 2D HD (512×512) — ALINEADAS POR ALTURA REAL
  //    (y=0 techo/cornisa -> y=512 base de piedra; SIN mini-ventanas cortadas en dinteles!)
  // ------------------------------------------------------------
  function createHouseFacadeCanvas(opts) {
    const S = 512;
    const c = makeCanvas(S, S);
    const ctx = c.getContext('2d');
    const r = mulberry32(opts.seed || 101);

    // Base de estuco/pañete con degradado natural
    const grad = ctx.createLinearGradient(0, 0, 0, S);
    grad.addColorStop(0.00, opts.wallTop);
    grad.addColorStop(0.60, opts.wallMid);
    grad.addColorStop(1.00, opts.wallBot);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, S, S);

    // Grano realista de estuco + suaves manchas orgánicas de clima
    for (let i = 0; i < 2800; i++) {
      ctx.fillStyle = r() > 0.48 ? 'rgba(255,255,255,0.065)' : 'rgba(55,42,28,0.065)';
      ctx.fillRect(r() * S, r() * 400, 2 + r() * 8, 2 + r() * 6);
    }
    for (let i = 0; i < 14; i++) {
      const gx = r() * S, gy = 70 + r() * 240, rad = 30 + r() * 60;
      const g = ctx.createRadialGradient(gx, gy, 2, gx, gy, rad);
      g.addColorStop(0, 'rgba(65,50,35,0.07)');
      g.addColorStop(1, 'rgba(65,50,35,0)');
      ctx.fillStyle = g;
      ctx.fillRect(gx - rad, gy - rad, rad * 2, rad * 2);
    }

    // Cornisa superior limpia (zona v=0.88..1.0 -> queda perfecta sobre puertas y ventanas!)
    ctx.fillStyle = 'rgba(18, 16, 14, 0.36)';
    ctx.fillRect(0, 0, S, 18);
    ctx.fillStyle = opts.trimColor;
    ctx.fillRect(0, 16, S, 20);
    ctx.fillStyle = '#f5f0e6';
    ctx.fillRect(0, 36, S, 8);
    ctx.fillStyle = 'rgba(0,0,0,0.20)';
    ctx.fillRect(0, 44, S, 5);

    // Escurrimientos sutiles de lluvia bajo la cornisa
    for (let x = 16; x < S; x += 28) {
      if (r() < 0.48) {
        const len = 26 + r() * 74;
        const sg = ctx.createLinearGradient(0, 48, 0, 48 + len);
        sg.addColorStop(0, 'rgba(40,34,26,0.14)');
        sg.addColorStop(1, 'rgba(40,34,26,0)');
        ctx.fillStyle = sg;
        ctx.fillRect(x, 48, 3 + r() * 5, len);
      }
    }

    // Listones verticales suaves de arquitectura residencial (pilastras sutiles)
    for (const px of [0, 252]) {
      ctx.fillStyle = 'rgba(255,255,255,0.16)';
      ctx.fillRect(px, 48, 8, 266);
      ctx.fillStyle = 'rgba(0,0,0,0.12)';
      ctx.fillRect(px + 8, 48, 4, 266);
    }

    // Moldura media horizontal (coincide justo bajo el antepecho de las ventanas reales a 1.25 m!)
    ctx.fillStyle = opts.wainscotColor;
    ctx.fillRect(0, 318, S, 86);
    ctx.fillStyle = '#f2ece0';
    ctx.fillRect(0, 312, S, 8);
    ctx.fillStyle = 'rgba(0,0,0,0.22)';
    ctx.fillRect(0, 320, S, 5);

    // Paneles rebajados arquitectónicos en el zócalo inferior
    for (let px = 26; px < S - 26; px += 120) {
      ctx.strokeStyle = 'rgba(255,255,255,0.24)';
      ctx.lineWidth = 2;
      ctx.strokeRect(px, 332, 96, 56);
      ctx.strokeStyle = 'rgba(0,0,0,0.18)';
      ctx.strokeRect(px + 2, 334, 96, 56);
    }

    // Cimiento de bloques de piedra (v=0..0.21) con mortero y humedad de pasto en la base
    ctx.fillStyle = '#4e5359';
    ctx.fillRect(0, 404, S, 108);
    ctx.fillStyle = '#2d3238';
    ctx.fillRect(0, 400, S, 6);
    for (let row = 0; row < 4; row++) {
      const y = 408 + row * 26, off = (row % 2) * 24;
      for (let x = -24; x < S + 24; x += 48) {
        const shade = Math.floor(94 + (r() - 0.5) * 32);
        ctx.fillStyle = `rgb(${shade + 7},${shade + 4},${shade})`;
        ctx.fillRect(x + off + 2, y + 2, 44, 22);
        ctx.fillStyle = 'rgba(255,255,255,0.12)';
        ctx.fillRect(x + off + 2, y + 2, 44, 4);
      }
    }
    const baseG = ctx.createLinearGradient(0, 466, 0, S);
    baseG.addColorStop(0, 'rgba(30,42,22,0)');
    baseG.addColorStop(1, 'rgba(26,40,18,0.48)');
    ctx.fillStyle = baseG;
    ctx.fillRect(0, 466, S, 46);
    return c;
  }

  // Fachada de ladrillo residencial limpia (sin ventanas pintadas cortadas)
  function createResidentialBrickCanvas() {
    const S = 512;
    const c = makeCanvas(S, S);
    const ctx = c.getContext('2d');
    const r = mulberry32(414);

    ctx.fillStyle = '#b9afa1';
    ctx.fillRect(0, 0, S, S);
    const rows = 18, bh = 400 / rows, bw = 48;
    for (let row = 0; row < rows; row++) {
      const y = row * bh, off = (row % 2) * (bw * 0.5);
      for (let x = -bw; x < S + bw; x += bw) {
        const v = (r() - 0.5) * 32;
        ctx.fillStyle = `rgb(${Math.min(215, Math.max(95, Math.round(148 + v)))},${Math.min(130, Math.max(46, Math.round(68 + v * 0.45)))},${Math.min(115, Math.max(38, Math.round(52 + v * 0.35)))})`;
        ctx.fillRect(x + off + 2, y + 2, bw - 4, bh - 4);
        ctx.fillStyle = 'rgba(255,255,255,0.08)';
        ctx.fillRect(x + off + 2, y + 2, bw - 4, 3);
        ctx.fillStyle = 'rgba(0,0,0,0.14)';
        ctx.fillRect(x + off + 2, y + bh - 5, bw - 4, 3);
      }
    }
    // Cornisa superior limpia + cimiento de piedra caliza abajo
    ctx.fillStyle = 'rgba(15,15,15,0.34)'; ctx.fillRect(0, 0, S, 16);
    ctx.fillStyle = '#e8e2d5'; ctx.fillRect(0, 14, S, 20);
    ctx.fillStyle = 'rgba(0,0,0,0.22)'; ctx.fillRect(0, 34, S, 5);

    ctx.fillStyle = '#676b70'; ctx.fillRect(0, 402, S, 110);
    ctx.fillStyle = '#d6cfc0'; ctx.fillRect(0, 394, S, 10);
    for (let row = 0; row < 4; row++) {
      const y = 408 + row * 26, off = (row % 2) * 32;
      for (let x = -32; x < S + 32; x += 64) {
        const s = Math.floor(110 + (r() - 0.5) * 26);
        ctx.fillStyle = `rgb(${s + 4},${s + 2},${s})`;
        ctx.fillRect(x + off + 2, y + 2, 60, 22);
      }
    }
    return c;
  }

  // ------------------------------------------------------------
  // 2. FACHADAS URBANAS DE CIUDAD CRONAL (LIMPIAS Y COHERENTES)
  // ------------------------------------------------------------
  function createUrbanBuildingCanvas(accentHex = '#38bdf8', labelText = null) {
    const S = 512;
    const c = makeCanvas(S, S);
    const ctx = c.getContext('2d');
    const r = mulberry32(204);

    const g = ctx.createLinearGradient(0, 0, 0, S);
    g.addColorStop(0, '#cfd6de'); g.addColorStop(0.55, '#b4bec9'); g.addColorStop(1, '#79848f');
    ctx.fillStyle = g; ctx.fillRect(0, 0, S, S);

    // Paneles de concreto arquitectónico con bisel limpio
    for (let row = 0; row < 4; row++) {
      for (let col = 0; col < 4; col++) {
        const x = col * 128, y = row * 128;
        ctx.strokeStyle = 'rgba(30,40,50,0.36)'; ctx.lineWidth = 3;
        ctx.strokeRect(x + 2, y + 2, 124, 124);
        ctx.strokeStyle = 'rgba(255,255,255,0.22)'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(x + 5, y + 122); ctx.lineTo(x + 5, y + 5); ctx.lineTo(x + 122, y + 5); ctx.stroke();
      }
    }
    for (let i = 0; i < 1200; i++) {
      ctx.fillStyle = r() > 0.5 ? 'rgba(255,255,255,0.05)' : 'rgba(25,32,40,0.06)';
      ctx.fillRect(r() * S, r() * S, 2 + r() * 5, 2 + r() * 4);
    }

    // Cornisa oscura + banda de color + letrero (solo en la franja superior v=0.76..0.95)
    ctx.fillStyle = '#222d3a'; ctx.fillRect(0, 0, S, 36);
    ctx.fillStyle = accentHex; ctx.fillRect(0, 36, S, 7);
    if (labelText) {
      ctx.fillStyle = '#0f253a'; ctx.fillRect(46, 54, S - 92, 54);
      ctx.strokeStyle = accentHex; ctx.lineWidth = 4; ctx.strokeRect(46, 54, S - 92, 54);
      ctx.fillStyle = '#f0f9ff'; ctx.font = 'bold 28px sans-serif'; ctx.textAlign = 'center';
      ctx.fillText(labelText, S * 0.5, 91);
    }

    // Zócalo inferior de granito urbano (sin franjas duplicadas)
    ctx.fillStyle = '#2d3a48'; ctx.fillRect(0, 388, S, 16);
    ctx.fillStyle = '#47515c'; ctx.fillRect(0, 404, S, 108);
    for (let x = 0; x < S; x += 64) {
      ctx.strokeStyle = 'rgba(18,24,30,0.42)'; ctx.lineWidth = 2; ctx.strokeRect(x, 404, 64, 106);
    }
    return c;
  }

  // Fachada de muro cortina moderno (pisos altos de rascacielos + versión planta baja limpia)
  function createUrbanGlassCanvas() {
    const S = 512;
    const c = makeCanvas(S, S);
    const ctx = c.getContext('2d');
    const r = mulberry32(808);
    ctx.fillStyle = '#243444'; ctx.fillRect(0, 0, S, S);
    const cols = 4, rows = 3, cw = S / cols, rh = 340 / rows;
    for (let row = 0; row < rows; row++) {
      for (let col = 0; col < cols; col++) {
        const x = col * cw + 8, y = 42 + row * rh + 8, w = cw - 16, h = rh - 16;
        const g = ctx.createLinearGradient(x, y, x + w, y + h);
        const lit = r() < 0.30;
        g.addColorStop(0.0, lit ? '#3d6988' : '#254a6a');
        g.addColorStop(0.5, lit ? '#7ec3e6' : '#4f8db8');
        g.addColorStop(1.0, '#1a344c');
        ctx.fillStyle = g; ctx.fillRect(x, y, w, h);
        ctx.fillStyle = 'rgba(255,255,255,0.16)';
        ctx.beginPath(); ctx.moveTo(x + 8, y); ctx.lineTo(x + 34, y); ctx.lineTo(x + 14, y + h); ctx.lineTo(x, y + h); ctx.closePath(); ctx.fill();
      }
      ctx.fillStyle = '#334454'; ctx.fillRect(0, 42 + row * rh - 3, S, 8);
    }
    ctx.fillStyle = '#182430'; ctx.fillRect(0, 0, S, 38);
    ctx.fillStyle = '#38bdf8'; ctx.fillRect(0, 34, S, 4);
    ctx.fillStyle = '#4c5966'; ctx.fillRect(0, 396, S, 116);
    for (let x = 0; x < S; x += 64) {
      ctx.strokeStyle = 'rgba(18,26,34,0.42)'; ctx.lineWidth = 2; ctx.strokeRect(x, 396, 64, 114);
    }
    return c;
  }

  function createUrbanShopCanvas(title = 'CHRONO MARKET', accent = '#38e8ff') {
    const S = 512;
    const c = makeCanvas(S, S);
    const ctx = c.getContext('2d');
    const r = mulberry32(519);
    ctx.fillStyle = '#e5dccb'; ctx.fillRect(0, 0, S, S);
    for (let i = 0; i < 1200; i++) {
      ctx.fillStyle = r() > 0.5 ? 'rgba(255,255,255,0.06)' : 'rgba(65,55,40,0.06)';
      ctx.fillRect(r() * S, r() * 340, 3 + r() * 8, 2 + r() * 6);
    }
    ctx.fillStyle = '#1f2937'; ctx.fillRect(0, 0, S, 36);
    ctx.fillStyle = '#f59e0b'; ctx.fillRect(0, 36, S, 7);
    ctx.fillStyle = '#0f2942'; ctx.fillRect(36, 52, S - 72, 58);
    ctx.strokeStyle = accent; ctx.lineWidth = 4; ctx.strokeRect(36, 52, S - 72, 58);
    ctx.fillStyle = '#e6fbff'; ctx.font = 'bold 28px sans-serif'; ctx.textAlign = 'center';
    ctx.fillText(title, S * 0.5, 92);
    ctx.fillStyle = '#b9c8d2'; ctx.fillRect(0, 340, S, 172);
    ctx.strokeStyle = 'rgba(40,60,78,0.24)'; ctx.lineWidth = 2;
    for (let y = 340; y < S; y += 34) for (let x = 0; x < S; x += 64) ctx.strokeRect(x, y, 64, 34);
    ctx.fillStyle = '#374151'; ctx.fillRect(0, 476, S, 36);
    return c;
  }

  // ------------------------------------------------------------
  // 3. CABAÑA DE TRONCOS, TEJAS, PUERTAS 3D Y PISO INTERIOR CÁLIDO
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
      ctx.fillStyle = 'rgba(225, 210, 182, 0.28)'; ctx.fillRect(0, y + logH - 2, S, 2);
      for (let k = 0; k < 14; k++) {
        ctx.fillStyle = r() > 0.35 ? 'rgba(42,20,6,0.18)' : 'rgba(255,222,178,0.12)';
        ctx.fillRect(r() * S, y + 6 + r() * (logH - 12), 28 + r() * 88, 2);
      }
    }
    ctx.fillStyle = '#56554e'; ctx.fillRect(0, 420, S, 92);
    for (let row = 0; row < 3; row++) {
      const y = 424 + row * 29, off = (row % 2) * 26;
      for (let x = -26; x < S + 26; x += 52) {
        const v = Math.floor(110 + (r() - 0.5) * 34);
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

  function createDoorLeafCanvas(modern = false) {
    const c = makeCanvas(256, 512);
    const ctx = c.getContext('2d');
    if (modern) {
      const g = ctx.createLinearGradient(0, 0, 256, 512);
      g.addColorStop(0, '#364656'); g.addColorStop(0.5, '#283644'); g.addColorStop(1, '#1c2630');
      ctx.fillStyle = g; ctx.fillRect(0, 0, 256, 512);
      ctx.strokeStyle = '#64748b'; ctx.lineWidth = 10; ctx.strokeRect(5, 5, 246, 502);
      const wg = ctx.createLinearGradient(34, 34, 222, 260);
      wg.addColorStop(0, '#2a5678'); wg.addColorStop(0.5, '#73bce0'); wg.addColorStop(1, '#1d3c56');
      ctx.fillStyle = wg; ctx.fillRect(34, 36, 188, 220);
      ctx.strokeStyle = '#cbd5e1'; ctx.lineWidth = 4; ctx.strokeRect(34, 36, 188, 220);
      ctx.fillStyle = '#1f2b36'; ctx.fillRect(34, 286, 188, 186);
      ctx.strokeStyle = '#475569'; ctx.lineWidth = 4; ctx.strokeRect(34, 286, 188, 186);
      ctx.fillStyle = '#cbd5e1'; ctx.fillRect(24, 464, 208, 32);
    } else {
      const g = ctx.createLinearGradient(0, 0, 256, 0);
      g.addColorStop(0, '#6a3e22'); g.addColorStop(0.5, '#8c5530'); g.addColorStop(1, '#5e351c');
      ctx.fillStyle = g; ctx.fillRect(0, 0, 256, 512);
      ctx.strokeStyle = '#3b2110'; ctx.lineWidth = 12; ctx.strokeRect(6, 6, 244, 500);
      for (const [px, py, pw, ph] of [[28, 34, 88, 195], [140, 34, 88, 195], [28, 272, 88, 198], [140, 272, 88, 198]]) {
        ctx.fillStyle = '#754424'; ctx.fillRect(px, py, pw, ph);
        ctx.strokeStyle = '#3d2210'; ctx.lineWidth = 5; ctx.strokeRect(px, py, pw, ph);
        ctx.strokeStyle = 'rgba(255,210,165,0.22)'; ctx.lineWidth = 3; ctx.strokeRect(px + 5, py + 5, pw - 10, ph - 10);
      }
      ctx.fillStyle = '#eab308'; ctx.beginPath(); ctx.arc(128, 128, 8, 0, Math.PI * 2); ctx.fill();
    }
    return c;
  }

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
      ctx.beginPath(); ctx.moveTo(128 + Math.cos(a) * 84, 128 + Math.sin(a) * 84);
      ctx.lineTo(128 + Math.cos(a) * 102, 128 + Math.sin(a) * 102); ctx.stroke();
    }
    ctx.strokeStyle = '#0f172a'; ctx.lineWidth = 10; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(128, 128); ctx.lineTo(84, 96); ctx.stroke();
    ctx.lineWidth = 7; ctx.beginPath(); ctx.moveTo(128, 128); ctx.lineTo(186, 86); ctx.stroke();
    ctx.fillStyle = '#eab308'; ctx.beginPath(); ctx.arc(128, 128, 11, 0, Math.PI * 2); ctx.fill();
    return c;
  }

  // Piso interior realista (baldosa cerámica piedra cálida con grano — nunca blanco quemado!)
  function createInteriorTileCanvas() {
    const S = 256;
    const c = makeCanvas(S, S);
    const ctx = c.getContext('2d');
    const r = mulberry32(451);
    ctx.fillStyle = '#5e5a52'; ctx.fillRect(0, 0, S, S); // boquilla/junta oscura
    for (let y = 0; y < 4; y++) {
      for (let x = 0; x < 4; x++) {
        const base = (x + y) % 2 === 0 ? [154, 145, 132] : [138, 130, 118];
        const v = Math.floor((r() - 0.5) * 12);
        ctx.fillStyle = `rgb(${base[0] + v},${base[1] + v},${base[2] + v})`;
        ctx.fillRect(x * 64 + 3, y * 64 + 3, 58, 58);
        ctx.fillStyle = 'rgba(255,255,255,0.08)';
        ctx.fillRect(x * 64 + 3, y * 64 + 3, 58, 4);
      }
    }
    for (let i = 0; i < 650; i++) {
      ctx.fillStyle = r() > 0.5 ? 'rgba(255,255,255,0.045)' : 'rgba(0,0,0,0.06)';
      ctx.fillRect(r() * S, r() * S, 2, 2);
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

  function createShutterCanvas() {
    const S = 128;
    const c = makeCanvas(S, S);
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#2c4738'; ctx.fillRect(0, 0, S, S);
    ctx.strokeStyle = '#182920'; ctx.lineWidth = 10; ctx.strokeRect(5, 5, S - 10, S - 10);
    for (let y = 18; y < S - 16; y += 11) {
      ctx.fillStyle = '#17271f'; ctx.fillRect(14, y, S - 28, 4);
      ctx.fillStyle = 'rgba(255,255,255,0.14)'; ctx.fillRect(14, y + 4, S - 28, 3);
    }
    return c;
  }

  function getMaterials(isMobile = false) {
    if (_packCache) return _packCache;

    // Todas las fachadas con repeat(1,1) porque applyBuildingUV calcula U por metros y V = 0..1 exacto del piso al techo!
    const houseCreamTex = toTex(createHouseFacadeCanvas({
      seed: 101, wallTop: '#ede2cd', wallMid: '#ded0b6', wallBot: '#c5b498',
      trimColor: '#9c412d', wainscotColor: '#c6b499'
    }), 1, 1, isMobile);

    const houseBlueTex = toTex(createHouseFacadeCanvas({
      seed: 202, wallTop: '#d7e3ec', wallMid: '#c0d1de', wallBot: '#a3b5c4',
      trimColor: '#2c4f6e', wainscotColor: '#9bb2c2'
    }), 1, 1, isMobile);

    const houseOchreTex = toTex(createHouseFacadeCanvas({
      seed: 303, wallTop: '#ead5aa', wallMid: '#d9b57f', wallBot: '#bd9d6b',
      trimColor: '#4c6142', wainscotColor: '#c4a26e'
    }), 1, 1, isMobile);

    const houseSageTex = toTex(createHouseFacadeCanvas({
      seed: 404, wallTop: '#d6e1ce', wallMid: '#becfb2', wallBot: '#a0b394',
      trimColor: '#5c422c', wainscotColor: '#9db190'
    }), 1, 1, isMobile);

    const houseBrickTex    = toTex(createResidentialBrickCanvas(), 1, 1, isMobile);
    const urbanTex         = toTex(createUrbanBuildingCanvas('#38bdf8', null), 1, 1, isMobile);
    const urbanHospitalTex = toTex(createUrbanBuildingCanvas('#ef4444', 'HOSPITAL +'), 1, 1, isMobile);
    const urbanPoliceTex   = toTex(createUrbanBuildingCanvas('#3b82f6', 'POLICIA'), 1, 1, isMobile);
    const urbanGlassTex    = toTex(createUrbanGlassCanvas(), 1, 1, isMobile);
    const urbanShopTex     = toTex(createUrbanShopCanvas('CHRONO MARKET', '#38e8ff'), 1, 1, isMobile);
    const urbanHotelTex    = toTex(createUrbanShopCanvas('HOTEL CRONAL', '#fbbf24'), 1, 1, isMobile);
    const cabinTex         = toTex(createCabinLogsCanvas(), 1, 1, isMobile);
    const clayTilesTex     = toTileTex(createClayTilesCanvas(false), 2, 2, isMobile);
    const slateRoofTex     = toTileTex(createClayTilesCanvas(true), 2, 2, isMobile);
    const floorTileTex     = toTileTex(createInteriorTileCanvas(), 1, 1, isMobile);
    const chimneyTex       = toTileTex(createBrickChimneyCanvas(), 1, 2, isMobile);
    const shutterTex       = toTileTex(createShutterCanvas(), 1, 1, isMobile);
    const doorWoodTex      = toTex(createDoorLeafCanvas(false), 1, 1, isMobile);
    const doorModernTex    = toTex(createDoorLeafCanvas(true), 1, 1, isMobile);
    const clockFaceTex     = toTex(createClockFaceCanvas(), 1, 1, isMobile);

    const markBldg = (mat, uScale = 4.5, centerU = false) => {
      mat.userData.buildingUV = uScale;
      if (centerU) mat.userData.centerBuildingU = true;
      return mat;
    };
    const intFloorMat = new THREE.MeshLambertMaterial({ map: floorTileTex });
    intFloorMat.userData.worldUV = [2.2, 2.2];

    _packCache = {
      houseCream:    markBldg(new THREE.MeshLambertMaterial({ map: houseCreamTex }), 4.6),
      houseBlue:     markBldg(new THREE.MeshLambertMaterial({ map: houseBlueTex }), 4.6),
      houseOchre:    markBldg(new THREE.MeshLambertMaterial({ map: houseOchreTex }), 4.6),
      houseSage:     markBldg(new THREE.MeshLambertMaterial({ map: houseSageTex }), 4.6),
      houseBrick:    markBldg(new THREE.MeshLambertMaterial({ map: houseBrickTex }), 4.4),
      urbanWall:     markBldg(new THREE.MeshLambertMaterial({ map: urbanTex }), 5.2),
      urbanHospital: markBldg(new THREE.MeshLambertMaterial({ map: urbanHospitalTex }), 7.5, true),
      urbanPolice:   markBldg(new THREE.MeshLambertMaterial({ map: urbanPoliceTex }), 7.0, true),
      urbanGlass:    markBldg(new THREE.MeshLambertMaterial({ map: urbanGlassTex }), 5.2),
      urbanShop:     markBldg(new THREE.MeshLambertMaterial({ map: urbanShopTex }), 7.0, true),
      urbanHotel:    markBldg(new THREE.MeshLambertMaterial({ map: urbanHotelTex }), 7.0, true),
      cabinWall:     markBldg(new THREE.MeshLambertMaterial({ map: cabinTex }), 4.4),
      clayRoof:      new THREE.MeshLambertMaterial({ map: clayTilesTex }),
      slateRoof:     new THREE.MeshLambertMaterial({ map: slateRoofTex }),
      interiorFloor: intFloorMat,
      shutter:       new THREE.MeshLambertMaterial({ map: shutterTex }),
      chimney:       new THREE.MeshLambertMaterial({ map: chimneyTex }),
      doorWood:      new THREE.MeshLambertMaterial({ map: doorWoodTex }),
      doorModern:    new THREE.MeshLambertMaterial({ map: doorModernTex }),
      doorKnob:      new THREE.MeshLambertMaterial({ color: 0xeab308 }),
      clockFace:     new THREE.MeshBasicMaterial({ map: clockFaceTex }),
      awning:        new THREE.MeshLambertMaterial({ color: 0x913528 }),
      awningBlue:    new THREE.MeshLambertMaterial({ color: 0x1e5a7a }),
      flowerBox:     new THREE.MeshLambertMaterial({ color: 0x8c472e }),
      flowerLeaf:    new THREE.MeshLambertMaterial({ color: 0x3b7230 }),
      porchLamp:     new THREE.MeshBasicMaterial({ color: 0xffdf80 }),
      acUnit:        new THREE.MeshLambertMaterial({ color: 0xcfd6dc }),
      acVent:        new THREE.MeshLambertMaterial({ color: 0x262f38 }),
      // Materiales de MUEBLES 3D (todo en batch -> 0 draw calls extra)
      furnWood:      new THREE.MeshLambertMaterial({ color: 0x7c4f2b }),
      furnWoodDark:  new THREE.MeshLambertMaterial({ color: 0x4b2e19 }),
      furnSofaRed:   new THREE.MeshLambertMaterial({ color: 0x8e3333 }),
      furnSofaBlue:  new THREE.MeshLambertMaterial({ color: 0x2c4e6c }),
      furnMattress:  new THREE.MeshLambertMaterial({ color: 0xdfd8cb }),
      furnBlanket:   new THREE.MeshLambertMaterial({ color: 0x3b6ea5 }),
      furnMetal:     new THREE.MeshLambertMaterial({ color: 0x45505c }),
      furnCounter:   new THREE.MeshLambertMaterial({ color: 0xc8c0b2 }),
      furnShelfGood: new THREE.MeshLambertMaterial({ color: 0xd97706 })
    };
    return _packCache;
  }

  // ------------------------------------------------------------
  // 4. MUEBLES 3D REALES (SILLAS, MESAS, SOFÁS, CAMAS, ESTANTES, BANCOS)
  // ------------------------------------------------------------
  function addChair3D(addBatchedBox, x, y, z, rotY, mats, office = false) {
    const legM = office ? mats.furnMetal : mats.furnWoodDark;
    const seatM = office ? mats.furnSofaBlue : mats.furnWood;
    const c = Math.cos(rotY), s = Math.sin(rotY);
    const off = (lx, lz) => [x + lx * c + lz * s, z - lx * s + lz * c];
    for (const [lx, lz] of [[-0.20, -0.20], [0.20, -0.20], [-0.20, 0.20], [0.20, 0.20]]) {
      const [px, pz] = off(lx, lz);
      addBatchedBox(px, y, pz, 0.06, 0.45, 0.06, legM, false, null, rotY);
    }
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

  function furnishInterior3D(addBatchedBox, cx, y, cz, w, d, opts, mats) {
    if (w < 6.8 || d < 6.0) return;
    const innerX = w * 0.5 - 1.35, innerZ = d * 0.5 - 1.35;
    const style = opts.furnishStyle || (opts.isModernUrban ? 'office' : 'home');

    if (style === 'shop') {
      addShelfCounter3D(addBatchedBox, cx - innerX + 0.55, y, cz + 0.6, 2.4, Math.PI / 2, mats);
      addMarketShelf3D(addBatchedBox, cx + innerX - 0.45, y, cz - 0.5, 2.6, Math.PI / 2, mats);
      addChair3D(addBatchedBox, cx - innerX + 1.3, y, cz + 0.6, Math.PI / 2, mats, true);
    } else if (style === 'office') {
      addTable3D(addBatchedBox, cx - innerX + 0.9, y, cz - innerZ + 0.6, 1.75, 0.85, 0, mats, true, true);
      addTable3D(addBatchedBox, cx + innerX - 0.9, y, cz + innerZ - 0.6, 1.75, 0.85, Math.PI, mats, true, true);
      addSofa3D(addBatchedBox, cx + innerX - 0.6, y, cz - innerZ + 0.7, -Math.PI / 2, mats, true);
    } else if (style === 'hospital') {
      addBed3D(addBatchedBox, cx - innerX + 0.85, y, cz - innerZ + 1.15, 0, mats);
      addBed3D(addBatchedBox, cx + innerX - 0.85, y, cz - innerZ + 1.15, 0, mats);
      addTable3D(addBatchedBox, cx - innerX + 0.95, y, cz + innerZ - 0.55, 1.7, 0.8, Math.PI, mats, true, true);
    } else {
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
  // 5. DECORACIÓN ARQUITECTÓNICA EXTERIOR + MUEBLES 3D
  // ------------------------------------------------------------
  function decorateHouse(addBatchedBox, cx, y, cz, w, d, h, opts, mats) {
    const doorW = 2.3, doorH = 2.55, sillH = 1.25, winH = 0.90;
    const winW = Math.min(2.4, d * 0.34);

    // 1. Escalón de entrada, farol cálido y marquesina sobre la puerta Sur (+Z)
    addBatchedBox(cx, y - 0.06, cz + d * 0.5 + 0.44, doorW + 0.70, 0.16, 0.88, mats.interiorFloor, false);
    addBatchedBox(cx + doorW * 0.5 + 0.42, y + 2.08, cz + d * 0.5 + 0.10, 0.18, 0.28, 0.18, mats.porchLamp, false);
    addBatchedBox(cx + doorW * 0.5 + 0.42, y + 2.36, cz + d * 0.5 + 0.10, 0.24, 0.08, 0.24, mats.acVent, false);

    if (!opts.hasPorch) {
      const awnMat = opts.isModernUrban ? mats.awningBlue : mats.awning;
      addBatchedBox(cx, y + doorH + 0.18, cz + d * 0.5 + 0.56, doorW + 0.90, 0.13, 1.15, awnMat, false, null, 0, 0.18, 0);
    }

    // 2. Contraventanas y jardineras junto a las ventanas reales (Oeste / Este)
    for (const side of [-1, 1]) {
      const wx = cx + side * (w * 0.5 + 0.04);
      addBatchedBox(wx, y + sillH - 0.08, cz, 0.22, 0.11, winW + 0.24, mats.interiorFloor, false);
      if (!opts.isModernUrban) {
        addBatchedBox(wx, y + sillH, cz - winW * 0.5 - 0.28, 0.09, winH + 0.06, 0.50, mats.shutter, false);
        addBatchedBox(wx, y + sillH, cz + winW * 0.5 + 0.28, 0.09, winH + 0.06, 0.50, mats.shutter, false);
        addBatchedBox(wx + side * 0.14, y + sillH - 0.26, cz, 0.24, 0.20, winW * 0.70, mats.flowerBox, false);
        addBatchedBox(wx + side * 0.15, y + sillH - 0.07, cz, 0.20, 0.14, winW * 0.64, mats.flowerLeaf, false);
      } else {
        addBatchedBox(wx + side * 0.16, y + sillH + winH + 0.04, cz, 0.42, 0.09, winW + 0.26, mats.acVent, false);
      }
    }

    // 3. Chimenea en techos a dos aguas o equipos AC en azoteas urbanas
    if (opts.pitchedRoof) {
      const chX = cx + w * 0.26, chZ = cz - d * 0.24;
      addBatchedBox(chX, y + h + 0.35, chZ, 0.88, 2.05, 0.88, mats.chimney, false);
      addBatchedBox(chX, y + h + 2.38, chZ, 1.06, 0.16, 1.06, mats.acVent, false);
    } else if (opts.rooftopParapet) {
      const ry = y + h + 0.32;
      addBatchedBox(cx - w * 0.32, ry, cz - d * 0.30, 1.28, 0.88, 0.96, mats.acUnit, true);
      addBatchedBox(cx - w * 0.32, ry + 0.18, cz - d * 0.30 + 0.50, 0.72, 0.52, 0.05, mats.acVent, false);
    }

    // 4. Muebles 3D en el interior
    if (opts.furnish !== false) {
      furnishInterior3D(addBatchedBox, cx, y, cz, w, d, opts, mats);
    }
  }

  // ------------------------------------------------------------
  // 6. PUERTA 3D ARTICULADA DE DOBLE HOJA
  // ------------------------------------------------------------
  let _doorGeoCache = null;
  function createInteractiveDoor3D(x, y, z, width, height, modern, mats, sideSign = 1) {
    if (!_doorGeoCache) {
      _doorGeoCache = {
        leaf: new THREE.BoxGeometry(1, 1, 0.085),
        knob: new THREE.SphereGeometry(0.055, 8, 6)
      };
    }
    const pivot = new THREE.Group();
    const leafH = height - 0.06;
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
      swingDir: -sideSign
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
