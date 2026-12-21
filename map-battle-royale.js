/**
 * CHRONO-BULLET — MAPA BATTLE ROYALE · GRAN ISLA CRONAL (480 m × 480 m · ESTILO FREE FIRE)
 *
 * - CENTRO DEL MAPA: GRAN CIUDAD CRONAL (~160 × 160 m, cuadrícula de 9 manzanas con
 *   avenidas asfaltadas, aceras, faroles, carros, Plaza del Reloj Cronal con torre de 3 pisos,
 *   Hospital Cronal, Estación de Policía, Chrono Market, Hotel Cronal, Distrito Financiero,
 *   Parque Central y ~26 edificios/casas transitables).
 * - CASAS EN 2D HD + PUERTAS Y MUEBLES EN 3D: fachadas 2D ultra-detalladas (512×512)
 *   combinadas con puertas 3D articuladas que se abren al pasar (jugador y bots) y muebles
 *   3D reales (sillas, mesas, sofás, camas, mostradores, estanterías y bancos de parque).
 * - 8 BIOMAS ALREDEDOR + 3 LAGOS NATURALES: Aldea Rural, Granja El Molino, Colina Observatorio,
 *   Villa del Lago, Complejo Ruinas, Barrio Residencial, Puerto Contenedores y Base Militar.
 * - NAVEGACIÓN INTELIGENTE A* (`navGrid` 2 m): mapa de paredes + puertas abiertas horneado
 *   para que los bots rodeen edificios, crucen por las puertas y jamás se atasquen dando vueltas.
 */
(function () {
  'use strict';

  const ISLAND_SIZE = 480;
  const HALF = ISLAND_SIZE / 2;     // 240 m
  const COAST_R = 212;              // radio medio de la costa
  const BORDER_R = 230;             // borde circular de energía
  const WATER_Y = -0.25;            // nivel del mar
  const SEABED_Y = -0.55;           // fondo vadeable
  const GRID = 228;                 // resolución del terreno (~2.1 m por celda)
  const IS_MOBILE = /Mobi|Android|iPhone|iPad/i.test((typeof navigator !== 'undefined' && navigator.userAgent) || '');

  // 9 Secciones principales (Centro = Gran Ciudad Cronal de radio 88 m!)
  const POIS = [
    { id: 'claro',   name: 'CIUDAD CRONAL',        x: 0,    z: 0,    radius: 88, tier: 'high', color: '#38e8ff' },
    { id: 'bosque',  name: 'ALDEA RURAL',          x: 8,    z: -172, radius: 32, tier: 'high', color: '#4ade80' },
    { id: 'colinas', name: 'COLINA OBSERVATORIO',  x: 176,  z: 8,    radius: 28, tier: 'high', color: '#f6d57a' },
    { id: 'playa',   name: 'PUERTO CONTENEDORES',  x: -178, z: -6,   radius: 34, tier: 'high', color: '#38bdf8' },
    { id: 'ruinas',  name: 'COMPLEJO RUINAS',      x: 4,    z: 174,  radius: 30, tier: 'high', color: '#fbbf24' },
    { id: 'barrio',  name: 'BARRIO RESIDENCIAL',   x: -134, z: 128,  radius: 36, tier: 'mid',  color: '#f472b6' },
    { id: 'granja',  name: 'GRANJA EL MOLINO',     x: 134,  z: -134, radius: 34, tier: 'high', color: '#ef4444' },
    { id: 'militar', name: 'BASE MILITAR',         x: -136, z: -134, radius: 34, tier: 'high', color: '#22c55e' },
    { id: 'villa',   name: 'VILLA DEL LAGO',       x: 134,  z: 134,  radius: 32, tier: 'high', color: '#60a5fa' }
  ];

  // 3 Lagos naturales interiores en los valles libres entre la gran ciudad y los biomas exteriores
  const LAKES = [
    { id: 'lago_bosque',    name: 'Lago del Bosque',    x: -108, z: -68, rx: 18, rz: 15, waterY: 0.72 },
    { id: 'lago_esmeralda', name: 'Lago Esmeralda',     x:  104, z:  84, rx: 20, rz: 16, waterY: 0.78 },
    { id: 'laguna_molino',  name: 'Laguna del Molino',  x:  146, z: -64, rx: 14, rz: 11, waterY: null }
  ];

  // ------------------------------------------------------------
  // 1. UTILIDADES DETERMINISTAS, RUIDO Y SUAVIZADO
  // ------------------------------------------------------------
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

  function hash2(ix, iz, seed) {
    let h = (Math.imul(ix, 374761393) + Math.imul(iz, 668265263) + Math.imul(seed, 982451653)) | 0;
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
  }

  function valueNoise(x, z, seed) {
    const ix = Math.floor(x), iz = Math.floor(z);
    const fx = x - ix, fz = z - iz;
    const ux = fx * fx * (3 - 2 * fx), uz = fz * fz * (3 - 2 * fz);
    const a = hash2(ix, iz, seed), b = hash2(ix + 1, iz, seed);
    const c = hash2(ix, iz + 1, seed), d = hash2(ix + 1, iz + 1, seed);
    return a + (b - a) * ux + (c - a) * uz + (a - b - c + d) * ux * uz;
  }

  function fbm(x, z, seed, oct = 4) {
    let sum = 0, amp = 0.5, freq = 1, norm = 0;
    for (let i = 0; i < oct; i++) {
      sum += valueNoise(x * freq, z * freq, seed + i * 17) * amp;
      norm += amp;
      amp *= 0.5;
      freq *= 2.03;
    }
    return sum / norm;
  }

  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  function smoothstep(e0, e1, x) {
    const t = clamp((x - e0) / (e1 - e0), 0, 1);
    return t * t * (3 - 2 * t);
  }

  function lakeFactorAt(x, z) {
    let best = 1e9;
    let hitLake = null;
    for (let i = 0; i < LAKES.length; i++) {
      const L = LAKES[i];
      const dx = (x - L.x) / L.rx;
      const dz = (z - L.z) / L.rz;
      const wob = (fbm(x / 20 + i * 5, z / 20 - i * 3, 333, 2) - 0.5) * 0.22;
      const d = Math.hypot(dx, dz) + wob;
      if (d < best) { best = d; hitLake = L; }
    }
    return { dist: best, lake: hitLake };
  }

  function isInLake(x, z, margin = 1.08) {
    return lakeFactorAt(x, z).dist < margin;
  }

  // ------------------------------------------------------------
  // 2. RELIEVE HORNEADO + CUADRÍCULA DE CALLES URBANAS Y SENDEROS
  // ------------------------------------------------------------
  function coastRadiusAt(x, z) {
    const a = Math.atan2(z, x);
    return COAST_R + (fbm(Math.cos(a) * 2.3 + 7, Math.sin(a) * 2.3 + 7, 91, 3) - 0.5) * 28;
  }

  function rawHeight(x, z) {
    const d = Math.hypot(x, z);
    const t = d / coastRadiusAt(x, z);
    const hills = fbm(x / 64 + 3.1, z / 64 - 1.7, 1234, 4);
    let h = 1.15 + Math.pow(hills, 1.35) * 3.8;
    h += (fbm(x / 24 + 11, z / 24 - 5, 4321, 3) - 0.5) * 1.45;
    const ridge = 1 - Math.abs(2 * fbm(x / 40 - 7, z / 40 + 3, 2468, 3) - 1);
    h += Math.pow(ridge, 3) * 1.05;
    h += (valueNoise(x / 8.0, z / 8.0, 999) - 0.5) * 0.28;
    // Colina Observatorio elevada para francotiradores
    h += 3.8 * Math.exp(-((x - 176) * (x - 176) + (z - 8) * (z - 8)) / (2 * 36 * 36));
    const land = smoothstep(1.0, 0.78, t);
    h = lerp(0.14, Math.max(h, 0.75), land);
    if (t > 1.0) h = lerp(0.14, SEABED_Y - 1.2, smoothstep(1.0, 1.12, t));
    return h;
  }

  POIS.forEach((p) => { p.flatY = Math.max(0.85, rawHeight(p.x, p.z)); });
  LAKES.forEach((L) => { if (L.waterY == null) L.waterY = Math.round(Math.max(0.8, rawHeight(L.x, L.z) - 0.6) * 100) / 100; });

  function shapedHeight(x, z) {
    let h = rawHeight(x, z);
    for (let i = 0; i < POIS.length; i++) {
      const p = POIS[i];
      const d = Math.hypot(x - p.x, z - p.z);
      const w = smoothstep(p.radius + 18, p.radius, d);
      if (w > 0) h = lerp(h, p.flatY, w);
    }
    const lf = lakeFactorAt(x, z);
    if (lf.lake && lf.dist < 1.45) {
      const shoreW = smoothstep(1.45, 0.92, lf.dist);
      const deepW = smoothstep(1.0, 0.35, lf.dist);
      h = lerp(h, lf.lake.waterY + 0.14, shoreW * 0.85);
      h = lerp(h, lf.lake.waterY - 0.62, deepW);
    }
    return h;
  }

  const CELL = ISLAND_SIZE / GRID;
  const heights = new Float32Array((GRID + 1) * (GRID + 1));
  for (let iz = 0; iz <= GRID; iz++) {
    for (let ix = 0; ix <= GRID; ix++) {
      heights[iz * (GRID + 1) + ix] = shapedHeight(-HALF + ix * CELL, -HALF + iz * CELL);
    }
  }

  function heightAt(x, z) {
    const gx = clamp((x + HALF) / CELL, 0, GRID - 1e-4);
    const gz = clamp((z + HALF) / CELL, 0, GRID - 1e-4);
    const ix = Math.floor(gx), iz = Math.floor(gz);
    const fx = gx - ix, fz = gz - iz;
    const W = GRID + 1;
    const h00 = heights[iz * W + ix], h10 = heights[iz * W + ix + 1];
    const h01 = heights[(iz + 1) * W + ix], h11 = heights[(iz + 1) * W + ix + 1];
    let h;
    if (fx + fz <= 1) h = h00 + (h10 - h00) * fx + (h01 - h00) * fz;
    else h = h11 + (h01 - h11) * (1 - fx) + (h10 - h11) * (1 - fz);
    return Math.max(h, SEABED_Y);
  }

  function slopeAt(x, z) {
    const e = 1.4;
    const dx = heightAt(x + e, z) - heightAt(x - e, z);
    const dz = heightAt(x, z + e) - heightAt(x, z - e);
    return Math.hypot(dx, dz) / (2 * e);
  }

  function isLand(x, z, margin = 0.86) {
    return Math.hypot(x, z) < coastRadiusAt(x, z) * margin;
  }

  // CUADRÍCULA DE AVENIDAS DE LA GRAN CIUDAD CRONAL + CARRETERAS + SENDEROS RURALES
  const ROADS = [];
  const DIRT_PATHS = [];
  (function buildPathsAndStreets() {
    function addCurve(targetArr, pts, hw) {
      let minX = 1e9, maxX = -1e9, minZ = 1e9, maxZ = -1e9;
      pts.forEach(([x, z]) => {
        if (x < minX) minX = x; if (x > maxX) maxX = x;
        if (z < minZ) minZ = z; if (z > maxZ) maxZ = z;
      });
      targetArr.push({ pts, hw, minX: minX - hw * 2.4, maxX: maxX + hw * 2.4, minZ: minZ - hw * 2.4, maxZ: maxZ + hw * 2.4 });
    }

    // --- CUADRÍCULA 3×3 DEL CENTRO (CIUDAD CRONAL) ---
    // Avenida Oeste interior (x = -28)
    addCurve(ROADS, [[-28, -78], [-28, -28], [-28, 0], [-28, 28], [-28, 78]], 3.2);
    // Avenida Este interior (x = +28)
    addCurve(ROADS, [[28, -78], [28, -28], [28, 0], [28, 28], [28, 78]], 3.2);
    // Avenida Norte interior (z = -28)
    addCurve(ROADS, [[-78, -28], [-28, -28], [0, -28], [28, -28], [78, -28]], 3.2);
    // Avenida Sur interior (z = +28)
    addCurve(ROADS, [[-78, 28], [-28, 28], [0, 28], [28, 28], [78, 28]], 3.2);
    // Anillo perimetral urbano (bulevar que rodea las 9 manzanas)
    addCurve(ROADS, [[-78, -78], [0, -78], [78, -78]], 2.8);
    addCurve(ROADS, [[-78, 78], [0, 78], [78, 78]], 2.8);
    addCurve(ROADS, [[-78, -78], [-78, 0], [-78, 78]], 2.8);
    addCurve(ROADS, [[78, -78], [78, 0], [78, 78]], 2.8);

    // --- CONEXIONES ASFALTADAS DESDE LA CIUDAD HACIA PUERTO, SUR, BARRIO Y BASE MILITAR ---
    // (Cada carretera termina limpiamente en la entrada del POI, ¡jamás atraviesa un edificio!)
    addCurve(ROADS, [[-150, -6], [-120, -6], [-78, -6]], 3.0);
    addCurve(ROADS, [[0, 78], [1, 112], [2, 144]], 3.0);
    addCurve(ROADS, [[-78, 78], [-94, 98], [-104, 128], [-134, 128], [-156, 128], [-164, 128]], 2.7);
    addCurve(ROADS, [[-144, -6], [-144, -46], [-140, -82], [-136, -104]], 2.7);

    // --- SENDEROS RURALES DE TIERRA (Aldea Rural, Granja, Observatorio, Villa del Lago y Lagos) ---
    addCurve(DIRT_PATHS, [[0, -78], [4, -108], [6, -140], [8, -172]], 2.2);
    addCurve(DIRT_PATHS, [[8, -172], [-28, -158], [-64, -136], [-92, -96]], 1.8);
    addCurve(DIRT_PATHS, [[78, 0], [110, 3], [142, 6], [172, 8]], 2.0);
    addCurve(DIRT_PATHS, [[26, -168], [68, -156], [108, -144], [134, -134], [150, -96], [164, -40], [174, 4]], 1.8);
    addCurve(DIRT_PATHS, [[172, 24], [160, 68], [146, 108], [134, 134], [98, 152], [52, 166], [10, 172]], 1.8);
    addCurve(DIRT_PATHS, [[78, 60], [92, 72], [104, 84], [118, 108], [130, 128]], 1.6);
  })();

  function distToCurveSet(arr, x, z) {
    let best = 1e9;
    let bestSegT = 0;
    for (let i = 0; i < arr.length; i++) {
      const P = arr[i];
      if (x < P.minX || x > P.maxX || z < P.minZ || z > P.maxZ) continue;
      const pts = P.pts;
      for (let k = 0; k < pts.length - 1; k++) {
        const ax = pts[k][0], az = pts[k][1], bx = pts[k + 1][0], bz = pts[k + 1][1];
        const vx = bx - ax, vz = bz - az, l2 = vx * vx + vz * vz;
        const t = l2 > 0 ? clamp(((x - ax) * vx + (z - az) * vz) / l2, 0, 1) : 0;
        const d = Math.hypot(x - (ax + vx * t), z - (az + vz * t)) / P.hw;
        if (d < best) { best = d; bestSegT = k + t; }
      }
    }
    return { dist: best, segT: bestSegT };
  }

  function roadDist(x, z) { return distToCurveSet(ROADS, x, z); }
  function pathDist(x, z) { return Math.min(distToCurveSet(ROADS, x, z).dist, distToCurveSet(DIRT_PATHS, x, z).dist); }

  function nearPoi(x, z, extra = 0) {
    for (let i = 0; i < POIS.length; i++) {
      const p = POIS[i];
      if (Math.hypot(x - p.x, z - p.z) < p.radius + extra) return p;
    }
    return null;
  }

  // ------------------------------------------------------------
  // 3. TEXTURAS 2D PROCEDURALES HD
  // ------------------------------------------------------------
  let _cachedBRTextures = null;

  function makeCanvas(w, h) {
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    return c;
  }

  function makeTex(canvas, repeatX = 1, repeatY = 1) {
    const t = new THREE.CanvasTexture(canvas);
    t.wrapS = repeatX > 1 ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
    t.wrapT = repeatY > 1 ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
    if (repeatX > 1 || repeatY > 1) t.repeat.set(repeatX, repeatY);
    t.anisotropy = IS_MOBILE ? 2 : 4;
    t.encoding = THREE.LinearEncoding;
    t.needsUpdate = true;
    return t;
  }

  function getBRTextures() {
    if (_cachedBRTextures) return _cachedBRTextures;

    // Textura HD 512×512 de PASTO REALISTA (briznas orgánicas, micro-sombras, tierra y tréboles)
    const terrC = makeCanvas(512, 512);
    {
      const ctx = terrC.getContext('2d');
      ctx.fillStyle = '#dadcd4'; ctx.fillRect(0, 0, 512, 512);
      const r = mulberry32(9001);
      // Manchas suaves orgánicas de suelo y sombra de césped
      for (let i = 0; i < 90; i++) {
        const gx = r() * 512, gy = r() * 512, rad = 16 + r() * 44;
        const g = ctx.createRadialGradient(gx, gy, 1, gx, gy, rad);
        const dark = r() > 0.45;
        g.addColorStop(0, dark ? 'rgba(65,78,42,0.16)' : 'rgba(255,255,235,0.14)');
        g.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = g;
        ctx.fillRect(gx - rad, gy - rad, rad * 2, rad * 2);
      }
      // Grano de tierra/césped fino
      for (let i = 0; i < 5500; i++) {
        const v = r();
        ctx.fillStyle = v > 0.60 ? 'rgba(255,255,240,0.16)' : (v > 0.25 ? 'rgba(42,58,28,0.16)' : 'rgba(92,74,48,0.13)');
        ctx.fillRect(r() * 512, r() * 512, 1.5 + r() * 3.5, 1.5 + r() * 3.5);
      }
      // Miles de briznas de pasto direccionales con luz y sombra (se ven súper nítidas al caminar!)
      ctx.lineWidth = 1.6;
      for (let i = 0; i < 2400; i++) {
        const x = r() * 512, y = r() * 512;
        const h = 5 + r() * 11, lean = (r() - 0.5) * 7;
        ctx.strokeStyle = r() > 0.46 ? 'rgba(34,54,22,0.28)' : 'rgba(245,252,225,0.26)';
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x + lean, y - h);
        ctx.stroke();
      }
    }

    const concC = makeCanvas(256, 256);
    {
      const ctx = concC.getContext('2d');
      const g = ctx.createLinearGradient(0, 0, 0, 256);
      g.addColorStop(0, '#9aa3ab'); g.addColorStop(0.75, '#848e98'); g.addColorStop(1, '#5b646e');
      ctx.fillStyle = g; ctx.fillRect(0, 0, 256, 256);
      ctx.strokeStyle = 'rgba(28,36,44,0.42)'; ctx.lineWidth = 3;
      for (let y = 0; y < 256; y += 64) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(256, y); ctx.stroke(); }
      for (let x = 0; x < 256; x += 128) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, 256); ctx.stroke(); }
      ctx.fillStyle = '#2c3540'; ctx.fillRect(0, 188, 256, 22);
      ctx.fillStyle = '#e5a928'; ctx.fillRect(0, 184, 256, 4);
    }

    const houseC = makeCanvas(256, 256);
    {
      const ctx = houseC.getContext('2d');
      ctx.fillStyle = '#dcd0b8'; ctx.fillRect(0, 0, 256, 256);
      ctx.fillStyle = '#5c6670'; ctx.fillRect(0, 204, 256, 52);
    }

    const cabinC = makeCanvas(256, 256);
    {
      const ctx = cabinC.getContext('2d');
      ctx.fillStyle = '#8b5a34'; ctx.fillRect(0, 0, 256, 256);
      for (let y = 0; y < 224; y += 28) {
        const g = ctx.createLinearGradient(0, y, 0, y + 28);
        g.addColorStop(0, '#5a361b'); g.addColorStop(0.3, '#a46d41'); g.addColorStop(1, '#422612');
        ctx.fillStyle = g; ctx.fillRect(0, y, 256, 28);
      }
      ctx.fillStyle = '#6c6a63'; ctx.fillRect(0, 224, 256, 32);
    }

    const shingleC = makeCanvas(256, 256);
    {
      const ctx = shingleC.getContext('2d');
      ctx.fillStyle = '#6e3426'; ctx.fillRect(0, 0, 256, 256);
      const r = mulberry32(621);
      for (let row = 0; row < 12; row++) {
        const y = row * 22, off = (row % 2) * 16;
        for (let col = -1; col < 9; col++) {
          const x = col * 32 + off, v = Math.floor((r() - 0.5) * 24);
          ctx.fillStyle = `rgb(${118 + v},${54 + Math.floor(v * 0.5)},${38 + Math.floor(v * 0.4)})`;
          ctx.fillRect(x + 1, y + 1, 30, 19);
        }
        ctx.fillStyle = 'rgba(20,8,4,0.35)'; ctx.fillRect(0, y + 19, 256, 3);
      }
    }

    function makeContainerTex(baseHex, darkHex, code) {
      const c = makeCanvas(256, 128);
      const ctx = c.getContext('2d');
      ctx.fillStyle = baseHex; ctx.fillRect(0, 0, 256, 128);
      for (let x = 14; x < 242; x += 12) {
        ctx.fillStyle = 'rgba(0,0,0,0.22)'; ctx.fillRect(x, 12, 4, 104);
        ctx.fillStyle = 'rgba(255,255,255,0.14)'; ctx.fillRect(x + 4, 12, 3, 104);
      }
      ctx.fillStyle = darkHex;
      ctx.fillRect(0, 0, 256, 12); ctx.fillRect(0, 116, 256, 12);
      ctx.fillRect(0, 0, 12, 128); ctx.fillRect(244, 0, 12, 128);
      ctx.fillStyle = 'rgba(255,255,255,0.82)'; ctx.fillRect(24, 24, 62, 6);
      ctx.font = 'bold 20px monospace'; ctx.fillText(code, 24, 52);
      return makeTex(c, 1, 1);
    }

    const brickC = makeCanvas(256, 256);
    {
      const ctx = brickC.getContext('2d');
      ctx.fillStyle = '#5c5952'; ctx.fillRect(0, 0, 256, 256);
      const r = mulberry32(616);
      for (let row = 0; row < 8; row++) {
        const y = row * 32, off = (row % 2) * 32;
        for (let col = -1; col < 5; col++) {
          const x = col * 64 + off, v = Math.floor(115 + (r() - 0.5) * 32);
          ctx.fillStyle = `rgb(${v + 8},${v + 2},${v - 8})`;
          ctx.fillRect(x + 2, y + 2, 60, 28);
        }
      }
    }

    const barC = makeCanvas(256, 128);
    {
      const ctx = barC.getContext('2d');
      ctx.fillStyle = '#68737d'; ctx.fillRect(0, 0, 256, 128);
      ctx.fillStyle = '#eab308'; ctx.fillRect(0, 10, 256, 54);
      ctx.save(); ctx.beginPath(); ctx.rect(0, 10, 256, 54); ctx.clip();
      ctx.fillStyle = '#181c22';
      for (let x = -80; x < 340; x += 40) {
        ctx.beginPath(); ctx.moveTo(x, 10); ctx.lineTo(x + 18, 10); ctx.lineTo(x - 14, 64); ctx.lineTo(x - 32, 64); ctx.closePath(); ctx.fill();
      }
      ctx.restore();
      ctx.fillStyle = '#3b434c'; ctx.fillRect(0, 104, 256, 24);
    }

    const woodC = makeCanvas(256, 256);
    {
      const ctx = woodC.getContext('2d');
      ctx.fillStyle = '#8b5e3c'; ctx.fillRect(0, 0, 256, 256);
      const r = mulberry32(808);
      for (let y = 0; y < 256; y += 32) {
        ctx.fillStyle = `rgba(0,0,0,${(0.05 + r() * 0.14).toFixed(2)})`;
        ctx.fillRect(0, y, 256, 30);
        ctx.fillStyle = '#3d2616'; ctx.fillRect(0, y + 30, 256, 2);
      }
    }

    const crateC = makeCanvas(128, 128);
    {
      const ctx = crateC.getContext('2d');
      ctx.fillStyle = '#35483a'; ctx.fillRect(0, 0, 128, 128);
      ctx.strokeStyle = '#1f2b22'; ctx.lineWidth = 10; ctx.strokeRect(5, 5, 118, 118);
      ctx.fillStyle = '#d4a147';
      ctx.fillRect(14, 14, 18, 8); ctx.fillRect(96, 14, 18, 8);
      ctx.fillRect(14, 106, 18, 8); ctx.fillRect(96, 106, 18, 8);
      ctx.fillStyle = '#e5e7eb'; ctx.fillRect(38, 58, 52, 12);
    }

    const skyC = makeCanvas(512, 256);
    {
      const ctx = skyC.getContext('2d');
      const g = ctx.createLinearGradient(0, 0, 0, 256);
      g.addColorStop(0.00, '#1e62b5'); g.addColorStop(0.32, '#4ba0e8');
      g.addColorStop(0.56, '#9cd6fa'); g.addColorStop(0.68, '#dff2ff');
      g.addColorStop(0.80, '#b5ddf5'); g.addColorStop(1.00, '#6aa6d6');
      ctx.fillStyle = g; ctx.fillRect(0, 0, 512, 256);
      const sg = ctx.createRadialGradient(130, 86, 4, 130, 86, 78);
      sg.addColorStop(0, 'rgba(255,252,225,0.98)'); sg.addColorStop(0.22, 'rgba(255,244,195,0.55)'); sg.addColorStop(1, 'rgba(255,240,180,0)');
      ctx.fillStyle = sg; ctx.fillRect(40, 8, 180, 160);
      const r = mulberry32(2026);
      for (let i = 0; i < 40; i++) {
        const cx = r() * 512, cy = 74 + r() * 58, rx = 24 + r() * 50, ry = 7 + r() * 14;
        const cg = ctx.createRadialGradient(cx, cy, 2, cx, cy, rx);
        cg.addColorStop(0, 'rgba(255,255,255,0.52)'); cg.addColorStop(0.6, 'rgba(240,248,255,0.22)'); cg.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.save(); ctx.translate(cx, cy); ctx.scale(1, ry / rx);
        ctx.fillStyle = cg; ctx.beginPath(); ctx.arc(0, 0, rx, 0, Math.PI * 2); ctx.fill(); ctx.restore();
      }
    }

    const waterC = makeCanvas(256, 256);
    {
      const ctx = waterC.getContext('2d');
      ctx.fillStyle = '#1890b8'; ctx.fillRect(0, 0, 256, 256);
      const r = mulberry32(303);
      for (let i = 0; i < 160; i++) {
        ctx.fillStyle = r() > 0.45 ? 'rgba(150,235,255,0.22)' : 'rgba(8,65,98,0.16)';
        ctx.fillRect(r() * 256, r() * 256, 14 + r() * 34, 3);
      }
    }

    const roadC = makeCanvas(256, 256);
    {
      const ctx = roadC.getContext('2d');
      ctx.fillStyle = '#363d45'; ctx.fillRect(0, 0, 256, 256);
      const r = mulberry32(707);
      for (let i = 0; i < 1200; i++) {
        ctx.fillStyle = r() > 0.5 ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.10)';
        ctx.fillRect(r() * 256, r() * 256, 2 + r() * 3, 2 + r() * 3);
      }
      ctx.fillStyle = 'rgba(0,0,0,0.14)'; ctx.fillRect(46, 0, 44, 256); ctx.fillRect(166, 0, 44, 256);
      ctx.fillStyle = 'rgba(235,240,245,0.82)'; ctx.fillRect(14, 0, 8, 256); ctx.fillRect(234, 0, 8, 256);
      ctx.fillStyle = '#f2c144'; ctx.fillRect(123, 18, 10, 108); ctx.fillRect(123, 152, 10, 88);
    }

    const leafC = makeCanvas(256, 256);
    {
      const ctx = leafC.getContext('2d');
      ctx.fillStyle = '#b8c4b0'; ctx.fillRect(0, 0, 256, 256);
      const r = mulberry32(818);
      for (let i = 0; i < 650; i++) {
        const x = r() * 256, y = r() * 256, rad = 5 + r() * 14, sh = Math.floor(155 + r() * 95);
        ctx.fillStyle = `rgba(${sh - 12},${sh},${sh - 18},0.72)`;
        ctx.beginPath(); ctx.ellipse(x, y, rad, rad * 0.62, r() * Math.PI, 0, Math.PI * 2); ctx.fill();
      }
    }

    const barkC = makeCanvas(128, 256);
    {
      const ctx = barkC.getContext('2d');
      ctx.fillStyle = '#c8bfb5'; ctx.fillRect(0, 0, 128, 256);
      const r = mulberry32(919);
      for (let x = 0; x < 128; x += 6) {
        ctx.fillStyle = r() > 0.45 ? 'rgba(40,25,12,0.34)' : 'rgba(255,245,230,0.16)';
        ctx.fillRect(x, 0, 2 + r() * 4, 256);
      }
    }

    function repeatTex(canvas) {
      const t = new THREE.CanvasTexture(canvas);
      t.wrapS = THREE.RepeatWrapping; t.wrapT = THREE.RepeatWrapping;
      t.anisotropy = IS_MOBILE ? 2 : 4; t.encoding = THREE.LinearEncoding; t.needsUpdate = true;
      return t;
    }

    const plasterC = makeCanvas(256, 256);
    {
      const c = plasterC.getContext('2d');
      c.fillStyle = '#f4f4f4'; c.fillRect(0, 0, 256, 256);
      const r = mulberry32(3301);
      for (let i = 0; i < 2400; i++) {
        c.fillStyle = r() > 0.5 ? `rgba(255,255,255,${0.05 + r() * 0.08})` : `rgba(60,50,40,${0.03 + r() * 0.06})`;
        c.fillRect(r() * 256, r() * 256, 1 + r() * 4, 1 + r() * 4);
      }
    }
    const brickWallC = makeCanvas(256, 256);
    {
      const c = brickWallC.getContext('2d');
      c.fillStyle = '#c9bfb2'; c.fillRect(0, 0, 256, 256);
      const r = mulberry32(4401);
      for (let row = 0; row < 8; row++) {
        const off = (row % 2) * 32;
        for (let k = -1; k < 5; k++) {
          const x = k * 64 + off, y = row * 32, v = (r() - 0.5) * 34;
          c.fillStyle = `rgb(${Math.round(160 + v)},${Math.round(72 + v * 0.45)},${Math.round(52 + v * 0.35)})`;
          c.fillRect(x + 3, y + 3, 59, 27);
        }
      }
    }
    const sidingC = makeCanvas(256, 256);
    {
      const c = sidingC.getContext('2d');
      c.fillStyle = '#f2f2f2'; c.fillRect(0, 0, 256, 256);
      for (let y = 0; y < 256; y += 32) {
        const g = c.createLinearGradient(0, y, 0, y + 32);
        g.addColorStop(0, 'rgba(0,0,0,0.20)'); g.addColorStop(0.12, 'rgba(255,255,255,0.10)'); g.addColorStop(1, 'rgba(0,0,0,0.16)');
        c.fillStyle = g; c.fillRect(0, y, 256, 32);
      }
    }
    const roofTileC = makeCanvas(256, 256);
    {
      const c = roofTileC.getContext('2d');
      c.fillStyle = '#8c3b24'; c.fillRect(0, 0, 256, 256);
      const r = mulberry32(6601);
      for (let row = 0; row < 8; row++) {
        const y = row * 32, off = (row % 2) * 16;
        for (let k = -1; k < 9; k++) {
          const x = k * 32 + off, v = (r() - 0.5) * 30;
          const g = c.createLinearGradient(x, 0, x + 32, 0);
          g.addColorStop(0, `rgb(${Math.round(120 + v)},${Math.round(48 + v * 0.4)},${Math.round(30 + v * 0.3)})`);
          g.addColorStop(0.5, `rgb(${Math.round(186 + v)},${Math.round(84 + v * 0.4)},${Math.round(52 + v * 0.3)})`);
          g.addColorStop(1, `rgb(${Math.round(120 + v)},${Math.round(48 + v * 0.4)},${Math.round(30 + v * 0.3)})`);
          c.fillStyle = g; c.fillRect(x, y, 32, 30);
        }
        c.fillStyle = 'rgba(30,10,5,0.45)'; c.fillRect(0, y + 28, 256, 4);
      }
    }
    const barnC = makeCanvas(256, 256);
    {
      const c = barnC.getContext('2d');
      c.fillStyle = '#ededed'; c.fillRect(0, 0, 256, 256);
      const r = mulberry32(7701);
      for (let x = 0; x < 256; x += 32) {
        const v = (r() - 0.5) * 30;
        c.fillStyle = `rgb(${Math.round(232 + v)},${Math.round(232 + v)},${Math.round(232 + v)})`;
        c.fillRect(x + 2, 0, 29, 256);
        c.fillStyle = 'rgba(0,0,0,0.35)'; c.fillRect(x, 0, 2, 256);
      }
    }
    const corrugC = makeCanvas(256, 256);
    {
      const c = corrugC.getContext('2d');
      for (let x = 0; x < 256; x += 16) {
        const g = c.createLinearGradient(x, 0, x + 16, 0);
        g.addColorStop(0, '#9aa3ab'); g.addColorStop(0.5, '#e3e8ec'); g.addColorStop(1, '#9aa3ab');
        c.fillStyle = g; c.fillRect(x, 0, 16, 256);
      }
    }
    const sidewalkC = makeCanvas(128, 128);
    {
      const c = sidewalkC.getContext('2d');
      c.fillStyle = '#c4c2bb'; c.fillRect(0, 0, 128, 128);
      c.strokeStyle = 'rgba(60,60,60,0.45)'; c.lineWidth = 2;
      c.strokeRect(1, 1, 64, 64); c.strokeRect(65, 1, 62, 64); c.strokeRect(1, 65, 64, 62); c.strokeRect(65, 65, 62, 62);
    }

    const concTex = makeTex(concC, 1, 1);
    concTex.wrapS = THREE.RepeatWrapping;
    concTex.wrapT = THREE.ClampToEdgeWrapping;
    const terrTex = makeTex(terrC, 82, 82);
    terrTex.anisotropy = IS_MOBILE ? 4 : 8;

    _cachedBRTextures = {
      terrainDetail: terrTex,
      concrete: concTex,
      house: makeTex(houseC, 2, 1),
      cabin: makeTex(cabinC, 2, 1),
      shingle: makeTex(shingleC, 2, 2),
      brick: makeTex(brickC, 2, 1),
      barrier: makeTex(barC, 1, 1),
      wood: makeTex(woodC, 2, 2),
      crate: makeTex(crateC, 1, 1),
      containerRed: makeContainerTex('#b8322c', '#7a1f1c', 'CB-01'),
      containerBlue: makeContainerTex('#235fa4', '#163c6b', 'CB-04'),
      containerOrange: makeContainerTex('#d4751c', '#8c4b10', 'PORT-7'),
      containerGreen: makeContainerTex('#3b6944', '#24452b', 'MIL-9'),
      skyDome: makeTex(skyC, 1, 1),
      water: makeTex(waterC, 50, 50),
      lakeWater: makeTex(waterC, 4, 4),
      asphaltRoad: makeTex(roadC, 1, 1),
      leafCluster: makeTex(leafC, 2, 2),
      barkDetail: makeTex(barkC, 2, 2),
      plaster: repeatTex(plasterC),
      brickWall: repeatTex(brickWallC),
      siding: repeatTex(sidingC),
      roofTile: repeatTex(roofTileC),
      barnWood: repeatTex(barnC),
      corrugated: repeatTex(corrugC),
      sidewalk: repeatTex(sidewalkC)
    };
    _cachedBRTextures.asphaltRoad.wrapS = THREE.RepeatWrapping;
    _cachedBRTextures.asphaltRoad.wrapT = THREE.RepeatWrapping;
    _cachedBRTextures.lakeWater.wrapS = THREE.RepeatWrapping;
    _cachedBRTextures.lakeWater.wrapT = THREE.RepeatWrapping;
    return _cachedBRTextures;
  }

  // ------------------------------------------------------------
  // 4. BATCHER ESTÁTICO POR MATERIAL
  // ------------------------------------------------------------
  function applyWorldUV(g, scale) {
    const su = scale[0], sv = scale[1] || scale[0];
    const pos = g.attributes.position, nrm = g.attributes.normal;
    if (!pos || !nrm) return;
    let uv = g.attributes.uv;
    if (!uv) { uv = new THREE.BufferAttribute(new Float32Array(pos.count * 2), 2); g.setAttribute('uv', uv); }
    for (let i = 0; i < pos.count; i++) {
      const ax = Math.abs(nrm.getX(i)), ay = Math.abs(nrm.getY(i)), az = Math.abs(nrm.getZ(i));
      const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
      if (ay >= ax && ay >= az) uv.setXY(i, x / su, z / su);
      else if (ax >= az) uv.setXY(i, z / su, y / sv);
      else uv.setXY(i, x / su, y / sv);
    }
    uv.needsUpdate = true;
  }

  // UV alineada a la altura exacta de cada edificio (v = 0 en piso, v = 1 en techo -> 0 texturas aplastadas en dinteles!)
  function applyBuildingUV(g, ctxUV, uScale = 4.6, centerU = false) {
    const pos = g.attributes.position, nrm = g.attributes.normal;
    if (!pos || !nrm) return;
    let uv = g.attributes.uv;
    if (!uv) { uv = new THREE.BufferAttribute(new Float32Array(pos.count * 2), 2); g.setAttribute('uv', uv); }
    const invH = 1.0 / Math.max(0.5, ctxUV.wallH);
    const invW = 1.0 / Math.max(2.0, ctxUV.w || uScale);
    const invD = 1.0 / Math.max(2.0, ctxUV.d || uScale);
    for (let i = 0; i < pos.count; i++) {
      const ax = Math.abs(nrm.getX(i)), ay = Math.abs(nrm.getY(i)), az = Math.abs(nrm.getZ(i));
      const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
      if (ay >= ax && ay >= az) {
        uv.setXY(i, x / uScale, z / uScale);
      } else {
        let u;
        if (centerU) {
          u = (ax >= az) ? clamp((z - ctxUV.cz) * invD + 0.5, 0.002, 0.998) : clamp((x - ctxUV.cx) * invW + 0.5, 0.002, 0.998);
        } else {
          u = (ax >= az) ? ((z - ctxUV.cz) / uScale) : ((x - ctxUV.cx) / uScale);
        }
        const v = clamp((y - ctxUV.yBase) * invH, 0.002, 0.998);
        uv.setXY(i, u, v);
      }
    }
    uv.needsUpdate = true;
  }

  function mergeGeomsSimple(geoms) {
    if (!geoms.length) return null;
    if (geoms.length === 1) return geoms[0];
    let totalVerts = 0, hasUV = true;
    for (let i = 0; i < geoms.length; i++) {
      const g = geoms[i];
      if (!g.attributes.position) return null;
      if (!g.attributes.uv) hasUV = false;
      totalVerts += g.index ? g.index.count : g.attributes.position.count;
    }
    const positions = new Float32Array(totalVerts * 3);
    const normals = new Float32Array(totalVerts * 3);
    const uvs = hasUV ? new Float32Array(totalVerts * 2) : null;
    let offset = 0;
    for (let i = 0; i < geoms.length; i++) {
      const g = geoms[i], pos = g.attributes.position, norm = g.attributes.normal, uv = g.attributes.uv;
      if (g.index) {
        const idx = g.index.array;
        for (let k = 0; k < idx.length; k++) {
          const vi = idx[k];
          positions[offset * 3] = pos.getX(vi); positions[offset * 3 + 1] = pos.getY(vi); positions[offset * 3 + 2] = pos.getZ(vi);
          if (norm) { normals[offset * 3] = norm.getX(vi); normals[offset * 3 + 1] = norm.getY(vi); normals[offset * 3 + 2] = norm.getZ(vi); }
          if (uvs && uv) { uvs[offset * 2] = uv.getX(vi); uvs[offset * 2 + 1] = uv.getY(vi); }
          offset++;
        }
      } else {
        for (let vi = 0; vi < pos.count; vi++) {
          positions[offset * 3] = pos.getX(vi); positions[offset * 3 + 1] = pos.getY(vi); positions[offset * 3 + 2] = pos.getZ(vi);
          if (norm) { normals[offset * 3] = norm.getX(vi); normals[offset * 3 + 1] = norm.getY(vi); normals[offset * 3 + 2] = norm.getZ(vi); }
          if (uvs && uv) { uvs[offset * 2] = uv.getX(vi); uvs[offset * 2 + 1] = uv.getY(vi); }
          offset++;
        }
      }
    }
    const out = new THREE.BufferGeometry();
    out.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    out.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
    if (uvs) out.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
    return out;
  }

  // ------------------------------------------------------------
  // 5. CONSTRUCTOR DE LA GRAN ISLA (480 m × 480 m)
  // ------------------------------------------------------------
  function buildBattleRoyaleMap(ctx) {
    const { scene, envMeshes, mapColliders, walkableRamps, ambientLight, hemiLight, dirLight } = ctx;

    const T = getBRTextures();
    const minimapBuildings = [];
    const lootSpawns = [];
    const chestSpawns = [];
    const animatedProps = [];
    const doors3D = [];       // Puertas 3D interactivas que se abren al pasar jugador o bots!
    const navCarveRects = []; // Pasillos de puertas y puentes tallados libres en el navGrid A*
    const batchBuckets = new Map();
    const rng = mulberry32(20261221);
    const dummy = new THREE.Object3D();
    const col = new THREE.Color();

    scene.background = new THREE.Color(0x7cc4f5);
    scene.fog = new THREE.Fog(0xb6def8, 135, IS_MOBILE ? 290 : 410);
    if (ambientLight) { ambientLight.color.setHex(0xffffff); ambientLight.intensity = 0.48; }
    if (hemiLight) { hemiLight.color.setHex(0xe8f6ff); hemiLight.groundColor.setHex(0x4f6340); hemiLight.intensity = 0.56; }
    if (dirLight) { dirLight.color.setHex(0xfff5de); dirLight.intensity = 1.05; dirLight.position.set(170, 135, 95); }

    const skyDome = new THREE.Mesh(
      new THREE.SphereGeometry(760, 24, 14),
      new THREE.MeshBasicMaterial({ map: T.skyDome, side: THREE.BackSide, fog: false, depthWrite: false })
    );
    skyDome.renderOrder = -10;
    scene.add(skyDome);
    envMeshes.push(skyDome);

    const BP = (window.ChronoBRBuildingPack && typeof window.ChronoBRBuildingPack.getMaterials === 'function')
      ? window.ChronoBRBuildingPack.getMaterials(IS_MOBILE)
      : null;

    const matConcrete      = new THREE.MeshLambertMaterial({ map: T.concrete });
    matConcrete.userData.buildingUV = 5.0;
    const matUrban         = BP ? BP.urbanWall  : matConcrete;
    const matUrbanGlass    = (BP && BP.urbanGlass)    ? BP.urbanGlass    : matUrban;
    const matUrbanShop     = (BP && BP.urbanShop)     ? BP.urbanShop     : matUrban;
    const matUrbanHospital = (BP && BP.urbanHospital) ? BP.urbanHospital : matUrban;
    const matUrbanPolice   = (BP && BP.urbanPolice)   ? BP.urbanPolice   : matUrban;
    const matUrbanHotel    = (BP && BP.urbanHotel)    ? BP.urbanHotel    : matUrban;
    const matHouse         = BP ? BP.houseCream : new THREE.MeshLambertMaterial({ map: T.house });
    const matHouseBlue     = BP ? BP.houseBlue  : matHouse;
    const matHouseOchre    = BP ? BP.houseOchre : matHouse;
    const matHouseSage     = (BP && BP.houseSage)  ? BP.houseSage  : matHouse;
    const matHouseBrick    = (BP && BP.houseBrick) ? BP.houseBrick : matHouse;
    const matCabin         = BP ? BP.cabinWall  : new THREE.MeshLambertMaterial({ map: T.cabin });
    const matShingle       = BP ? BP.clayRoof   : new THREE.MeshLambertMaterial({ map: T.shingle });
    const matSlateRoof     = (BP && BP.slateRoof) ? BP.slateRoof : matShingle;
    const matIntFloor      = BP ? BP.interiorFloor : matConcrete;
    const matClockFace     = (BP && BP.clockFace) ? BP.clockFace : matGold;
    const matBrick         = new THREE.MeshLambertMaterial({ map: T.brick });
    const matBarrier       = new THREE.MeshLambertMaterial({ map: T.barrier });
    const matWood          = new THREE.MeshLambertMaterial({ map: T.wood });
    const matWoodDark      = new THREE.MeshLambertMaterial({ color: 0x4b311d });
    const matCrate         = new THREE.MeshLambertMaterial({ map: T.crate });
    const matContRed       = new THREE.MeshLambertMaterial({ map: T.containerRed });
    const matContBlue      = new THREE.MeshLambertMaterial({ map: T.containerBlue });
    const matContOrange    = new THREE.MeshLambertMaterial({ map: T.containerOrange });
    const matContGreen     = new THREE.MeshLambertMaterial({ map: T.containerGreen });
    const matRoofDark      = new THREE.MeshLambertMaterial({ color: 0x2a3441 });
    const matSteel         = new THREE.MeshLambertMaterial({ color: 0x26313d });
    const matYellowCrane   = new THREE.MeshLambertMaterial({ color: 0xd99b1e });
    const matGold          = new THREE.MeshLambertMaterial({ color: 0xd9a036, emissive: 0x3b2606, emissiveIntensity: 0.3 });
    const matCyanGlow      = new THREE.MeshBasicMaterial({ color: 0x38e8ff });
    const matAmberGlow     = new THREE.MeshBasicMaterial({ color: 0xfbbf24 });
    const matRedGlow       = new THREE.MeshBasicMaterial({ color: 0xef4444 });
    const matVehBody       = new THREE.MeshLambertMaterial({ color: 0x3b4d3e });
    const matVehTan        = new THREE.MeshLambertMaterial({ color: 0x8d7b5d });
    const matVehGlass      = new THREE.MeshLambertMaterial({ color: 0x1e2e3e });
    const matTire          = new THREE.MeshLambertMaterial({ color: 0x15181c });
    const matStone         = new THREE.MeshLambertMaterial({ color: 0x7f8580 });

    const wuv = (m, su, sv) => { m.userData.worldUV = [su, sv || su]; return m; };
    const matPlasterPeach = wuv(new THREE.MeshLambertMaterial({ map: T.plaster, color: 0xf2b48c }), 2.4);
    const matPlasterMint  = wuv(new THREE.MeshLambertMaterial({ map: T.plaster, color: 0xb6e0c0 }), 2.4);
    const matPlasterRose  = wuv(new THREE.MeshLambertMaterial({ map: T.plaster, color: 0xeeb0b4 }), 2.4);
    const matBrickWall    = wuv(new THREE.MeshLambertMaterial({ map: T.brickWall }), 1.7);
    const matSidingBlue   = wuv(new THREE.MeshLambertMaterial({ map: T.siding, color: 0x9cc3e0 }), 1.6);
    const matSidingYellow = wuv(new THREE.MeshLambertMaterial({ map: T.siding, color: 0xf2d27a }), 1.6);
    const matRoofTile     = wuv(new THREE.MeshLambertMaterial({ map: T.roofTile }), 2.2);
    const matRoofSlate    = wuv(new THREE.MeshLambertMaterial({ map: T.roofTile, color: 0x8a96a8 }), 2.2);
    const matBarn         = wuv(new THREE.MeshLambertMaterial({ map: T.barnWood, color: 0xb3362b }), 2.6);
    const matCorrugated   = wuv(new THREE.MeshLambertMaterial({ map: T.corrugated }), 2.2);
    const matMilHangar    = wuv(new THREE.MeshLambertMaterial({ map: T.corrugated, color: 0x6a7866 }), 2.4);
    const matSidewalk     = wuv(new THREE.MeshLambertMaterial({ map: T.sidewalk }), 2.0);
    const matTrimWhite    = new THREE.MeshLambertMaterial({ color: 0xf4f1ea });
    const matMailbox      = new THREE.MeshLambertMaterial({ color: 0x2f5fa8 });
    const matLeafA        = new THREE.MeshLambertMaterial({ color: 0x4f7f36, flatShading: true });
    const matLeafB        = new THREE.MeshLambertMaterial({ color: 0x5f8f3e, flatShading: true });
    const matBarkZ        = new THREE.MeshLambertMaterial({ color: 0x6b4a30 });
    const matHay          = new THREE.MeshLambertMaterial({ color: 0xd9b45a });
    const matWheat        = new THREE.MeshLambertMaterial({ color: 0xe2c164 });
    const matSoil         = new THREE.MeshLambertMaterial({ color: 0x6e4f33 });
    const matTractor      = new THREE.MeshLambertMaterial({ color: 0x2f8f3a });
    const matConcreteWUV  = wuv(new THREE.MeshLambertMaterial({ map: T.concrete }), 3.0);
    const carMats = [0xd64545, 0x2f6fd6, 0xf2c94c, 0xf4f4f4, 0x2a2a2a, 0x3fa66b].map((h) => new THREE.MeshLambertMaterial({ color: h }));

    function addMesh(mesh) {
      scene.add(mesh);
      envMeshes.push(mesh);
      return mesh;
    }

    let _activeBuildingUV = null;

    function addBatchedBox(x, y, z, w, h, d, mat, solid = true, minimapColor = null, rotY = 0, rotX = 0, rotZ = 0) {
      const g = new THREE.BoxGeometry(w, h, d);
      const m4 = new THREE.Matrix4();
      const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(rotX, rotY, rotZ, 'YXZ'));
      m4.compose(new THREE.Vector3(x, y + h * 0.5, z), q, new THREE.Vector3(1, 1, 1));
      g.applyMatrix4(m4);
      if (_activeBuildingUV && mat.userData && mat.userData.buildingUV) {
        applyBuildingUV(g, _activeBuildingUV, mat.userData.buildingUV, !!mat.userData.centerBuildingU);
      } else if (mat.userData && mat.userData.worldUV) {
        applyWorldUV(g, mat.userData.worldUV);
      }
      let arr = batchBuckets.get(mat);
      if (!arr) { arr = []; batchBuckets.set(mat, arr); }
      arr.push(g);

      if (solid) {
        const c = Math.abs(Math.cos(rotY)), s = Math.abs(Math.sin(rotY));
        const hw = (w * c + d * s) * 0.5, hd = (w * s + d * c) * 0.5;
        mapColliders.push(new THREE.Box3(
          new THREE.Vector3(x - hw, y, z - hd),
          new THREE.Vector3(x + hw, y + h, z + hd)
        ));
        if (minimapColor) minimapBuildings.push({ x, z, w: hw * 2, d: hd * 2, color: minimapColor });
      }
    }

    function addBatchedGeom(geo, mat) {
      if (mat.userData && mat.userData.worldUV) applyWorldUV(geo, mat.userData.worldUV);
      let arr = batchBuckets.get(mat);
      if (!arr) { arr = []; batchBuckets.set(mat, arr); }
      arr.push(geo);
    }

    function addCylinder(x, y, z, rTop, rBot, h, seg, mat, solid = false, minimapColor = null) {
      const g = new THREE.CylinderGeometry(rTop, rBot, h, seg);
      g.translate(x, y + h / 2, z);
      addBatchedGeom(g, mat);
      if (solid) {
        const r = Math.max(rTop, rBot) * 0.92;
        mapColliders.push(new THREE.Box3(new THREE.Vector3(x - r, y, z - r), new THREE.Vector3(x + r, y + h, z + r)));
        if (minimapColor) minimapBuildings.push({ x, z, w: r * 2, d: r * 2, color: minimapColor });
      }
    }

    function addInteractiveDoor(x, y, z, w, h, modern, sideSign = 1) {
      // Registrar corredor de puerta abierto para el pathfinder A* de los bots
      navCarveRects.push({ minX: x - 1.25, maxX: x + 1.25, minZ: z - 2.1, maxZ: z + 2.1 });
      if (BP && window.ChronoBRBuildingPack && typeof window.ChronoBRBuildingPack.createInteractiveDoor3D === 'function') {
        const d3d = window.ChronoBRBuildingPack.createInteractiveDoor3D(x, y, z, w, h, modern, BP, sideSign);
        addMesh(d3d.group);
        doors3D.push(d3d);
      }
    }

    // --- HELPER: ESCALERA REAL ABIERTA POR DEBAJO (openUnder: true) ---
    function addStairs(x, z, w, d, axis, lowEnd, highEnd, yStart, yEnd, stepMat = matConcrete) {
      const rise = yEnd - yStart;
      const run = Math.abs(highEnd - lowEnd);
      const sgn = highEnd > lowEnd ? 1 : -1;
      const steps = Math.max(8, Math.round(rise * 3.8));
      const stepH = rise / steps;
      const stepRun = run / steps;

      for (let i = 0; i < steps; i++) {
        const sy = yStart + i * stepH;
        const distAlong = lowEnd + sgn * (i + 0.5) * stepRun;
        if (axis === 'z') {
          addBatchedBox(x, sy, distAlong, w - 0.16, stepH + 0.04, stepRun + 0.04, stepMat, false);
          if (i % 3 === 0) addBatchedBox(x, sy + stepH - 0.02, distAlong - sgn * stepRun * 0.45, w - 0.22, 0.04, 0.05, matGold, false);
        } else {
          addBatchedBox(distAlong, sy, z, stepRun + 0.04, stepH + 0.04, d - 0.16, stepMat, false);
          if (i % 3 === 0) addBatchedBox(distAlong - sgn * stepRun * 0.45, sy + stepH - 0.02, z, 0.05, 0.04, d - 0.22, matGold, false);
        }
      }

      const len = Math.hypot(run, rise);
      const pitch = Math.atan2(rise, run);
      const midY = (yStart + yEnd) * 0.5;
      if (axis === 'z') {
        const rx = -sgn * pitch;
        addBatchedBox(x - w * 0.5 + 0.06, midY - 0.18, z, 0.12, 0.30, len + 0.1, matSteel, false, null, 0, rx, 0);
        addBatchedBox(x + w * 0.5 - 0.06, midY - 0.18, z, 0.12, 0.30, len + 0.1, matSteel, false, null, 0, rx, 0);
        addBatchedBox(x - w * 0.5 + 0.06, midY + 0.88, z, 0.07, 0.07, len + 0.1, matSteel, false, null, 0, rx, 0);
        addBatchedBox(x + w * 0.5 - 0.06, midY + 0.88, z, 0.07, 0.07, len + 0.1, matSteel, false, null, 0, rx, 0);
        for (let p = 0; p <= 3; p++) {
          const f = p / 3;
          const pz = lerp(lowEnd, highEnd, f), py = lerp(yStart, yEnd, f);
          addBatchedBox(x - w * 0.5 + 0.06, py, pz, 0.08, 0.92, 0.08, matSteel, false);
          addBatchedBox(x + w * 0.5 - 0.06, py, pz, 0.08, 0.92, 0.08, matSteel, false);
        }
      } else {
        const rz = sgn * pitch;
        addBatchedBox(x, midY - 0.18, z - d * 0.5 + 0.06, len + 0.1, 0.30, 0.12, matSteel, false, null, 0, 0, rz);
        addBatchedBox(x, midY - 0.18, z + d * 0.5 - 0.06, len + 0.1, 0.30, 0.12, matSteel, false, null, 0, 0, rz);
        addBatchedBox(x, midY + 0.88, z - d * 0.5 + 0.06, len + 0.1, 0.07, 0.07, matSteel, false, null, 0, 0, rz);
        addBatchedBox(x, midY + 0.88, z + d * 0.5 - 0.06, len + 0.1, 0.07, 0.07, matSteel, false, null, 0, 0, rz);
        for (let p = 0; p <= 3; p++) {
          const f = p / 3;
          const px = lerp(lowEnd, highEnd, f), py = lerp(yStart, yEnd, f);
          addBatchedBox(px, py, z - d * 0.5 + 0.06, 0.08, 0.92, 0.08, matSteel, false);
          addBatchedBox(px, py, z + d * 0.5 - 0.06, 0.08, 0.92, 0.08, matSteel, false);
        }
      }

      const top = highEnd + sgn * 0.82, bottom = lowEnd - sgn * 0.88;
      walkableRamps.push({
        minX: x - w / 2, maxX: x + w / 2, minZ: z - d / 2, maxZ: z + d / 2,
        axis, startVal: lowEnd, endVal: highEnd, yStart, yEnd,
        openUnder: true,
        centerX: x,
        topX: axis === 'z' ? x : top, topZ: axis === 'z' ? top : z,
        bottomX: axis === 'z' ? x : bottom, bottomZ: axis === 'z' ? bottom : z,
        boundsBox: new THREE.Box3(
          new THREE.Vector3(x - w / 2, yStart, z - d / 2),
          new THREE.Vector3(x + w / 2, yEnd + 0.95, z + d / 2)
        )
      });
    }

    function addShippingContainer(x, y, z, colorKey = 'red', rotY = 0, stacked = false) {
      const m = colorKey === 'blue' ? matContBlue : colorKey === 'orange' ? matContOrange : colorKey === 'green' ? matContGreen : matContRed;
      const miniCol = colorKey === 'blue' ? '#2563eb' : colorKey === 'orange' ? '#ea580c' : colorKey === 'green' ? '#15803d' : '#dc2626';
      addBatchedBox(x, y, z, 6.2, 2.55, 2.5, m, true, miniCol, rotY);
      if (stacked) addBatchedBox(x, y + 2.55, z, 6.2, 2.55, 2.5, colorKey === 'red' ? matContBlue : matContOrange, true, null, rotY);
    }

    // --- HELPER: CASA / EDIFICIO HÍBRIDO (FACHADAS 2D HD + PUERTAS 3D ARTICULADAS + MUEBLES 3D!) ---
    function addTacticalBuilding(cx, y, cz, w, d, h, wallMat, roofMat, opts = {}) {
      const t = 0.34;
      const doorW = 2.3;
      const doorH = 2.55;
      const doorLintelH = Math.max(0.55, h - doorH);
      const sillH = 1.25;
      const winH = 0.90;
      const lintelH = Math.max(0.55, h - (sillH + winH));
      const miniColor = opts.minimapColor || '#d4b483';
      const frameMat = opts.woodFrame ? matWoodDark : matSteel;
      const isModernDoor = !!opts.isModernUrban;

      const segW = (w - doorW) * 0.5;
      _activeBuildingUV = { yBase: y, wallH: h, cx, cz, w, d };
      // Muro Sur (+Z) con PUERTA 3D interactiva + dintel sólido
      addBatchedBox(cx - w * 0.5 + segW * 0.5, y, cz + d * 0.5 - t * 0.5, segW, h, t, wallMat, true);
      addBatchedBox(cx + w * 0.5 - segW * 0.5, y, cz + d * 0.5 - t * 0.5, segW, h, t, wallMat, true);
      addBatchedBox(cx, y + doorH, cz + d * 0.5 - t * 0.5, doorW, doorLintelH, t, wallMat, true);
      addBatchedBox(cx, y + doorH - 0.06, cz + d * 0.5 - t * 0.5, doorW + 0.1, 0.08, t + 0.06, frameMat, false);
      if (opts.noDoors !== true) {
        addInteractiveDoor(cx, y, cz + d * 0.5 - t * 0.5, doorW, doorH, isModernDoor, 1);
      } else {
        navCarveRects.push({ minX: cx - 1.25, maxX: cx + 1.25, minZ: cz + d * 0.5 - 2.0, maxZ: cz + d * 0.5 + 2.0 });
      }

      // Muro Norte (-Z) con segunda PUERTA 3D interactiva (o cerrado)
      if (opts.openNorth !== false) {
        addBatchedBox(cx - w * 0.5 + segW * 0.5, y, cz - d * 0.5 + t * 0.5, segW, h, t, wallMat, true);
        addBatchedBox(cx + w * 0.5 - segW * 0.5, y, cz - d * 0.5 + t * 0.5, segW, h, t, wallMat, true);
        addBatchedBox(cx, y + doorH, cz - d * 0.5 + t * 0.5, doorW, doorLintelH, t, wallMat, true);
        addBatchedBox(cx, y + doorH - 0.06, cz - d * 0.5 + t * 0.5, doorW + 0.1, 0.08, t + 0.06, frameMat, false);
        if (opts.noDoors !== true) {
          addInteractiveDoor(cx, y, cz - d * 0.5 + t * 0.5, doorW, doorH, isModernDoor, -1);
        } else {
          navCarveRects.push({ minX: cx - 1.25, maxX: cx + 1.25, minZ: cz - d * 0.5 - 2.0, maxZ: cz - d * 0.5 + 2.0 });
        }
      } else {
        addBatchedBox(cx, y, cz - d * 0.5 + t * 0.5, w, h, t, wallMat, true);
      }

      // Muros Oeste (-X) y Este (+X) con ventanas abiertas sólidas para disparar
      const winW = Math.min(2.4, d * 0.34);
      const sideSeg = (d - winW) * 0.5;
      for (const side of [-1, 1]) {
        const wx = cx + side * (w * 0.5 - t * 0.5);
        addBatchedBox(wx, y, cz - d * 0.5 + sideSeg * 0.5, t, h, sideSeg, wallMat, true);
        addBatchedBox(wx, y, cz + d * 0.5 - sideSeg * 0.5, t, h, sideSeg, wallMat, true);
        addBatchedBox(wx, y, cz, t, sillH, winW, wallMat, true);
        addBatchedBox(wx, y + sillH + winH, cz, t, lintelH, winW, wallMat, true);
        addBatchedBox(wx, y + sillH - 0.04, cz, t + 0.08, 0.09, winW + 0.12, frameMat, false);
        addBatchedBox(wx, y + sillH + winH - 0.04, cz, t + 0.08, 0.09, winW + 0.12, frameMat, false);
        addBatchedBox(wx, y + sillH, cz, 0.14, winH, 0.14, frameMat, true);
      }
      _activeBuildingUV = null;

      // Piso interior + Techo (con hastiales triangulares rellenos en techos a dos aguas!)
      addBatchedBox(cx, y - 0.14, cz, w + 0.2, 0.18, d + 0.2, opts.woodFrame ? matWood : matIntFloor, true);
      if (opts.pitchedRoof) {
        addBatchedBox(cx, y + h, cz, w + 0.72, 0.24, d + 0.72, matWoodDark, true, miniColor);
        const slopeW = w * 0.58;
        const peakH = w * 0.20 + 0.35;
        // Relleno triangular del hastial (frente +Z y atrás -Z) para que no quede hueco oscuro bajo el tejado!
        const gableShape = new THREE.Shape();
        gableShape.moveTo(-w * 0.49, 0);
        gableShape.lineTo(w * 0.49, 0);
        gableShape.lineTo(0, Math.min(1.55, peakH));
        gableShape.closePath();
        const gableGeo = new THREE.ExtrudeGeometry(gableShape, { depth: d - 0.25, bevelEnabled: false });
        gableGeo.translate(cx, y + h + 0.18, cz - (d - 0.25) * 0.5);
        if (wallMat.userData && wallMat.userData.buildingUV) {
          applyBuildingUV(gableGeo, { yBase: y, wallH: h + 1.5, cx, cz, w, d }, wallMat.userData.buildingUV, false);
        }
        addBatchedGeom(gableGeo, wallMat);
        // Tejado a dos aguas elevado +0.22 m para que las tejas jamás se asomen por dentro del cielo raso!
        addBatchedBox(cx - w * 0.26, y + h + 0.84, cz, slopeW, 0.20, d + 1.12, roofMat, false, null, 0, 0, 0.36);
        addBatchedBox(cx + w * 0.26, y + h + 0.84, cz, slopeW, 0.20, d + 1.12, roofMat, false, null, 0, 0, -0.36);
        addBatchedBox(cx, y + h + 1.46, cz, 0.30, 0.28, d + 1.18, matWoodDark, false);
      } else {
        addBatchedBox(cx, y + h, cz, w + 0.52, 0.32, d + 0.52, roofMat, true, miniColor);
      }

      // Decoración exterior ligera + MUEBLES 3D (sillas, mesas, sofás, camas, estantes!)
      if (BP && window.ChronoBRBuildingPack && typeof window.ChronoBRBuildingPack.decorateHouse === 'function') {
        window.ChronoBRBuildingPack.decorateHouse(addBatchedBox, cx, y, cz, w, d, h, opts, BP);
      }

      if (opts.rooftopParapet) {
        const ry = y + h + 0.32, ph = 1.05, gap = 2.8;
        if (opts.stairSide !== 'south') addBatchedBox(cx, ry, cz + d * 0.5, w, ph, 0.28, matConcrete, true);
        else {
          addBatchedBox(cx - w * 0.5 + (w - gap) * 0.25, ry, cz + d * 0.5, (w - gap) * 0.5, ph, 0.28, matConcrete, true);
          addBatchedBox(cx + w * 0.5 - (w - gap) * 0.25, ry, cz + d * 0.5, (w - gap) * 0.5, ph, 0.28, matConcrete, true);
        }
        if (opts.stairSide !== 'north') addBatchedBox(cx, ry, cz - d * 0.5, w, ph, 0.28, matConcrete, true);
        else {
          addBatchedBox(cx - w * 0.5 + (w - gap) * 0.25, ry, cz - d * 0.5, (w - gap) * 0.5, ph, 0.28, matConcrete, true);
          addBatchedBox(cx + w * 0.5 - (w - gap) * 0.25, ry, cz - d * 0.5, (w - gap) * 0.5, ph, 0.28, matConcrete, true);
        }
        if (opts.stairSide !== 'west') addBatchedBox(cx - w * 0.5, ry, cz, 0.28, ph, d, matConcrete, true);
        else {
          addBatchedBox(cx - w * 0.5, ry, cz - d * 0.5 + (d - gap) * 0.25, 0.28, ph, (d - gap) * 0.5, matConcrete, true);
          addBatchedBox(cx - w * 0.5, ry, cz + d * 0.5 - (d - gap) * 0.25, 0.28, ph, (d - gap) * 0.5, matConcrete, true);
        }
        if (opts.stairSide !== 'east') addBatchedBox(cx + w * 0.5, ry, cz, 0.28, ph, d, matConcrete, true);
        else {
          addBatchedBox(cx + w * 0.5, ry, cz - d * 0.5 + (d - gap) * 0.25, 0.28, ph, (d - gap) * 0.5, matConcrete, true);
          addBatchedBox(cx + w * 0.5, ry, cz + d * 0.5 - (d - gap) * 0.25, 0.28, ph, (d - gap) * 0.5, matConcrete, true);
        }
      }
    }

    // Pisos altos decorativos (fachada 2D HD alineada con applyBuildingUV!)
    function addUpperDecorFloor(cx, yBase, cz, w, d, h2, wallMat, roofMat) {
      _activeBuildingUV = { yBase, wallH: h2, cx, cz, w, d };
      addBatchedBox(cx, yBase, cz, w - 0.1, h2, d - 0.1, wallMat, true);
      _activeBuildingUV = null;
      addBatchedBox(cx, yBase + h2, cz, w + 0.5, 0.34, d + 0.5, roofMat, true);
      addBatchedBox(cx - w * 0.28, yBase + h2 + 0.34, cz - d * 0.25, 1.8, 1.1, 1.4, matSteel, false);
      addBatchedBox(cx + w * 0.26, yBase + h2 + 0.34, cz + d * 0.22, 1.4, 0.9, 1.2, matConcrete, false);
    }

    function addRuralCabin(cx, y, cz, w, d) {
      addTacticalBuilding(cx, y, cz, w, d, 3.25, matCabin, matShingle, {
        pitchedRoof: true, woodFrame: true, hasPorch: true, openNorth: true, furnishStyle: 'home', minimapColor: '#a16207'
      });
      addBatchedBox(cx, y - 0.08, cz + d * 0.5 + 1.05, w - 0.6, 0.16, 2.1, matWood, true);
      addBatchedBox(cx - w * 0.42, y, cz + d * 0.5 + 1.95, 0.22, 3.2, 0.22, matWoodDark, true);
      addBatchedBox(cx + w * 0.42, y, cz + d * 0.5 + 1.95, 0.22, 3.2, 0.22, matWoodDark, true);
      addBatchedBox(cx, y + 3.05, cz + d * 0.5 + 1.05, w, 0.18, 2.2, matWoodDark, false);
    }

    function addWoodFence(x1, z1, x2, z2) {
      const len = Math.hypot(x2 - x1, z2 - z1);
      const ang = Math.atan2(x2 - x1, z2 - z1);
      const mx = (x1 + x2) * 0.5, mz = (z1 + z2) * 0.5, my = heightAt(mx, mz);
      addBatchedBox(mx, my + 0.45, mz, 0.12, 0.14, len, matWood, true, null, ang);
      addBatchedBox(mx, my + 0.90, mz, 0.12, 0.14, len, matWood, false, null, ang);
      const posts = Math.max(2, Math.round(len / 2.6) + 1);
      for (let i = 0; i < posts; i++) {
        const f = i / (posts - 1), px = lerp(x1, x2, f), pz = lerp(z1, z2, f);
        addBatchedBox(px, heightAt(px, pz), pz, 0.18, 1.15, 0.18, matWoodDark, false);
      }
    }

    function addTacticalTruck(x, z, rotY = 0, tan = false) {
      const y = heightAt(x, z), bodyM = tan ? matVehTan : matVehBody;
      addBatchedBox(x, y + 0.35, z, 2.25, 0.85, 4.9, bodyM, true, '#52525b', rotY);
      const c = Math.cos(rotY), s = Math.sin(rotY);
      const off = (lx, ly, lz) => [x + lx * c + lz * s, y + ly, z - lx * s + lz * c];
      const [cx, cy, cz] = off(0, 1.18, 0.45);
      addBatchedBox(cx, cy, cz, 2.05, 0.92, 2.15, bodyM, false, null, rotY);
      const [gx, gy, gz] = off(0, 1.32, 0.55);
      addBatchedBox(gx, gy, gz, 2.10, 0.52, 1.65, matVehGlass, false, null, rotY);
      for (const [wx, wz] of [[-1.08, 1.55], [1.08, 1.55], [-1.08, -1.55], [1.08, -1.55]]) {
        const [px, py, pz] = off(wx, 0.02, wz);
        addBatchedBox(px, py, pz, 0.38, 0.76, 0.76, matTire, false, null, rotY);
      }
    }

    function addHazardBarrier(x, y, z, rotY = 0) {
      addBatchedBox(x, y, z, 2.6, 1.12, 0.62, matBarrier, true, null, rotY);
    }

    function addLootCrate(x, z, tier) {
      const y = heightAt(x, z);
      addBatchedBox(x, y, z, 1.32, 1.05, 1.32, matCrate, true);
      lootSpawns.push({ x: x + 1.6, z, y: heightAt(x + 1.6, z), tier });
    }

    function addGardenTree(x, z, s = 1) {
      const y = heightAt(x, z);
      addCylinder(x, y, z, 0.13 * s, 0.2 * s, 2.4 * s, 6, matBarkZ, true);
      const crown = new THREE.IcosahedronGeometry(1.35 * s, 0);
      crown.scale(1, 0.9, 1); crown.translate(x, y + 3.0 * s, z);
      addBatchedGeom(crown, (Math.abs(x * 7 + z * 3) % 3) < 1 ? matLeafA : matLeafB);
    }

    function addBush(x, z, s = 1) {
      const g = new THREE.IcosahedronGeometry(0.7 * s, 0);
      g.scale(1.25, 0.75, 1.25); g.translate(x, heightAt(x, z) + 0.42 * s, z);
      addBatchedGeom(g, matLeafB);
    }

    function addStreetLamp(x, z) {
      const y = heightAt(x, z);
      addCylinder(x, y, z, 0.07, 0.1, 4.5, 6, matSteel, true);
      addBatchedBox(x, y + 4.4, z, 0.9, 0.12, 0.22, matSteel, false);
      addBatchedBox(x + 0.32, y + 4.22, z, 0.36, 0.18, 0.26, matAmberGlow, false);
    }

    function addCar(x, z, rotY, bodyMat) {
      const y = heightAt(x, z), c = Math.cos(rotY), s = Math.sin(rotY);
      const off = (lx, lz) => [x + lx * c + lz * s, z - lx * s + lz * c];
      addBatchedBox(x, y + 0.32, z, 1.85, 0.72, 4.2, bodyMat, true, null, rotY);
      const [cx, cz] = off(0, -0.25);
      addBatchedBox(cx, y + 1.04, cz, 1.6, 0.62, 2.1, bodyMat, false, null, rotY);
      addBatchedBox(cx, y + 1.08, cz, 1.64, 0.5, 1.9, matVehGlass, false, null, rotY);
      for (const [wx, wz] of [[-0.9, 1.3], [0.9, 1.3], [-0.9, -1.3], [0.9, -1.3]]) {
        const [px, pz] = off(wx, wz);
        addBatchedBox(px, y + 0.02, pz, 0.3, 0.64, 0.64, matTire, false, null, rotY);
      }
      const [hx, hz] = off(0, 2.1);
      addBatchedBox(hx, y + 0.55, hz, 1.5, 0.16, 0.06, matAmberGlow, false, null, rotY);
    }

    function addPicketFence(x1, z1, x2, z2) {
      const len = Math.hypot(x2 - x1, z2 - z1), ang = Math.atan2(x2 - x1, z2 - z1);
      const mx = (x1 + x2) / 2, mz = (z1 + z2) / 2, my = heightAt(mx, mz);
      addBatchedBox(mx, my + 0.55, mz, 0.06, 0.1, len, matTrimWhite, false, null, ang);
      addBatchedBox(mx, my + 0.25, mz, 0.06, 0.1, len, matTrimWhite, false, null, ang);
      const n = Math.max(2, Math.round(len / 0.50));
      for (let i = 0; i <= n; i++) {
        const f = i / n, px = lerp(x1, x2, f), pz = lerp(z1, z2, f);
        addBatchedBox(px, heightAt(px, pz), pz, 0.09, 0.85, 0.05, matTrimWhite, false, null, ang);
      }
      mapColliders.push(new THREE.Box3(
        new THREE.Vector3(Math.min(x1, x2) - 0.05, my, Math.min(z1, z2) - 0.05),
        new THREE.Vector3(Math.max(x1, x2) + 0.05, my + 0.8, Math.max(z1, z2) + 0.05)
      ));
    }

    function addSuburbHouse(cx, cz, w, d, wallMat, roofMat, frontSign) {
      const y = heightAt(cx, cz);
      addTacticalBuilding(cx, y, cz, w, d, 3.25, wallMat, roofMat, { pitchedRoof: true, furnishStyle: 'home', minimapColor: '#f9a8d4' });
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
        addBatchedBox(cx + sx * (w / 2 - 0.12), y, cz + sz * (d / 2 - 0.12), 0.28, 3.25, 0.28, matTrimWhite, false);
      }
      const bx = cx - w * 0.42, bz = cz + frontSign * (d / 2 + 3.6);
      addBatchedBox(bx, heightAt(bx, bz), bz, 0.08, 1.1, 0.08, matTrimWhite, false);
      addBatchedBox(bx, heightAt(bx, bz) + 1.05, bz, 0.32, 0.3, 0.5, matMailbox, false);
      const gz = cz + frontSign * (d / 2 + 3.2);
      addPicketFence(cx - w / 2 - 0.6, gz, cx - 1.6, gz);
      addPicketFence(cx + 1.6, gz, cx + w / 2 + 0.6, gz);
      addBush(cx - w / 2 + 1.2, cz + frontSign * (d / 2 + 1.4), 0.9);
      addBush(cx + w / 2 - 1.2, cz + frontSign * (d / 2 + 1.4), 0.8);
      addGardenTree(cx + w / 2 + 2.3, cz - frontSign * (d / 2 - 1.0), 0.95);
    }

    function addMilitaryHangar(cx, y, cz, w, d, h) {
      const t = 0.42;
      addBatchedBox(cx, y - 0.12, cz, w + 0.4, 0.16, d + 0.4, matConcreteWUV, true);
      addBatchedBox(cx - w * 0.5 + t * 0.5, y, cz, t, h, d, matMilHangar, true, '#15803d');
      addBatchedBox(cx + w * 0.5 - t * 0.5, y, cz, t, h, d, matMilHangar, true, '#15803d');
      addBatchedBox(cx, y + h - 0.95, cz + d * 0.5 - t * 0.5, w, 0.95, t, matSteel, true);
      addBatchedBox(cx, y + h - 0.95, cz - d * 0.5 + t * 0.5, w, 0.95, t, matSteel, true);
      addBatchedBox(cx - w * 0.26, y + h + 0.45, cz, w * 0.56, 0.24, d + 0.8, matCorrugated, false, null, 0, 0, 0.24);
      addBatchedBox(cx + w * 0.26, y + h + 0.45, cz, w * 0.56, 0.24, d + 0.8, matCorrugated, false, null, 0, 0, -0.24);
      addBatchedBox(cx, y + h + 1.10, cz, 0.35, 0.30, d + 0.9, matSteel, false);
      addBatchedBox(cx - 2.6, y, cz - 2.2, 1.5, 1.15, 1.5, matCrate, true);
      addBatchedBox(cx + 2.8, y, cz + 2.4, 1.5, 1.15, 1.5, matCrate, true);
      navCarveRects.push({ minX: cx - w * 0.35, maxX: cx + w * 0.35, minZ: cz - d * 0.5 - 2.5, maxZ: cz + d * 0.5 + 2.5 });
    }

    // --------------------------------------------------------
    // 6. TERRENO SUAVE + 3 LAGOS + AVENIDAS 3D
    // --------------------------------------------------------
    const groundGeo = new THREE.PlaneGeometry(ISLAND_SIZE, ISLAND_SIZE, GRID, GRID);
    groundGeo.rotateX(-Math.PI / 2);
    const pos = groundGeo.attributes.position;
    const colors = new Float32Array(pos.count * 3);

    const cSand      = new THREE.Color(0xdcc892);
    const cSandWet   = new THREE.Color(0xa29060);
    const cGrassA    = new THREE.Color(0x557b39);
    const cGrassB    = new THREE.Color(0x6b8f43);
    const cGrassDark = new THREE.Color(0x3a612d);
    const cDry       = new THREE.Color(0x949654);
    const cShoulder  = new THREE.Color(0x7c7665);
    const cDirt      = new THREE.Color(0x8e724d);
    const cRock      = new THREE.Color(0x7d837e);
    const cPlaza     = new THREE.Color(0x6d747d);

    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i), z = pos.getZ(i);
      const ix = Math.round((x + HALF) / CELL), iz = Math.round((z + HALF) / CELL);
      const h = heights[iz * (GRID + 1) + ix];
      pos.setY(i, h);

      col.copy(cGrassA).lerp(cGrassB, fbm(x / 28, z / 28, 555, 3));
      const dry = fbm(x / 42 - 6, z / 42 + 8, 909, 3);
      col.lerp(cDry, smoothstep(0.56, 0.76, dry) * smoothstep(1.2, 4.0, h) * 0.5);
      const forest = fbm(x / 62 + 9, z / 62 - 4, 777, 3);
      if (forest > 0.48 || z < -95) col.lerp(cGrassDark, smoothstep(0.45, 0.72, Math.max(forest, z < -95 ? 0.62 : 0)) * 0.52);
      col.multiplyScalar(0.94 + smoothstep(0.5, 6.0, h) * 0.12);

      const dd = distToCurveSet(DIRT_PATHS, x, z).dist;
      if (dd < 1.38) col.lerp(cDirt, smoothstep(1.38, 0.65, dd) * 0.88);

      const rd = roadDist(x, z);
      if (rd.dist < 1.48 && h > 0.5) col.lerp(cShoulder, smoothstep(1.48, 0.90, rd.dist) * 0.78);

      const poi = nearPoi(x, z, 0);
      if (poi) {
        const pd = Math.hypot(x - poi.x, z - poi.z) / poi.radius;
        if (poi.id === 'claro') {
          // Parque SE de la ciudad mantiene pasto verde!
          const inCityPark = (x > 34 && x < 74 && z > 34 && z < 74);
          if (!inCityPark) col.lerp(cPlaza, smoothstep(1.0, 0.78, pd) * 0.78);
        } else if (poi.id === 'colinas' || poi.id === 'ruinas' || poi.id === 'militar') {
          col.lerp(cPlaza, smoothstep(1.0, 0.70, pd) * 0.72);
        } else if (poi.id === 'playa') {
          col.lerp(cSand, smoothstep(1.0, 0.68, pd) * 0.88);
        } else if (poi.id === 'bosque' || poi.id === 'granja') {
          col.lerp(cDirt, smoothstep(0.65, 0.2, pd) * 0.52);
        }
      }

      const lf = lakeFactorAt(x, z);
      if (lf.lake && lf.dist < 1.24) {
        col.lerp(cSand, smoothstep(1.24, 0.92, lf.dist) * 0.88);
        if (lf.dist < 0.88) col.lerp(cSandWet, smoothstep(0.88, 0.55, lf.dist) * 0.85);
      }

      if (h < 0.85 && (!lf.lake || lf.dist > 1.3)) col.lerp(cSand, smoothstep(0.85, 0.42, h));
      if (h < 0.06) col.lerp(cSandWet, smoothstep(0.06, -0.32, h));

      colors[i * 3] = col.r; colors[i * 3 + 1] = col.g; colors[i * 3 + 2] = col.b;
    }

    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i), z = pos.getZ(i);
      const sl = slopeAt(x, z);
      if (sl > 0.30 && pos.getY(i) > 1.0 && !isInLake(x, z, 1.2)) {
        col.setRGB(colors[i * 3], colors[i * 3 + 1], colors[i * 3 + 2]).lerp(cRock, smoothstep(0.30, 0.56, sl) * 0.72);
        colors[i * 3] = col.r; colors[i * 3 + 1] = col.g; colors[i * 3 + 2] = col.b;
      }
    }

    groundGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    groundGeo.computeVertexNormals();
    const ground = new THREE.Mesh(groundGeo, new THREE.MeshLambertMaterial({ vertexColors: true, map: T.terrainDetail }));
    ground.receiveShadow = true;
    addMesh(ground);

    // 6.1 CALLES ASFALTADAS 3D (1 SOLO DRAW CALL)
    {
      const roadPos = [], roadNorm = [], roadUv = [], roadIdx = [];
      let vCursor = 0;
      for (let r = 0; r < ROADS.length; r++) {
        const road = ROADS[r], pts = road.pts, fine = [];
        for (let k = 0; k < pts.length - 1; k++) {
          const [ax, az] = pts[k], [bx, bz] = pts[k + 1];
          for (let s = 0; s < 3; s++) fine.push([lerp(ax, bx, s / 3), lerp(az, bz, s / 3)]);
        }
        fine.push(pts[pts.length - 1]);
        let accLen = 0;
        const baseV = vCursor;
        for (let k = 0; k < fine.length; k++) {
          const [px, pz] = fine[k];
          const prev = fine[Math.max(0, k - 1)], next = fine[Math.min(fine.length - 1, k + 1)];
          const tx = next[0] - prev[0], tz = next[1] - prev[1], tLen = Math.hypot(tx, tz) || 1;
          const nx = -tz / tLen, nz = tx / tLen;
          if (k > 0) accLen += Math.hypot(px - fine[k - 1][0], pz - fine[k - 1][1]);
          const hw = road.hw * 0.92;
          const lx = px - nx * hw, lz = pz - nz * hw, rx = px + nx * hw, rz = pz + nz * hw;
          const cy = heightAt(px, pz);
          const ly = Math.max(cy, heightAt(lx, lz)) + 0.08;
          const ry = Math.max(cy, heightAt(rx, rz)) + 0.08;
          const vCoord = accLen / 7.5;
          roadPos.push(lx, ly, lz, rx, ry, rz);
          roadNorm.push(0, 1, 0, 0, 1, 0);
          roadUv.push(0, vCoord, 1, vCoord);
          if (k > 0) {
            const i0 = baseV + (k - 1) * 2, i1 = i0 + 1, i2 = i0 + 2, i3 = i0 + 3;
            roadIdx.push(i0, i1, i2, i1, i3, i2);
          }
          vCursor += 2;
        }
      }
      const roadGeo = new THREE.BufferGeometry();
      roadGeo.setAttribute('position', new THREE.Float32BufferAttribute(roadPos, 3));
      roadGeo.setAttribute('normal', new THREE.Float32BufferAttribute(roadNorm, 3));
      roadGeo.setAttribute('uv', new THREE.Float32BufferAttribute(roadUv, 2));
      roadGeo.setIndex(roadIdx);
      addMesh(new THREE.Mesh(roadGeo, new THREE.MeshLambertMaterial({
        map: T.asphaltRoad, side: THREE.DoubleSide,
        polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2
      })));
    }

    // 6.2 OCÉANO + 3 LAGOS NATURALES INTERIORES
    const water = new THREE.Mesh(
      new THREE.PlaneGeometry(1650, 1650),
      new THREE.MeshBasicMaterial({ map: T.water, transparent: true, opacity: 0.90 })
    );
    water.rotation.x = -Math.PI / 2;
    water.position.y = WATER_Y;
    addMesh(water);
    animatedProps.push({ water, tex: T.water, baseY: WATER_Y, t: 0 });

    for (const L of LAKES) {
      const lakeGeo = new THREE.CircleGeometry(1.0, 28);
      lakeGeo.rotateX(-Math.PI / 2);
      lakeGeo.scale(L.rx * 1.06, 1, L.rz * 1.06);
      const lakeMesh = new THREE.Mesh(lakeGeo, new THREE.MeshBasicMaterial({
        map: T.lakeWater, color: 0x5be3f5, transparent: true, opacity: 0.84
      }));
      lakeMesh.position.set(L.x, L.waterY, L.z);
      addMesh(lakeMesh);
      animatedProps.push({ water: lakeMesh, tex: T.lakeWater, baseY: L.waterY, t: Math.random() * 4 });
      minimapBuildings.push({ x: L.x, z: L.z, w: L.rx * 1.8, d: L.rz * 1.8, color: '#0ea5e9' });
    }

    // Muelle pesquero en Lago del Bosque (NO)
    {
      const L = LAKES[0], dockY = L.waterY + 0.24;
      addBatchedBox(L.x + 12.0, dockY, L.z - 5.0, 11.0, 0.22, 3.0, matWood, true, '#a16207', 0.35);
      for (const ox of [-4.5, 0, 4.5]) {
        addBatchedBox(L.x + 12.0 + ox * 0.9, L.waterY - 0.8, L.z - 5.0 - 1.2, 0.26, 1.3, 0.26, matWoodDark, false);
        addBatchedBox(L.x + 12.0 + ox * 0.9, L.waterY - 0.8, L.z - 5.0 + 1.2, 0.26, 1.3, 0.26, matWoodDark, false);
      }
      navCarveRects.push({ minX: L.x + 6, maxX: L.x + 19, minZ: L.z - 8, maxZ: L.z - 2 });
      chestSpawns.push({ x: L.x + 10.5, z: L.z - 4.6, y: dockY + 0.22, legendary: false });
    }

    // Puente de madera transitable cruzando el Lago Esmeralda (SE)
    {
      const L = LAKES[1], brY = L.waterY + 0.28;
      addBatchedBox(L.x, brY, L.z, 30.0, 0.24, 3.4, matWood, true, '#a16207', -0.68);
      for (let i = -12; i <= 12; i += 6) {
        const px = L.x + Math.cos(-0.68) * i, pz = L.z - Math.sin(-0.68) * i;
        addBatchedBox(px, L.waterY - 0.85, pz, 0.34, 1.2, 3.5, matWoodDark, false, null, -0.68);
        navCarveRects.push({ minX: px - 2.2, maxX: px + 2.2, minZ: pz - 2.2, maxZ: pz + 2.2 });
      }
      lootSpawns.push({ x: L.x, z: L.z, y: brY + 0.24, tier: 'mid' });
    }

    // Muelle en la Laguna del Molino (E)
    {
      const L = LAKES[2], dy = L.waterY + 0.24;
      addBatchedBox(L.x - L.rx * 0.65, dy, L.z, 8.0, 0.22, 2.5, matWood, true, '#a16207');
      navCarveRects.push({ minX: L.x - L.rx - 2, maxX: L.x - L.rx * 0.2, minZ: L.z - 2, maxZ: L.z + 2 });
      lootSpawns.push({ x: L.x - L.rx * 0.65 + 2.5, z: L.z, y: dy + 0.22, tier: 'mid' });
    }

    // Borde circular de energía
    const borderMat = new THREE.MeshBasicMaterial({ color: 0x38e8ff, transparent: true, opacity: 0.14, side: THREE.DoubleSide, depthWrite: false });
    const border = new THREE.Mesh(new THREE.CylinderGeometry(BORDER_R, BORDER_R, 60, 88, 1, true), borderMat);
    border.position.y = 28;
    addMesh(border);
    animatedProps.push({ border, t: 0 });
    for (let i = 0; i < 116; i++) {
      const a = (i / 116) * Math.PI * 2;
      const bx = Math.cos(a) * (BORDER_R + 0.8), bz = Math.sin(a) * (BORDER_R + 0.8);
      mapColliders.push(new THREE.Box3(new THREE.Vector3(bx - 6.2, -5, bz - 6.2), new THREE.Vector3(bx + 6.2, 72, bz + 6.2)));
    }

    // --------------------------------------------------------
    // 7. GRAN CIUDAD CRONAL (CENTRO 0,0 · 9 MANZANAS · ~160×160 m!)
    // --------------------------------------------------------
    {
      const y = POIS[0].flatY;
      const parkBench = (x, z, rot) => {
        if (BP && window.ChronoBRBuildingPack.addParkBench3D) {
          window.ChronoBRBuildingPack.addParkBench3D(addBatchedBox, x, y, z, rot, BP);
        }
      };
      const cafeSet = (x, z) => {
        if (BP && window.ChronoBRBuildingPack.addTable3D) {
          window.ChronoBRBuildingPack.addTable3D(addBatchedBox, x, y, z, 1.35, 1.35, 0, BP, true, false);
        }
      };

      // Aceras de baldosa a lo largo de la cuadrícula principal (x = ±28, z = ±28)
      for (const roadC of [-28, 28]) {
        for (const side of [-1, 1]) {
          addBatchedBox(roadC + side * 4.2, y, 0, 1.6, 0.14, 44, matSidewalk, false);
          addBatchedBox(roadC + side * 4.2, y, -53, 1.6, 0.14, 40, matSidewalk, false);
          addBatchedBox(roadC + side * 4.2, y,  53, 1.6, 0.14, 40, matSidewalk, false);
          addBatchedBox(0, y, roadC + side * 4.2, 44, 0.14, 1.6, matSidewalk, false);
          addBatchedBox(-53, y, roadC + side * 4.2, 40, 0.14, 1.6, matSidewalk, false);
          addBatchedBox( 53, y, roadC + side * 4.2, 40, 0.14, 1.6, matSidewalk, false);
        }
      }

      // === MANZANA 1 (CENTRO 0,0): PLAZA DEL RELOJ CRONAL (Tributo a Clock Tower de Free Fire!) ===
      addBatchedBox(0, y - 0.04, 0, 34, 0.14, 34, matSidewalk, false);
      // Base transitable de la Torre del Reloj (2 pisos con escalera y terraza panorámica)
      addTacticalBuilding(0, y, 0, 12.0, 11.0, 4.0, matHouseBrick, matRoofDark, {
        rooftopParapet: true, stairSide: 'west', isModernUrban: true, furnishStyle: 'office', minimapColor: '#38e8ff'
      });
      addStairs(-10.3, 0, 8.6, 2.6, 'x', -14.6, -6.0, y, y + 4.32, matSteel);
      // Campanario alto central con 4 esferas de reloj Chrono + anillos giratorios arriba
      addBatchedBox(0, y + 4.32, 0, 6.0, 13.5, 6.0, matUrban, true, '#38e8ff');
      addBatchedBox(0, y + 17.8, 0, 6.8, 0.6, 6.8, matRoofDark, false);
      addBatchedBox(0, y + 18.4, 0, 4.4, 2.2, 4.4, matSteel, false);
      // 4 Relojes gigantes en los 4 lados de la torre!
      addBatchedBox(0, y + 13.5,  3.04, 3.6, 3.6, 0.10, matClockFace, false);
      addBatchedBox(0, y + 13.5, -3.04, 3.6, 3.6, 0.10, matClockFace, false);
      addBatchedBox( 3.04, y + 13.5, 0, 0.10, 3.6, 3.6, matClockFace, false);
      addBatchedBox(-3.04, y + 13.5, 0, 0.10, 3.6, 3.6, matClockFace, false);
      const ring = new THREE.Mesh(new THREE.TorusGeometry(4.8, 0.24, 10, 36), matCyanGlow);
      ring.position.set(0, y + 22.8, 0);
      addMesh(ring);
      const ring2 = new THREE.Mesh(new THREE.TorusGeometry(3.4, 0.20, 10, 28), matGold);
      ring2.position.set(0, y + 22.8, 0);
      addMesh(ring2);
      animatedProps.push({ mesh: ring, rx: 0.45, ry: 0.85 });
      animatedProps.push({ mesh: ring2, rx: -0.60, ry: -0.75 });
      // Bancos de parque 3D y mesas de café en la plaza central
      parkBench(-13.5, -13.5, Math.PI * 0.25);
      parkBench( 13.5, -13.5, -Math.PI * 0.25);
      parkBench(-13.5,  13.5, Math.PI * 0.75);
      parkBench( 13.5,  13.5, -Math.PI * 0.75);
      cafeSet(12.5, -2.5);
      cafeSet(12.5,  3.5);
      addGardenTree(-17.5, -17.5, 1.05); addGardenTree(17.5, -17.5, 1.05);
      addGardenTree(-17.5,  17.5, 1.05); addGardenTree(17.5,  17.5, 1.05);

      // === MANZANA 2 (NORTE 0,-53): HOSPITAL CRONAL + FARMACIA ===
      addTacticalBuilding(-6.0, y, -50.0, 15.0, 11.0, 3.8, matUrbanHospital, matRoofDark, {
        rooftopParapet: true, stairSide: 'west', isModernUrban: true, furnishStyle: 'hospital', minimapColor: '#ef4444'
      });
      addStairs(-17.8, -50.0, 8.6, 2.5, 'x', -22.1, -13.5, y, y + 4.12, matSteel);
      // Helipuerto "H" en la azotea del Hospital
      addBatchedBox(-6.0, y + 4.14, -50.0, 5.2, 0.06, 5.2, matSidewalk, false);
      addBatchedBox(-7.4, y + 4.20, -50.0, 0.55, 0.04, 3.2, matRedGlow, false);
      addBatchedBox(-4.6, y + 4.20, -50.0, 0.55, 0.04, 3.2, matRedGlow, false);
      addBatchedBox(-6.0, y + 4.20, -50.0, 2.8,  0.04, 0.55, matRedGlow, false);
      // Farmacia / Anexo Este del Hospital
      addTacticalBuilding(12.0, y, -52.0, 10.5, 9.0, 3.5, matHouseBlue, matSlateRoof, {
        pitchedRoof: true, furnishStyle: 'shop', minimapColor: '#60a5fa'
      });
      addTacticalTruck(11.5, -39.5, 0.1, false);

      // === MANZANA 3 (NOROESTE -53,-53): DISTRITO FINANCIERO (Rascacielos de Cristal!) ===
      addTacticalBuilding(-46.0, y, -46.0, 13.0, 11.0, 3.8, matUrbanGlass, matRoofDark, {
        isModernUrban: true, furnishStyle: 'office', minimapColor: '#38bdf8'
      });
      addUpperDecorFloor(-46.0, y + 4.12, -46.0, 12.6, 10.6, 7.6, matUrbanGlass, matRoofDark);

      addTacticalBuilding(-62.5, y, -46.5, 11.0, 9.5, 3.6, matUrban, matRoofDark, {
        rooftopParapet: true, stairSide: 'south', isModernUrban: true, furnishStyle: 'office', minimapColor: '#64748b'
      });
      addStairs(-62.5, -37.5, 2.5, 8.4, 'z', -33.3, -41.7, y, y + 3.92, matSteel);

      addTacticalBuilding(-52.0, y, -64.5, 11.0, 9.0, 3.4, matHouseBrick, matSlateRoof, {
        pitchedRoof: true, furnishStyle: 'home', minimapColor: '#b45309'
      });

      // === MANZANA 4 (NORESTE 53,-53): CHRONO MARKET + TORRE LADRILLO + CAFÉ ===
      addTacticalBuilding(46.0, y, -46.5, 14.0, 11.0, 3.7, matUrbanShop, matRoofDark, {
        rooftopParapet: true, stairSide: 'east', isModernUrban: true, furnishStyle: 'shop', minimapColor: '#f59e0b'
      });
      addStairs(57.3, -46.5, 8.6, 2.5, 'x', 61.6, 53.0, y, y + 4.02, matSteel);
      cafeSet(43.0, -37.0); cafeSet(48.5, -37.0);

      addTacticalBuilding(63.0, y, -63.0, 11.0, 9.5, 3.6, matHouseBrick, matRoofDark, {
        isModernUrban: true, furnishStyle: 'office', minimapColor: '#b45309'
      });
      addUpperDecorFloor(63.0, y + 3.92, -63.0, 10.6, 9.0, 4.2, matUrban, matRoofDark);

      addTacticalBuilding(44.5, y, -65.0, 10.0, 8.5, 3.4, matHouse, matShingle, {
        pitchedRoof: true, furnishStyle: 'home', minimapColor: '#e2e8f0'
      });

      // === MANZANA 5 (OESTE -53,0): BARRIO LADRILLO (4 casas urbanas con callejón táctico) ===
      addTacticalBuilding(-45.5, y, -11.0, 10.5, 8.8, 3.4, matHouseBrick, matShingle, {
        pitchedRoof: true, furnishStyle: 'home', minimapColor: '#fb923c'
      });
      addTacticalBuilding(-63.0, y, -11.0, 10.5, 8.8, 3.5, matHouseBlue, matRoofDark, {
        rooftopParapet: true, stairSide: 'south', isModernUrban: true, furnishStyle: 'home', minimapColor: '#60a5fa'
      });
      addStairs(-63.0, -2.3, 2.5, 8.4, 'z', 1.9, -6.5, y, y + 3.82, matConcrete);

      addTacticalBuilding(-45.5, y, 11.0, 10.5, 8.8, 3.4, matHouse, matShingle, {
        pitchedRoof: true, furnishStyle: 'home', minimapColor: '#e2e8f0'
      });
      addTacticalBuilding(-63.0, y, 11.5, 10.5, 8.8, 3.4, matHouseOchre, matSlateRoof, {
        pitchedRoof: true, furnishStyle: 'home', minimapColor: '#fcd34d'
      });

      // === MANZANA 6 (ESTE 53,0): ESTACIÓN DE POLICÍA + TORRE APARTAMENTOS ===
      addTacticalBuilding(46.5, y, -10.5, 13.5, 10.0, 3.7, matUrbanPolice, matRoofDark, {
        rooftopParapet: true, stairSide: 'east', isModernUrban: true, furnishStyle: 'office', minimapColor: '#3b82f6'
      });
      addStairs(57.5, -10.5, 8.6, 2.5, 'x', 61.8, 53.2, y, y + 4.02, matSteel);
      addHazardBarrier(43.0, y, -2.0, 0);
      addHazardBarrier(49.5, y, -2.0, 0);

      addTacticalBuilding(63.0, y, 10.5, 11.5, 9.5, 3.6, matUrban, matRoofDark, {
        isModernUrban: true, furnishStyle: 'office', minimapColor: '#64748b'
      });
      addUpperDecorFloor(63.0, y + 3.92, 10.5, 11.0, 9.0, 6.2, matUrbanGlass, matRoofDark);

      addTacticalBuilding(44.5, y, 11.5, 10.0, 8.5, 3.4, matHouseSage, matSlateRoof, {
        pitchedRoof: true, furnishStyle: 'home', minimapColor: '#86efac'
      });

      // === MANZANA 7 (SUROESTE -53,53): HOTEL CRONAL + APARTAMENTOS ===
      addTacticalBuilding(-47.0, y, 47.0, 14.0, 10.5, 3.8, matUrbanHotel, matRoofDark, {
        rooftopParapet: true, stairSide: 'west', isModernUrban: true, furnishStyle: 'office', minimapColor: '#fbbf24'
      });
      addStairs(-58.3, 47.0, 8.6, 2.5, 'x', -62.6, -54.0, y, y + 4.12, matSteel);
      addTacticalBuilding(-63.5, y, 63.0, 11.0, 9.5, 3.6, matHouseBlue, matRoofDark, {
        isModernUrban: true, furnishStyle: 'home', minimapColor: '#60a5fa'
      });
      addUpperDecorFloor(-63.5, y + 3.92, 63.0, 10.6, 9.0, 4.0, matHouseBlue, matRoofDark);
      addTacticalBuilding(-44.5, y, 64.5, 10.0, 8.5, 3.4, matHouseOchre, matShingle, {
        pitchedRoof: true, furnishStyle: 'home', minimapColor: '#fcd34d'
      });

      // === MANZANA 8 (SUR 0,53): MERCADO CENTRAL + 3 CASAS URBANAS ===
      addTacticalBuilding(-11.5, y, 46.5, 10.5, 8.8, 3.4, matHouse, matShingle, {
        pitchedRoof: true, furnishStyle: 'home', minimapColor: '#e2e8f0'
      });
      addTacticalBuilding(11.5, y, 46.5, 10.5, 8.8, 3.5, matHouseBrick, matRoofDark, {
        rooftopParapet: true, stairSide: 'south', isModernUrban: true, furnishStyle: 'shop', minimapColor: '#fb923c'
      });
      addStairs(11.5, 55.2, 2.5, 8.4, 'z', 59.4, 51.0, y, y + 3.82, matConcrete);
      addTacticalBuilding(-10.5, y, 64.5, 10.5, 8.5, 3.4, matHouseSage, matShingle, {
        pitchedRoof: true, furnishStyle: 'home', minimapColor: '#86efac'
      });
      addShippingContainer(1.0, y, 54.0, 'orange', 0, false);
      cafeSet(0.5, 42.5);

      // === MANZANA 9 (SURESTE 53,53): PARQUE CENTRAL CON FUENTE + TORRES ===
      const px = 47.5, pz = 48.0;
      addCylinder(px, y, pz, 3.2, 3.4, 0.65, 18, matConcreteWUV, true, '#38bdf8');
      addCylinder(px, y + 0.65, pz, 0.45, 0.55, 2.2, 10, matConcreteWUV, false);
      const parkWater = new THREE.Mesh(new THREE.CircleGeometry(2.9, 20), new THREE.MeshBasicMaterial({ map: T.lakeWater, color: 0x6fe3f5, transparent: true, opacity: 0.86 }));
      parkWater.rotation.x = -Math.PI / 2;
      parkWater.position.set(px, y + 0.54, pz);
      addMesh(parkWater);
      parkBench(px - 5.2, pz, Math.PI / 2);
      parkBench(px + 5.2, pz, -Math.PI / 2);
      parkBench(px, pz - 5.2, 0);
      parkBench(px, pz + 5.2, Math.PI);
      addGardenTree(px - 8.5, pz - 8.5, 1.15); addGardenTree(px + 8.5, pz - 8.5, 1.10);
      addGardenTree(px - 8.5, pz + 8.5, 1.10); addGardenTree(px + 8.5, pz + 8.5, 1.15);

      addTacticalBuilding(63.5, y, 63.0, 11.5, 9.5, 3.6, matUrbanGlass, matRoofDark, {
        isModernUrban: true, furnishStyle: 'office', minimapColor: '#38bdf8'
      });
      addUpperDecorFloor(63.5, y + 3.92, 63.0, 11.0, 9.0, 6.0, matUrbanGlass, matRoofDark);
      addTacticalBuilding(44.5, y, 65.5, 10.5, 8.5, 3.4, matHouseBlue, matSlateRoof, {
        pitchedRoof: true, furnishStyle: 'home', minimapColor: '#60a5fa'
      });

      // Faroles, vehículos estacionados y coberturas por toda la gran ciudad
      for (const [lx, lz] of [
        [-23, -55], [23, -55], [-23, -12], [23, -12], [-23, 12], [23, 12], [-23, 55], [23, 55],
        [-55, -23], [-12, -23], [12, -23], [55, -23], [-55, 23], [-12, 23], [12, 23], [55, 23]
      ]) addStreetLamp(lx, lz);

      addCar(-25.8, -14, 0, carMats[0]);
      addCar( 25.8,  16, Math.PI, carMats[1]);
      addCar(-14, -25.8, Math.PI / 2, carMats[2]);
      addCar( 16,  25.8, -Math.PI / 2, carMats[3]);
      addCar(-52,  25.8, -Math.PI / 2, carMats[4]);
      addCar( 52, -25.8, Math.PI / 2, carMats[5]);
      addCar(-25.8, 52, 0, carMats[1]);
      addCar( 25.8, -52, Math.PI, carMats[3]);
      addTacticalTruck(-32.5, 0, 0.05, false);
      addTacticalTruck( 32.5, 42, Math.PI, true);

      // Cofres y loot abundantes en toda la Gran Ciudad Cronal
      chestSpawns.push(
        { x: 0,     z: 0,     y: y + 4.32, legendary: true },
        { x: -6.0,  z: -50.0, y: y + 4.12, legendary: true },
        { x: 46.0,  z: -46.5, y: y + 4.02, legendary: true },
        { x: -47.0, z: 47.0,  y: y + 4.12, legendary: true },
        { x: 46.5,  z: -10.5, y: y + 4.02, legendary: false },
        { x: -62.5, z: -46.5, y: y + 3.92, legendary: false },
        { x: -45.5, z: 11.0,  y, legendary: false },
        { x: 11.5,  z: 46.5,  y: y + 3.82, legendary: false },
        { x: 63.5,  z: 63.0,  y, legendary: false }
      );
      lootSpawns.push(
        { x: 0,     z: 1.5,   y, tier: 'high' },
        { x: -6.0,  z: -50.0, y, tier: 'high' },
        { x: 12.0,  z: -52.0, y, tier: 'mid' },
        { x: -46.0, z: -46.0, y, tier: 'high' },
        { x: -52.0, z: -64.5, y, tier: 'mid' },
        { x: 46.0,  z: -46.5, y, tier: 'high' },
        { x: 63.0,  z: -63.0, y, tier: 'high' },
        { x: -45.5, z: -11.0, y, tier: 'mid' },
        { x: -63.0, z: 11.5,  y, tier: 'mid' },
        { x: 46.5,  z: -10.5, y, tier: 'high' },
        { x: 44.5,  z: 11.5,  y, tier: 'mid' },
        { x: -47.0, z: 47.0,  y, tier: 'high' },
        { x: -11.5, z: 46.5,  y, tier: 'mid' },
        { x: -10.5, z: 64.5,  y, tier: 'mid' },
        { x: 44.5,  z: 65.5,  y, tier: 'high' },
        { x: px + 5.5, z: pz - 4.0, y, tier: 'mid' }
      );
    }

    // ---- 7.2 ALDEA RURAL (Norte 8,-172) ----
    {
      const p = POIS[1], y = p.flatY;
      addRuralCabin(p.x - 13.0, y, p.z - 8.0, 8.8, 7.4);
      addRuralCabin(p.x + 13.0, y, p.z - 7.0, 8.8, 7.4);
      addRuralCabin(p.x - 10.5, y, p.z + 11.5, 8.4, 7.0);
      addRuralCabin(p.x + 2.5,  y, p.z - 20.0, 8.2, 6.8);

      const tx = p.x + 13.5, tz = p.z + 10.5, th = 4.0;
      for (const [ox, oz] of [[-1.7, -1.7], [1.7, -1.7], [-1.7, 1.7], [1.7, 1.7]]) {
        addBatchedBox(tx + ox, y, tz + oz, 0.36, th, 0.36, matWoodDark, true);
      }
      addBatchedBox(tx, y + th, tz, 4.4, 0.28, 4.4, matWood, true, '#a16207');
      addBatchedBox(tx - 2.05, y + th + 0.28, tz, 0.20, 1.0, 4.4, matWoodDark, true);
      addBatchedBox(tx + 2.05, y + th + 0.28, tz, 0.20, 1.0, 4.4, matWoodDark, true);
      addBatchedBox(tx, y + th + 0.28, tz - 2.05, 4.4, 1.0, 0.20, matWoodDark, true);
      addStairs(tx, tz + 6.4, 2.4, 8.6, 'z', tz + 10.7, tz + 2.1, y, y + th + 0.28, matWood);

      addWoodFence(p.x - 22, p.z - 16, p.x - 22, p.z + 6);
      addWoodFence(p.x + 22, p.z - 16, p.x + 22, p.z + 6);
      addBatchedBox(p.x + 1.5, y, p.z - 1.5, 1.5, 1.1, 1.5, matCrate, true);

      chestSpawns.push({ x: p.x - 13.0, z: p.z - 8.0, y, legendary: true }, { x: tx, z: tz, y: y + th + 0.28, legendary: false });
      lootSpawns.push(
        { x: p.x + 13.0, z: p.z - 7.0, y, tier: 'high' },
        { x: p.x - 10.5, z: p.z + 11.5, y, tier: 'mid' },
        { x: p.x, z: p.z + 1.0, y, tier: 'mid' }
      );
    }

    // ---- 7.3 COLINA OBSERVATORIO (Este 176,8) ----
    {
      const p = POIS[2], y = p.flatY;
      addTacticalBuilding(p.x - 2, y, p.z, 11.5, 10.0, 3.5, matConcrete, matRoofDark, {
        rooftopParapet: true, stairSide: 'east', isModernUrban: true, furnishStyle: 'office', minimapColor: '#f6d57a'
      });
      addStairs(p.x + 8.2, p.z, 8.6, 2.6, 'x', p.x + 12.5, p.x + 3.9, y, y + 3.82, matSteel);
      addTacticalBuilding(p.x - 13.5, y, p.z + 11.5, 8.4, 7.4, 3.2, matHouseSage, matSlateRoof, {
        pitchedRoof: true, furnishStyle: 'home', minimapColor: '#f6d57a'
      });

      const rx = p.x - 2, rz = p.z - 2.6;
      addBatchedBox(rx, y + 3.82, rz, 1.15, 3.4, 1.15, matSteel, false);
      const radarGroup = new THREE.Group();
      radarGroup.position.set(rx, y + 7.6, rz);
      const dish = new THREE.Mesh(new THREE.CylinderGeometry(2.3, 0.55, 0.68, 16, 1, true), matConcrete);
      dish.rotation.x = Math.PI * 0.35;
      const needle = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 1.9, 6), matAmberGlow);
      needle.rotation.x = Math.PI * 0.35; needle.position.set(0, 0.4, 0.55);
      radarGroup.add(dish, needle);
      addMesh(radarGroup);
      animatedProps.push({ mesh: radarGroup, rx: 0, ry: 0.95 });

      addShippingContainer(p.x - 12.5, y, p.z - 7.5, 'orange', Math.PI / 2, false);
      addHazardBarrier(p.x - 9.5, y, p.z + 4.5, 0.4);
      chestSpawns.push({ x: p.x - 2, z: p.z + 1.4, y: y + 3.82, legendary: true }, { x: p.x - 13.5, z: p.z + 11.5, y, legendary: false });
      lootSpawns.push({ x: p.x - 2, z: p.z, y, tier: 'high' }, { x: p.x + 1.5, z: p.z + 2.4, y: y + 3.82, tier: 'high' });
    }

    // ---- 7.4 PUERTO CONTENEDORES (Oeste -178,-6) ----
    {
      const p = POIS[3], y = p.flatY;
      const dockX = p.x - 26, dockY = Math.max(WATER_Y, heightAt(dockX, p.z)) + 0.25;
      addBatchedBox(dockX, dockY, p.z, 22, 0.32, 4.6, matWood, true, '#a16207');
      navCarveRects.push({ minX: dockX - 11, maxX: dockX + 12, minZ: p.z - 2.4, maxZ: p.z + 2.4 });
      for (let i = -9; i <= 9; i += 4.5) {
        addBatchedBox(dockX + i, SEABED_Y - 0.5, p.z - 2.1, 0.4, 1.6, 0.4, matWoodDark, false);
        addBatchedBox(dockX + i, SEABED_Y - 0.5, p.z + 2.1, 0.4, 1.6, 0.4, matWoodDark, false);
      }

      addShippingContainer(p.x + 6,  y, p.z - 12.0, 'red',    0, true);
      addShippingContainer(p.x - 3,  y, p.z - 12.0, 'blue',   0, false);
      addShippingContainer(p.x + 7,  y, p.z + 9.5,  'orange', 0, true);
      addShippingContainer(p.x - 4,  y, p.z + 10.5, 'green',  0.2, false);
      addShippingContainer(p.x + 14, y, p.z - 1.5,  'blue',   Math.PI / 2, false);
      addShippingContainer(p.x - 9,  y, p.z - 1.8,  'red',    Math.PI / 2, false);
      addShippingContainer(p.x - 1,  y, p.z - 20.5, 'green',  0, true);
      addShippingContainer(p.x + 12, y, p.z + 16.5, 'red',    0.1, false);
      addShippingContainer(p.x - 10, y, p.z + 17.0, 'orange', 0, false);

      for (const gzOff of [-2, -16]) {
        const gx = p.x - 14.0, gz = p.z + gzOff;
        addBatchedBox(gx, y, gz - 5.5, 0.9, 13.0, 0.9, matYellowCrane, true);
        addBatchedBox(gx, y, gz + 5.5, 0.9, 13.0, 0.9, matYellowCrane, true);
        addBatchedBox(gx, y + 12.4, gz, 1.1, 1.1, 12.6, matYellowCrane, false);
        addBatchedBox(gx - 5.8, y + 13.4, gz, 19.0, 0.9, 1.2, matYellowCrane, false);
      }

      addTacticalBuilding(p.x + 2.5, y, p.z - 1.5, 8.2, 7.2, 3.4, matHouseBlue, matRoofDark, { isModernUrban: true, furnishStyle: 'office', minimapColor: '#38bdf8' });
      addTacticalBuilding(p.x + 16.5, y, p.z - 13.0, 9.5, 8.0, 3.6, matUrban, matRoofDark, { isModernUrban: true, furnishStyle: 'office', minimapColor: '#38bdf8' });
      addTacticalTruck(p.x + 14.5, p.z + 7.5, -0.35, true);

      chestSpawns.push({ x: p.x + 2.5, z: p.z - 1.5, y, legendary: false }, { x: dockX - 7.0, z: p.z, y: dockY + 0.32, legendary: true });
      lootSpawns.push({ x: p.x - 2.0, z: p.z + 6.0, y, tier: 'mid' }, { x: p.x + 8.5, z: p.z - 5.0, y, tier: 'high' });
    }

    // ---- 7.5 COMPLEJO RUINAS (Sur 4,174) ----
    {
      const p = POIS[4], y = p.flatY;
      addTacticalBuilding(p.x - 13.5, y, p.z - 2.0, 10.0, 8.8, 3.4, matHouseOchre, matRoofDark, {
        rooftopParapet: true, stairSide: 'south', furnishStyle: 'home', minimapColor: '#f59e0b'
      });
      addStairs(p.x - 13.5, p.z + 6.6, 2.5, 8.4, 'z', p.z + 10.8, p.z + 2.4, y, y + 3.72, matConcrete);
      addTacticalBuilding(p.x + 13.5, y, p.z - 2.0, 9.5, 8.5, 3.4, matHouse, matShingle, { pitchedRoof: true, furnishStyle: 'home', minimapColor: '#f59e0b' });
      addTacticalBuilding(p.x + 2.0, y, p.z - 17.5, 9.2, 8.0, 3.3, matHouseSage, matShingle, { pitchedRoof: true, furnishStyle: 'home', minimapColor: '#f59e0b' });

      addBatchedBox(p.x - 6.0, y, p.z + 7, 2.0, 8.6, 2.0, matBrick, true, '#f59e0b');
      addBatchedBox(p.x + 6.0, y, p.z + 7, 2.0, 8.6, 2.0, matBrick, true, '#f59e0b');
      const arch = new THREE.Mesh(new THREE.TorusGeometry(6.0, 0.55, 10, 26, Math.PI), matAmberGlow);
      arch.position.set(p.x, y + 8.4, p.z + 7);
      addMesh(arch);

      addBatchedBox(p.x, y, p.z - 8.5, 7.5, 1.55, 0.75, matBrick, true);
      addTacticalTruck(p.x + 3.5, p.z + 16.5, 1.2, true);
      chestSpawns.push({ x: p.x - 13.5, z: p.z - 2.0, y: y + 3.72, legendary: true }, { x: p.x + 13.5, z: p.z - 2.0, y, legendary: false });
      lootSpawns.push({ x: p.x - 13.5, z: p.z - 2.0, y, tier: 'high' }, { x: p.x, z: p.z + 6.5, y, tier: 'high' });
    }

    // ---- 7.6 BARRIO RESIDENCIAL (Suroeste -134,128) ----
    {
      const p = POIS[5], streetZ = p.z;
      for (const sz of [-1, 1]) {
        for (let x = -162; x <= -104; x += 4) {
          addBatchedBox(x, heightAt(x, streetZ + sz * 4.0) - 0.02, streetZ + sz * 4.0, 4.02, 0.16, 1.6, matSidewalk, false);
        }
      }
      const rowN = [[-110, matPlasterPeach, matRoofTile], [-125, matSidingBlue, matRoofSlate], [-140, matPlasterMint, matRoofTile], [-155, matHouse, matShingle]];
      const rowS = [[-110, matBrickWall, matRoofSlate], [-125, matPlasterRose, matRoofTile], [-140, matSidingYellow, matRoofTile], [-155, matHouseSage, matSlateRoof]];
      rowN.forEach(([hx, wm, rm]) => addSuburbHouse(hx, streetZ - 11.0, 8.8, 7.6, wm, rm, 1));
      rowS.forEach(([hx, wm, rm]) => addSuburbHouse(hx, streetZ + 11.0, 8.8, 7.6, wm, rm, -1));

      for (const lx of [-104, -118, -132, -146, -160]) { addStreetLamp(lx, streetZ - 4.9); addStreetLamp(lx + 6, streetZ + 4.9); }
      addCar(-117.5, streetZ - 2.0, Math.PI / 2, carMats[0]);
      addCar(-133.5, streetZ + 2.0, -Math.PI / 2, carMats[1]);
      addCar(-149.0, streetZ - 2.0, Math.PI / 2, carMats[3]);

      const fx = -170, fz = streetZ, fy = heightAt(fx, fz);
      addCylinder(fx, fy, fz, 2.6, 2.8, 0.6, 16, matConcreteWUV, true, '#94a3b8');
      addCylinder(fx, fy + 0.6, fz, 0.36, 0.46, 1.7, 8, matConcreteWUV, false);
      const fountainWater = new THREE.Mesh(new THREE.CircleGeometry(2.3, 20), new THREE.MeshBasicMaterial({ map: T.lakeWater, color: 0x6fe3f5, transparent: true, opacity: 0.85 }));
      fountainWater.rotation.x = -Math.PI / 2; fountainWater.position.set(fx, fy + 0.5, fz);
      addMesh(fountainWater);

      chestSpawns.push({ x: -125, z: streetZ - 11.0, y: heightAt(-125, streetZ - 11.0), legendary: false }, { x: -155, z: streetZ + 11.0, y: heightAt(-155, streetZ + 11.0), legendary: true });
      lootSpawns.push(
        { x: -110, z: streetZ - 11.0, y: heightAt(-110, streetZ - 11.0), tier: 'mid' },
        { x: -140, z: streetZ - 11.0, y: heightAt(-140, streetZ - 11.0), tier: 'mid' },
        { x: -110, z: streetZ + 11.0, y: heightAt(-110, streetZ + 11.0), tier: 'high' },
        { x: -125, z: streetZ + 11.0, y: heightAt(-125, streetZ + 11.0), tier: 'mid' }
      );
    }

    // ---- 7.7 GRANJA EL MOLINO (Noreste 134,-134) ----
    {
      const p = POIS[6], y = p.flatY;
      const bx = p.x - 8, bz = p.z - 4;
      addTacticalBuilding(bx, y, bz, 13.0, 10.0, 4.6, matBarn, matCorrugated, { pitchedRoof: true, furnish: false, minimapColor: '#dc2626' });
      for (const sz of [-1, 1]) {
        const fz = bz + sz * (10.0 / 2 + 0.03);
        addBatchedBox(bx, y + 2.55, fz, 2.5, 0.14, 0.06, matTrimWhite, false);
        addBatchedBox(bx - 1.2, y, fz, 0.14, 2.6, 0.06, matTrimWhite, false);
        addBatchedBox(bx + 1.2, y, fz, 0.14, 2.6, 0.06, matTrimWhite, false);
      }

      const sx = p.x + 4.0, sz2 = p.z - 12.0;
      addCylinder(sx, y, sz2, 2.4, 2.4, 9.8, 18, matCorrugated, true, '#9ca3af');
      const dome = new THREE.SphereGeometry(2.5, 18, 8, 0, Math.PI * 2, 0, Math.PI / 2);
      dome.translate(sx, y + 9.8, sz2); addBatchedGeom(dome, matSteel);

      addTacticalBuilding(p.x + 13, y, p.z + 10, 9.0, 7.8, 3.25, matSidingYellow, matRoofTile, { pitchedRoof: true, furnishStyle: 'home', minimapColor: '#facc15' });
      addTacticalBuilding(p.x - 16, y, p.z - 17, 8.2, 7.2, 3.2, matHouseOchre, matShingle, { pitchedRoof: true, furnishStyle: 'home', minimapColor: '#f59e0b' });

      const mx = p.x - 17, mz = p.z + 11, my = heightAt(mx, mz);
      addCylinder(mx, my, mz, 0.65, 1.45, 11.5, 4, matWood, true, '#a16207');
      addBatchedBox(mx, my + 11.3, mz, 1.35, 1.15, 1.35, matWoodDark, false);
      const blades = new THREE.Group();
      for (let i = 0; i < 4; i++) {
        const arm = new THREE.Mesh(new THREE.BoxGeometry(0.12, 4.8, 0.72), matTrimWhite);
        arm.position.y = 2.5;
        const holder = new THREE.Group(); holder.rotation.x = (i / 4) * Math.PI * 2; holder.add(arm); blades.add(holder);
      }
      const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.4, 8), matSteel);
      hub.rotation.z = Math.PI / 2; blades.add(hub);
      blades.position.set(mx + 0.9, my + 11.8, mz);
      addMesh(blades);
      animatedProps.push({ mesh: blades, rx: 0.9, ry: 0 });

      const cornGeo = new THREE.ConeGeometry(0.32, 1.9, 5); cornGeo.translate(0, 0.95, 0);
      const cornPts = [];
      for (let cx2 = p.x + 8; cx2 <= p.x + 24; cx2 += 1.2) {
        for (let cz2 = p.z - 18; cz2 <= p.z - 5; cz2 += 1.6) cornPts.push([cx2 + (rng() - 0.5) * 0.3, cz2 + (rng() - 0.5) * 0.3]);
      }
      const corn = new THREE.InstancedMesh(cornGeo, new THREE.MeshLambertMaterial({ color: 0xffffff, flatShading: true }), cornPts.length);
      cornPts.forEach(([cx2, cz2], i) => {
        dummy.position.set(cx2, heightAt(cx2, cz2) - 0.05, cz2); dummy.rotation.set(0, rng() * 6.28, 0); dummy.scale.set(1, 0.85 + rng() * 0.35, 1); dummy.updateMatrix();
        corn.setMatrixAt(i, dummy.matrix); corn.setColorAt(i, col.setHex(rng() < 0.7 ? 0x6f9a3a : 0x9fae48));
      });
      corn.instanceMatrix.needsUpdate = true; if (corn.instanceColor) corn.instanceColor.needsUpdate = true;
      addMesh(corn);

      addBatchedBox(p.x + 16, y - 0.02, p.z - 11.5, 17.5, 0.08, 14.5, matSoil, false);
      for (let i = 0; i < 8; i++) addBatchedBox(p.x - 9, y, p.z + 7 + i * 1.5, 14, 0.55, 0.8, matWheat, false);
      addWoodFence(p.x + 7, p.z - 19, p.x + 25, p.z - 19);
      addWoodFence(p.x + 25, p.z - 19, p.x + 25, p.z - 4);

      for (const [hx, hz] of [[p.x - 1, p.z + 3], [p.x + 1.0, p.z + 4.8], [p.x - 2.8, p.z + 5.0], [p.x + 5, p.z - 1]]) {
        const g = new THREE.CylinderGeometry(0.75, 0.75, 1.3, 12); g.rotateZ(Math.PI / 2); g.translate(hx, heightAt(hx, hz) + 0.75, hz);
        addBatchedGeom(g, matHay);
        mapColliders.push(new THREE.Box3(new THREE.Vector3(hx - 0.7, heightAt(hx, hz), hz - 0.75), new THREE.Vector3(hx + 0.7, heightAt(hx, hz) + 1.5, hz + 0.75)));
      }
      {
        const tx = p.x + 2, tz = p.z + 14.5, ty = heightAt(tx, tz);
        addBatchedBox(tx, ty + 0.6, tz, 1.5, 0.9, 3.0, matTractor, true, '#16a34a');
        addBatchedBox(tx, ty + 1.5, tz - 0.6, 1.4, 1.3, 1.3, matVehGlass, false);
        addBatchedBox(tx, ty + 2.82, tz - 0.6, 1.6, 0.1, 1.5, matTractor, false);
      }

      chestSpawns.push({ x: bx, z: bz, y, legendary: true }, { x: p.x + 13, z: p.z + 10, y, legendary: false });
      lootSpawns.push({ x: bx - 3.5, z: bz + 1.5, y, tier: 'high' }, { x: p.x + 13, z: p.z + 10, y, tier: 'mid' });
    }

    // ---- 7.8 BASE MILITAR (Noroeste -136,-134) ----
    {
      const p = POIS[7], y = p.flatY;
      addMilitaryHangar(p.x - 11.5, y, p.z - 4.0, 12.0, 18.0, 5.4);
      addMilitaryHangar(p.x + 11.5, y, p.z - 4.0, 12.0, 18.0, 5.4);
      addTacticalBuilding(p.x, y, p.z + 16.5, 11.0, 8.5, 3.5, matConcrete, matRoofDark, {
        rooftopParapet: true, stairSide: 'west', isModernUrban: true, furnishStyle: 'office', minimapColor: '#22c55e'
      });
      addStairs(p.x - 9.8, p.z + 16.5, 8.4, 2.5, 'x', p.x - 14.0, p.x - 5.6, y, y + 3.82, matSteel);

      const tx = p.x + 17.0, tz = p.z + 15.0, th = 4.2;
      for (const [ox, oz] of [[-1.7, -1.7], [1.7, -1.7], [-1.7, 1.7], [1.7, 1.7]]) addBatchedBox(tx + ox, y, tz + oz, 0.34, th, 0.34, matSteel, true);
      addBatchedBox(tx, y + th, tz, 4.4, 0.28, 4.4, matConcrete, true, '#22c55e');
      addStairs(tx, tz + 6.5, 2.4, 8.6, 'z', tz + 10.8, tz + 2.2, y, y + th + 0.28, matSteel);

      addShippingContainer(p.x, y, p.z - 16.5, 'green', 0, true);
      addTacticalTruck(p.x - 1.5, p.z + 4.0, 0.15, false);
      chestSpawns.push({ x: p.x - 11.5, z: p.z - 4.0, y, legendary: true }, { x: p.x + 11.5, z: p.z - 4.0, y, legendary: true });
      lootSpawns.push({ x: p.x - 11.5, z: p.z + 1.5, y, tier: 'high' }, { x: p.x, z: p.z + 16.5, y, tier: 'high' });
    }

    // ---- 7.9 VILLA DEL LAGO (Sureste 134,134) ----
    {
      const p = POIS[8], y = p.flatY;
      addTacticalBuilding(p.x - 11.5, y, p.z - 9.5, 9.6, 8.2, 3.4, matHouseBlue, matSlateRoof, { pitchedRoof: true, furnishStyle: 'home', minimapColor: '#60a5fa' });
      addTacticalBuilding(p.x + 11.5, y, p.z - 8.5, 9.6, 8.4, 3.4, matHouseSage, matShingle, { pitchedRoof: true, furnishStyle: 'home', minimapColor: '#60a5fa' });
      addTacticalBuilding(p.x - 10.5, y, p.z + 10.5, 9.8, 8.4, 3.5, matHouse, matRoofDark, { rooftopParapet: true, stairSide: 'east', furnishStyle: 'home', minimapColor: '#60a5fa' });
      addStairs(p.x - 1.3, p.z + 10.5, 8.4, 2.5, 'x', p.x + 2.9, p.x - 5.5, y, y + 3.82, matWood);
      addTacticalBuilding(p.x + 12.0, y, p.z + 10.5, 9.2, 8.0, 3.3, matHouseOchre, matShingle, { pitchedRoof: true, furnishStyle: 'home', minimapColor: '#60a5fa' });

      addCar(p.x, p.z - 1.5, 0.8, carMats[3]);
      addStreetLamp(p.x - 2.0, p.z - 4.0); addStreetLamp(p.x + 4.0, p.z + 4.0);
      chestSpawns.push({ x: p.x - 10.5, z: p.z + 10.5, y: y + 3.82, legendary: true }, { x: p.x + 11.5, z: p.z - 8.5, y, legendary: false });
      lootSpawns.push({ x: p.x - 11.5, z: p.z - 9.5, y, tier: 'mid' }, { x: p.x + 12.0, z: p.z + 10.5, y, tier: 'mid' });
    }

    // --------------------------------------------------------
    // 8. CABAÑAS AISLADAS Y CAJAS PERIFÉRICAS
    // --------------------------------------------------------
    const lonelyCabins = [[66, -118], [-98, 48], [108, -162], [-84, -158]];
    for (const [cx, cz] of lonelyCabins) {
      if (isLand(cx, cz, 0.88) && !isInLake(cx, cz, 1.25) && !nearPoi(cx, cz, 10)) {
        const cy = heightAt(cx, cz);
        addRuralCabin(cx, cy, cz, 7.2, 6.2);
        lootSpawns.push({ x: cx, z: cz, y: cy, tier: 'mid' });
      }
    }

    const fieldLoot = [
      [-64, -182], [68, -180], [-64, 182], [68, 180],
      [-182, -74], [182, -66], [-182, 64], [182, 72],
      [114, 16], [-118, -28], [52, 134], [-52, -118]
    ];
    fieldLoot.forEach(([fx, fz]) => {
      let x = fx, z = fz;
      for (let k = 0; k < 6 && (!isLand(x, z, 0.85) || nearPoi(x, z, 3) || isInLake(x, z, 1.2)); k++) { x *= 0.88; z *= 0.88; }
      if (!isInLake(x, z, 1.15)) addLootCrate(x, z, 'low');
    });

    // Fusión estática por material (todo el mapa + ciudad + muebles 3D -> ~40 draw calls!)
    batchBuckets.forEach((geoms, mat) => {
      const merged = mergeGeomsSimple(geoms);
      geoms.forEach((g) => { if (g !== merged) g.dispose(); });
      if (merged) addMesh(new THREE.Mesh(merged, mat));
    });
    batchBuckets.clear();

    // --------------------------------------------------------
    // 9. NATURALEZA INSTANCIADA (ÁRBOLES, ARBUSTOS, PASTO, JUNCOS, ROCAS)
    // --------------------------------------------------------
    const forestAt = (x, z) => fbm(x / 66 + 9, z / 66 - 4, 777, 3);
    const nearRuralZone = (x, z) => z < -98 || Math.hypot(x - POIS[1].x, z - POIS[1].z) < 74;
    const randLand = (margin) => [(rng() * 2 - 1) * (BORDER_R - margin), (rng() * 2 - 1) * (BORDER_R - margin)];

    function goodSpot(x, z, poiMargin, pathMargin, minH = 0.72) {
      if (!isLand(x, z, 0.90) || isInLake(x, z, 1.16) || heightAt(x, z) < minH) return false;
      if (nearPoi(x, z, poiMargin) || pathDist(x, z) < pathMargin) return false;
      for (let i = 0; i < lonelyCabins.length; i++) if (Math.hypot(x - lonelyCabins[i][0], z - lonelyCabins[i][1]) < 9.5) return false;
      return true;
    }

    const SP = 7, spGrid = new Map();
    const spKey = (x, z) => Math.floor(x / SP) + ',' + Math.floor(z / SP);
    function spaceFree(x, z, minD) {
      const cx = Math.floor(x / SP), cz = Math.floor(z / SP);
      for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) {
        const arr = spGrid.get((cx + i) + ',' + (cz + j));
        if (arr) for (const p of arr) if (Math.hypot(p.x - x, p.z - z) < Math.max(minD, p.minD)) return false;
      }
      return true;
    }
    function spaceAdd(x, z, minD) {
      const k = spKey(x, z);
      if (!spGrid.has(k)) spGrid.set(k, []);
      spGrid.get(k).push({ x, z, minD });
    }
    function finishInstanced(mesh) {
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
      addMesh(mesh);
      return mesh;
    }
    function setInst(mesh, idx, x, y, z, ry, sx, sy, sz, hex, mul = 1) {
      dummy.position.set(x, y, z); dummy.rotation.set(0, ry, 0);
      dummy.scale.set(sx, sy === undefined ? sx : sy, sz === undefined ? sx : sz);
      dummy.updateMatrix(); mesh.setMatrixAt(idx, dummy.matrix);
      if (hex !== undefined) mesh.setColorAt(idx, col.setHex(hex).multiplyScalar(mul));
    }

    const leafMat = new THREE.MeshLambertMaterial({ color: 0xffffff, map: T.leafCluster });
    const barkMat = new THREE.MeshLambertMaterial({ color: 0xffffff, map: T.barkDetail });
    const plantMat = new THREE.MeshLambertMaterial({ color: 0xffffff, side: THREE.DoubleSide });

    const pines = [], rounds = [], birches = [];
    const TREE_TARGET = IS_MOBILE ? 210 : 390;
    for (let a = 0; a < 12000 && (pines.length + rounds.length + birches.length) < TREE_TARGET; a++) {
      const [x, z] = randLand(10);
      if (!goodSpot(x, z, 5, 1.6)) continue;
      const forest = forestAt(x, z), rural = nearRuralZone(x, z);
      const keep = rural ? 0.90 : forest > 0.54 ? 0.80 : forest > 0.45 ? 0.36 : 0.12;
      if (rng() > keep) continue;
      const young = rng() < 0.16, minD = young ? 3.8 : 5.5;
      if (!spaceFree(x, z, minD)) continue;
      spaceAdd(x, z, minD);
      const t = { x, z, y: heightAt(x, z) - 0.14, r: rng() * Math.PI * 2, s: young ? 0.58 + rng() * 0.18 : 0.90 + rng() * 0.34 };
      const roll = rng();
      if (rural || forest > 0.6) (roll < 0.62 ? pines : roll < 0.85 ? rounds : birches).push(t);
      else (roll < 0.28 ? pines : roll < 0.70 ? rounds : birches).push(t);
    }

    const trunkGeo = new THREE.CylinderGeometry(0.18, 0.34, 3.2, 6); trunkGeo.translate(0, 1.6, 0);
    const pineBotGeo = new THREE.ConeGeometry(1.95, 3.1, 8); pineBotGeo.translate(0, 3.8, 0);
    const pineMidGeo = new THREE.ConeGeometry(1.45, 2.8, 8); pineMidGeo.translate(0, 5.4, 0);
    const pineTopGeo = new THREE.ConeGeometry(0.95, 2.2, 8); pineTopGeo.translate(0, 6.8, 0);
    const roundLowGeo = new THREE.IcosahedronGeometry(2.05, 1); roundLowGeo.scale(1.05, 0.78, 1.05); roundLowGeo.translate(0, 4.1, 0);
    const roundTopGeo = new THREE.IcosahedronGeometry(1.45, 1); roundTopGeo.scale(1.0, 0.82, 1.0); roundTopGeo.translate(0.45, 5.2, 0.25);
    const birchTrunkGeo = new THREE.CylinderGeometry(0.11, 0.17, 4.5, 5); birchTrunkGeo.translate(0, 2.25, 0);
    const birchCrownGeo = new THREE.IcosahedronGeometry(1.25, 1); birchCrownGeo.scale(0.92, 1.25, 0.92); birchCrownGeo.translate(0, 4.8, 0);

    const pineCols = [0x2b5d36, 0x33693d, 0x265231, 0x397042];
    const roundCols = [0x4c8536, 0x58913d, 0x427830, 0x679942];
    const birchCols = [0x7ea346, 0x8cb04d, 0x6f9640];
    const trunkCols = [0x6b4a30, 0x5c3f2a, 0x76533b];

    const thick = pines.concat(rounds);
    const trunks = new THREE.InstancedMesh(trunkGeo, barkMat, Math.max(1, thick.length));
    thick.forEach((t, i) => setInst(trunks, i, t.x, t.y, t.z, t.r, t.s, t.s, t.s, trunkCols[i % 3]));
    const pineBot = new THREE.InstancedMesh(pineBotGeo, leafMat, Math.max(1, pines.length));
    const pineMid = new THREE.InstancedMesh(pineMidGeo, leafMat, Math.max(1, pines.length));
    const pineTop = new THREE.InstancedMesh(pineTopGeo, leafMat, Math.max(1, pines.length));
    pines.forEach((t, i) => {
      const c = pineCols[i % pineCols.length];
      setInst(pineBot, i, t.x, t.y, t.z, t.r, t.s, t.s, t.s, c, 0.92);
      setInst(pineMid, i, t.x, t.y, t.z, t.r + 0.5, t.s, t.s, t.s, c, 1.04);
      setInst(pineTop, i, t.x, t.y, t.z, t.r + 1.0, t.s, t.s, t.s, c, 1.15);
    });
    const roundLow = new THREE.InstancedMesh(roundLowGeo, leafMat, Math.max(1, rounds.length));
    const roundTop = new THREE.InstancedMesh(roundTopGeo, leafMat, Math.max(1, rounds.length));
    rounds.forEach((t, i) => {
      const c = (i % 14 === 5) ? 0xb58e36 : roundCols[i % roundCols.length];
      setInst(roundLow, i, t.x, t.y, t.z, t.r, t.s, t.s, t.s, c, 0.94);
      setInst(roundTop, i, t.x, t.y, t.z, t.r, t.s, t.s, t.s, c, 1.10);
    });
    const birchTrunks = new THREE.InstancedMesh(birchTrunkGeo, barkMat, Math.max(1, birches.length));
    const birchCrowns = new THREE.InstancedMesh(birchCrownGeo, leafMat, Math.max(1, birches.length));
    birches.forEach((t, i) => {
      setInst(birchTrunks, i, t.x, t.y, t.z, t.r, t.s, t.s, t.s, 0xd9d3c5);
      setInst(birchCrowns, i, t.x, t.y, t.z, t.r, t.s, t.s, t.s, birchCols[i % birchCols.length]);
    });
    [trunks, pineBot, pineMid, pineTop, roundLow, roundTop, birchTrunks, birchCrowns].forEach(finishInstanced);
    pines.concat(rounds, birches).forEach((t) => {
      const r = (birches.includes(t) ? 0.22 : 0.36) * t.s;
      mapColliders.push(new THREE.Box3(new THREE.Vector3(t.x - r, t.y - 0.2, t.z - r), new THREE.Vector3(t.x + r, t.y + 3.2 * t.s, t.z + r)));
    });

    // ARBUSTOS FRONDOSOS 3D (múltiples copas orgánicas + flores silvestres, estilo Free Fire / Fortnite!)
    const bushes = [];
    const BUSH_TARGET = IS_MOBILE ? 310 : 650;
    // Sembrar arbustos cerca de bordes de carreteras, praderas, bosques y orillas de parques/casas
    for (let a = 0; a < 11000 && bushes.length < BUSH_TARGET; a++) {
      const [x, z] = randLand(10);
      if (!isLand(x, z, 0.90) || isInLake(x, z, 1.12) || heightAt(x, z) < 0.72) continue;
      if (pathDist(x, z) < 1.35) continue;
      const p = nearPoi(x, z, 0);
      // Permitir arbustos en el Parque Central SE de la ciudad y en bordes exteriores de los POIs, pero nunca en medio de la calle/casas
      const inCityPark = (x > 36 && x < 70 && z > 36 && z < 70 && Math.hypot(x - 47.5, z - 48) > 6.5);
      if (p && !inCityPark) continue;
      if (!spaceFree(x, z, 2.2)) continue;
      if (mapColliders.some((b) => x > b.min.x - 1.1 && x < b.max.x + 1.1 && z > b.min.z - 1.1 && z < b.max.z + 1.1 && b.max.y > heightAt(x, z) + 0.3)) continue;
      bushes.push({ x, z, y: heightAt(x, z), s: 0.85 + rng() * 0.78 });
    }
    // Geometría compuesta de arbusto real (5 lóbulos frondosos irregulares fusionados en 1 sola geometría!)
    const bushLobes = [];
    const lobeSpecs = [
      [0.00, 0.56, 0.00, 0.88, 0.72, 0.88],
      [-0.58, 0.42, 0.32, 0.68, 0.58, 0.68],
      [0.58, 0.44, 0.25, 0.66, 0.56, 0.66],
      [-0.22, 0.40, -0.56, 0.65, 0.55, 0.65],
      [0.34, 0.46, -0.44, 0.62, 0.60, 0.62]
    ];
    for (const [lx, ly, lz, sx, sy, sz] of lobeSpecs) {
      const lg = new THREE.IcosahedronGeometry(1.0, 1);
      lg.scale(sx, sy, sz);
      lg.translate(lx, ly, lz);
      bushLobes.push(lg);
    }
    const bushGeo = mergeGeomsSimple(bushLobes);
    bushLobes.forEach((g) => g.dispose());
    const bushMesh = new THREE.InstancedMesh(bushGeo, leafMat, Math.max(1, bushes.length));
    const bushCols = [0x3d732e, 0x4c8535, 0x356629, 0x5c913d, 0x447a32];
    bushes.forEach((b, i) => setInst(bushMesh, i, b.x, b.y - 0.06, b.z, rng() * 6.28, b.s, b.s * (0.88 + rng() * 0.30), b.s, bushCols[i % bushCols.length]));
    finishInstanced(bushMesh);

    // Toques de brotes/flores en 1 de cada 3 arbustos para contraste natural
    const flowerBushes = bushes.filter((_, idx) => idx % 3 === 0);
    const bloomGeo = new THREE.DodecahedronGeometry(0.16, 0);
    bloomGeo.translate(0.32, 0.92, 0.18);
    const bloomMesh = new THREE.InstancedMesh(bloomGeo, plantMat, Math.max(1, flowerBushes.length));
    const bloomCols = [0xfde047, 0xfb7185, 0xfef9c3, 0x86efac];
    flowerBushes.forEach((b, i) => setInst(bloomMesh, i, b.x, b.y, b.z, rng() * 6.28, b.s, b.s, b.s, bloomCols[i % bloomCols.length]));
    finishInstanced(bloomMesh);

    const reedGeo = new THREE.BufferGeometry();
    {
      const v = [];
      for (let k = 0; k < 4; k++) {
        const a = (k / 4) * Math.PI * 2, ox = Math.cos(a) * 0.12, oz = Math.sin(a) * 0.12;
        v.push(ox - 0.04, 0, oz, ox + 0.04, 0, oz, ox * 2.2, 1.15 + k * 0.14, oz * 2.2);
      }
      reedGeo.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); reedGeo.computeVertexNormals();
    }
    const reeds = [];
    for (const L of LAKES) {
      const count = IS_MOBILE ? 45 : 85;
      for (let k = 0; k < count; k++) {
        const ang = (k / count) * Math.PI * 2 + rng() * 0.2, rad = 0.94 + rng() * 0.22;
        const rx = L.x + Math.cos(ang) * L.rx * rad, rz = L.z + Math.sin(ang) * L.rz * rad;
        reeds.push({ x: rx, z: rz, y: heightAt(rx, rz) });
      }
    }
    const reedMesh = new THREE.InstancedMesh(reedGeo, plantMat, Math.max(1, reeds.length));
    reeds.forEach((r, i) => { const sc = 0.75 + rng() * 0.55; setInst(reedMesh, i, r.x, r.y - 0.05, r.z, rng() * 6.28, sc, sc, sc, i % 2 ? 0x6d8c40 : 0x5c7d36); });
    finishInstanced(reedMesh);

    const tuftGeo = new THREE.BufferGeometry();
    {
      const v = [];
      for (let k = 0; k < 3; k++) {
        const a = (k / 3) * Math.PI, dx = Math.cos(a) * 0.2, dz = Math.sin(a) * 0.2, lean = (k - 1) * 0.12;
        v.push(-dx, 0, -dz, dx, 0, dz, lean, 0.42 + k * 0.06, lean * 0.5);
      }
      tuftGeo.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); tuftGeo.computeVertexNormals();
    }
    const GRASS = IS_MOBILE ? 2000 : 5000;
    const grassPts = [];
    for (let a = 0; a < GRASS * 3 && grassPts.length < GRASS; a++) {
      const [x, z] = randLand(8);
      if (!isLand(x, z, 0.90) || isInLake(x, z, 1.15) || heightAt(x, z) < 0.82 || pathDist(x, z) < 1.15 || nearPoi(x, z, 1)) continue;
      grassPts.push({ x, z, dry: fbm(x / 42 - 6, z / 42 + 8, 909, 3) > 0.6 });
    }
    const grass = new THREE.InstancedMesh(tuftGeo, plantMat, Math.max(1, grassPts.length));
    const cG1 = new THREE.Color(0x528236), cG2 = new THREE.Color(0x6e9544), cGD = new THREE.Color(0x9e9d59);
    grassPts.forEach((g, i) => {
      const sc = 0.72 + rng() * 0.62;
      dummy.position.set(g.x, heightAt(g.x, g.z) - 0.05, g.z); dummy.rotation.set(0, rng() * 6.28, 0); dummy.scale.setScalar(sc); dummy.updateMatrix();
      grass.setMatrixAt(i, dummy.matrix);
      col.copy(cG1).lerp(cG2, rng()); if (g.dry) col.lerp(cGD, 0.5 + rng() * 0.3);
      grass.setColorAt(i, col);
    });
    finishInstanced(grass);

    const rocks = [];
    for (let a = 0; a < 4200 && rocks.length < 95; a++) {
      const [x, z] = randLand(12);
      if (!isLand(x, z, 0.92) || isInLake(x, z, 1.05) || nearPoi(x, z, 5) || pathDist(x, z) < 1.5 || !spaceFree(x, z, 3.2)) continue;
      const big = rng() < 0.34;
      spaceAdd(x, z, 3.2);
      rocks.push({ x, z, y: heightAt(x, z), sx: (big ? 2.2 : 1.1) + rng() * 1.2, sy: (big ? 1.5 : 0.75) + rng() * 0.8, sz: (big ? 2.1 : 1.1) + rng() * 1.2 });
    }
    const rockGeo = new THREE.DodecahedronGeometry(1.0, 0);
    const rockMesh = new THREE.InstancedMesh(rockGeo, matStone, Math.max(1, rocks.length));
    rocks.forEach((r, i) => {
      dummy.position.set(r.x, r.y + r.sy * 0.32, r.z); dummy.rotation.set(rng() * 0.5, rng() * 6.28, rng() * 0.5);
      dummy.scale.set(r.sx, r.sy, r.sz); dummy.updateMatrix();
      rockMesh.setMatrixAt(i, dummy.matrix);
      rockMesh.setColorAt(i, col.setHex(i % 3 ? 0x868a84 : 0x767b75).multiplyScalar(0.86 + rng() * 0.28));
      mapColliders.push(new THREE.Box3(
        new THREE.Vector3(r.x - r.sx * 0.74, r.y - 0.3, r.z - r.sz * 0.74),
        new THREE.Vector3(r.x + r.sx * 0.74, r.y + r.sy * 1.15, r.z + r.sz * 0.74)
      ));
      if (r.sx > 2.0) minimapBuildings.push({ x: r.x, z: r.z, w: r.sx * 1.5, d: r.sz * 1.5, color: '#6b7280' });
    });
    finishInstanced(rockMesh);

    // --------------------------------------------------------
    // 10. MALLA DE NAVEGACIÓN 2D + PATHFINDER A* PARA BOTS (¡NO CHOCAN NI DAN VUELTAS!)
    // --------------------------------------------------------
    const NAV_CELL = 2.0;
    const NAV_N = Math.ceil(ISLAND_SIZE / NAV_CELL); // 240 × 240
    const navGrid = new Uint8Array(NAV_N * NAV_N);   // 0 = caminable, 1 = pared/obstáculo/agua

    const toNavC = (v) => clamp(Math.floor((v + HALF) / NAV_CELL), 0, NAV_N - 1);
    const fromNavC = (c) => -HALF + (c + 0.5) * NAV_CELL;

    // 1) Marcar agua oceánica y lagos como bloqueados
    for (let iz = 0; iz < NAV_N; iz++) {
      const wz = fromNavC(iz);
      for (let ix = 0; ix < NAV_N; ix++) {
        const wx = fromNavC(ix);
        if (!isLand(wx, wz, 0.96) || isInLake(wx, wz, 0.94)) {
          navGrid[iz * NAV_N + ix] = 1;
        }
      }
    }

    // 2) Marcar paredes, edificios, rocas y contenedores sólidos en el navGrid
    const NAV_PAD = 0.48;
    for (let i = 0; i < mapColliders.length; i++) {
      const b = mapColliders[i];
      const cx = (b.min.x + b.max.x) * 0.5;
      const cz = (b.min.z + b.max.z) * 0.5;
      const gy = heightAt(cx, cz);
      // Ignorar pisos planos (bajos) y techos/dinteles altos (> 2.05m sobre el suelo)
      if (b.max.y <= gy + 0.48 || b.min.y >= gy + 2.02) continue;
      // Ignorar muebles pequeños muy bajos (< 0.55m) para no bloquear pasillos interiores
      if (b.max.y - b.min.y < 0.55) continue;

      const x0 = toNavC(b.min.x - NAV_PAD), x1 = toNavC(b.max.x + NAV_PAD);
      const z0 = toNavC(b.min.z - NAV_PAD), z1 = toNavC(b.max.z + NAV_PAD);
      for (let iz = z0; iz <= z1; iz++) {
        for (let ix = x0; ix <= x1; ix++) {
          navGrid[iz * NAV_N + ix] = 1;
        }
      }
    }

    // 3) Tallar explícitamente puertas, hangares y puentes de lagos como caminables (0)
    for (let i = 0; i < navCarveRects.length; i++) {
      const r = navCarveRects[i];
      const x0 = toNavC(r.minX), x1 = toNavC(r.maxX);
      const z0 = toNavC(r.minZ), z1 = toNavC(r.maxZ);
      for (let iz = z0; iz <= z1; iz++) {
        for (let ix = x0; ix <= x1; ix++) {
          navGrid[iz * NAV_N + ix] = 0;
        }
      }
    }

    function isWalkable(x, z) {
      const ix = toNavC(x), iz = toNavC(z);
      return navGrid[iz * NAV_N + ix] === 0;
    }

    function isLineWalkable(x1, z1, x2, z2) {
      const dx = x2 - x1, dz = z2 - z1;
      const dist = Math.hypot(dx, dz);
      if (dist < 1.5) return true;
      const steps = Math.min(60, Math.ceil(dist / 1.3));
      for (let k = 1; k < steps; k++) {
        const t = k / steps;
        if (!isWalkable(x1 + dx * t, z1 + dz * t)) return false;
      }
      return true;
    }

    function findNearestWalkableCell(cx, cz) {
      if (navGrid[cz * NAV_N + cx] === 0) return [cx, cz];
      for (let rad = 1; rad <= 5; rad++) {
        for (let dz = -rad; dz <= rad; dz++) {
          for (let dx = -rad; dx <= rad; dx++) {
            if (Math.abs(dx) !== rad && Math.abs(dz) !== rad) continue;
            const nx = clamp(cx + dx, 0, NAV_N - 1), nz = clamp(cz + dz, 0, NAV_N - 1);
            if (navGrid[nz * NAV_N + nx] === 0) return [nx, nz];
          }
        }
      }
      return [cx, cz];
    }

    // A* acotado ultra-rápido con arreglos reutilizados (0 GC por búsqueda!)
    const _aStarG = new Float32Array(NAV_N * NAV_N);
    const _aStarParent = new Int32Array(NAV_N * NAV_N);
    const _aStarStamp = new Uint32Array(NAV_N * NAV_N);
    let _aStarRunId = 1;
    const _DIRS = [
      [1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1],
      [1, 1, 1.414], [-1, 1, 1.414], [1, -1, 1.414], [-1, -1, 1.414]
    ];

    function findPath(sx, sz, tx, tz, maxPops = 420) {
      if (isLineWalkable(sx, sz, tx, tz)) return [{ x: tx, z: tz }];

      const [scx, scz] = findNearestWalkableCell(toNavC(sx), toNavC(sz));
      const [tcx, tcz] = findNearestWalkableCell(toNavC(tx), toNavC(tz));
      const startIdx = scz * NAV_N + scx;
      const goalIdx = tcz * NAV_N + tcx;
      if (startIdx === goalIdx) return [{ x: tx, z: tz }];

      _aStarRunId++;
      if (_aStarRunId > 0x7ffffff0) { _aStarStamp.fill(0); _aStarRunId = 1; }
      const runId = _aStarRunId;

      // Min-heap simple en arrays paralelos
      const heapIdx = [startIdx];
      const heapF = [Math.hypot(tcx - scx, tcz - scz)];
      _aStarStamp[startIdx] = runId;
      _aStarG[startIdx] = 0;
      _aStarParent[startIdx] = -1;

      let bestNode = startIdx;
      let bestH = heapF[0];
      let pops = 0;

      while (heapIdx.length > 0 && pops < maxPops) {
        pops++;
        // Pop mínimo
        const cur = heapIdx[0];
        const lastI = heapIdx.pop(), lastF = heapF.pop();
        if (heapIdx.length > 0) {
          heapIdx[0] = lastI; heapF[0] = lastF;
          let p = 0;
          const n = heapIdx.length;
          while (true) {
            const l = p * 2 + 1, r = l + 1;
            let sm = p;
            if (l < n && heapF[l] < heapF[sm]) sm = l;
            if (r < n && heapF[r] < heapF[sm]) sm = r;
            if (sm === p) break;
            const ti = heapIdx[p]; heapIdx[p] = heapIdx[sm]; heapIdx[sm] = ti;
            const tf = heapF[p]; heapF[p] = heapF[sm]; heapF[sm] = tf;
            p = sm;
          }
        }

        if (cur === goalIdx) { bestNode = cur; break; }

        const cx = cur % NAV_N;
        const cz = (cur - cx) / NAV_N;
        const curG = _aStarG[cur];

        for (let d = 0; d < 8; d++) {
          const dx = _DIRS[d][0], dz = _DIRS[d][1];
          const nx = cx + dx, nz = cz + dz;
          if (nx < 0 || nx >= NAV_N || nz < 0 || nz >= NAV_N) continue;
          const nIdx = nz * NAV_N + nx;
          if (navGrid[nIdx] !== 0) continue;
          // Evitar cortar esquinas diagonales pegadas a paredes
          if (dx !== 0 && dz !== 0) {
            if (navGrid[cz * NAV_N + nx] !== 0 || navGrid[nz * NAV_N + cx] !== 0) continue;
          }
          const ng = curG + _DIRS[d][2];
          if (_aStarStamp[nIdx] !== runId || ng < _aStarG[nIdx]) {
            _aStarStamp[nIdx] = runId;
            _aStarG[nIdx] = ng;
            _aStarParent[nIdx] = cur;
            const h = Math.hypot(tcx - nx, tcz - nz);
            if (h < bestH) { bestH = h; bestNode = nIdx; }
            const nf = ng + h * 1.15;
            // Push heap
            let posH = heapIdx.length;
            heapIdx.push(nIdx); heapF.push(nf);
            while (posH > 0) {
              const par = (posH - 1) >> 1;
              if (heapF[par] <= heapF[posH]) break;
              const ti = heapIdx[par]; heapIdx[par] = heapIdx[posH]; heapIdx[posH] = ti;
              const tf = heapF[par]; heapF[par] = heapF[posH]; heapF[posH] = tf;
              posH = par;
            }
          }
        }
      }

      // Reconstruir y simplificar waypoints en línea recta
      const raw = [];
      let n = bestNode;
      let guard = 0;
      while (n !== -1 && n !== startIdx && guard < 180) {
        const rx = n % NAV_N, rz = (n - rx) / NAV_N;
        raw.push({ x: fromNavC(rx), z: fromNavC(rz) });
        n = _aStarParent[n];
        guard++;
      }
      raw.reverse();
      if (bestNode === goalIdx && raw.length > 0) raw[raw.length - 1] = { x: tx, z: tz };
      if (raw.length <= 2) return raw.length ? raw : [{ x: tx, z: tz }];

      // Simplificación por línea de visión caminable (waypoints limpios en esquinas y puertas!)
      const simp = [];
      let anchorX = sx, anchorZ = sz;
      let idx = 0;
      while (idx < raw.length) {
        let furthest = idx;
        for (let j = Math.min(raw.length - 1, idx + 12); j > idx; j--) {
          if (isLineWalkable(anchorX, anchorZ, raw[j].x, raw[j].z)) {
            furthest = j;
            break;
          }
        }
        simp.push(raw[furthest]);
        anchorX = raw[furthest].x;
        anchorZ = raw[furthest].z;
        idx = furthest + 1;
      }
      return simp;
    }

    // --------------------------------------------------------
    // 11. 64 SPAWNS DE JUGADOR Y BOTS (INCLUYENDO GRAN CIUDAD CRONAL)
    // --------------------------------------------------------
    const botSpawns = [];
    const srng = mulberry32(4242);

    function tryAddSpawn(x, z, minDist) {
      if (!isLand(x, z, 0.86) || isInLake(x, z, 1.20) || !isWalkable(x, z)) return false;
      if (botSpawns.some((b) => Math.hypot(b.x - x, b.z - z) < minDist)) return false;
      const y = heightAt(x, z);
      if (mapColliders.some((b) => x > b.min.x - 0.9 && x < b.max.x + 0.9 && z > b.min.z - 0.9 && z < b.max.z + 0.9 && b.max.y > y + 0.2 && b.min.y < y + 2.4)) return false;
      botSpawns.push({ x, z, y, rotY: Math.atan2(-x, -z) });
      return true;
    }

    // Spawns prioritarios en las avenidas de la Gran Ciudad Cronal (para acción inmediata!)
    const cityStreetSpawns = [
      [-28, 12], [28, -12], [12, 28], [-12, -28],
      [-28, -48], [28, 48], [-48, 28], [48, -28],
      [0, 18], [0, -18], [52, 42], [-52, -32]
    ];
    for (const [cx, cz] of cityStreetSpawns) tryAddSpawn(cx, cz, 16);

    for (const poi of POIS) {
      if (poi.id === 'claro') continue;
      let added = 0;
      for (let t = 0; t < 80 && added < 4; t++) {
        const ang = srng() * Math.PI * 2, rad = 8 + srng() * (poi.radius + 10);
        if (tryAddSpawn(poi.x + Math.cos(ang) * rad, poi.z + Math.sin(ang) * rad, 18)) added++;
      }
    }

    for (let a = 0; a < 10000 && botSpawns.length < 64; a++) {
      const ang = srng() * Math.PI * 2, rad = 32 + Math.sqrt(srng()) * 165;
      tryAddSpawn(Math.cos(ang) * rad, Math.sin(ang) * rad, 22);
    }

    return {
      phase: 4,
      islandSize: ISLAND_SIZE,
      borderRadius: BORDER_R,
      waterY: WATER_Y,
      bounds: { minX: -BORDER_R, maxX: BORDER_R, minZ: -BORDER_R, maxZ: BORDER_R },
      pois: POIS,
      lakes: LAKES,
      doors: doors3D,
      minimapBuildings,
      lootSpawns,
      chestSpawns,
      botSpawns,
      heightAt,
      isLand,
      isWalkable,
      isLineWalkable,
      findPath,
      update(dt, playerPos, botsArr) {
        for (let i = 0; i < animatedProps.length; i++) {
          const p = animatedProps[i];
          if (p.mesh) {
            p.mesh.rotation.x += (p.rx || 0) * dt;
            p.mesh.rotation.y += (p.ry || 0) * dt;
          } else if (p.water) {
            p.t += dt;
            p.water.position.y = (p.baseY !== undefined ? p.baseY : WATER_Y) + Math.sin(p.t * 0.85) * 0.04;
            if (p.tex) {
              p.tex.offset.x = (p.t * 0.020) % 1;
              p.tex.offset.y = (p.t * 0.013) % 1;
            }
          } else if (p.border) {
            p.t += dt;
            p.border.material.opacity = 0.11 + Math.sin(p.t * 1.6) * 0.04;
          }
        }

        // Animación y culling por distancia de las PUERTAS 3D interactivas!
        for (let i = 0; i < doors3D.length; i++) {
          const d = doors3D[i];
          let near = false;
          if (playerPos) {
            const pdx = playerPos.x - d.x, pdz = playerPos.z - d.z;
            const pdSq = pdx * pdx + pdz * pdz;
            d.group.visible = (pdSq <= 9025); // 95 m culling -> pocos draw calls!
            if (pdSq < 8.4 && Math.abs(playerPos.y - d.y) < 3.0) near = true;
          }
          if (!near && d.group.visible && botsArr) {
            for (let b = 0; b < botsArr.length; b++) {
              const bot = botsArr[b];
              if (!bot || bot.isDying) continue;
              const bdx = bot.position.x - d.x, bdz = bot.position.z - d.z;
              if (bdx * bdx + bdz * bdz < 7.8 && Math.abs(bot.position.y - d.y) < 2.5) { near = true; break; }
            }
          }
          if (near) {
            d.targetAngle = 1.48; // ~85 grados abierta
            d.openHold = 2.4;
          } else if (d.openHold > 0) {
            d.openHold -= dt;
          } else {
            d.targetAngle = 0;
          }
          const diff = d.targetAngle - d.openAngle;
          if (Math.abs(diff) > 0.004) {
            d.openAngle += diff * Math.min(1, dt * 7.5);
            d.leftPivot.rotation.y = d.swingDir * d.openAngle;
            d.rightPivot.rotation.y = -d.swingDir * d.openAngle;
          }
        }
      }
    };
  }

  window.ChronoBattleRoyaleMap = {
    ISLAND_SIZE,
    POIS,
    LAKES,
    heightAt,
    build: buildBattleRoyaleMap
  };
})();
