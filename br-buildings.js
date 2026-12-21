/**
 * CHRONO-BULLET — PAQUETE ARQUITECTÓNICO HD v2 (512×512) Y DETALLES 3D PARA CASAS Y CIUDAD
 * Módulo independiente (window.ChronoBRBuildingPack) — 100% compatible con static batching.
 *
 * Incluye:
 *  - 5 fachadas de casas realistas (Crema Mediterránea, Azul Costero, Ocre Arena,
 *    Verde Salvia y Ladrillo Residencial) en 512×512 con estuco, esquineros de piedra,
 *    molduras, zócalo arquitectónico, cimiento de piedra con musgo, manchas de lluvia y bajantes.
 *  - 3 fachadas urbanas para Ciudad Cronal (Edificio de Cristal/Oficinas con reflejos de cielo,
 *    Edificio Corporativo Cronal y Local Comercial con vitrina/franja luminosa).
 *  - Cabaña rural de troncos redondos con vetas, nudos, cal y piedra de río.
 *  - Tejas españolas de barro, techo de pizarra oscura, piso interior cerámico,
 *    contraventanas con lamas, chimenea de ladrillo y vidrio reflectante.
 *  - Detalles 3D ligeros (todo en batch, ~0 draw calls extra): marquesinas, escalón de entrada,
 *    faroles cálidos de porche, alféizares, contraventanas, jardineras bajo ventana,
 *    chimeneas con remate, tinacos y unidades de aire acondicionado en azoteas.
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
  // 1. FACHADA DE CASA RESIDENCIAL HD (512×512) — 4 PALETAS DE ESTUCO
  // ------------------------------------------------------------
  function createHouseFacadeCanvas(opts) {
    const S = 512;
    const c = makeCanvas(S, S);
    const ctx = c.getContext('2d');
    const r = mulberry32(opts.seed || 101);

    // Base de estuco con degradado de luz natural
    const grad = ctx.createLinearGradient(0, 0, 0, S);
    grad.addColorStop(0.0, opts.wallTop);
    grad.addColorStop(0.62, opts.wallMid);
    grad.addColorStop(1.0, opts.wallBot);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, S, S);

    // Textura fina de estuco / pañete + ligeras variaciones de tono por humedad solar
    for (let i = 0; i < 2400; i++) {
      const x = r() * S, y = r() * (S - 110);
      const w = 2 + r() * 10, h = 2 + r() * 7;
      ctx.fillStyle = r() > 0.48 ? 'rgba(255,255,255,0.068)' : 'rgba(58,44,30,0.065)';
      ctx.fillRect(x, y, w, h);
    }
    for (let i = 0; i < 14; i++) {
      const gx = r() * S, gy = 60 + r() * 250, rad = 28 + r() * 55;
      const g = ctx.createRadialGradient(gx, gy, 2, gx, gy, rad);
      g.addColorStop(0, 'rgba(65,50,35,0.075)');
      g.addColorStop(1, 'rgba(65,50,35,0)');
      ctx.fillStyle = g;
      ctx.fillRect(gx - rad, gy - rad, rad * 2, rad * 2);
    }

    // Cornisa superior detallada (sombra profunda del alero + dentículos + banda de color + filete marfil)
    ctx.fillStyle = 'rgba(18, 16, 14, 0.40)';
    ctx.fillRect(0, 0, S, 20);
    ctx.fillStyle = opts.trimColor;
    ctx.fillRect(0, 18, S, 20);
    // Dentículos clásicos de cornisa
    ctx.fillStyle = 'rgba(250,246,238,0.85)';
    for (let dx = 6; dx < S; dx += 18) ctx.fillRect(dx, 24, 9, 10);
    ctx.fillStyle = '#f6f1e7';
    ctx.fillRect(0, 38, S, 7);
    ctx.fillStyle = 'rgba(0,0,0,0.24)';
    ctx.fillRect(0, 45, S, 6);

    // Escurrimientos sutiles de lluvia bajo la cornisa
    for (let x = 14; x < S; x += 20) {
      if (r() < 0.52) {
        const len = 30 + r() * 90;
        const sg = ctx.createLinearGradient(0, 48, 0, 48 + len);
        sg.addColorStop(0, 'rgba(40,34,26,0.16)');
        sg.addColorStop(1, 'rgba(40,34,26,0)');
        ctx.fillStyle = sg;
        ctx.fillRect(x, 48, 3 + r() * 5, len);
      }
    }

    // Microgrietas realistas en el estuco
    ctx.strokeStyle = 'rgba(55,44,32,0.18)';
    ctx.lineWidth = 1.2;
    for (let k = 0; k < 5; k++) {
      let cx = 60 + r() * (S - 120), cy = 80 + r() * 190;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      for (let s = 0; s < 5; s++) {
        cx += (r() - 0.5) * 16;
        cy += 6 + r() * 14;
        ctx.lineTo(cx, cy);
      }
      ctx.stroke();
    }

    // Esquineros de piedra labrada (quoins) con bisel 3D
    const drawQuoin = (qx, alignRight) => {
      for (let y = 54; y < 386; y += 34) {
        const bw = (Math.floor(y / 34) % 2 === 0) ? 28 : 19;
        const x = alignRight ? (S - bw) : qx;
        ctx.fillStyle = 'rgba(246, 241, 232, 0.65)';
        ctx.fillRect(x, y, bw, 30);
        ctx.fillStyle = 'rgba(255,255,255,0.28)';
        ctx.fillRect(x, y, bw, 4);
        ctx.strokeStyle = 'rgba(45, 40, 34, 0.38)';
        ctx.lineWidth = 2;
        ctx.strokeRect(x, y, bw, 30);
      }
    };
    drawQuoin(0, false);
    drawQuoin(S, true);

    // Moldura media horizontal + zócalo arquitectónico con paneles rebajados
    ctx.fillStyle = opts.wainscotColor;
    ctx.fillRect(0, 314, S, 88);
    ctx.fillStyle = '#f5f0e6';
    ctx.fillRect(0, 306, S, 9);
    ctx.fillStyle = 'rgba(0,0,0,0.26)';
    ctx.fillRect(0, 315, S, 5);

    for (let px = 38; px < S - 46; px += 112) {
      ctx.fillStyle = 'rgba(0,0,0,0.06)';
      ctx.fillRect(px + 2, 330, 92, 56);
      ctx.strokeStyle = 'rgba(255,255,255,0.28)';
      ctx.lineWidth = 2;
      ctx.strokeRect(px, 328, 92, 56);
      ctx.strokeStyle = 'rgba(0,0,0,0.22)';
      ctx.strokeRect(px + 2, 330, 92, 56);
    }

    // Cimiento inferior de mampostería de piedra con relieve y musgo en la base
    ctx.fillStyle = '#4e5359';
    ctx.fillRect(0, 402, S, 110);
    ctx.fillStyle = '#2d3238';
    ctx.fillRect(0, 398, S, 6);
    for (let row = 0; row < 4; row++) {
      const y = 406 + row * 26;
      const off = (row % 2) * 24;
      for (let x = -24; x < S + 24; x += 48) {
        const shade = Math.floor(94 + (r() - 0.5) * 36);
        ctx.fillStyle = `rgb(${shade + 7},${shade + 4},${shade})`;
        ctx.fillRect(x + off + 2, y + 2, 44, 22);
        ctx.fillStyle = 'rgba(255,255,255,0.14)';
        ctx.fillRect(x + off + 2, y + 2, 44, 4);
        ctx.fillStyle = 'rgba(0,0,0,0.20)';
        ctx.fillRect(x + off + 2, y + 20, 44, 4);
      }
    }
    const baseG = ctx.createLinearGradient(0, 464, 0, S);
    baseG.addColorStop(0, 'rgba(30,42,22,0)');
    baseG.addColorStop(1, 'rgba(26,40,18,0.52)');
    ctx.fillStyle = baseG;
    ctx.fillRect(0, 464, S, 48);

    // Tubería bajante metálica + caja eléctrica pequeña (realismo urbano/suburbano)
    ctx.fillStyle = '#444e59';
    ctx.fillRect(S - 44, 42, 10, 468);
    ctx.fillStyle = 'rgba(255,255,255,0.26)';
    ctx.fillRect(S - 42, 42, 3, 468);
    ctx.fillStyle = '#232930';
    for (let y = 90; y < 460; y += 110) ctx.fillRect(S - 47, y, 16, 7);

    // Medidor eléctrico discreto en la zona media-baja
    ctx.fillStyle = '#7b8590';
    ctx.fillRect(46, 336, 26, 36);
    ctx.strokeStyle = '#2c343d';
    ctx.lineWidth = 2;
    ctx.strokeRect(46, 336, 26, 36);
    ctx.fillStyle = '#1e2832';
    ctx.fillRect(52, 344, 14, 12);

    return c;
  }

  // ------------------------------------------------------------
  // 1B. FACHADA DE CASA DE LADRILLO CLÁSICO RESIDENCIAL (512×512)
  // ------------------------------------------------------------
  function createResidentialBrickCanvas() {
    const S = 512;
    const c = makeCanvas(S, S);
    const ctx = c.getContext('2d');
    const r = mulberry32(414);

    // Mortero cálido
    ctx.fillStyle = '#bcb2a4';
    ctx.fillRect(0, 0, S, S);

    const rows = 18;
    const bh = 398 / rows;
    const bw = 48;
    for (let row = 0; row < rows; row++) {
      const y = row * bh;
      const off = (row % 2) * (bw * 0.5);
      for (let x = -bw; x < S + bw; x += bw) {
        const v = (r() - 0.5) * 34;
        const rr = Math.min(220, Math.max(95, Math.round(154 + v)));
        const gg = Math.min(140, Math.max(46, Math.round(70 + v * 0.48)));
        const bb = Math.min(120, Math.max(38, Math.round(54 + v * 0.36)));
        ctx.fillStyle = `rgb(${rr},${gg},${bb})`;
        ctx.fillRect(x + off + 2, y + 2, bw - 4, bh - 4);
        ctx.fillStyle = 'rgba(255,255,255,0.09)';
        ctx.fillRect(x + off + 2, y + 2, bw - 4, 3);
        ctx.fillStyle = 'rgba(0,0,0,0.16)';
        ctx.fillRect(x + off + 2, y + bh - 5, bw - 4, 3);
      }
    }

    // Cornisa blanca superior + banda piedra
    ctx.fillStyle = 'rgba(15,15,15,0.35)';
    ctx.fillRect(0, 0, S, 18);
    ctx.fillStyle = '#eae4d8';
    ctx.fillRect(0, 16, S, 20);
    ctx.fillStyle = 'rgba(0,0,0,0.22)';
    ctx.fillRect(0, 36, S, 6);

    // Base de piedra caliza clara
    ctx.fillStyle = '#6c7074';
    ctx.fillRect(0, 398, S, 114);
    ctx.fillStyle = '#dcd5c6';
    ctx.fillRect(0, 390, S, 10);
    for (let row = 0; row < 4; row++) {
      const y = 404 + row * 27;
      const off = (row % 2) * 32;
      for (let x = -32; x < S + 32; x += 64) {
        const s = Math.floor(114 + (r() - 0.5) * 28);
        ctx.fillStyle = `rgb(${s + 4},${s + 2},${s})`;
        ctx.fillRect(x + off + 2, y + 2, 60, 23);
      }
    }
    return c;
  }

  // ------------------------------------------------------------
  // 2. FACHADAS URBANAS DE CIUDAD CRONAL (CRISTAL, OFICINA, COMERCIO)
  // ------------------------------------------------------------
  function createUrbanBuildingCanvas() {
    const S = 512;
    const c = makeCanvas(S, S);
    const ctx = c.getContext('2d');
    const r = mulberry32(204);

    const g = ctx.createLinearGradient(0, 0, 0, S);
    g.addColorStop(0, '#d5dce4');
    g.addColorStop(0.55, '#bac4cf');
    g.addColorStop(1, '#7c8792');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, S, S);

    // Paneles de concreto prefabricado con bisel y remaches
    for (let row = 0; row < 4; row++) {
      for (let col = 0; col < 4; col++) {
        const x = col * 128, y = row * 128;
        ctx.strokeStyle = 'rgba(30,40,50,0.44)';
        ctx.lineWidth = 3;
        ctx.strokeRect(x + 2, y + 2, 124, 124);
        ctx.strokeStyle = 'rgba(255,255,255,0.28)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(x + 5, y + 122); ctx.lineTo(x + 5, y + 5); ctx.lineTo(x + 122, y + 5);
        ctx.stroke();
      }
    }

    // Ventanales decorativos en la franja superior de los pisos (2D pintado con reflejo de cielo!)
    for (let col = 0; col < 4; col++) {
      const wx = col * 128 + 18, wy = 66, ww = 92, wh = 82;
      const wg = ctx.createLinearGradient(wx, wy, wx + ww, wy + wh);
      wg.addColorStop(0, '#1d3a54');
      wg.addColorStop(0.45, '#3b739c');
      wg.addColorStop(0.55, '#6cb2db');
      wg.addColorStop(1, '#182b3d');
      ctx.fillStyle = wg;
      ctx.fillRect(wx, wy, ww, wh);
      // Reflejo diagonal del sol en el cristal
      ctx.fillStyle = 'rgba(255,255,255,0.22)';
      ctx.beginPath();
      ctx.moveTo(wx + 10, wy); ctx.lineTo(wx + 32, wy);
      ctx.lineTo(wx + 12, wy + wh); ctx.lineTo(wx, wy + wh);
      ctx.closePath(); ctx.fill();
      // Persianas interiores cálidas ocasionales
      if (col % 2 === 0) {
        ctx.fillStyle = 'rgba(240,210,145,0.22)';
        ctx.fillRect(wx + 4, wy + 4, ww - 8, 28);
      }
      // Marco de aluminio
      ctx.strokeStyle = '#25313e';
      ctx.lineWidth = 4;
      ctx.strokeRect(wx, wy, ww, wh);
      ctx.fillStyle = '#25313e';
      ctx.fillRect(wx + ww * 0.5 - 2, wy, 4, wh);
    }

    for (let i = 0; i < 1200; i++) {
      ctx.fillStyle = r() > 0.5 ? 'rgba(255,255,255,0.05)' : 'rgba(25,32,40,0.065)';
      ctx.fillRect(r() * S, r() * S, 2 + r() * 5, 2 + r() * 4);
    }

    // Cornisa metálica oscura + banda corporativa azul acero y acento dorado
    ctx.fillStyle = '#222d3a';
    ctx.fillRect(0, 0, S, 36);
    ctx.fillStyle = '#38bdf8';
    ctx.fillRect(0, 36, S, 6);
    ctx.fillStyle = '#2b3948';
    ctx.fillRect(0, 354, S, 42);
    ctx.fillStyle = '#e5a928';
    ctx.fillRect(0, 348, S, 6);

    // Zócalo inferior de granito pulido urbano
    ctx.fillStyle = '#47515c';
    ctx.fillRect(0, 396, S, 116);
    for (let x = 0; x < S; x += 64) {
      ctx.strokeStyle = 'rgba(18,24,30,0.45)';
      ctx.lineWidth = 2;
      ctx.strokeRect(x, 398, 64, 112);
    }
    return c;
  }

  // Torre moderna de cristal y acero para el centro de Ciudad Cronal
  function createUrbanGlassCanvas() {
    const S = 512;
    const c = makeCanvas(S, S);
    const ctx = c.getContext('2d');
    const r = mulberry32(808);

    // Fondo acero azulado
    ctx.fillStyle = '#1e2c3a';
    ctx.fillRect(0, 0, S, S);

    // Retícula de ventanales de oficina con reflejos de nubes/cielo
    const cols = 4, rows = 4;
    const cw = S / cols, rh = 380 / rows;
    for (let row = 0; row < rows; row++) {
      for (let col = 0; col < cols; col++) {
        const x = col * cw + 6, y = 24 + row * rh + 6;
        const w = cw - 12, h = rh - 12;
        const g = ctx.createLinearGradient(x, y, x + w, y + h);
        const lit = r() < 0.35;
        g.addColorStop(0.0, lit ? '#3d6988' : '#244766');
        g.addColorStop(0.45, lit ? '#7ec3e6' : '#4a8ab8');
        g.addColorStop(0.65, lit ? '#cbe8f8' : '#73b3dc');
        g.addColorStop(1.0, '#18324a');
        ctx.fillStyle = g;
        ctx.fillRect(x, y, w, h);

        // Reflejo luminoso de cielo
        ctx.fillStyle = 'rgba(255,255,255,0.20)';
        ctx.beginPath();
        ctx.moveTo(x + 8, y); ctx.lineTo(x + 36, y);
        ctx.lineTo(x + 14, y + h); ctx.lineTo(x, y + h);
        ctx.closePath(); ctx.fill();

        // Luz cálida interior de oficina
        if (lit) {
          ctx.fillStyle = 'rgba(255,220,145,0.28)';
          ctx.fillRect(x + 6, y + h * 0.52, w - 12, h * 0.38);
        }
        // Parteluz metálico
        ctx.fillStyle = '#2c3d4f';
        ctx.fillRect(x, y + h * 0.5 - 2, w, 4);
      }
      // Losa horizontal entre pisos
      ctx.fillStyle = '#334454';
      ctx.fillRect(0, 24 + row * rh - 3, S, 8);
    }

    // Remate superior + lobby de mármol gris abajo
    ctx.fillStyle = '#15202b';
    ctx.fillRect(0, 0, S, 24);
    ctx.fillStyle = '#38e8ff';
    ctx.fillRect(0, 20, S, 4);

    ctx.fillStyle = '#53606e';
    ctx.fillRect(0, 404, S, 108);
    for (let x = 0; x < S; x += 64) {
      ctx.strokeStyle = 'rgba(18,26,34,0.48)';
      ctx.lineWidth = 2;
      ctx.strokeRect(x, 404, 64, 106);
    }
    return c;
  }

  // Fachada comercial de Ciudad Cronal (tienda / cafetería urbana)
  function createUrbanShopCanvas() {
    const S = 512;
    const c = makeCanvas(S, S);
    const ctx = c.getContext('2d');
    const r = mulberry32(519);

    ctx.fillStyle = '#e7dfd0';
    ctx.fillRect(0, 0, S, S);
    for (let i = 0; i < 1500; i++) {
      ctx.fillStyle = r() > 0.5 ? 'rgba(255,255,255,0.07)' : 'rgba(65,55,40,0.06)';
      ctx.fillRect(r() * S, r() * 340, 3 + r() * 8, 2 + r() * 6);
    }

    // Franja superior de letrero urbano + neón suave
    ctx.fillStyle = '#1f2937';
    ctx.fillRect(0, 0, S, 44);
    ctx.fillStyle = '#f59e0b';
    ctx.fillRect(0, 44, S, 8);

    // Panel comercial con letrero limpio estilizado
    ctx.fillStyle = '#0f2942';
    ctx.fillRect(36, 76, S - 72, 74);
    ctx.strokeStyle = '#38e8ff';
    ctx.lineWidth = 4;
    ctx.strokeRect(36, 76, S - 72, 74);
    ctx.fillStyle = '#e6fbff';
    ctx.font = 'bold 34px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('CHRONO MARKET', S * 0.5, 125);

    // Azulejo cerámico limpio en la parte baja
    ctx.fillStyle = '#c8d6df';
    ctx.fillRect(0, 340, S, 172);
    ctx.strokeStyle = 'rgba(40,60,78,0.28)';
    ctx.lineWidth = 2;
    for (let y = 340; y < S; y += 34) {
      for (let x = 0; x < S; x += 64) {
        ctx.strokeRect(x, y, 64, 34);
      }
    }
    ctx.fillStyle = '#374151';
    ctx.fillRect(0, 476, S, 36);
    return c;
  }

  // ------------------------------------------------------------
  // 3. FACHADA DE CABAÑA DE TRONCOS RURAL HD (512×512)
  // ------------------------------------------------------------
  function createCabinLogsCanvas() {
    const S = 512;
    const c = makeCanvas(S, S);
    const ctx = c.getContext('2d');
    const r = mulberry32(733);

    const logH = 42;
    for (let row = 0; row < 10; row++) {
      const y = row * logH;
      const tone = (r() - 0.5) * 18;
      const g = ctx.createLinearGradient(0, y, 0, y + logH);
      g.addColorStop(0.00, '#2a160a');
      g.addColorStop(0.10, `rgb(${132 + tone},${80 + tone * 0.6},${42 + tone * 0.4})`);
      g.addColorStop(0.32, `rgb(${182 + tone},${122 + tone * 0.6},${70 + tone * 0.4})`);
      g.addColorStop(0.68, `rgb(${140 + tone},${88 + tone * 0.6},${46 + tone * 0.4})`);
      g.addColorStop(0.92, '#4a2a14');
      g.addColorStop(1.00, '#201106');
      ctx.fillStyle = g;
      ctx.fillRect(0, y, S, logH);

      // Mortero / cal entre troncos
      ctx.fillStyle = 'rgba(225, 210, 182, 0.30)';
      ctx.fillRect(0, y + logH - 2, S, 2);

      // Vetas largas de pino y nudos
      for (let k = 0; k < 16; k++) {
        ctx.fillStyle = r() > 0.35 ? 'rgba(42,20,6,0.18)' : 'rgba(255,222,178,0.12)';
        ctx.fillRect(r() * S, y + 6 + r() * (logH - 12), 28 + r() * 92, 2);
      }
      if (r() < 0.72) {
        const kx = 48 + r() * (S - 96), ky = y + 12 + r() * (logH - 24);
        ctx.fillStyle = 'rgba(46,24,10,0.48)';
        ctx.beginPath(); ctx.ellipse(kx, ky, 9, 4.5, 0.1, 0, Math.PI * 2); ctx.fill();
      }
    }

    // Pilares esquineros de madera encajada con muescas
    for (const sx of [0, S - 30]) {
      ctx.fillStyle = '#4e2e16';
      ctx.fillRect(sx, 0, 30, 420);
      ctx.strokeStyle = '#241408';
      ctx.lineWidth = 3;
      ctx.strokeRect(sx + 1, 1, 28, 418);
      for (let y = 0; y < 420; y += logH) {
        ctx.fillStyle = 'rgba(0,0,0,0.34)';
        ctx.fillRect(sx, y + logH - 4, 30, 4);
      }
    }

    // Cimiento de piedra de río rústica abajo
    ctx.fillStyle = '#56554e';
    ctx.fillRect(0, 420, S, 92);
    for (let row = 0; row < 3; row++) {
      const y = 424 + row * 29;
      const off = (row % 2) * 26;
      for (let x = -26; x < S + 26; x += 52) {
        const v = Math.floor(110 + (r() - 0.5) * 38);
        ctx.fillStyle = `rgb(${v + 8},${v + 4},${v - 4})`;
        ctx.beginPath();
        ctx.roundRect ? ctx.roundRect(x + off + 3, y + 2, 46, 24, 6) : ctx.rect(x + off + 3, y + 2, 46, 24);
        ctx.fill();
        ctx.strokeStyle = '#2f2e2a';
        ctx.lineWidth = 2;
        ctx.stroke();
      }
    }
    return c;
  }

  // ------------------------------------------------------------
  // 4. TEJAS ESPAÑOLAS DE BARRO & PIZARRA MODERNA (512×512)
  // ------------------------------------------------------------
  function createClayTilesCanvas(slateMode = false) {
    const S = 512;
    const c = makeCanvas(S, S);
    const ctx = c.getContext('2d');
    const r = mulberry32(slateMode ? 699 : 621);

    ctx.fillStyle = slateMode ? '#2b323b' : '#54241a';
    ctx.fillRect(0, 0, S, S);

    const rows = 14, cols = 12;
    const rh = S / rows, cw = S / cols;
    for (let row = 0; row < rows; row++) {
      const y = row * rh;
      const off = (row % 2) * (cw * 0.5);
      for (let col = -1; col <= cols; col++) {
        const x = col * cw + off;
        const v = Math.floor((r() - 0.5) * 30);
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
        ctx.fillStyle = tg;
        ctx.fillRect(x + 1, y + 1, cw - 2, rh - 3);
      }
      ctx.fillStyle = 'rgba(18, 8, 4, 0.50)';
      ctx.fillRect(0, y + rh - 4, S, 4);
    }
    return c;
  }

  // ------------------------------------------------------------
  // 5. PISO INTERIOR, CONTRAVENTANAS Y CHIMENEA DE LADRILLO
  // ------------------------------------------------------------
  function createInteriorTileCanvas() {
    const S = 256;
    const c = makeCanvas(S, S);
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#8f969c';
    ctx.fillRect(0, 0, S, S);
    for (let y = 0; y < 4; y++) {
      for (let x = 0; x < 4; x++) {
        ctx.fillStyle = (x + y) % 2 === 0 ? '#cec9bd' : '#bab5a8';
        ctx.fillRect(x * 64 + 2, y * 64 + 2, 60, 60);
        ctx.fillStyle = 'rgba(255,255,255,0.12)';
        ctx.fillRect(x * 64 + 2, y * 64 + 2, 60, 5);
      }
    }
    return c;
  }

  function createShutterCanvas() {
    const S = 128;
    const c = makeCanvas(S, S);
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#2b4739';
    ctx.fillRect(0, 0, S, S);
    ctx.strokeStyle = '#182920';
    ctx.lineWidth = 10;
    ctx.strokeRect(5, 5, S - 10, S - 10);
    for (let y = 18; y < S - 16; y += 11) {
      ctx.fillStyle = '#17271f';
      ctx.fillRect(14, y, S - 28, 4);
      ctx.fillStyle = 'rgba(255,255,255,0.16)';
      ctx.fillRect(14, y + 4, S - 28, 3);
    }
    // Bisagras metálicas
    ctx.fillStyle = '#14171a';
    ctx.fillRect(0, 22, 14, 10);
    ctx.fillRect(0, S - 32, 14, 10);
    return c;
  }

  function createBrickChimneyCanvas() {
    const S = 256;
    const c = makeCanvas(S, S);
    const ctx = c.getContext('2d');
    const r = mulberry32(991);
    ctx.fillStyle = '#6c625a';
    ctx.fillRect(0, 0, S, S);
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
      trimColor: '#9c412d', wainscotColor: '#cab99e'
    }), 2, 1, isMobile);

    const houseBlueTex = toTex(createHouseFacadeCanvas({
      seed: 202, wallTop: '#dde8f0', wallMid: '#c6d6e2', wallBot: '#a7b8c8',
      trimColor: '#2c4f6e', wainscotColor: '#9eb5c6'
    }), 2, 1, isMobile);

    const houseOchreTex = toTex(createHouseFacadeCanvas({
      seed: 303, wallTop: '#eed9af', wallMid: '#ddba84', wallBot: '#c1a270',
      trimColor: '#4c6142', wainscotColor: '#c8a572'
    }), 2, 1, isMobile);

    const houseSageTex = toTex(createHouseFacadeCanvas({
      seed: 404, wallTop: '#dce6d4', wallMid: '#c4d4b8', wallBot: '#a6b89a',
      trimColor: '#5c422c', wainscotColor: '#a2b695'
    }), 2, 1, isMobile);

    const houseBrickTex = toTex(createResidentialBrickCanvas(), 2, 1, isMobile);
    const urbanTex      = toTex(createUrbanBuildingCanvas(), 2, 1, isMobile);
    const urbanGlassTex = toTex(createUrbanGlassCanvas(), 2, 1, isMobile);
    const urbanShopTex  = toTex(createUrbanShopCanvas(), 2, 1, isMobile);
    const cabinTex      = toTex(createCabinLogsCanvas(), 2, 1, isMobile);
    const clayTilesTex  = toTex(createClayTilesCanvas(false), 2, 2, isMobile);
    const slateRoofTex  = toTex(createClayTilesCanvas(true), 2, 2, isMobile);
    const floorTileTex  = toTex(createInteriorTileCanvas(), 3, 3, isMobile);
    const shutterTex    = toTex(createShutterCanvas(), 1, 1, isMobile);
    const chimneyTex    = toTex(createBrickChimneyCanvas(), 1, 2, isMobile);

    _packCache = {
      houseCream:    new THREE.MeshLambertMaterial({ map: houseCreamTex }),
      houseBlue:     new THREE.MeshLambertMaterial({ map: houseBlueTex }),
      houseOchre:    new THREE.MeshLambertMaterial({ map: houseOchreTex }),
      houseSage:     new THREE.MeshLambertMaterial({ map: houseSageTex }),
      houseBrick:    new THREE.MeshLambertMaterial({ map: houseBrickTex }),
      urbanWall:     new THREE.MeshLambertMaterial({ map: urbanTex }),
      urbanGlass:    new THREE.MeshLambertMaterial({ map: urbanGlassTex }),
      urbanShop:     new THREE.MeshLambertMaterial({ map: urbanShopTex }),
      cabinWall:     new THREE.MeshLambertMaterial({ map: cabinTex }),
      clayRoof:      new THREE.MeshLambertMaterial({ map: clayTilesTex }),
      slateRoof:     new THREE.MeshLambertMaterial({ map: slateRoofTex }),
      interiorFloor: new THREE.MeshLambertMaterial({ map: floorTileTex }),
      shutter:       new THREE.MeshLambertMaterial({ map: shutterTex }),
      chimney:       new THREE.MeshLambertMaterial({ map: chimneyTex }),
      awning:        new THREE.MeshLambertMaterial({ color: 0x913528 }),
      awningBlue:    new THREE.MeshLambertMaterial({ color: 0x1e5a7a }),
      flowerBox:     new THREE.MeshLambertMaterial({ color: 0x8c472e }),
      flowerLeaf:    new THREE.MeshLambertMaterial({ color: 0x3f7a34 }),
      porchLamp:     new THREE.MeshBasicMaterial({ color: 0xffdf80 }),
      acUnit:        new THREE.MeshLambertMaterial({ color: 0xd8dee4 }),
      acVent:        new THREE.MeshLambertMaterial({ color: 0x262f38 })
    };
    return _packCache;
  }

  // ------------------------------------------------------------
  // 6. DETALLES ARQUITECTÓNICOS 3D (TODO EN BATCH -> 0 DRAW CALLS EXTRA)
  // ------------------------------------------------------------
  function decorateHouse(addBatchedBox, cx, y, cz, w, d, h, opts, mats) {
    const doorW = 2.3;
    const doorH = 2.55;
    const sillH = 1.25;
    const winH = 0.90;
    const winW = Math.min(2.4, d * 0.34);

    // 1. Escalón de entrada, farol cálido de porche y marquesina inclinada sobre la puerta Sur (+Z)
    addBatchedBox(cx, y - 0.06, cz + d * 0.5 + 0.44, doorW + 0.72, 0.16, 0.90, mats.interiorFloor, false);
    // Farol luminoso al lado derecho de la puerta
    addBatchedBox(cx + doorW * 0.5 + 0.42, y + 2.08, cz + d * 0.5 + 0.10, 0.18, 0.28, 0.18, mats.porchLamp, false);
    addBatchedBox(cx + doorW * 0.5 + 0.42, y + 2.36, cz + d * 0.5 + 0.10, 0.24, 0.08, 0.24, mats.acVent, false);

    if (!opts.hasPorch) {
      const awnMat = opts.isModernUrban ? mats.awningBlue : mats.awning;
      addBatchedBox(cx, y + doorH + 0.18, cz + d * 0.5 + 0.58, doorW + 0.95, 0.14, 1.20, awnMat, false, null, 0, 0.18, 0);
      addBatchedBox(cx - doorW * 0.5 - 0.28, y + doorH - 0.12, cz + d * 0.5 + 0.44, 0.10, 0.44, 0.80, mats.acVent, false);
      addBatchedBox(cx + doorW * 0.5 + 0.28, y + doorH - 0.12, cz + d * 0.5 + 0.44, 0.10, 0.44, 0.80, mats.acVent, false);
    }

    // 2. Contraventanas con lamas, alféizares y jardineras bajo ventana en muros Oeste/Este
    for (const side of [-1, 1]) {
      const wx = cx + side * (w * 0.5 + 0.05);
      addBatchedBox(wx, y + sillH - 0.08, cz, 0.24, 0.12, winW + 0.28, mats.interiorFloor, false);
      if (!opts.isModernUrban) {
        addBatchedBox(wx, y + sillH, cz - winW * 0.5 - 0.28, 0.09, winH + 0.06, 0.50, mats.shutter, false);
        addBatchedBox(wx, y + sillH, cz + winW * 0.5 + 0.28, 0.09, winH + 0.06, 0.50, mats.shutter, false);
        // Pequeña jardinera con plantas bajo la ventana (detalle acogedor de casa real!)
        addBatchedBox(wx + side * 0.14, y + sillH - 0.28, cz, 0.26, 0.22, winW * 0.72, mats.flowerBox, false);
        addBatchedBox(wx + side * 0.15, y + sillH - 0.07, cz, 0.22, 0.15, winW * 0.66, mats.flowerLeaf, false);
      } else {
        // Visera parasol moderna sobre ventana urbana
        addBatchedBox(wx + side * 0.18, y + sillH + winH + 0.04, cz, 0.44, 0.09, winW + 0.30, mats.acVent, false);
      }
    }

    // 3. Chimenea de ladrillo en techos a dos aguas o equipos de azotea en edificios urbanos
    if (opts.pitchedRoof) {
      const chX = cx + w * 0.26;
      const chZ = cz - d * 0.24;
      addBatchedBox(chX, y + h + 0.35, chZ, 0.92, 2.08, 0.92, mats.chimney, false);
      addBatchedBox(chX, y + h + 2.40, chZ, 1.12, 0.16, 1.12, mats.acVent, false);
      addBatchedBox(chX, y + h + 2.56, chZ, 0.44, 0.32, 0.44, mats.flowerBox, false);
    } else if (opts.rooftopParapet) {
      const ry = y + h + 0.32;
      const acX = cx - w * 0.32;
      const acZ = cz - d * 0.30;
      addBatchedBox(acX, ry, acZ, 1.28, 0.88, 0.96, mats.acUnit, true);
      addBatchedBox(acX, ry + 0.18, acZ + 0.50, 0.72, 0.52, 0.05, mats.acVent, false);
      // Segunda unidad / caja de ductos en esquina contraria para silueta urbana real
      if (w >= 9.5) {
        const vx = cx + w * 0.30, vz = cz - d * 0.28;
        addBatchedBox(vx, ry, vz, 1.10, 1.15, 1.10, mats.acUnit, true);
        addBatchedBox(vx, ry + 1.15, vz, 0.90, 0.18, 0.90, mats.acVent, false);
      }
    }
  }

  global.ChronoBRBuildingPack = {
    getMaterials,
    decorateHouse
  };
})(window);
