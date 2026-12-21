/**
 * CHRONO-BULLET — MAPA BATTLE ROYALE · NIVEL BLOOD STRIKE / FREE FIRE
 *
 * Isla táctica de mundo abierto (260 m × 260 m) con estética militar-moderna
 * limpia, carreteras asfaltadas, cielo degradado con sol y nubes, agua turquesa,
 * 5 POIs transitables con edificios de 2 pisos, escaleras reales, contenedores
 * corrugados, vehículos tácticos, grúa portuaria, radar giratorio y naturaleza
 * instanciada — todo con batching estático para 60 FPS en PC y celular.
 *
 * Contrato 100 % compatible con game.js:
 *   window.ChronoBattleRoyaleMap = { ISLAND_SIZE, POIS, heightAt, build }
 *   build(ctx) -> { phase, islandSize, borderRadius, waterY, bounds, pois,
 *                   minimapBuildings, lootSpawns, chestSpawns, botSpawns,
 *                   heightAt, isLand, update }
 */
(function () {
  'use strict';

  const ISLAND_SIZE = 260;
  const HALF = ISLAND_SIZE / 2;     // 130 m
  const COAST_R = 110;              // radio medio de la costa
  const BORDER_R = 124;             // borde de energía (límite jugable)
  const WATER_Y = -0.25;            // nivel del mar
  const SEABED_Y = -0.55;           // fondo vadeable cerca de la orilla
  const GRID = 176;                 // resolución del terreno (~1.48 m por celda)
  const IS_MOBILE = /Mobi|Android|iPhone|iPad/i.test((typeof navigator !== 'undefined' && navigator.userAgent) || '');

  // 5 Zonas Tácticas estilo Blood Strike / Free Fire
  const POIS = [
    { id: 'claro',   name: 'BASE CRONAL',          x: 0,   z: 0,   radius: 25, tier: 'high', color: '#38e8ff' },
    { id: 'bosque',  name: 'HANGAR MILITAR',       x: 4,   z: -74, radius: 24, tier: 'high', color: '#4ade80' },
    { id: 'colinas', name: 'COLINA OBSERVATORIO',  x: 72,  z: 6,   radius: 21, tier: 'high', color: '#f6d57a' },
    { id: 'playa',   name: 'PUERTO CONTENEDORES',  x: -82, z: -4,  radius: 23, tier: 'mid',  color: '#38bdf8' },
    { id: 'ruinas',  name: 'COMPLEJO RUINAS',      x: 0,   z: 76,  radius: 24, tier: 'high', color: '#fbbf24' }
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

  // ------------------------------------------------------------
  // 2. RELIEVE HORNEADO + RED DE CARRETERAS ASFALTADAS
  // ------------------------------------------------------------
  function coastRadiusAt(x, z) {
    const a = Math.atan2(z, x);
    return COAST_R + (fbm(Math.cos(a) * 2.2 + 7, Math.sin(a) * 2.2 + 7, 91, 3) - 0.5) * 24;
  }

  function rawHeight(x, z) {
    const d = Math.hypot(x, z);
    const t = d / coastRadiusAt(x, z);
    const hills = fbm(x / 42 + 3.1, z / 42 - 1.7, 1234, 4);
    let h = 0.75 + Math.pow(hills, 1.35) * 3.2;
    h += (fbm(x / 16 + 11, z / 16 - 5, 4321, 3) - 0.5) * 1.45;
    const ridge = 1 - Math.abs(2 * fbm(x / 28 - 7, z / 28 + 3, 2468, 3) - 1);
    h += Math.pow(ridge, 3) * 0.95;
    h += (valueNoise(x / 6.0, z / 6.0, 999) - 0.5) * 0.30;
    // Colina Observatorio más elevada (excelente punto alto para francotiradores)
    h += 2.6 * Math.exp(-((x - 72) * (x - 72) + (z - 6) * (z - 6)) / (2 * 26 * 26));
    const land = smoothstep(1.0, 0.78, t);
    h = lerp(0.14, Math.max(h, 0.55), land);
    if (t > 1.0) h = lerp(0.14, SEABED_Y - 1.2, smoothstep(1.0, 1.12, t));
    return h;
  }

  POIS.forEach((p) => { p.flatY = Math.max(0.45, rawHeight(p.x, p.z)); });

  function shapedHeight(x, z) {
    let h = rawHeight(x, z);
    for (let i = 0; i < POIS.length; i++) {
      const p = POIS[i];
      const d = Math.hypot(x - p.x, z - p.z);
      const w = smoothstep(p.radius + 14, p.radius, d);
      if (w > 0) h = lerp(h, p.flatY, w);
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
    const e = 1.2;
    const dx = heightAt(x + e, z) - heightAt(x - e, z);
    const dz = heightAt(x, z + e) - heightAt(x, z - e);
    return Math.hypot(dx, dz) / (2 * e);
  }

  function isLand(x, z, margin = 0.86) {
    return Math.hypot(x, z) < coastRadiusAt(x, z) * margin;
  }

  // Red de carreteras principales asfaltadas (cruz central + anillo perimetral entre POIs)
  const ROADS = [];
  const DIRT_PATHS = [];
  (function buildRoadNetwork() {
    function addCurve(targetArr, pts, hw) {
      let minX = 1e9, maxX = -1e9, minZ = 1e9, maxZ = -1e9;
      pts.forEach(([x, z]) => {
        if (x < minX) minX = x; if (x > maxX) maxX = x;
        if (z < minZ) minZ = z; if (z > maxZ) maxZ = z;
      });
      targetArr.push({ pts, hw, minX: minX - hw * 2.4, maxX: maxX + hw * 2.4, minZ: minZ - hw * 2.4, maxZ: maxZ + hw * 2.4 });
    }
    // 4 avenidas asfaltadas desde Base Cronal hacia los 4 POIs cardinales
    for (let i = 1; i < POIS.length; i++) {
      const p = POIS[i], len = Math.hypot(p.x, p.z), nx = -p.z / len, nz = p.x / len;
      const pts = [];
      for (let k = 0; k <= 16; k++) {
        const t = k / 16;
        const wob = Math.sin(t * Math.PI * 2 + i * 1.1) * 3.4 * Math.sin(t * Math.PI);
        pts.push([p.x * t + nx * wob, p.z * t + nz * wob]);
      }
      addCurve(ROADS, pts, 3.0);
    }
    // Carretera anillo conectando Norte -> Este -> Sur -> Oeste -> Norte (estilo Free Fire Bermuda!)
    const ringOrder = [POIS[1], POIS[2], POIS[4], POIS[3], POIS[1]];
    for (let r = 0; r < 4; r++) {
      const a = ringOrder[r], b = ringOrder[r + 1];
      const pts = [];
      for (let k = 0; k <= 14; k++) {
        const t = k / 14;
        const mx = lerp(a.x, b.x, t);
        const mz = lerp(a.z, b.z, t);
        // Curva suave hacia afuera para rodear las colinas
        const bulge = Math.sin(t * Math.PI) * 14;
        const dist = Math.hypot(mx, mz) || 1;
        pts.push([mx + (mx / dist) * bulge, mz + (mz / dist) * bulge]);
      }
      addCurve(ROADS, pts, 2.55);
    }
    // Senderos secundarios de tierra
    const rngP = mulberry32(777001);
    for (let n = 0, tries = 0; n < 7 && tries < 150; tries++) {
      let x = (rngP() * 2 - 1) * 82, z = (rngP() * 2 - 1) * 82;
      if (Math.hypot(x, z) > coastRadiusAt(x, z) * 0.74) continue;
      let ang = rngP() * Math.PI * 2;
      const pts = [[x, z]];
      for (let k = 0; k < 10; k++) {
        ang += (rngP() - 0.5) * 0.85;
        x += Math.cos(ang) * 5.2; z += Math.sin(ang) * 5.2;
        if (Math.hypot(x, z) > coastRadiusAt(x, z) * 0.80) break;
        pts.push([x, z]);
      }
      if (pts.length >= 6) { addCurve(DIRT_PATHS, pts, 1.3); n++; }
    }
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

  function roadDist(x, z) {
    return distToCurveSet(ROADS, x, z);
  }

  function pathDist(x, z) {
    const rd = distToCurveSet(ROADS, x, z).dist;
    const dd = distToCurveSet(DIRT_PATHS, x, z).dist;
    return Math.min(rd, dd);
  }

  function nearPoi(x, z, extra = 0) {
    for (let i = 0; i < POIS.length; i++) {
      const p = POIS[i];
      if (Math.hypot(x - p.x, z - p.z) < p.radius + extra) return p;
    }
    return null;
  }

  // ------------------------------------------------------------
  // 3. TEXTURAS 2D PROCEDURALES HD (BLOOD STRIKE / FREE FIRE)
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

    // 3.1 Detalle fino de terreno (se multiplica sobre los vertexColors del suelo)
    const terrC = makeCanvas(256, 256);
    {
      const ctx = terrC.getContext('2d');
      ctx.fillStyle = '#e8e8e8';
      ctx.fillRect(0, 0, 256, 256);
      const r = mulberry32(9001);
      for (let i = 0; i < 1600; i++) {
        const x = r() * 256, y = r() * 256;
        const s = 1 + r() * 3.5;
        ctx.fillStyle = r() > 0.5 ? 'rgba(255,255,255,0.12)' : 'rgba(0,0,0,0.11)';
        ctx.fillRect(x, y, s, s);
      }
      // Briznas sutiles
      ctx.strokeStyle = 'rgba(0,0,0,0.06)';
      ctx.lineWidth = 1;
      for (let i = 0; i < 240; i++) {
        const x = r() * 256, y = r() * 256;
        ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + (r() - 0.5) * 6, y - 5 - r() * 6); ctx.stroke();
      }
    }

    // 3.2 Concreto militar táctico (búnkeres, torre central, parapetos)
    const concC = makeCanvas(256, 256);
    {
      const ctx = concC.getContext('2d');
      const g = ctx.createLinearGradient(0, 0, 0, 256);
      g.addColorStop(0, '#9aa3ab');
      g.addColorStop(0.75, '#869099');
      g.addColorStop(1, '#5c656e');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, 256, 256);
      // Juntas de placas de encofrado
      ctx.strokeStyle = 'rgba(28,36,44,0.45)';
      ctx.lineWidth = 3;
      for (let y = 0; y < 256; y += 64) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(256, y); ctx.stroke(); }
      for (let x = 0; x < 256; x += 128) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, 256); ctx.stroke(); }
      // Franja táctica oscura + línea amarilla-naranja estilo Blood Strike
      ctx.fillStyle = '#2c3540';
      ctx.fillRect(0, 186, 256, 24);
      ctx.fillStyle = '#e5a928';
      ctx.fillRect(0, 182, 256, 4);
      // Remaches / huecos de encofrado
      ctx.fillStyle = 'rgba(30,38,48,0.5)';
      for (let y = 32; y < 256; y += 64) for (let x = 24; x < 256; x += 64) {
        ctx.beginPath(); ctx.arc(x, y, 2.5, 0, Math.PI * 2); ctx.fill();
      }
      // Suciedad / desgaste sutil
      const r = mulberry32(411);
      for (let i = 0; i < 400; i++) {
        ctx.fillStyle = r() > 0.5 ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.07)';
        ctx.fillRect(r() * 256, r() * 256, 3 + r() * 6, 2 + r() * 4);
      }
    }

    // 3.3 Fachada de casa táctica (estilo Bermuda / Pochinok: estuco crema + zócalo gris + franja color)
    const houseC = makeCanvas(256, 256);
    {
      const ctx = houseC.getContext('2d');
      const g = ctx.createLinearGradient(0, 0, 0, 256);
      g.addColorStop(0, '#e5dcc8');
      g.addColorStop(0.72, '#d5c9b2');
      g.addColorStop(1, '#b5a892');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, 256, 256);
      // Zócalo inferior de concreto gris
      ctx.fillStyle = '#5c6670';
      ctx.fillRect(0, 204, 256, 52);
      ctx.fillStyle = '#3b434d';
      ctx.fillRect(0, 200, 256, 6);
      // Moldura superior + franja azul-acero táctica
      ctx.fillStyle = '#334e68';
      ctx.fillRect(0, 0, 256, 22);
      ctx.fillStyle = '#c99c4a';
      ctx.fillRect(0, 22, 256, 4);
      // Textura de estuco
      const r = mulberry32(512);
      for (let i = 0; i < 500; i++) {
        ctx.fillStyle = r() > 0.5 ? 'rgba(255,255,255,0.08)' : 'rgba(80,65,45,0.07)';
        ctx.fillRect(r() * 256, r() * 200, 3 + r() * 5, 3 + r() * 5);
      }
    }

    // 3.4 Contenedores navieros corrugados (Rojo, Azul, Naranja, Verde militar)
    function makeContainerTex(baseHex, darkHex, code) {
      const c = makeCanvas(256, 128);
      const ctx = c.getContext('2d');
      ctx.fillStyle = baseHex;
      ctx.fillRect(0, 0, 256, 128);
      // Acanalado vertical corrugado
      for (let x = 14; x < 242; x += 12) {
        ctx.fillStyle = 'rgba(0,0,0,0.22)';
        ctx.fillRect(x, 12, 4, 104);
        ctx.fillStyle = 'rgba(255,255,255,0.14)';
        ctx.fillRect(x + 4, 12, 3, 104);
      }
      // Marco estructural superior/inferior y postes esquineros
      ctx.fillStyle = darkHex;
      ctx.fillRect(0, 0, 256, 12);
      ctx.fillRect(0, 116, 256, 12);
      ctx.fillRect(0, 0, 12, 128);
      ctx.fillRect(244, 0, 12, 128);
      // Franja blanca táctica + stencil
      ctx.fillStyle = 'rgba(255,255,255,0.82)';
      ctx.fillRect(24, 24, 62, 6);
      ctx.font = 'bold 20px monospace';
      ctx.fillText(code, 24, 52);
      // Desgaste inferior
      const g = ctx.createLinearGradient(0, 90, 0, 128);
      g.addColorStop(0, 'rgba(0,0,0,0)');
      g.addColorStop(1, 'rgba(15,18,22,0.38)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 90, 256, 38);
      return makeTex(c, 1, 1);
    }

    // 3.5 Acero corrugado para Hangar Militar y techos industriales
    const hangarC = makeCanvas(256, 256);
    {
      const ctx = hangarC.getContext('2d');
      ctx.fillStyle = '#475666';
      ctx.fillRect(0, 0, 256, 256);
      for (let x = 0; x < 256; x += 16) {
        ctx.fillStyle = 'rgba(0,0,0,0.20)';
        ctx.fillRect(x, 0, 5, 256);
        ctx.fillStyle = 'rgba(220,238,255,0.12)';
        ctx.fillRect(x + 5, 0, 4, 256);
      }
      ctx.fillStyle = '#25303d';
      ctx.fillRect(0, 122, 256, 12);
      ctx.fillRect(0, 236, 256, 20);
      ctx.fillStyle = '#38bdf8';
      ctx.fillRect(0, 126, 256, 3);
    }

    // 3.6 Ladrillo / Piedra táctica para Ruinas y muros bajos
    const brickC = makeCanvas(256, 256);
    {
      const ctx = brickC.getContext('2d');
      ctx.fillStyle = '#5c5952';
      ctx.fillRect(0, 0, 256, 256);
      const r = mulberry32(616);
      for (let row = 0; row < 8; row++) {
        const y = row * 32;
        const off = (row % 2) * 32;
        for (let col = -1; col < 5; col++) {
          const x = col * 64 + off;
          const v = Math.floor(115 + (r() - 0.5) * 32);
          ctx.fillStyle = `rgb(${v + 8},${v + 2},${v - 8})`;
          ctx.fillRect(x + 2, y + 2, 60, 28);
        }
      }
    }

    // 3.7 Barrera vial amarillo/negro (Jersey barrier icónica de Blood Strike / Free Fire)
    const barC = makeCanvas(256, 128);
    {
      const ctx = barC.getContext('2d');
      ctx.fillStyle = '#68737d';
      ctx.fillRect(0, 0, 256, 128);
      ctx.fillStyle = '#eab308';
      ctx.fillRect(0, 10, 256, 54);
      ctx.save();
      ctx.beginPath(); ctx.rect(0, 10, 256, 54); ctx.clip();
      ctx.fillStyle = '#181c22';
      for (let x = -80; x < 340; x += 40) {
        ctx.beginPath();
        ctx.moveTo(x, 10); ctx.lineTo(x + 18, 10);
        ctx.lineTo(x - 14, 64); ctx.lineTo(x - 32, 64);
        ctx.closePath(); ctx.fill();
      }
      ctx.restore();
      ctx.fillStyle = '#3b434c';
      ctx.fillRect(0, 104, 256, 24);
    }

    // 3.8 Madera de muelle / cabaña
    const woodC = makeCanvas(256, 256);
    {
      const ctx = woodC.getContext('2d');
      ctx.fillStyle = '#8b5e3c';
      ctx.fillRect(0, 0, 256, 256);
      const r = mulberry32(808);
      for (let y = 0; y < 256; y += 32) {
        ctx.fillStyle = `rgba(0,0,0,${(0.05 + r() * 0.14).toFixed(2)})`;
        ctx.fillRect(0, y, 256, 30);
        ctx.fillStyle = '#3d2616';
        ctx.fillRect(0, y + 30, 256, 2);
      }
    }

    // 3.9 Caja militar de suministros
    const crateC = makeCanvas(128, 128);
    {
      const ctx = crateC.getContext('2d');
      ctx.fillStyle = '#35483a';
      ctx.fillRect(0, 0, 128, 128);
      ctx.strokeStyle = '#1f2b22';
      ctx.lineWidth = 10;
      ctx.strokeRect(5, 5, 118, 118);
      ctx.fillStyle = '#d4a147';
      ctx.fillRect(14, 14, 18, 8); ctx.fillRect(96, 14, 18, 8);
      ctx.fillRect(14, 106, 18, 8); ctx.fillRect(96, 106, 18, 8);
      ctx.fillStyle = '#e5e7eb';
      ctx.fillRect(38, 58, 52, 12);
    }

    // 3.10 Cúpula de cielo degradado con Sol brillante y nubes suaves (estilo Free Fire Bermuda!)
    const skyC = makeCanvas(512, 256);
    {
      const ctx = skyC.getContext('2d');
      const g = ctx.createLinearGradient(0, 0, 0, 256);
      g.addColorStop(0.00, '#1e62b5');
      g.addColorStop(0.32, '#4ba0e8');
      g.addColorStop(0.56, '#9cd6fa');
      g.addColorStop(0.68, '#dff2ff');
      g.addColorStop(0.80, '#b5ddf5');
      g.addColorStop(1.00, '#6aa6d6');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, 512, 256);
      // Halo solar cálido
      const sg = ctx.createRadialGradient(130, 86, 4, 130, 86, 78);
      sg.addColorStop(0, 'rgba(255,252,225,0.98)');
      sg.addColorStop(0.22, 'rgba(255,244,195,0.55)');
      sg.addColorStop(1, 'rgba(255,240,180,0)');
      ctx.fillStyle = sg;
      ctx.fillRect(40, 8, 180, 160);
      // Nubes estilizadas en bandas suaves
      const r = mulberry32(2026);
      for (let i = 0; i < 34; i++) {
        const cx = r() * 512, cy = 78 + r() * 56;
        const rx = 24 + r() * 48, ry = 7 + r() * 14;
        const cg = ctx.createRadialGradient(cx, cy, 2, cx, cy, rx);
        cg.addColorStop(0, 'rgba(255,255,255,0.52)');
        cg.addColorStop(0.6, 'rgba(240,248,255,0.22)');
        cg.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.save();
        ctx.translate(cx, cy);
        ctx.scale(1, ry / rx);
        ctx.fillStyle = cg;
        ctx.beginPath(); ctx.arc(0, 0, rx, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
      }
    }

    // 3.11 Textura de agua turquesa con brillos de oleaje
    const waterC = makeCanvas(256, 256);
    {
      const ctx = waterC.getContext('2d');
      ctx.fillStyle = '#1890b8';
      ctx.fillRect(0, 0, 256, 256);
      const r = mulberry32(303);
      for (let i = 0; i < 160; i++) {
        const x = r() * 256, y = r() * 256, w = 14 + r() * 34;
        ctx.fillStyle = r() > 0.45 ? 'rgba(150,235,255,0.18)' : 'rgba(8,65,98,0.16)';
        ctx.fillRect(x, y, w, 3);
      }
    }

    // 3.12 Textura de carretera asfaltada nítida (bordes blancos + línea amarilla discontinua real!)
    const roadC = makeCanvas(256, 256);
    {
      const ctx = roadC.getContext('2d');
      ctx.fillStyle = '#363d45';
      ctx.fillRect(0, 0, 256, 256);
      const r = mulberry32(707);
      // Grano de asfalto + huellas de rodadura
      for (let i = 0; i < 1200; i++) {
        ctx.fillStyle = r() > 0.5 ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.10)';
        ctx.fillRect(r() * 256, r() * 256, 2 + r() * 3, 2 + r() * 3);
      }
      ctx.fillStyle = 'rgba(0,0,0,0.14)';
      ctx.fillRect(46, 0, 44, 256);
      ctx.fillRect(166, 0, 44, 256);
      // Bordes blancos laterales continuos
      ctx.fillStyle = 'rgba(235,240,245,0.82)';
      ctx.fillRect(14, 0, 8, 256);
      ctx.fillRect(234, 0, 8, 256);
      // Línea central amarilla discontinua nítida
      ctx.fillStyle = '#f2c144';
      ctx.fillRect(123, 18, 10, 108);
      ctx.fillRect(123, 152, 10, 88);
    }

    // 3.13 Textura de follaje frondoso para árboles y arbustos (adiós conos de plástico!)
    const leafC = makeCanvas(256, 256);
    {
      const ctx = leafC.getContext('2d');
      ctx.fillStyle = '#b8c4b0';
      ctx.fillRect(0, 0, 256, 256);
      const r = mulberry32(818);
      for (let i = 0; i < 650; i++) {
        const x = r() * 256, y = r() * 256;
        const rad = 5 + r() * 14;
        const shade = Math.floor(155 + r() * 95);
        ctx.fillStyle = `rgba(${shade - 12}, ${shade}, ${shade - 18}, 0.72)`;
        ctx.beginPath();
        ctx.ellipse(x, y, rad, rad * 0.62, r() * Math.PI, 0, Math.PI * 2);
        ctx.fill();
      }
      for (let i = 0; i < 240; i++) {
        const x = r() * 256, y = r() * 256;
        ctx.fillStyle = 'rgba(20,38,16,0.28)';
        ctx.beginPath(); ctx.arc(x, y, 4 + r() * 8, 0, Math.PI * 2); ctx.fill();
      }
    }

    // 3.14 Textura de corteza de árbol con vetas verticales
    const barkC = makeCanvas(128, 256);
    {
      const ctx = barkC.getContext('2d');
      ctx.fillStyle = '#c8bfb5';
      ctx.fillRect(0, 0, 128, 256);
      const r = mulberry32(919);
      for (let x = 0; x < 128; x += 6) {
        ctx.fillStyle = r() > 0.45 ? 'rgba(40,25,12,0.34)' : 'rgba(255,245,230,0.16)';
        ctx.fillRect(x, 0, 2 + r() * 4, 256);
      }
      for (let i = 0; i < 160; i++) {
        ctx.fillStyle = 'rgba(25,15,6,0.24)';
        ctx.fillRect(r() * 128, r() * 256, 3, 10 + r() * 22);
      }
    }

    _cachedBRTextures = {
      terrainDetail: makeTex(terrC, 36, 36),
      concrete: makeTex(concC, 2, 1),
      house: makeTex(houseC, 2, 1),
      hangar: makeTex(hangarC, 3, 2),
      brick: makeTex(brickC, 2, 1),
      barrier: makeTex(barC, 1, 1),
      wood: makeTex(woodC, 2, 2),
      crate: makeTex(crateC, 1, 1),
      containerRed: makeContainerTex('#b8322c', '#7a1f1c', 'CB-01'),
      containerBlue: makeContainerTex('#235fa4', '#163c6b', 'CB-04'),
      containerOrange: makeContainerTex('#d4751c', '#8c4b10', 'PORT-7'),
      containerGreen: makeContainerTex('#3b6944', '#24452b', 'MIL-9'),
      skyDome: makeTex(skyC, 1, 1),
      water: makeTex(waterC, 32, 32),
      asphaltRoad: makeTex(roadC, 1, 1),
      leafCluster: makeTex(leafC, 2, 2),
      barkDetail: makeTex(barkC, 2, 2)
    };
    _cachedBRTextures.asphaltRoad.wrapS = THREE.RepeatWrapping;
    _cachedBRTextures.asphaltRoad.wrapT = THREE.RepeatWrapping;
    return _cachedBRTextures;
  }

  // ------------------------------------------------------------
  // 4. FUSIONADOR ESTÁTICO DE GEOMETRÍAS (BATCHING 60 FPS)
  // ------------------------------------------------------------
  function mergeGeomsSimple(geoms) {
    if (!geoms.length) return null;
    if (geoms.length === 1) return geoms[0];
    let totalVerts = 0;
    let hasUV = true;
    for (let i = 0; i < geoms.length; i++) {
      const g = geoms[i];
      const pos = g.attributes.position;
      if (!pos) return null;
      if (!g.attributes.uv) hasUV = false;
      totalVerts += g.index ? g.index.count : pos.count;
    }
    const positions = new Float32Array(totalVerts * 3);
    const normals = new Float32Array(totalVerts * 3);
    const uvs = hasUV ? new Float32Array(totalVerts * 2) : null;
    let offset = 0;
    for (let i = 0; i < geoms.length; i++) {
      const g = geoms[i];
      const pos = g.attributes.position;
      const norm = g.attributes.normal;
      const uv = g.attributes.uv;
      if (g.index) {
        const idx = g.index.array;
        for (let k = 0; k < idx.length; k++) {
          const vi = idx[k];
          positions[offset * 3]     = pos.getX(vi);
          positions[offset * 3 + 1] = pos.getY(vi);
          positions[offset * 3 + 2] = pos.getZ(vi);
          if (norm) {
            normals[offset * 3]     = norm.getX(vi);
            normals[offset * 3 + 1] = norm.getY(vi);
            normals[offset * 3 + 2] = norm.getZ(vi);
          }
          if (uvs && uv) {
            uvs[offset * 2]     = uv.getX(vi);
            uvs[offset * 2 + 1] = uv.getY(vi);
          }
          offset++;
        }
      } else {
        for (let vi = 0; vi < pos.count; vi++) {
          positions[offset * 3]     = pos.getX(vi);
          positions[offset * 3 + 1] = pos.getY(vi);
          positions[offset * 3 + 2] = pos.getZ(vi);
          if (norm) {
            normals[offset * 3]     = norm.getX(vi);
            normals[offset * 3 + 1] = norm.getY(vi);
            normals[offset * 3 + 2] = norm.getZ(vi);
          }
          if (uvs && uv) {
            uvs[offset * 2]     = uv.getX(vi);
            uvs[offset * 2 + 1] = uv.getY(vi);
          }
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
  // 5. CONSTRUCTOR PRINCIPAL DE LA ISLA BATTLE ROYALE
  // ------------------------------------------------------------
  function buildBattleRoyaleMap(ctx) {
    const { scene, envMeshes, mapColliders, walkableRamps, ambientLight, hemiLight, dirLight } = ctx;

    const T = getBRTextures();
    const minimapBuildings = [];
    const lootSpawns = [];
    const chestSpawns = [];
    const animatedProps = [];
    const batchBuckets = new Map(); // mat -> [BufferGeometry]
    const rng = mulberry32(20261221);
    const dummy = new THREE.Object3D();
    const col = new THREE.Color();

    // Iluminación diurna limpia y brillante (estilo Free Fire / Blood Strike)
    scene.background = new THREE.Color(0x7cc4f5);
    scene.fog = new THREE.Fog(0xb6def8, 88, IS_MOBILE ? 195 : 265);
    if (ambientLight) { ambientLight.color.setHex(0xffffff); ambientLight.intensity = 0.48; }
    if (hemiLight) { hemiLight.color.setHex(0xe8f6ff); hemiLight.groundColor.setHex(0x4f6340); hemiLight.intensity = 0.56; }
    if (dirLight) { dirLight.color.setHex(0xfff5de); dirLight.intensity = 1.05; dirLight.position.set(110, 95, 60); }

    // Cúpula de cielo con degradado, sol y nubes
    const skyDome = new THREE.Mesh(
      new THREE.SphereGeometry(410, 24, 14),
      new THREE.MeshBasicMaterial({ map: T.skyDome, side: THREE.BackSide, fog: false, depthWrite: false })
    );
    skyDome.renderOrder = -10;
    scene.add(skyDome);
    envMeshes.push(skyDome);

    // Materiales compartidos (MeshLambertMaterial en bloques grandes = 3x más rápido en GPU!)
    const matConcrete   = new THREE.MeshLambertMaterial({ map: T.concrete });
    const matHouse      = new THREE.MeshLambertMaterial({ map: T.house });
    const matHangar     = new THREE.MeshLambertMaterial({ map: T.hangar });
    const matBrick      = new THREE.MeshLambertMaterial({ map: T.brick });
    const matBarrier    = new THREE.MeshLambertMaterial({ map: T.barrier });
    const matWood       = new THREE.MeshLambertMaterial({ map: T.wood });
    const matWoodDark   = new THREE.MeshLambertMaterial({ color: 0x4d3320 });
    const matCrate      = new THREE.MeshLambertMaterial({ map: T.crate });
    const matContRed    = new THREE.MeshLambertMaterial({ map: T.containerRed });
    const matContBlue   = new THREE.MeshLambertMaterial({ map: T.containerBlue });
    const matContOrange = new THREE.MeshLambertMaterial({ map: T.containerOrange });
    const matContGreen  = new THREE.MeshLambertMaterial({ map: T.containerGreen });
    const matRoofDark   = new THREE.MeshLambertMaterial({ color: 0x2a3441 });
    const matRoofRed    = new THREE.MeshLambertMaterial({ color: 0x8f3a2e });
    const matSteel      = new THREE.MeshLambertMaterial({ color: 0x26313d });
    const matYellowCrane = new THREE.MeshLambertMaterial({ color: 0xd99b1e });
    const matGold       = new THREE.MeshLambertMaterial({ color: 0xd9a036, emissive: 0x3b2606, emissiveIntensity: 0.3 });
    const matCyanGlow   = new THREE.MeshBasicMaterial({ color: 0x38e8ff });
    const matAmberGlow  = new THREE.MeshBasicMaterial({ color: 0xfbbf24 });
    const matVehBody    = new THREE.MeshLambertMaterial({ color: 0x3b4d3e });
    const matVehTan     = new THREE.MeshLambertMaterial({ color: 0x8d7b5d });
    const matVehGlass   = new THREE.MeshLambertMaterial({ color: 0x1e2e3e });
    const matTire       = new THREE.MeshLambertMaterial({ color: 0x15181c });
    const matStone      = new THREE.MeshLambertMaterial({ color: 0x7f8580 });

    function addMesh(mesh) {
      scene.add(mesh);
      envMeshes.push(mesh);
      return mesh;
    }

    // Agrega una caja estática al loteador por material (fusionado al final en ~15 draw calls!)
    function addBatchedBox(x, y, z, w, h, d, mat, solid = true, minimapColor = null, rotY = 0, rotX = 0, rotZ = 0) {
      const g = new THREE.BoxGeometry(w, h, d);
      const m4 = new THREE.Matrix4();
      const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(rotX, rotY, rotZ, 'YXZ'));
      m4.compose(new THREE.Vector3(x, y + h * 0.5, z), q, new THREE.Vector3(1, 1, 1));
      g.applyMatrix4(m4);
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

    // --- HELPER: ESCALERA METÁLICA REAL 3D (con rampa de colisión invisible suave para bots y jugador) ---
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
          // Filo de seguridad amarillo/dorado en cada 3er escalón
          if (i % 3 === 0) addBatchedBox(x, sy + stepH - 0.02, distAlong - sgn * stepRun * 0.45, w - 0.22, 0.04, 0.05, matGold, false);
        } else {
          addBatchedBox(distAlong, sy, z, stepRun + 0.04, stepH + 0.04, d - 0.16, stepMat, false);
          if (i % 3 === 0) addBatchedBox(distAlong - sgn * stepRun * 0.45, sy + stepH - 0.02, z, 0.05, 0.04, d - 0.22, matGold, false);
        }
      }

      // Zancas laterales + barandas metálicas inclinadas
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

      // Colisión suave de rampa (garantiza que jugador y bots suban sin vibrar ni trabarse)
      const top = highEnd + sgn * 0.82, bottom = lowEnd - sgn * 0.88;
      walkableRamps.push({
        minX: x - w / 2, maxX: x + w / 2, minZ: z - d / 2, maxZ: z + d / 2,
        axis, startVal: lowEnd, endVal: highEnd, yStart, yEnd,
        centerX: x,
        topX: axis === 'z' ? x : top, topZ: axis === 'z' ? top : z,
        bottomX: axis === 'z' ? x : bottom, bottomZ: axis === 'z' ? bottom : z,
        boundsBox: new THREE.Box3(
          new THREE.Vector3(x - w / 2, yStart, z - d / 2),
          new THREE.Vector3(x + w / 2, yEnd + 0.95, z + d / 2)
        )
      });
    }

    // --- HELPER: CONTENEDOR MARÍTIMO CORRUGADO (cobertura icónica Blood Strike / Free Fire) ---
    function addShippingContainer(x, y, z, colorKey = 'red', rotY = 0, stacked = false) {
      const m = colorKey === 'blue' ? matContBlue
        : colorKey === 'orange' ? matContOrange
        : colorKey === 'green' ? matContGreen : matContRed;
      const miniCol = colorKey === 'blue' ? '#2563eb'
        : colorKey === 'orange' ? '#ea580c'
        : colorKey === 'green' ? '#15803d' : '#dc2626';
      addBatchedBox(x, y, z, 6.2, 2.55, 2.5, m, true, miniCol, rotY);
      if (stacked) {
        addBatchedBox(x, y + 2.55, z, 6.2, 2.55, 2.5, colorKey === 'red' ? matContBlue : matContOrange, true, null, rotY);
      }
    }

    // --- HELPER: CASA / EDIFICIO TÁCTICO TRANSITABLE CON PUERTAS Y VENTANAS REALES ---
    function addTacticalBuilding(cx, y, cz, w, d, h, wallMat, roofMat, opts = {}) {
      const t = 0.36;
      const doorW = 2.4;
      const winH = 1.15;
      const sillH = 1.05;
      const lintelH = Math.max(0.45, h - (sillH + winH));
      const miniColor = opts.minimapColor || '#d4b483';

      // Muro Norte y Sur con puerta central
      const segW = (w - doorW) * 0.5;
      // Sur (+Z) con puerta
      addBatchedBox(cx - w * 0.5 + segW * 0.5, y, cz + d * 0.5 - t * 0.5, segW, h, t, wallMat, true);
      addBatchedBox(cx + w * 0.5 - segW * 0.5, y, cz + d * 0.5 - t * 0.5, segW, h, t, wallMat, true);
      addBatchedBox(cx, y + h - 0.75, cz + d * 0.5 - t * 0.5, doorW, 0.75, t, wallMat, false);
      // Norte (-Z) con puerta o ventana
      if (opts.openNorth !== false) {
        addBatchedBox(cx - w * 0.5 + segW * 0.5, y, cz - d * 0.5 + t * 0.5, segW, h, t, wallMat, true);
        addBatchedBox(cx + w * 0.5 - segW * 0.5, y, cz - d * 0.5 + t * 0.5, segW, h, t, wallMat, true);
        addBatchedBox(cx, y + h - 0.75, cz - d * 0.5 + t * 0.5, doorW, 0.75, t, wallMat, false);
      } else {
        addBatchedBox(cx, y, cz - d * 0.5 + t * 0.5, w, h, t, wallMat, true);
      }

      // Muros Oeste (-X) y Este (+X) con VENTANA ABIERTA para disparar desde adentro!
      const winW = Math.min(2.6, d * 0.36);
      const sideSeg = (d - winW) * 0.5;
      for (const side of [-1, 1]) {
        const wx = cx + side * (w * 0.5 - t * 0.5);
        addBatchedBox(wx, y, cz - d * 0.5 + sideSeg * 0.5, t, h, sideSeg, wallMat, true);
        addBatchedBox(wx, y, cz + d * 0.5 - sideSeg * 0.5, t, h, sideSeg, wallMat, true);
        // Antepecho bajo (cobertura real a la cintura) + dintel superior
        addBatchedBox(wx, y, cz, t, sillH, winW, wallMat, true);
        addBatchedBox(wx, y + sillH + winH, cz, t, lintelH, winW, wallMat, false);
      }

      // Losa de piso interior + techo transitable con parapetos opcionales
      addBatchedBox(cx, y - 0.14, cz, w + 0.2, 0.18, d + 0.2, matConcrete, true);
      addBatchedBox(cx, y + h, cz, w + 0.55, 0.32, d + 0.55, roofMat, true, miniColor);

      if (opts.rooftopParapet) {
        const ry = y + h + 0.32;
        const ph = 1.05;
        const gap = 2.6;
        // Parapeto perimetral con apertura donde llega la escalera
        if (opts.stairSide !== 'south') addBatchedBox(cx, ry, cz + d * 0.5, w, ph, 0.28, matConcrete, true);
        else {
          addBatchedBox(cx - w * 0.5 + (w - gap) * 0.25, ry, cz + d * 0.5, (w - gap) * 0.5, ph, 0.28, matConcrete, true);
          addBatchedBox(cx + w * 0.5 - (w - gap) * 0.25, ry, cz + d * 0.5, (w - gap) * 0.5, ph, 0.28, matConcrete, true);
        }
        if (opts.stairSide !== 'north') addBatchedBox(cx, ry, cz - d * 0.5, w, ph, 0.28, matConcrete, true);
        if (opts.stairSide !== 'west')  addBatchedBox(cx - w * 0.5, ry, cz, 0.28, ph, d, matConcrete, true);
        if (opts.stairSide !== 'east')  addBatchedBox(cx + w * 0.5, ry, cz, 0.28, ph, d, matConcrete, true);
        else {
          addBatchedBox(cx + w * 0.5, ry, cz - d * 0.5 + (d - gap) * 0.25, 0.28, ph, (d - gap) * 0.5, matConcrete, true);
          addBatchedBox(cx + w * 0.5, ry, cz + d * 0.5 - (d - gap) * 0.25, 0.28, ph, (d - gap) * 0.5, matConcrete, true);
        }
      }
    }

    // --- HELPER: VEHÍCULO MILITAR / PICKUP TÁCTICA (cobertura icónica en carreteras y POIs) ---
    function addTacticalTruck(x, z, rotY = 0, tan = false) {
      const y = heightAt(x, z);
      const bodyM = tan ? matVehTan : matVehBody;
      // Chasis inferior + caja trasera + cabina + parabrisas + 4 ruedas (todo en batch!)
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

    // --------------------------------------------------------
    // 6. TERRENO SUAVE CON TEXTURA + CARRETERAS ASFALTADAS
    // --------------------------------------------------------
    const groundGeo = new THREE.PlaneGeometry(ISLAND_SIZE, ISLAND_SIZE, GRID, GRID);
    groundGeo.rotateX(-Math.PI / 2);
    const pos = groundGeo.attributes.position;
    const colors = new Float32Array(pos.count * 3);

    const cSand      = new THREE.Color(0xe0cd97);
    const cSandWet   = new THREE.Color(0xb29e6c);
    const cGrassA    = new THREE.Color(0x528238);
    const cGrassB    = new THREE.Color(0x689744);
    const cGrassDark = new THREE.Color(0x3a672e);
    const cDry       = new THREE.Color(0x969956);
    const cAsphalt   = new THREE.Color(0x383f47);
    const cRoadLine  = new THREE.Color(0xe5c14d);
    const cShoulder  = new THREE.Color(0x7c7665);
    const cDirt      = new THREE.Color(0x8e724d);
    const cRock      = new THREE.Color(0x7d837e);
    const cPlaza     = new THREE.Color(0x6d747d);

    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i), z = pos.getZ(i);
      const ix = Math.round((x + HALF) / CELL), iz = Math.round((z + HALF) / CELL);
      const h = heights[iz * (GRID + 1) + ix];
      pos.setY(i, h);

      // Praderas vibrantes estilo Free Fire Bermuda
      col.copy(cGrassA).lerp(cGrassB, fbm(x / 22, z / 22, 555, 3));
      const dry = fbm(x / 34 - 6, z / 34 + 8, 909, 3);
      col.lerp(cDry, smoothstep(0.56, 0.76, dry) * smoothstep(1.0, 3.6, h) * 0.55);
      const forest = fbm(x / 52 + 9, z / 52 - 4, 777, 3);
      if (forest > 0.5) col.lerp(cGrassDark, smoothstep(0.5, 0.72, forest) * 0.55);
      col.multiplyScalar(0.94 + smoothstep(0.5, 5.5, h) * 0.12);

      // Senderos de tierra
      const dd = distToCurveSet(DIRT_PATHS, x, z).dist;
      if (dd < 1.35) col.lerp(cDirt, smoothstep(1.35, 0.7, dd) * 0.85);

      // Arcén de tierra/grava bajo las carreteras asfaltadas (la carretera nítida se proyecta en cinta 3D encima!)
      const rd = roadDist(x, z);
      if (rd.dist < 1.48 && h > 0.45) {
        col.lerp(cShoulder, smoothstep(1.48, 0.90, rd.dist) * 0.78);
      }

      // Explanadas pavimentadas de los 5 POIs
      const poi = nearPoi(x, z, 0);
      if (poi) {
        const pd = Math.hypot(x - poi.x, z - poi.z) / poi.radius;
        const padCol = poi.id === 'playa' ? cSand : cPlaza;
        col.lerp(padCol, smoothstep(1.0, 0.72, pd) * (poi.id === 'playa' ? 0.85 : 0.72));
      }

      // Playa y orilla
      if (h < 0.85) col.lerp(cSand, smoothstep(0.85, 0.42, h));
      if (h < 0.06) col.lerp(cSandWet, smoothstep(0.06, -0.32, h));

      colors[i * 3] = col.r; colors[i * 3 + 1] = col.g; colors[i * 3 + 2] = col.b;
    }

    // Afloramiento rocoso en pendientes pronunciadas
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i), z = pos.getZ(i);
      const sl = slopeAt(x, z);
      if (sl > 0.30 && pos.getY(i) > 0.9) {
        col.setRGB(colors[i * 3], colors[i * 3 + 1], colors[i * 3 + 2]).lerp(cRock, smoothstep(0.30, 0.56, sl) * 0.72);
        colors[i * 3] = col.r; colors[i * 3 + 1] = col.g; colors[i * 3 + 2] = col.b;
      }
    }

    groundGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    groundGeo.computeVertexNormals();
    // Terreno suave (flatShading: false) + textura de grano 2D -> acabado Blood Strike / Free Fire!
    const groundMat = new THREE.MeshLambertMaterial({
      vertexColors: true,
      map: T.terrainDetail
    });
    const ground = new THREE.Mesh(groundGeo, groundMat);
    ground.receiveShadow = true;
    addMesh(ground);

    // 6.1 CINTAS 3D DE CARRETERAS ASFALTADAS NÍTIDAS (1 solo draw call, cero polígonos borrosos!)
    {
      const roadPos = [];
      const roadNorm = [];
      const roadUv = [];
      const roadIdx = [];
      let vCursor = 0;
      for (let r = 0; r < ROADS.length; r++) {
        const road = ROADS[r];
        const pts = road.pts;
        // Subdividir cada segmento en 3 para que siga las lomitas al milímetro sin hundirse
        const fine = [];
        for (let k = 0; k < pts.length - 1; k++) {
          const [ax, az] = pts[k], [bx, bz] = pts[k + 1];
          const subs = 3;
          for (let s = 0; s < subs; s++) {
            const t = s / subs;
            fine.push([lerp(ax, bx, t), lerp(az, bz, t)]);
          }
        }
        fine.push(pts[pts.length - 1]);

        let accLen = 0;
        const baseV = vCursor;
        for (let k = 0; k < fine.length; k++) {
          const [px, pz] = fine[k];
          const prev = fine[Math.max(0, k - 1)];
          const next = fine[Math.min(fine.length - 1, k + 1)];
          const tx = next[0] - prev[0], tz = next[1] - prev[1];
          const tLen = Math.hypot(tx, tz) || 1;
          const nx = -tz / tLen, nz = tx / tLen;
          if (k > 0) accLen += Math.hypot(px - fine[k - 1][0], pz - fine[k - 1][1]);
          const hw = road.hw * 0.92;
          const lx = px - nx * hw, lz = pz - nz * hw;
          const rx = px + nx * hw, rz = pz + nz * hw;
          const cy = heightAt(px, pz);
          const ly = Math.max(cy, heightAt(lx, lz)) + 0.08;
          const ry = Math.max(cy, heightAt(rx, rz)) + 0.08;
          const vCoord = accLen / 7.5;
          roadPos.push(lx, ly, lz, rx, ry, rz);
          roadNorm.push(0, 1, 0, 0, 1, 0);
          roadUv.push(0, vCoord, 1, vCoord);
          if (k > 0) {
            const i0 = baseV + (k - 1) * 2;
            const i1 = i0 + 1;
            const i2 = i0 + 2;
            const i3 = i0 + 3;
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
      const roadMat = new THREE.MeshLambertMaterial({
        map: T.asphaltRoad,
        side: THREE.DoubleSide,
        polygonOffset: true,
        polygonOffsetFactor: -2,
        polygonOffsetUnits: -2
      });
      addMesh(new THREE.Mesh(roadGeo, roadMat));
    }

    // Océano turquesa animado con reflejos de oleaje
    const water = new THREE.Mesh(
      new THREE.PlaneGeometry(920, 920),
      new THREE.MeshBasicMaterial({ map: T.water, transparent: true, opacity: 0.90 })
    );
    water.rotation.x = -Math.PI / 2;
    water.position.y = WATER_Y;
    addMesh(water);
    animatedProps.push({ water, tex: T.water, t: 0 });

    // Borde circular de energía con colisión
    const borderMat = new THREE.MeshBasicMaterial({ color: 0x38e8ff, transparent: true, opacity: 0.14, side: THREE.DoubleSide, depthWrite: false });
    const border = new THREE.Mesh(new THREE.CylinderGeometry(BORDER_R, BORDER_R, 42, 72, 1, true), borderMat);
    border.position.y = 19;
    addMesh(border);
    animatedProps.push({ border, t: 0 });
    for (let i = 0; i < 84; i++) {
      const a = (i / 84) * Math.PI * 2;
      const bx = Math.cos(a) * (BORDER_R + 0.8), bz = Math.sin(a) * (BORDER_R + 0.8);
      mapColliders.push(new THREE.Box3(new THREE.Vector3(bx - 4.6, -5, bz - 4.6), new THREE.Vector3(bx + 4.6, 60, bz + 4.6)));
    }

    // --------------------------------------------------------
    // 7. LOS 5 POIs TÁCTICOS (BLOOD STRIKE × FREE FIRE)
    // --------------------------------------------------------

    // 7.1 BASE CRONAL (Centro 0,0) — Edificio de mando 2 pisos + Escalera real + Monolito Cronal
    {
      const p = POIS[0], y = p.flatY;
      // Edificio principal de 2 pisos transitables (azotea táctica con parapetos)
      addTacticalBuilding(-6.5, y, -4.5, 11, 9, 3.6, matConcrete, matRoofDark, {
        rooftopParapet: true,
        stairSide: 'south',
        minimapColor: '#38e8ff'
      });
      // Escalera metálica real subiendo a la azotea del edificio de mando
      addStairs(-6.5, 4.4, 2.6, 8.8, 'z', 8.8, 0.0, y, y + 3.92, matConcrete);

      // Monolito Cronal icónico en la plaza este + anillos giratorios visibles desde toda la isla
      addBatchedBox(8.5, y, 0, 3.0, 9.5, 3.0, matConcrete, true, '#38e8ff');
      addBatchedBox(8.5, y + 6.8, 0, 3.18, 0.36, 3.18, matCyanGlow, false);
      const ring = new THREE.Mesh(new THREE.TorusGeometry(3.8, 0.20, 10, 36), matCyanGlow);
      ring.position.set(8.5, y + 11.4, 0);
      addMesh(ring);
      const ring2 = new THREE.Mesh(new THREE.TorusGeometry(2.7, 0.16, 10, 28), matGold);
      ring2.position.set(8.5, y + 11.4, 0);
      addMesh(ring2);
      animatedProps.push({ mesh: ring, rx: 0.45, ry: 0.85 });
      animatedProps.push({ mesh: ring2, rx: -0.60, ry: -0.75 });

      // Contenedores tácticos + barreras + vehículo militar en el perímetro de la Base
      addShippingContainer(9.5, y, 10.5, 'blue', 0.15, false);
      addShippingContainer(-12.5, y, 10.0, 'red', -0.25, false);
      addHazardBarrier(1.5, y, 11.8, 0);
      addHazardBarrier(1.5, y, -12.5, 0);
      addHazardBarrier(14.8, y, -6.0, Math.PI / 2);
      addBatchedBox(2.5, y, 3.5, 1.5, 1.2, 1.5, matCrate, true);
      addTacticalTruck(12.0, -11.5, 0.65, false);

      // Cofres Legendarios (1 en la azotea, 1 junto al monolito) + Loot alto
      chestSpawns.push({ x: -6.5, z: -4.5, y: y + 3.92, legendary: true });
      chestSpawns.push({ x: 4.2, z: -1.5, y, legendary: true });
      lootSpawns.push(
        { x: -6.5, z: -4.5, y, tier: 'high' },
        { x: -3.5, z: -4.5, y: y + 3.92, tier: 'high' },
        { x: 9.0, z: 5.5, y, tier: 'high' },
        { x: 0.5, z: 7.2, y, tier: 'mid' }
      );
    }

    // 7.2 HANGAR MILITAR (Norte 4,-74) — Gran Hangar abierto + Torre con escalera + Contenedores
    {
      const p = POIS[1], y = p.flatY;
      const hx = p.x - 4, hz = p.z - 1;
      const hw = 16, hd = 11, hh = 5.4, wt = 0.42;
      // Paredes laterales largas del hangar + techo industrial + vigas
      addBatchedBox(hx - hw / 2 + wt / 2, y, hz, wt, hh, hd, matHangar, true, '#4ade80');
      addBatchedBox(hx + hw / 2 - wt / 2, y, hz, wt, hh, hd, matHangar, true);
      // Frentes abiertos con pilares laterales y dintel alto (pasillo amplio para combates)
      addBatchedBox(hx - hw / 2 + 2.2, y, hz - hd / 2 + wt / 2, 4.4, hh, wt, matHangar, true);
      addBatchedBox(hx + hw / 2 - 2.2, y, hz - hd / 2 + wt / 2, 4.4, hh, wt, matHangar, true);
      addBatchedBox(hx, y + hh - 1.2, hz - hd / 2 + wt / 2, hw - 8.8, 1.2, wt, matHangar, false);
      addBatchedBox(hx - hw / 2 + 2.2, y, hz + hd / 2 - wt / 2, 4.4, hh, wt, matHangar, true);
      addBatchedBox(hx + hw / 2 - 2.2, y, hz + hd / 2 - wt / 2, 4.4, hh, wt, matHangar, true);
      addBatchedBox(hx, y + hh - 1.2, hz + hd / 2 - wt / 2, hw - 8.8, 1.2, wt, matHangar, false);
      // Techo a dos aguas metálico + losa del piso
      addBatchedBox(hx, y - 0.14, hz, hw + 0.4, 0.18, hd + 0.4, matConcrete, true);
      addBatchedBox(hx, y + hh, hz, hw + 1.0, 0.36, hd + 1.0, matRoofDark, true, '#334155');
      // Cajas interiores de cobertura en el Hangar
      addBatchedBox(hx - 2.8, y, hz - 1.2, 1.6, 1.4, 1.6, matCrate, true);
      addBatchedBox(hx + 2.8, y, hz + 1.4, 1.6, 1.4, 1.6, matCrate, true);

      // Torre de vigía militar con ESCALERA REAL (nada de rampa plana)
      const tx = p.x + 11.5, tz = p.z - 2, th = 4.0;
      for (const [ox, oz] of [[-1.8, -1.8], [1.8, -1.8], [-1.8, 1.8], [1.8, 1.8]]) {
        addBatchedBox(tx + ox, y, tz + oz, 0.38, th, 0.38, matSteel, true);
      }
      addBatchedBox(tx, y + th, tz, 4.6, 0.32, 4.6, matConcrete, true, '#4ade80');
      addBatchedBox(tx - 2.15, y + th + 0.32, tz, 0.24, 1.05, 4.6, matConcrete, true);
      addBatchedBox(tx + 2.15, y + th + 0.32, tz, 0.24, 1.05, 4.6, matConcrete, true);
      addBatchedBox(tx, y + th + 0.32, tz - 2.15, 4.6, 1.05, 0.24, matConcrete, true);
      addStairs(tx, tz + 6.9, 2.6, 9.2, 'z', tz + 11.5, tz + 2.3, y, y + th + 0.32, matSteel);

      // Contenedores + camión militar + barreras afuera
      addShippingContainer(hx - 3.5, y, hz + 11.2, 'green', 0, false);
      addShippingContainer(hx + 4.5, y, hz - 10.5, 'red', 0.1, false);
      addHazardBarrier(hx + 2.5, y, hz + 9.2, 0);
      addTacticalTruck(hx - 11.5, hz + 4.5, 0.2, false);

      chestSpawns.push({ x: hx, z: hz, y, legendary: true });
      chestSpawns.push({ x: tx, z: tz, y: y + th + 0.32, legendary: false });
      lootSpawns.push(
        { x: hx - 4.5, z: hz + 1.8, y, tier: 'high' },
        { x: hx + 4.2, z: hz - 1.8, y, tier: 'mid' },
        { x: tx, z: tz - 0.8, y: y + th + 0.32, tier: 'high' },
        { x: hx, z: hz + 10.5, y, tier: 'mid' }
      );
    }

    // 7.3 COLINA OBSERVATORIO (Este 72,6) — Búnker 2 pisos + Escalera real + Antena de Radar Giratoria
    {
      const p = POIS[2], y = p.flatY;
      addTacticalBuilding(p.x - 1, y, p.z, 10.5, 9.5, 3.4, matConcrete, matRoofDark, {
        rooftopParapet: true,
        stairSide: 'east',
        minimapColor: '#f6d57a'
      });
      // Escalera metálica real subiendo al techo mirador del Observatorio
      addStairs(p.x + 8.6, p.z, 8.6, 2.6, 'x', p.x + 12.9, p.x + 4.3, y, y + 3.72, matSteel);

      // Torre con antena de RADAR giratoria (hito visual tipo Free Fire Observatory!)
      const rx = p.x - 1, rz = p.z - 2.5;
      addBatchedBox(rx, y + 3.72, rz, 1.1, 3.2, 1.1, matSteel, false);
      const radarGroup = new THREE.Group();
      radarGroup.position.set(rx, y + 7.4, rz);
      const dish = new THREE.Mesh(new THREE.CylinderGeometry(2.1, 0.55, 0.65, 16, 1, true), matConcrete);
      dish.rotation.x = Math.PI * 0.35;
      const needle = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 1.8, 6), matAmberGlow);
      needle.rotation.x = Math.PI * 0.35;
      needle.position.set(0, 0.4, 0.55);
      radarGroup.add(dish, needle);
      addMesh(radarGroup);
      animatedProps.push({ mesh: radarGroup, rx: 0, ry: 0.95 });

      // Coberturas de sniper alrededor de la colina
      addShippingContainer(p.x - 10.5, y, p.z - 5.5, 'orange', Math.PI / 2, false);
      addHazardBarrier(p.x - 8.5, y, p.z + 5.5, 0.4);
      addHazardBarrier(p.x + 1.5, y, p.z + 9.2, 0);
      addBatchedBox(p.x - 9.0, y, p.z + 1.5, 1.4, 1.2, 1.4, matCrate, true);

      chestSpawns.push({ x: p.x - 1, z: p.z + 1.2, y: y + 3.72, legendary: true });
      lootSpawns.push(
        { x: p.x - 1, z: p.z, y, tier: 'high' },
        { x: p.x + 1.5, z: p.z + 2.2, y: y + 3.72, tier: 'high' },
        { x: p.x - 7.5, z: p.z - 5.5, y, tier: 'mid' }
      );
    }

    // 7.4 PUERTO CONTENEDORES (Oeste -82,-4) — Muelle + Patio CQB de Contenedores + Grúa Pórtico Amarilla
    {
      const p = POIS[3], y = p.flatY;
      // Muelle de madera sobre el agua turquesa
      const dockX = p.x - 22;
      const dockY = Math.max(WATER_Y, heightAt(dockX, p.z)) + 0.25;
      addBatchedBox(dockX, dockY, p.z, 17, 0.32, 4.2, matWood, true, '#a16207');
      for (let i = -7; i <= 7; i += 3.5) {
        addBatchedBox(dockX + i, SEABED_Y - 0.5, p.z - 1.9, 0.38, 1.5, 0.38, matWoodDark, false);
        addBatchedBox(dockX + i, SEABED_Y - 0.5, p.z + 1.9, 0.38, 1.5, 0.38, matWoodDark, false);
      }

      // Patio táctico de contenedores marítimos (pasillos estilo Blood Strike / Free Fire Shipyard!)
      addShippingContainer(p.x + 4,  y, p.z - 9.5, 'red',    0, true);
      addShippingContainer(p.x - 4,  y, p.z - 9.5, 'blue',   0, false);
      addShippingContainer(p.x + 5,  y, p.z + 7.5, 'orange', 0, true);
      addShippingContainer(p.x - 5,  y, p.z + 8.5, 'green',  0.2, false);
      addShippingContainer(p.x + 11, y, p.z - 1.0, 'blue',   Math.PI / 2, false);
      addShippingContainer(p.x - 8,  y, p.z - 1.5, 'red',    Math.PI / 2, false);

      // Gran Grúa Pórtico Amarilla del Puerto (visible desde lejos en la isla!)
      const gx = p.x - 12.5, gz = p.z;
      addBatchedBox(gx, y, gz - 5.5, 0.9, 12.0, 0.9, matYellowCrane, true);
      addBatchedBox(gx, y, gz + 5.5, 0.9, 12.0, 0.9, matYellowCrane, true);
      addBatchedBox(gx, y + 11.4, gz, 1.1, 1.1, 12.6, matYellowCrane, false);
      addBatchedBox(gx - 5.5, y + 12.4, gz, 18.0, 0.9, 1.2, matYellowCrane, false);

      // Caseta de control portuaria + barreras + camión
      addTacticalBuilding(p.x + 1.5, y, p.z - 1.0, 6.5, 6.0, 3.1, matHouse, matRoofDark, { minimapColor: '#38bdf8' });
      addHazardBarrier(p.x + 12, y, p.z + 6.5, 0.5);
      addTacticalTruck(p.x + 12.5, p.z - 9.5, -0.35, true);

      chestSpawns.push({ x: p.x + 1.5, z: p.z - 1.0, y, legendary: false });
      chestSpawns.push({ x: dockX - 5.5, z: p.z, y: dockY + 0.32, legendary: true });
      lootSpawns.push(
        { x: p.x - 2.0, z: p.z + 5.0, y, tier: 'mid' },
        { x: p.x + 7.0, z: p.z - 4.0, y, tier: 'high' },
        { x: dockX + 2.0, z: p.z, y: dockY + 0.32, tier: 'mid' },
        { x: p.x - 4.0, z: p.z - 5.2, y, tier: 'mid' }
      );
    }

    // 7.5 COMPLEJO RUINAS (Sur 0,76) — 2 Casas tácticas (estilo Pochinok) + Arco Cronal Dorado
    {
      const p = POIS[4], y = p.flatY;
      // Casa Oeste (2 niveles con escalera real a la azotea!)
      addTacticalBuilding(p.x - 11.5, y, p.z - 2.0, 9.5, 8.5, 3.4, matHouse, matRoofRed, {
        rooftopParapet: true,
        stairSide: 'south',
        minimapColor: '#f59e0b'
      });
      addStairs(p.x - 11.5, p.z + 6.4, 2.5, 8.4, 'z', p.z + 10.6, p.z + 2.2, y, y + 3.72, matConcrete);

      // Casa Este (combate urbano con ventanas abiertas)
      addTacticalBuilding(p.x + 11.5, y, p.z - 1.5, 9.0, 8.5, 3.4, matHouse, matRoofRed, {
        rooftopParapet: false,
        minimapColor: '#f59e0b'
      });

      // Arco Cronal Antiguo en la plaza central entre las dos casas
      addBatchedBox(p.x - 5.5, y, p.z + 6, 1.9, 8.2, 1.9, matBrick, true, '#f59e0b');
      addBatchedBox(p.x + 5.5, y, p.z + 6, 1.9, 8.2, 1.9, matBrick, true, '#f59e0b');
      const arch = new THREE.Mesh(new THREE.TorusGeometry(5.5, 0.52, 10, 26, Math.PI), matAmberGlow);
      arch.position.set(p.x, y + 8.0, p.z + 6);
      addMesh(arch);

      // Muros bajos de ladrillo/ruinas + barreras + pickup estacionada
      addBatchedBox(p.x, y, p.z - 10.5, 7.0, 1.55, 0.75, matBrick, true);
      addHazardBarrier(p.x - 3.5, y, p.z - 2.5, 0.3);
      addHazardBarrier(p.x + 3.5, y, p.z - 2.5, -0.3);
      addTacticalTruck(p.x + 2.5, p.z + 14.5, 1.2, true);

      chestSpawns.push({ x: p.x - 11.5, z: p.z - 2.0, y: y + 3.72, legendary: true });
      chestSpawns.push({ x: p.x + 11.5, z: p.z - 1.5, y, legendary: false });
      lootSpawns.push(
        { x: p.x - 11.5, z: p.z - 2.0, y, tier: 'high' },
        { x: p.x + 11.5, z: p.z - 1.5, y, tier: 'mid' },
        { x: p.x, z: p.z + 5.5, y, tier: 'high' },
        { x: p.x, z: p.z - 7.5, y, tier: 'mid' }
      );
    }

    // --------------------------------------------------------
    // 8. COBERTURAS VIALES, VEHÍCULOS EN CARRETERA Y CONTENEDORES DE CAMPO
    // --------------------------------------------------------
    const roadOutposts = [
      { x:  -38, z: -38, rot:  0.75, kind: 'truck' },
      { x:   40, z: -42, rot: -0.65, kind: 'container', color: 'orange' },
      { x:  -42, z:  40, rot: -0.80, kind: 'container', color: 'blue' },
      { x:   42, z:  42, rot:  0.60, kind: 'truck' },
      { x:  -36, z:   0, rot:  0.15, kind: 'checkpoint' },
      { x:   36, z:   4, rot: -0.10, kind: 'checkpoint' },
      { x:    2, z: -38, rot:  1.50, kind: 'checkpoint' },
      { x:    0, z:  38, rot:  1.55, kind: 'checkpoint' }
    ];
    for (const op of roadOutposts) {
      if (!isLand(op.x, op.z, 0.85) || nearPoi(op.x, op.z, 3)) continue;
      const oy = heightAt(op.x, op.z);
      if (op.kind === 'truck') {
        addTacticalTruck(op.x, op.z, op.rot, true);
        addHazardBarrier(op.x + 3.2, oy, op.z + 1.5, op.rot);
        lootSpawns.push({ x: op.x - 2.6, z: op.z, y: heightAt(op.x - 2.6, op.z), tier: 'mid' });
      } else if (op.kind === 'container') {
        addShippingContainer(op.x, oy, op.z, op.color || 'red', op.rot, false);
        addBatchedBox(op.x + 3.8, oy, op.z + 1.2, 1.3, 1.05, 1.3, matCrate, true);
        lootSpawns.push({ x: op.x + 2.5, z: op.z + 2.6, y: heightAt(op.x + 2.5, op.z + 2.6), tier: 'mid' });
      } else {
        // Puesto de control vial (2 barreras + caja de suministros)
        addHazardBarrier(op.x - 3.6, oy, op.z, op.rot);
        addHazardBarrier(op.x + 3.6, oy, op.z, op.rot);
        addBatchedBox(op.x + 4.8, oy, op.z - 1.5, 1.3, 1.05, 1.3, matCrate, true);
        lootSpawns.push({ x: op.x + 4.2, z: op.z + 1.6, y: heightAt(op.x + 4.2, op.z + 1.6), tier: 'low' });
      }
    }

    // Cajas de loot adicionales en praderas periféricas (antes del batching estático)
    const fieldLoot = [
      [-32, -96], [34, -92], [-28, 96], [32, 98],
      [-92, -44], [94, -40], [-90, 44], [92, 46]
    ];
    fieldLoot.forEach(([fx, fz]) => {
      let x = fx, z = fz;
      for (let k = 0; k < 6 && (!isLand(x, z, 0.85) || nearPoi(x, z, 2)); k++) { x *= 0.88; z *= 0.88; }
      addLootCrate(x, z, 'low');
    });

    // Fusión estática (batching) de todos los edificios, contenedores, escaleras y vehículos por material
    batchBuckets.forEach((geoms, mat) => {
      const merged = mergeGeomsSimple(geoms);
      geoms.forEach((g) => { if (g !== merged) g.dispose(); });
      if (merged) {
        const mesh = new THREE.Mesh(merged, mat);
        addMesh(mesh);
      }
    });
    batchBuckets.clear();

    // --------------------------------------------------------
    // 9. NATURALEZA INSTANCIADA (ÁRBOLES MÁS FRONDOSOS, ROCAS, PASTO Y FLORES)
    // --------------------------------------------------------
    const forestAt = (x, z) => fbm(x / 52 + 9, z / 52 - 4, 777, 3);
    const nearNorthForest = (x, z) => Math.hypot(x - POIS[1].x, z - POIS[1].z) < 46;
    const randLand = (margin) => [(rng() * 2 - 1) * (BORDER_R - margin), (rng() * 2 - 1) * (BORDER_R - margin)];

    function goodSpot(x, z, poiMargin, pathMargin, minH = 0.72) {
      if (!isLand(x, z, 0.90)) return false;
      if (heightAt(x, z) < minH) return false;
      if (nearPoi(x, z, poiMargin)) return false;
      if (pathDist(x, z) < pathMargin) return false;
      return true;
    }

    const SP = 6, spGrid = new Map();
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
      dummy.position.set(x, y, z);
      dummy.rotation.set(0, ry, 0);
      dummy.scale.set(sx, sy === undefined ? sx : sy, sz === undefined ? sx : sz);
      dummy.updateMatrix();
      mesh.setMatrixAt(idx, dummy.matrix);
      if (hex !== undefined) mesh.setColorAt(idx, col.setHex(hex).multiplyScalar(mul));
    }

    const leafMat = new THREE.MeshLambertMaterial({ color: 0xffffff, map: T.leafCluster });
    const barkMat = new THREE.MeshLambertMaterial({ color: 0xffffff, map: T.barkDetail });
    const plantMat = new THREE.MeshLambertMaterial({ color: 0xffffff, side: THREE.DoubleSide });

    // 9.1 Árboles estilizados multi-capa (pinos de 3 niveles + árboles frondosos de doble copa + abedules)
    const pines = [], rounds = [], birches = [];
    const TREE_TARGET = IS_MOBILE ? 150 : 220;
    let treeCount = 0;
    for (let a = 0; a < 6000 && treeCount < TREE_TARGET; a++) {
      const [x, z] = randLand(8);
      if (!goodSpot(x, z, 5, 1.55)) continue;
      // No encima de puestos viales
      if (roadOutposts.some((o) => Math.hypot(o.x - x, o.z - z) < 7.5)) continue;
      const forest = forestAt(x, z);
      const north = nearNorthForest(x, z);
      const keep = north ? 0.88 : forest > 0.56 ? 0.82 : forest > 0.48 ? 0.36 : 0.07;
      if (rng() > keep) continue;
      const young = rng() < 0.16;
      const minD = young ? 3.2 : 4.8;
      if (!spaceFree(x, z, minD)) continue;
      spaceAdd(x, z, minD);
      const t = { x, z, y: heightAt(x, z) - 0.14, r: rng() * Math.PI * 2, s: young ? 0.55 + rng() * 0.16 : 0.86 + rng() * 0.30 };
      const roll = rng();
      if (north || forest > 0.6) (roll < 0.60 ? pines : roll < 0.85 ? rounds : birches).push(t);
      else (roll < 0.28 ? pines : roll < 0.70 ? rounds : birches).push(t);
      treeCount++;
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
      const autumn = i % 14 === 5;
      const c = autumn ? 0xb58e36 : roundCols[i % roundCols.length];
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

    // 9.2 Arbustos y matas de pasto (sin colisión para emboscadas)
    const bushes = [];
    for (let a = 0; a < 2800 && bushes.length < (IS_MOBILE ? 95 : 150); a++) {
      const [x, z] = randLand(8);
      if (!goodSpot(x, z, 2, 1.25) || !spaceFree(x, z, 1.8)) continue;
      bushes.push({ x, z, y: heightAt(x, z), s: 0.65 + rng() * 0.65 });
    }
    const bushGeo = new THREE.IcosahedronGeometry(1.0, 1); bushGeo.scale(1.2, 0.72, 1.2); bushGeo.translate(0, 0.42, 0);
    const bushMesh = new THREE.InstancedMesh(bushGeo, leafMat, Math.max(1, bushes.length));
    const bushCols = [0x4c7e35, 0x588a3b, 0x3e6e2e, 0x629042];
    bushes.forEach((b, i) => setInst(bushMesh, i, b.x, b.y, b.z, rng() * 6.28, b.s, b.s * (0.85 + rng() * 0.35), b.s, bushCols[i % bushCols.length]));
    finishInstanced(bushMesh);

    const tuftGeo = new THREE.BufferGeometry();
    {
      const v = [];
      for (let k = 0; k < 3; k++) {
        const a = (k / 3) * Math.PI, dx = Math.cos(a) * 0.2, dz = Math.sin(a) * 0.2, lean = (k - 1) * 0.12;
        v.push(-dx, 0, -dz, dx, 0, dz, lean, 0.42 + k * 0.06, lean * 0.5);
      }
      tuftGeo.setAttribute('position', new THREE.Float32BufferAttribute(v, 3));
      tuftGeo.computeVertexNormals();
    }
    const GRASS = IS_MOBILE ? 1800 : 4200;
    const grassPts = [];
    for (let a = 0; a < GRASS * 3 && grassPts.length < GRASS; a++) {
      const [x, z] = randLand(6);
      if (!isLand(x, z, 0.90) || heightAt(x, z) < 0.80 || pathDist(x, z) < 1.15 || nearPoi(x, z, 1)) continue;
      grassPts.push({ x, z, dry: fbm(x / 34 - 6, z / 34 + 8, 909, 3) > 0.6 });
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

    // 9.3 Rocas tácticas de cobertura
    const rocks = [];
    for (let a = 0; a < 2800 && rocks.length < 62; a++) {
      const [x, z] = randLand(10);
      if (!isLand(x, z, 0.92) || nearPoi(x, z, 4) || pathDist(x, z) < 1.45 || !spaceFree(x, z, 2.8)) continue;
      const big = rng() < 0.32;
      spaceAdd(x, z, 2.8);
      rocks.push({ x, z, y: heightAt(x, z), sx: (big ? 2.1 : 1.05) + rng() * 1.1, sy: (big ? 1.45 : 0.75) + rng() * 0.75, sz: (big ? 2.0 : 1.05) + rng() * 1.1 });
    }
    const rockGeo = new THREE.DodecahedronGeometry(1.0, 0);
    const rockMesh = new THREE.InstancedMesh(rockGeo, matStone, Math.max(1, rocks.length));
    rocks.forEach((r, i) => {
      dummy.position.set(r.x, r.y + r.sy * 0.32, r.z);
      dummy.rotation.set(rng() * 0.5, rng() * 6.28, rng() * 0.5);
      dummy.scale.set(r.sx, r.sy, r.sz);
      dummy.updateMatrix();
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
    // 10. SPAWNS DE JUGADOR Y 24 BOTS (SEPARADOS Y SIN ATASCOS)
    // --------------------------------------------------------
    const botSpawns = [];
    const srng = mulberry32(4242);
    for (let a = 0; a < 6000 && botSpawns.length < 24; a++) {
      const ang = srng() * Math.PI * 2;
      const rad = 28 + srng() * 72;
      const x = Math.cos(ang) * rad, z = Math.sin(ang) * rad;
      if (!isLand(x, z, 0.82)) continue;
      if (botSpawns.some((b) => Math.hypot(b.x - x, b.z - z) < 22)) continue;
      const y = heightAt(x, z);
      if (mapColliders.some((b) => x > b.min.x - 0.8 && x < b.max.x + 0.8 && z > b.min.z - 0.8 && z < b.max.z + 0.8 && b.max.y > y + 0.2 && b.min.y < y + 2.4)) continue;
      botSpawns.push({ x, z, y, rotY: Math.atan2(-x, -z) });
    }

    return {
      phase: 2,
      islandSize: ISLAND_SIZE,
      borderRadius: BORDER_R,
      waterY: WATER_Y,
      bounds: { minX: -BORDER_R, maxX: BORDER_R, minZ: -BORDER_R, maxZ: BORDER_R },
      pois: POIS,
      minimapBuildings,
      lootSpawns,
      chestSpawns,
      botSpawns,
      heightAt,
      isLand,
      update(dt) {
        for (let i = 0; i < animatedProps.length; i++) {
          const p = animatedProps[i];
          if (p.mesh) {
            p.mesh.rotation.x += (p.rx || 0) * dt;
            p.mesh.rotation.y += (p.ry || 0) * dt;
          } else if (p.water) {
            p.t += dt;
            p.water.position.y = WATER_Y + Math.sin(p.t * 0.85) * 0.05;
            if (p.tex) {
              p.tex.offset.x = (p.t * 0.022) % 1;
              p.tex.offset.y = (p.t * 0.014) % 1;
            }
          } else if (p.border) {
            p.t += dt;
            p.border.material.opacity = 0.11 + Math.sin(p.t * 1.6) * 0.04;
          }
        }
      }
    };
  }

  window.ChronoBattleRoyaleMap = {
    ISLAND_SIZE,
    POIS,
    heightAt,
    build: buildBattleRoyaleMap
  };
})();
