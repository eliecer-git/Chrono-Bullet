/**
 * CHRONO-BULLET — MAPA BATTLE ROYALE · FASE 1: ISLA NATURAL (MUNDO ABIERTO)
 *
 * Isla orgánica con lomitas suaves, playa, agua, bosques, pasto, rocas y
 * 5 zonas naturales con nombre. Pensada para jugar contra bots en PC y celular:
 *  - Terreno de una sola malla con colores por vértice (1 draw call).
 *  - Árboles, arbustos, pasto y rocas con InstancedMesh (pocas draw calls).
 *  - Pendientes suaves (máx. ~4 m) para que los bots no se atasquen.
 *  - Borde de energía circular con colisión.
 *
 * Mantiene el mismo formato que la versión de Anty (build(ctx) → bounds, pois,
 * lootSpawns, chestSpawns, botSpawns, minimapBuildings, update) y agrega:
 *  - heightAt(x, z): altura del suelo en cualquier punto (para jugador y bots).
 *
 * La versión con las 5 zonas urbanas (Fase 3) quedó guardada en
 * map-battle-royale_fase3_anty.js.
 */
(function () {
  'use strict';

  const ISLAND_SIZE = 260;
  const HALF = ISLAND_SIZE / 2;     // 130 m
  const COAST_R = 108;              // radio medio de la costa
  const BORDER_R = 124;             // borde de energía (límite jugable)
  const WATER_Y = -0.25;            // nivel del agua
  const SEABED_Y = -0.55;           // fondo bajito: se puede vadear cerca de la costa
  const GRID = 176;                 // segmentos del terreno (~1.5 m por celda)
  const IS_MOBILE = /Mobi|Android|iPhone|iPad/i.test((typeof navigator !== 'undefined' && navigator.userAgent) || '');

  // Zonas naturales (Fase 1). Las de la Fase 3 se montarán encima más adelante.
  const POIS = [
    { id: 'claro',   name: 'CLARO CRONAL',      x: 0,   z: 0,   radius: 22, tier: 'high', color: '#38e8ff' },
    { id: 'bosque',  name: 'BOSQUE NORTE',      x: 4,   z: -74, radius: 20, tier: 'mid',  color: '#4ade80' },
    { id: 'colinas', name: 'COLINAS DEL ESTE',  x: 72,  z: 6,   radius: 18, tier: 'mid',  color: '#f6d57a' },
    { id: 'playa',   name: 'PLAYA OESTE',       x: -82, z: -4,  radius: 18, tier: 'low',  color: '#fde68a' },
    { id: 'ruinas',  name: 'RUINAS DEL SUR',    x: 0,   z: 76,  radius: 20, tier: 'high', color: '#fbbf24' }
  ];

  // ------------------------------------------------------------
  // Utilidades: azar determinista, ruido y suavizados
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
  // Forma del terreno (función analítica) → luego se hornea en una grilla
  // ------------------------------------------------------------
  function coastRadiusAt(x, z) {
    const a = Math.atan2(z, x);
    return COAST_R + (fbm(Math.cos(a) * 2.2 + 7, Math.sin(a) * 2.2 + 7, 91, 3) - 0.5) * 26;
  }

  function rawHeight(x, z) {
    const d = Math.hypot(x, z);
    const t = d / coastRadiusAt(x, z);
    // Colinas grandes y suaves
    const hills = fbm(x / 40 + 3.1, z / 40 - 1.7, 1234, 4);
    let h = 0.7 + Math.pow(hills, 1.35) * 3.4;
    // Ondulaciones medianas: lomitas y hondonadas de 10-20 m
    h += (fbm(x / 15 + 11, z / 15 - 5, 4321, 3) - 0.5) * 1.7;
    // Crestas suaves aquí y allá (bordes de colina naturales)
    const ridge = 1 - Math.abs(2 * fbm(x / 26 - 7, z / 26 + 3, 2468, 3) - 1);
    h += Math.pow(ridge, 3) * 1.1;
    // Desniveles pequeños del suelo (montículos de 3-6 m)
    h += (valueNoise(x / 5.5, z / 5.5, 999) - 0.5) * 0.42;
    // Colinas del Este un poco más altas (buenas para francotiradores)
    h += 2.4 * Math.exp(-((x - 72) * (x - 72) + (z - 6) * (z - 6)) / (2 * 26 * 26));
    // Bajada suave hacia la playa (tierra adentro nunca queda bajo el agua)
    const land = smoothstep(1.0, 0.78, t);
    h = lerp(0.12, Math.max(h, 0.5), land);
    if (t > 1.0) h = lerp(0.12, SEABED_Y - 1.2, smoothstep(1.0, 1.12, t));
    return h;
  }

  // Altura plana de cada zona (para que las construcciones queden derechas)
  POIS.forEach((p) => { p.flatY = Math.max(0.35, rawHeight(p.x, p.z)); });

  function shapedHeight(x, z) {
    let h = rawHeight(x, z);
    for (let i = 0; i < POIS.length; i++) {
      const p = POIS[i];
      const d = Math.hypot(x - p.x, z - p.z);
      const w = smoothstep(p.radius + 16, p.radius, d);
      if (w > 0) h = lerp(h, p.flatY, w);
    }
    return h;
  }

  // Grilla horneada (la misma que usa la malla → el suelo coincide con lo que se ve)
  const CELL = ISLAND_SIZE / GRID;
  const heights = new Float32Array((GRID + 1) * (GRID + 1));
  for (let iz = 0; iz <= GRID; iz++) {
    for (let ix = 0; ix <= GRID; ix++) {
      heights[iz * (GRID + 1) + ix] = shapedHeight(-HALF + ix * CELL, -HALF + iz * CELL);
    }
  }

  /** Altura del suelo en (x, z). Exacta respecto a los triángulos de la malla. */
  function heightAt(x, z) {
    const gx = clamp((x + HALF) / CELL, 0, GRID - 1e-4);
    const gz = clamp((z + HALF) / CELL, 0, GRID - 1e-4);
    const ix = Math.floor(gx), iz = Math.floor(gz);
    const fx = gx - ix, fz = gz - iz;
    const W = GRID + 1;
    const h00 = heights[iz * W + ix], h10 = heights[iz * W + ix + 1];
    const h01 = heights[(iz + 1) * W + ix], h11 = heights[(iz + 1) * W + ix + 1];
    // PlaneGeometry divide cada celda por la diagonal (0,1)-(1,0)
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

  // Caminos de tierra (del claro hacia cada zona) y senderos angostos que serpentean por la isla.
  // pathDist devuelve una distancia normalizada: < 1 = encima del camino.
  const PATHS = [];
  (function buildPaths() {
    function addPath(pts, hw) {
      let minX = 1e9, maxX = -1e9, minZ = 1e9, maxZ = -1e9;
      pts.forEach(([x, z]) => { minX = Math.min(minX, x); maxX = Math.max(maxX, x); minZ = Math.min(minZ, z); maxZ = Math.max(maxZ, z); });
      PATHS.push({ pts, hw, minX: minX - hw * 2, maxX: maxX + hw * 2, minZ: minZ - hw * 2, maxZ: maxZ + hw * 2 });
    }
    // Caminos principales con curva suave
    for (let i = 1; i < POIS.length; i++) {
      const p = POIS[i], len = Math.hypot(p.x, p.z), nx = -p.z / len, nz = p.x / len;
      const pts = [];
      for (let k = 0; k <= 14; k++) {
        const t = k / 14, wob = Math.sin(t * Math.PI * 2 + i) * 4.5 * Math.sin(t * Math.PI);
        pts.push([p.x * t + nx * wob, p.z * t + nz * wob]);
      }
      addPath(pts, 2.6);
    }
    // Senderos que serpentean (caminata aleatoria suave, siempre sobre tierra)
    const r = mulberry32(777001);
    for (let n = 0, tries = 0; n < 9 && tries < 200; tries++) {
      let x = (r() * 2 - 1) * 85, z = (r() * 2 - 1) * 85;
      if (Math.hypot(x, z) > coastRadiusAt(x, z) * 0.75) continue;
      let ang = r() * Math.PI * 2;
      const pts = [[x, z]];
      for (let k = 0; k < 12; k++) {
        ang += (r() - 0.5) * 0.9;
        x += Math.cos(ang) * 5.5; z += Math.sin(ang) * 5.5;
        if (Math.hypot(x, z) > coastRadiusAt(x, z) * 0.82) break;
        pts.push([x, z]);
      }
      if (pts.length >= 6) { addPath(pts, 1.25); n++; }
    }
  })();

  function pathDist(x, z) {
    let best = 1e9;
    for (let i = 0; i < PATHS.length; i++) {
      const P = PATHS[i];
      if (x < P.minX || x > P.maxX || z < P.minZ || z > P.maxZ) continue;
      const pts = P.pts;
      for (let k = 0; k < pts.length - 1; k++) {
        const ax = pts[k][0], az = pts[k][1], bx = pts[k + 1][0], bz = pts[k + 1][1];
        const vx = bx - ax, vz = bz - az, l2 = vx * vx + vz * vz;
        const t = l2 > 0 ? clamp(((x - ax) * vx + (z - az) * vz) / l2, 0, 1) : 0;
        const d = Math.hypot(x - (ax + vx * t), z - (az + vz * t)) / P.hw;
        if (d < best) best = d;
      }
    }
    return best;
  }

  function nearPoi(x, z, extra = 0) {
    for (let i = 0; i < POIS.length; i++) {
      const p = POIS[i];
      if (Math.hypot(x - p.x, z - p.z) < p.radius + extra) return p;
    }
    return null;
  }

  // ------------------------------------------------------------
  // Construcción del mapa
  // ------------------------------------------------------------
  function buildBattleRoyaleMap(ctx) {
    const { scene, envMeshes, mapColliders, walkableRamps, ambientLight, hemiLight, dirLight } = ctx;

    const minimapBuildings = [];
    const lootSpawns = [];
    const chestSpawns = [];
    const animatedProps = [];
    const rng = mulberry32(20261220);
    const dummy = new THREE.Object3D();
    const col = new THREE.Color();

    // Cielo de día despejado + niebla suave (ayuda al rendimiento en celular)
    scene.background = new THREE.Color(0x8fc8f0);
    scene.fog = new THREE.Fog(0xa9d4f2, 70, IS_MOBILE ? 170 : 230);

    if (ambientLight) { ambientLight.color.setHex(0xffffff); ambientLight.intensity = 0.3; }
    if (hemiLight) { hemiLight.color.setHex(0xdff1ff); hemiLight.groundColor.setHex(0x3e5230); hemiLight.intensity = 0.42; }
    if (dirLight) { dirLight.color.setHex(0xfff1d6); dirLight.intensity = 1.0; dirLight.position.set(120, 95, 55); }

    // Materiales compartidos
    const matStone = new THREE.MeshStandardMaterial({ color: 0x8a8f86, roughness: 0.95, metalness: 0.02, flatShading: true });
    const matStoneDark = new THREE.MeshStandardMaterial({ color: 0x5d625c, roughness: 0.95, metalness: 0.02, flatShading: true });
    const matWood = new THREE.MeshStandardMaterial({ color: 0x7a5236, roughness: 0.9, metalness: 0.0 });
    const matWoodDark = new THREE.MeshStandardMaterial({ color: 0x4e3424, roughness: 0.9, metalness: 0.0 });
    const matRoof = new THREE.MeshStandardMaterial({ color: 0x2f3a4a, roughness: 0.75, metalness: 0.2 });
    const matGold = new THREE.MeshStandardMaterial({ color: 0xd9a036, roughness: 0.35, metalness: 0.7 });
    const matCyanGlow = new THREE.MeshStandardMaterial({ color: 0x38e8ff, emissive: 0x0ea5e9, emissiveIntensity: 1.1, roughness: 0.25 });
    const matAmberGlow = new THREE.MeshStandardMaterial({ color: 0xfbbf24, emissive: 0xd97706, emissiveIntensity: 0.9, roughness: 0.3 });
    const matCrate = new THREE.MeshStandardMaterial({ color: 0x1d4ed8, roughness: 0.6, metalness: 0.35 });
    const matCrateTrim = new THREE.MeshStandardMaterial({ color: 0xf6d57a, roughness: 0.4, metalness: 0.6 });

    function addMesh(mesh) {
      scene.add(mesh);
      envMeshes.push(mesh);
      return mesh;
    }

    function addSolidBox(x, y, z, w, h, d, mat, minimapColor = null, rotY = 0) {
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
      mesh.position.set(x, y + h / 2, z);
      mesh.rotation.y = rotY;
      addMesh(mesh);
      // Colisión AABB (si está girada se usa la caja envolvente)
      const c = Math.abs(Math.cos(rotY)), s = Math.abs(Math.sin(rotY));
      const hw = (w * c + d * s) / 2, hd = (w * s + d * c) / 2;
      mapColliders.push(new THREE.Box3(new THREE.Vector3(x - hw, y, z - hd), new THREE.Vector3(x + hw, y + h, z + hd)));
      if (minimapColor) minimapBuildings.push({ x, z, w: hw * 2, d: hd * 2, color: minimapColor });
      return mesh;
    }

    function addRamp(x, z, w, d, axis, lowEnd, highEnd, yStart, yEnd, mat) {
      const rise = yEnd - yStart;
      const run = Math.abs(highEnd - lowEnd);
      const len = Math.hypot(run, rise);
      const angle = Math.atan2(rise, run);
      const thickness = 0.28;
      const geo = axis === 'z' ? new THREE.BoxGeometry(w, thickness, len) : new THREE.BoxGeometry(len, thickness, d);
      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.set(x, (yStart + yEnd) / 2 - thickness * 0.45, z);
      const dir = highEnd > lowEnd ? 1 : -1;
      if (axis === 'z') mesh.rotation.x = -dir * angle; else mesh.rotation.z = dir * angle;
      addMesh(mesh);
      // Puntos de entrada/salida que usa la IA de los bots para subir y bajar
      const sgn = highEnd > lowEnd ? 1 : -1;
      const top = highEnd + sgn * 0.78, bottom = lowEnd - sgn * 0.85;
      walkableRamps.push({
        minX: x - w / 2, maxX: x + w / 2, minZ: z - d / 2, maxZ: z + d / 2,
        axis, startVal: lowEnd, endVal: highEnd, yStart, yEnd,
        centerX: x,
        topX: axis === 'z' ? x : top, topZ: axis === 'z' ? top : z,
        bottomX: axis === 'z' ? x : bottom, bottomZ: axis === 'z' ? bottom : z,
        boundsBox: new THREE.Box3(new THREE.Vector3(x - w / 2, yStart, z - d / 2), new THREE.Vector3(x + w / 2, yEnd + 0.95, z + d / 2))
      });
    }

    function addLootCrate(x, z, tier) {
      const y = heightAt(x, z);
      addSolidBox(x, y, z, 1.3, 1.0, 1.3, matCrate);
      const trim = new THREE.Mesh(new THREE.BoxGeometry(1.34, 0.14, 1.34), matCrateTrim);
      trim.position.set(x, y + 0.82, z);
      addMesh(trim);
      lootSpawns.push({ x: x + 1.6, z, y: heightAt(x + 1.6, z), tier });
    }

    // --------------------------------------------------------
    // 1. TERRENO (una malla, colores por vértice, estilo low-poly)
    // --------------------------------------------------------
    const groundGeo = new THREE.PlaneGeometry(ISLAND_SIZE, ISLAND_SIZE, GRID, GRID);
    groundGeo.rotateX(-Math.PI / 2);
    const pos = groundGeo.attributes.position;
    const colors = new Float32Array(pos.count * 3);
    const cSand = new THREE.Color(0xd9c690), cSandWet = new THREE.Color(0xb09c6a);
    const cGrassA = new THREE.Color(0x4d7634), cGrassB = new THREE.Color(0x5f843e);   // verdes base
    const cGrassDark = new THREE.Color(0x37602b), cMoss = new THREE.Color(0x426833);  // sombra de bosque
    const cDry = new THREE.Color(0x858a52), cLight = new THREE.Color(0x6e9046);       // pasto seco / claro
    const cDirt = new THREE.Color(0x8c6c45), cDirtLight = new THREE.Color(0xa1855a);
    const cRock = new THREE.Color(0x85877d), cPlaza = new THREE.Color(0x9c9073);
    const tmp = new THREE.Color();
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i), z = pos.getZ(i);
      const ix = Math.round((x + HALF) / CELL), iz = Math.round((z + HALF) / CELL);
      const h = heights[iz * (GRID + 1) + ix];
      pos.setY(i, h);

      // Mezcla de verdes a varias escalas (manchas grandes + medianas)
      col.copy(cGrassA).lerp(cGrassB, fbm(x / 22, z / 22, 555, 3));
      col.lerp(cLight, smoothstep(0.55, 0.8, fbm(x / 9 + 4, z / 9 - 2, 556, 2)) * 0.45);
      // Parches de pasto seco en zonas abiertas y altas
      const dry = fbm(x / 34 - 6, z / 34 + 8, 909, 3);
      col.lerp(cDry, smoothstep(0.58, 0.75, dry) * smoothstep(1.2, 3.5, h) * 0.6);
      // Bosques: verde más oscuro y con musgo
      const forest = fbm(x / 55 + 9, z / 55 - 4, 777, 3);
      if (forest > 0.5) col.lerp(valueNoise(x / 4, z / 4, 31) > 0.5 ? cGrassDark : cMoss, smoothstep(0.5, 0.7, forest) * 0.65);
      // Hondonadas un poquito más oscuras, cimas un poquito más claras
      col.multiplyScalar(0.92 + smoothstep(0.5, 5.5, h) * 0.12);
      // Caminos y senderos de tierra (bordes irregulares)
      const pd = pathDist(x, z) + (valueNoise(x / 2.2, z / 2.2, 71) - 0.5) * 0.5;
      if (pd < 1.35) col.lerp(tmp.copy(cDirt).lerp(cDirtLight, valueNoise(x / 3, z / 3, 72)), smoothstep(1.35, 0.7, pd) * 0.9);
      // Plazas de las zonas
      const poi = nearPoi(x, z, 0);
      if (poi) {
        const dd = Math.hypot(x - poi.x, z - poi.z) / poi.radius;
        col.lerp(poi.id === 'playa' ? cSand : cPlaza, smoothstep(1.0, 0.65, dd) * (poi.id === 'playa' ? 0.9 : 0.5));
      }
      // Playa y orilla
      if (h < 0.8) col.lerp(cSand, smoothstep(0.8, 0.4, h));
      if (h < 0.05) col.lerp(cSandWet, smoothstep(0.05, -0.3, h));
      // Variación por vértice: le da el "facetado" low-poly con tonos distintos
      col.multiplyScalar(0.95 + hash2(ix, iz, 4242) * 0.1);
      colors[i * 3] = col.r; colors[i * 3 + 1] = col.g; colors[i * 3 + 2] = col.b;
    }
    // Roca en pendientes (segunda pasada, ya con alturas puestas)
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i), z = pos.getZ(i);
      const sl = slopeAt(x, z);
      if (sl > 0.3 && pos.getY(i) > 0.8) {
        col.setRGB(colors[i * 3], colors[i * 3 + 1], colors[i * 3 + 2]).lerp(cRock, smoothstep(0.3, 0.55, sl) * 0.75);
        colors[i * 3] = col.r; colors[i * 3 + 1] = col.g; colors[i * 3 + 2] = col.b;
      }
    }
    groundGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    groundGeo.computeVertexNormals();
    const ground = new THREE.Mesh(groundGeo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, metalness: 0.0, flatShading: true }));
    ground.receiveShadow = true;
    addMesh(ground);

    // Agua
    const water = new THREE.Mesh(
      new THREE.PlaneGeometry(900, 900),
      new THREE.MeshStandardMaterial({ color: 0x1f8fb8, roughness: 0.18, metalness: 0.35, transparent: true, opacity: 0.86 })
    );
    water.rotation.x = -Math.PI / 2;
    water.position.y = WATER_Y;
    addMesh(water);
    animatedProps.push({ water, t: 0 });

    // --------------------------------------------------------
    // 2. BORDE DE ENERGÍA (circular, con colisión)
    // --------------------------------------------------------
    const borderMat = new THREE.MeshBasicMaterial({ color: 0x38e8ff, transparent: true, opacity: 0.14, side: THREE.DoubleSide, depthWrite: false });
    const border = new THREE.Mesh(new THREE.CylinderGeometry(BORDER_R, BORDER_R, 40, 96, 1, true), borderMat);
    border.position.y = 18;
    addMesh(border);
    animatedProps.push({ border, t: 0 });
    const SEG = 96;
    for (let i = 0; i < SEG; i++) {
      const a = (i / SEG) * Math.PI * 2;
      const bx = Math.cos(a) * (BORDER_R + 0.8), bz = Math.sin(a) * (BORDER_R + 0.8);
      const s = 4.4;
      mapColliders.push(new THREE.Box3(new THREE.Vector3(bx - s, -5, bz - s), new THREE.Vector3(bx + s, 60, bz + s)));
    }

    // --------------------------------------------------------
    // 3. ZONAS
    // --------------------------------------------------------
    // 3.1 CLARO CRONAL (centro): círculo de piedras antiguas + monolito brillante
    {
      const p = POIS[0], y = p.flatY;
      addSolidBox(0, y, 0, 3.2, 9, 3.2, matStoneDark, '#38e8ff');
      const glow = new THREE.Mesh(new THREE.BoxGeometry(3.3, 0.35, 3.3), matCyanGlow);
      glow.position.set(0, y + 6.5, 0);
      addMesh(glow);
      const ring = new THREE.Mesh(new THREE.TorusGeometry(3.6, 0.2, 10, 40), matCyanGlow);
      ring.position.set(0, y + 11, 0);
      addMesh(ring);
      const ring2 = new THREE.Mesh(new THREE.TorusGeometry(2.6, 0.16, 10, 32), matGold);
      ring2.position.set(0, y + 11, 0);
      addMesh(ring2);
      animatedProps.push({ mesh: ring, rx: 0.4, ry: 0.9 });
      animatedProps.push({ mesh: ring2, rx: -0.6, ry: -0.7 });
      // Círculo de piedras (cobertura)
      for (let i = 0; i < 10; i++) {
        const a = (i / 10) * Math.PI * 2 + 0.3;
        const r = 13.5;
        const sx = Math.cos(a) * r, sz = Math.sin(a) * r;
        const h = 2.0 + (i % 3) * 0.6;
        addSolidBox(sx, y, sz, 1.6, h, 1.0, matStone, '#9ca3af', -a);
      }
      chestSpawns.push({ x: -4.5, z: 4.5, y, legendary: true });
      chestSpawns.push({ x: 4.5, z: -4.5, y, legendary: true });
      lootSpawns.push({ x: 6, z: 6, y, tier: 'high' }, { x: -6, z: -6, y, tier: 'high' }, { x: 0, z: 9, y, tier: 'mid' });
    }

    // 3.2 BOSQUE NORTE: cabaña de cazador transitable + torre de vigía de madera
    {
      const p = POIS[1], y = p.flatY;
      const cx = p.x - 5, cz = p.z, w = 9, d = 7, h = 3.4, t = 0.4, door = 2.4;
      addSolidBox(cx - w / 2 + t / 2, y, cz, t, h, d, matWood, '#a16207');
      addSolidBox(cx + w / 2 - t / 2, y, cz, t, h, d, matWood);
      const seg = (w - door) / 2;
      addSolidBox(cx - w / 2 + seg / 2, y, cz - d / 2 + t / 2, seg, h, t, matWood);
      addSolidBox(cx + w / 2 - seg / 2, y, cz - d / 2 + t / 2, seg, h, t, matWood);
      addSolidBox(cx - w / 2 + seg / 2, y, cz + d / 2 - t / 2, seg, h, t, matWood);
      addSolidBox(cx + w / 2 - seg / 2, y, cz + d / 2 - t / 2, seg, h, t, matWood);
      addSolidBox(cx, y + h, cz, w + 0.8, 0.3, d + 0.8, matRoof);
      minimapBuildings.push({ x: cx, z: cz, w, d, color: '#a16207' });
      chestSpawns.push({ x: cx, z: cz, y, legendary: false });

      // Torre de vigía con rampa
      const tx = p.x + 9, tz = p.z - 2, th = 4.2;
      [[-1.6, -1.6], [1.6, -1.6], [-1.6, 1.6], [1.6, 1.6]].forEach(([ox, oz]) => addSolidBox(tx + ox, y, tz + oz, 0.4, th, 0.4, matWoodDark));
      addSolidBox(tx, y + th, tz, 4.2, 0.3, 4.2, matWood, '#a16207');
      addSolidBox(tx - 2.0, y + th + 0.3, tz, 0.2, 1.0, 4.2, matWoodDark);
      addSolidBox(tx + 2.0, y + th + 0.3, tz, 0.2, 1.0, 4.2, matWoodDark);
      addSolidBox(tx, y + th + 0.3, tz - 2.0, 4.2, 1.0, 0.2, matWoodDark);
      addRamp(tx, tz + 7.3, 2.6, 10, 'z', tz + 12.3, tz + 2.3, y, y + th + 0.3, matWood);
      lootSpawns.push({ x: tx, z: tz, y: y + th + 0.3, tier: 'high' });
      lootSpawns.push({ x: cx + 2, z: cz + 1.5, y, tier: 'mid' }, { x: p.x, z: p.z + 10, y, tier: 'low' });
    }

    // 3.3 COLINAS DEL ESTE: afloramientos de roca + mirador de piedra con rampa
    {
      const p = POIS[2], y = p.flatY;
      addSolidBox(p.x, y, p.z, 7, 2.6, 7, matStoneDark, '#f6d57a');
      addSolidBox(p.x - 3.2, y + 2.6, p.z, 0.6, 1.1, 7, matStone);
      addSolidBox(p.x, y + 2.6, p.z + 3.2, 7, 1.1, 0.6, matStone);
      addRamp(p.x + 7.8, p.z, 9, 3, 'x', p.x + 12.3, p.x + 3.5, y, y + 2.6, matStone);
      chestSpawns.push({ x: p.x, z: p.z - 1, y: y + 2.6, legendary: false });
      lootSpawns.push({ x: p.x + 1.5, z: p.z + 1.5, y: y + 2.6, tier: 'high' }, { x: p.x - 9, z: p.z - 8, y, tier: 'mid' });
    }

    // 3.4 PLAYA OESTE: muelle de madera + cajas de suministros
    {
      const p = POIS[3], y = p.flatY;
      const dockX = p.x - 22;
      addSolidBox(dockX, Math.max(WATER_Y, heightAt(dockX, p.z)) + 0.1, p.z, 16, 0.3, 3.2, matWood, '#a16207');
      for (let i = -7; i <= 7; i += 3.5) {
        addSolidBox(dockX + i, SEABED_Y - 0.5, p.z - 1.5, 0.35, 1.3, 0.35, matWoodDark);
        addSolidBox(dockX + i, SEABED_Y - 0.5, p.z + 1.5, 0.35, 1.3, 0.35, matWoodDark);
      }
      addSolidBox(p.x + 2, y, p.z - 5, 2.6, 2.2, 5.5, matCrate, '#3b82f6');
      addSolidBox(p.x - 4, y, p.z + 5, 5.5, 2.2, 2.6, matCrate, '#3b82f6');
      chestSpawns.push({ x: p.x - 3, z: p.z - 2, y, legendary: false });
      lootSpawns.push({ x: dockX - 5, z: p.z, y: Math.max(WATER_Y, heightAt(dockX, p.z)) + 0.4, tier: 'mid' }, { x: p.x + 4, z: p.z + 2, y, tier: 'low' });
    }

    // 3.5 RUINAS DEL SUR: arco del portal antiguo + muros en ruinas
    {
      const p = POIS[4], y = p.flatY;
      addSolidBox(p.x - 7, y, p.z + 4, 2.2, 9, 2.2, matStone, '#f59e0b');
      addSolidBox(p.x + 7, y, p.z + 4, 2.2, 9, 2.2, matStone, '#f59e0b');
      const arch = new THREE.Mesh(new THREE.TorusGeometry(7, 0.65, 10, 28, Math.PI), matAmberGlow);
      arch.position.set(p.x, y + 8.6, p.z + 4);
      addMesh(arch);
      [[-15, -6, 7, 2.6, 1.2], [15, -6, 7, 2.6, 1.2], [-13, 12, 1.3, 3.0, 7], [13, 12, 1.3, 3.0, 7], [0, -12, 8, 2.0, 1.2], [-5, 16, 5, 1.6, 1.2]]
        .forEach(([ox, oz, w, h, d]) => addSolidBox(p.x + ox, y, p.z + oz, w, h, d, matStone, '#d97706'));
      chestSpawns.push({ x: p.x, z: p.z + 4, y, legendary: false });
      lootSpawns.push({ x: p.x - 9, z: p.z, y, tier: 'high' }, { x: p.x + 9, z: p.z, y, tier: 'high' }, { x: p.x, z: p.z - 6, y, tier: 'mid' });
    }

    // --------------------------------------------------------
    // 4. NATURALEZA (todo con InstancedMesh: pocas draw calls)
    // --------------------------------------------------------
    const forestAt = (x, z) => fbm(x / 55 + 9, z / 55 - 4, 777, 3);
    const nearNorthForest = (x, z) => Math.hypot(x - POIS[1].x, z - POIS[1].z) < 46;
    const randLand = (margin) => [(rng() * 2 - 1) * (BORDER_R - margin), (rng() * 2 - 1) * (BORDER_R - margin)];

    function goodSpot(x, z, poiMargin, pathMargin, minH = 0.65) {
      if (!isLand(x, z, 0.9)) return false;
      if (heightAt(x, z) < minH) return false;            // no en la playa
      if (nearPoi(x, z, poiMargin)) return false;
      if (pathDist(x, z) < pathMargin) return false;       // 1 = borde del camino
      return true;
    }

    // Rejilla espacial para separar árboles rápido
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

    function finishInstanced(mesh, cast = false) {
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
      mesh.castShadow = cast;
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

    const leafMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.85, flatShading: true });
    const barkMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.95, flatShading: true });
    const plantMat = new THREE.MeshLambertMaterial({ color: 0xffffff, side: THREE.DoubleSide });

    // 4.1 Árboles: pinos, árboles redondos, abedules y arbolitos jóvenes.
    //     Las copas empiezan por encima de los ojos (~2.4 m) para no tapar la vista al caminar.
    const pines = [], rounds = [], birches = [];
    const TREE_TARGET = IS_MOBILE ? 160 : 235;
    let treeCount = 0;
    for (let a = 0; a < 6000 && treeCount < TREE_TARGET; a++) {
      const [x, z] = randLand(8);
      if (!goodSpot(x, z, 6, 1.5)) continue;
      const forest = forestAt(x, z);
      const north = nearNorthForest(x, z);
      const keep = north ? 0.9 : forest > 0.56 ? 0.85 : forest > 0.48 ? 0.35 : 0.05; // bosques densos, praderas abiertas
      if (rng() > keep) continue;
      const young = rng() < 0.16;
      const minD = young ? 3.0 : 4.6;
      if (!spaceFree(x, z, minD)) continue;
      spaceAdd(x, z, minD);
      const t = { x, z, y: heightAt(x, z) - 0.12, r: rng() * Math.PI * 2, s: young ? 0.5 + rng() * 0.15 : 0.82 + rng() * 0.28 };
      const roll = rng();
      if (north || forest > 0.6) (roll < 0.62 ? pines : roll < 0.84 ? rounds : birches).push(t);
      else (roll < 0.25 ? pines : roll < 0.65 ? rounds : birches).push(t);
      treeCount++;
    }

    const trunkGeo = new THREE.CylinderGeometry(0.2, 0.32, 3.0, 6); trunkGeo.translate(0, 1.5, 0);
    const pineLowGeo = new THREE.ConeGeometry(1.65, 3.6, 7); pineLowGeo.translate(0, 4.2, 0);
    const pineTopGeo = new THREE.ConeGeometry(1.1, 2.8, 7); pineTopGeo.translate(0, 5.9, 0);
    const roundGeo = new THREE.IcosahedronGeometry(1.85, 0); roundGeo.scale(1, 0.85, 1); roundGeo.translate(0, 4.2, 0);
    const birchTrunkGeo = new THREE.CylinderGeometry(0.11, 0.16, 4.4, 5); birchTrunkGeo.translate(0, 2.2, 0);
    const birchCrownGeo = new THREE.IcosahedronGeometry(1.15, 0); birchCrownGeo.scale(0.9, 1.25, 0.9); birchCrownGeo.translate(0, 4.7, 0);

    const pineCols = [0x2e5a36, 0x355f3a, 0x2a5233, 0x3b6640, 0x31583a];
    const roundCols = [0x4f7f36, 0x5a8a3d, 0x46752f, 0x67913f, 0x547f3a];
    const birchCols = [0x7d9c45, 0x8aa64c, 0x6f9240, 0x95a850];
    const trunkCols = [0x6b4a30, 0x5e412b, 0x74513a];

    const thick = pines.concat(rounds);
    const trunks = new THREE.InstancedMesh(trunkGeo, barkMat, thick.length);
    thick.forEach((t, i) => setInst(trunks, i, t.x, t.y, t.z, t.r, t.s, t.s, t.s, trunkCols[i % 3]));
    const pineLow = new THREE.InstancedMesh(pineLowGeo, leafMat, pines.length);
    const pineTop = new THREE.InstancedMesh(pineTopGeo, leafMat, pines.length);
    pines.forEach((t, i) => {
      const c = pineCols[(i * 3) % pineCols.length];
      setInst(pineLow, i, t.x, t.y, t.z, t.r, t.s, t.s * (0.95 + (i % 4) * 0.05), t.s, c);
      setInst(pineTop, i, t.x, t.y, t.z, t.r, t.s, t.s * (0.95 + (i % 4) * 0.05), t.s, c, 1.12);
    });
    const roundCrowns = new THREE.InstancedMesh(roundGeo, leafMat, rounds.length);
    rounds.forEach((t, i) => {
      const autumn = i % 13 === 5;   // de vez en cuando un árbol con tonos de otoño
      setInst(roundCrowns, i, t.x, t.y, t.z, t.r, t.s, t.s, t.s, autumn ? 0xa8893c : roundCols[(i * 7) % roundCols.length]);
    });
    const birchTrunks = new THREE.InstancedMesh(birchTrunkGeo, barkMat, birches.length);
    const birchCrowns = new THREE.InstancedMesh(birchCrownGeo, leafMat, birches.length);
    birches.forEach((t, i) => {
      setInst(birchTrunks, i, t.x, t.y, t.z, t.r, t.s, t.s, t.s, 0xd6d0c2);
      setInst(birchCrowns, i, t.x, t.y, t.z, t.r, t.s, t.s, t.s, birchCols[i % birchCols.length]);
    });
    [trunks, pineLow, pineTop, roundCrowns, birchTrunks, birchCrowns].forEach((m) => finishInstanced(m, true));
    // Colisión de troncos (cobertura real)
    pines.concat(rounds, birches).forEach((t) => {
      const r = (birches.includes(t) ? 0.22 : 0.36) * t.s;
      mapColliders.push(new THREE.Box3(new THREE.Vector3(t.x - r, t.y - 0.2, t.z - r), new THREE.Vector3(t.x + r, t.y + 3.2 * t.s, t.z + r)));
    });

    // 4.2 Troncos caídos y tocones (en bosques y bordes de bosque)
    const logs = [], stumps = [];
    for (let a = 0; a < 3000 && logs.length < (IS_MOBILE ? 14 : 22); a++) {
      const [x, z] = randLand(12);
      if (!goodSpot(x, z, 4, 1.6) || forestAt(x, z) < 0.45 || !spaceFree(x, z, 3.5)) continue;
      const len = 3 + rng() * 2.6, yaw = rng() * Math.PI;
      const ex = Math.cos(yaw) * len / 2, ez = -Math.sin(yaw) * len / 2;
      const y = Math.min(heightAt(x + ex, z + ez), heightAt(x - ex, z - ez), heightAt(x, z)) + 0.22;
      spaceAdd(x, z, 3.5);
      logs.push({ x, z, y, len, yaw, ex, ez, s: 0.85 + rng() * 0.3 });
    }
    for (let a = 0; a < 3000 && stumps.length < (IS_MOBILE ? 16 : 26); a++) {
      const [x, z] = randLand(12);
      if (!goodSpot(x, z, 4, 1.4) || forestAt(x, z) < 0.42 || !spaceFree(x, z, 2.2)) continue;
      spaceAdd(x, z, 2.2);
      stumps.push({ x, z, y: heightAt(x, z) - 0.05, s: 0.8 + rng() * 0.5 });
    }
    const logGeo = new THREE.CylinderGeometry(0.3, 0.34, 1, 7); logGeo.rotateZ(Math.PI / 2);
    const logMesh = new THREE.InstancedMesh(logGeo, barkMat, logs.length);
    logs.forEach((l, i) => {
      dummy.position.set(l.x, l.y, l.z);
      dummy.rotation.set(0, l.yaw, (rng() - 0.5) * 0.06);
      dummy.scale.set(l.len, l.s, l.s);
      dummy.updateMatrix();
      logMesh.setMatrixAt(i, dummy.matrix);
      logMesh.setColorAt(i, col.setHex(i % 2 ? 0x5e432c : 0x6e5236));
      // colisión: 3 cajitas a lo largo del tronco (sirve de cobertura baja)
      for (let k = -1; k <= 1; k++) {
        const cx = l.x + l.ex * k * 0.66, cz = l.z + l.ez * k * 0.66, r = 0.45;
        mapColliders.push(new THREE.Box3(new THREE.Vector3(cx - r, l.y - 0.35, cz - r), new THREE.Vector3(cx + r, l.y + 0.3 * l.s, cz + r)));
      }
    });
    finishInstanced(logMesh, true);
    const stumpGeo = new THREE.CylinderGeometry(0.32, 0.42, 0.5, 7); stumpGeo.translate(0, 0.25, 0);
    const stumpMesh = new THREE.InstancedMesh(stumpGeo, barkMat, stumps.length);
    stumps.forEach((t, i) => {
      setInst(stumpMesh, i, t.x, t.y, t.z, rng() * 6.28, t.s, t.s * 0.9, t.s, i % 2 ? 0x6b4c31 : 0x7a5a3b);
      mapColliders.push(new THREE.Box3(new THREE.Vector3(t.x - 0.35 * t.s, t.y, t.z - 0.35 * t.s), new THREE.Vector3(t.x + 0.35 * t.s, t.y + 0.45, t.z + 0.35 * t.s)));
    });
    finishInstanced(stumpMesh);

    // 4.3 Arbustos (sin colisión: esconden pero no paran balas)
    const bushes = [];
    for (let a = 0; a < 3000 && bushes.length < (IS_MOBILE ? 110 : 170); a++) {
      const [x, z] = randLand(8);
      if (!goodSpot(x, z, 2, 1.1) || !spaceFree(x, z, 1.6)) continue;
      const f = forestAt(x, z);
      if (f < 0.42 && rng() < 0.45) continue;   // más arbustos cerca de los bosques
      bushes.push({ x, z, y: heightAt(x, z), s: 0.6 + rng() * 0.6 });
    }
    const bushGeo = new THREE.IcosahedronGeometry(1.0, 0); bushGeo.scale(1.2, 0.72, 1.2); bushGeo.translate(0, 0.42, 0);
    const bushMesh = new THREE.InstancedMesh(bushGeo, leafMat, bushes.length);
    const bushCols = [0x4b7634, 0x557f3a, 0x3f6a2f, 0x5e8540, 0x46703a];
    bushes.forEach((b, i) => setInst(bushMesh, i, b.x, b.y, b.z, rng() * 6.28, b.s, b.s * (0.8 + rng() * 0.4), b.s, bushCols[i % bushCols.length]));
    finishInstanced(bushMesh);

    // 4.4 Helechos (sombra de los bosques)
    const fernGeo = new THREE.BufferGeometry();
    {
      const v = [];
      for (let k = 0; k < 6; k++) {
        const a = (k / 6) * Math.PI * 2, c = Math.cos(a), sn = Math.sin(a), pc = Math.cos(a + 1.57) * 0.1, ps = Math.sin(a + 1.57) * 0.1;
        v.push(pc, 0.02, ps, -pc, 0.02, -ps, c * 0.75, 0.38, sn * 0.75);
      }
      fernGeo.setAttribute('position', new THREE.Float32BufferAttribute(v, 3));
      fernGeo.computeVertexNormals();
    }
    const ferns = [];
    for (let a = 0; a < 6000 && ferns.length < (IS_MOBILE ? 260 : 520); a++) {
      const [x, z] = randLand(8);
      if (forestAt(x, z) < 0.5 && !nearNorthForest(x, z)) continue;
      if (!goodSpot(x, z, 1, 1.0)) continue;
      ferns.push({ x, z });
    }
    const fernMesh = new THREE.InstancedMesh(fernGeo, plantMat, ferns.length);
    const fernCols = [0x3f6f30, 0x4a7a35, 0x36622b, 0x55833b];
    ferns.forEach((f, i) => { const sc = 0.8 + rng() * 0.7; setInst(fernMesh, i, f.x, heightAt(f.x, f.z) - 0.04, f.z, rng() * 6.28, sc, sc, sc, fernCols[i % 4]); });
    finishInstanced(fernMesh);

    // 4.5 Matas de pasto (más en praderas, menos en el bosque)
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
    const GRASS = IS_MOBILE ? 2200 : 5200;
    const grassPts = [];
    for (let a = 0; a < GRASS * 3 && grassPts.length < GRASS; a++) {
      const [x, z] = randLand(6);
      if (!isLand(x, z, 0.9) || heightAt(x, z) < 0.75 || pathDist(x, z) < 0.9 || nearPoi(x, z, -4)) continue;
      if (forestAt(x, z) > 0.6 && rng() < 0.6) continue;
      grassPts.push({ x, z, dry: fbm(x / 34 - 6, z / 34 + 8, 909, 3) > 0.6 });
    }
    const grass = new THREE.InstancedMesh(tuftGeo, plantMat, grassPts.length);
    const cG1 = new THREE.Color(0x4f7c33), cG2 = new THREE.Color(0x6a8c40), cGD = new THREE.Color(0x9a9a5a);
    grassPts.forEach((g, i) => {
      const sc = 0.7 + rng() * 0.6;
      dummy.position.set(g.x, heightAt(g.x, g.z) - 0.05, g.z); dummy.rotation.set(0, rng() * 6.28, 0); dummy.scale.setScalar(sc); dummy.updateMatrix();
      grass.setMatrixAt(i, dummy.matrix);
      col.copy(cG1).lerp(cG2, rng()); if (g.dry) col.lerp(cGD, 0.5 + rng() * 0.3);
      grass.setColorAt(i, col);
    });
    finishInstanced(grass);

    // 4.6 Flores en grupitos (praderas abiertas)
    const flowerHeadGeo = new THREE.IcosahedronGeometry(0.1, 0); flowerHeadGeo.translate(0, 0.3, 0);
    const flowerCols = [0xf2d14b, 0xf3f0e6, 0xb07cc6, 0xe58fb0, 0x8fb6e8, 0xe8964a];
    const flowerPts = [];
    const FLOWER_MAX = IS_MOBILE ? 450 : 950;
    for (let c = 0, tries = 0; c < 80 && tries < 1500 && flowerPts.length < FLOWER_MAX; tries++) {
      const [cx, cz] = randLand(10);
      if (!goodSpot(cx, cz, 0, 1.2, 0.9) || forestAt(cx, cz) > 0.5) continue;
      const hex = flowerCols[Math.floor(rng() * flowerCols.length)];
      const n = 7 + Math.floor(rng() * 9);
      for (let k = 0; k < n && flowerPts.length < FLOWER_MAX; k++) {
        const a = rng() * 6.28, r = Math.sqrt(rng()) * 2.3;
        const x = cx + Math.cos(a) * r, z = cz + Math.sin(a) * r;
        if (pathDist(x, z) < 1) continue;
        flowerPts.push({ x, z, hex: rng() < 0.85 ? hex : flowerCols[Math.floor(rng() * flowerCols.length)] });
      }
      c++;
    }
    const flowers = new THREE.InstancedMesh(flowerHeadGeo, new THREE.MeshLambertMaterial({ color: 0xffffff }), flowerPts.length);
    flowerPts.forEach((f, i) => { const sc = 0.8 + rng() * 0.5; setInst(flowers, i, f.x, heightAt(f.x, f.z) - 0.05, f.z, 0, sc, sc * (0.8 + rng() * 0.5), sc, f.hex); });
    finishInstanced(flowers);

    // 4.7 Juncos en la orilla
    const reedGeo = new THREE.BufferGeometry();
    {
      const v = [];
      for (let k = 0; k < 4; k++) {
        const a = (k / 4) * Math.PI * 2, ox = Math.cos(a) * 0.12, oz = Math.sin(a) * 0.12;
        v.push(ox - 0.04, 0, oz, ox + 0.04, 0, oz, ox * 2.2, 1.05 + k * 0.12, oz * 2.2);
      }
      reedGeo.setAttribute('position', new THREE.Float32BufferAttribute(v, 3));
      reedGeo.computeVertexNormals();
    }
    const reeds = [];
    for (let a = 0; a < 8000 && reeds.length < (IS_MOBILE ? 150 : 280); a++) {
      const [x, z] = randLand(4);
      const h = heightAt(x, z);
      if (h < 0.05 || h > 0.75 || nearPoi(x, z, 2) || pathDist(x, z) < 1) continue;
      reeds.push({ x, z, y: h });
    }
    const reedMesh = new THREE.InstancedMesh(reedGeo, plantMat, reeds.length);
    reeds.forEach((r, i) => { const sc = 0.7 + rng() * 0.6; setInst(reedMesh, i, r.x, r.y - 0.05, r.z, rng() * 6.28, sc, sc, sc, i % 2 ? 0x7d8f4a : 0x6f8642); });
    finishInstanced(reedMesh);

    // 4.8 Rocas (con colisión: buena cobertura) y piedritas decorativas
    const rocks = [];
    for (let a = 0; a < 3000 && rocks.length < 70; a++) {
      const [x, z] = randLand(10);
      if (!isLand(x, z, 0.92) || nearPoi(x, z, 4) || pathDist(x, z) < 1.4 || !spaceFree(x, z, 2.5)) continue;
      const big = rng() < 0.28;
      spaceAdd(x, z, 2.5);
      rocks.push({ x, z, y: heightAt(x, z), sx: (big ? 2.0 : 1.0) + rng() * 1.2, sy: (big ? 1.4 : 0.7) + rng() * 0.8, sz: (big ? 1.9 : 1.0) + rng() * 1.2 });
    }
    const rockGeo = new THREE.DodecahedronGeometry(1.0, 0);
    const rockMesh = new THREE.InstancedMesh(rockGeo, matStone, rocks.length);
    rocks.forEach((r, i) => {
      dummy.position.set(r.x, r.y + r.sy * 0.32, r.z);
      dummy.rotation.set(rng() * 0.5, rng() * 6.28, rng() * 0.5);
      dummy.scale.set(r.sx, r.sy, r.sz);
      dummy.updateMatrix();
      rockMesh.setMatrixAt(i, dummy.matrix);
      rockMesh.setColorAt(i, col.setHex(i % 3 ? 0x8a8c84 : 0x7c8078).multiplyScalar(0.85 + rng() * 0.3));
      mapColliders.push(new THREE.Box3(
        new THREE.Vector3(r.x - r.sx * 0.75, r.y - 0.3, r.z - r.sz * 0.75),
        new THREE.Vector3(r.x + r.sx * 0.75, r.y + r.sy * 1.15, r.z + r.sz * 0.75)
      ));
      if (r.sx > 2.0) minimapBuildings.push({ x: r.x, z: r.z, w: r.sx * 1.5, d: r.sz * 1.5, color: '#6b7280' });
    });
    finishInstanced(rockMesh, true);

    const pebbles = [];
    for (let a = 0; a < 4000 && pebbles.length < (IS_MOBILE ? 140 : 260); a++) {
      const [x, z] = randLand(6);
      if (!isLand(x, z, 0.93) || nearPoi(x, z, -2)) continue;
      const pd = pathDist(x, z);
      if (pd > 2.2 && rng() < 0.7) continue;   // más piedritas al borde de los caminos
      pebbles.push({ x, z });
    }
    const pebbleMesh = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(0.22, 0), matStone, pebbles.length);
    pebbles.forEach((p, i) => {
      const sc = 0.6 + rng() * 1.0;
      dummy.position.set(p.x, heightAt(p.x, p.z) + 0.04, p.z); dummy.rotation.set(rng(), rng() * 6.28, rng()); dummy.scale.set(sc, sc * 0.6, sc); dummy.updateMatrix();
      pebbleMesh.setMatrixAt(i, dummy.matrix);
      pebbleMesh.setColorAt(i, col.setHex(0x8e9088).multiplyScalar(0.8 + rng() * 0.35));
    });
    finishInstanced(pebbleMesh);

    // --------------------------------------------------------
    // 5. CAJAS DE LOOT REGADAS POR LA ISLA
    // --------------------------------------------------------
    const fieldLoot = [
      [-44, -40], [40, -44], [-40, 42], [44, 40],
      [-30, -96], [34, -92], [-26, 96], [30, 98],
      [-92, -44], [96, -40], [-90, 44], [92, 46],
      [-60, 0], [40, 0], [0, -40], [0, 40]
    ];
    fieldLoot.forEach(([fx, fz]) => {
      // si cae en mal sitio, se corre un poquito hacia el centro
      let x = fx, z = fz;
      for (let k = 0; k < 6 && (!isLand(x, z, 0.85) || nearPoi(x, z, 2)); k++) { x *= 0.88; z *= 0.88; }
      addLootCrate(x, z, 'low');
    });

    // --------------------------------------------------------
    // 6. SPAWNS DE JUGADOR Y BOTS (24, sobre tierra y bien separados)
    // --------------------------------------------------------
    const botSpawns = [];
    const srng = mulberry32(4242);
    for (let a = 0; a < 5000 && botSpawns.length < 24; a++) {
      const ang = srng() * Math.PI * 2;
      const rad = 30 + srng() * 70;
      const x = Math.cos(ang) * rad, z = Math.sin(ang) * rad;
      if (!isLand(x, z, 0.82) || nearPoi(x, z, 3)) continue;
      if (botSpawns.some((b) => Math.hypot(b.x - x, b.z - z) < 24)) continue;
      // que no quede encima de un árbol o roca
      const y = heightAt(x, z);
      if (mapColliders.some((b) => x > b.min.x - 0.6 && x < b.max.x + 0.6 && z > b.min.z - 0.6 && z < b.max.z + 0.6 && b.max.y > y + 0.4 && b.min.y < y + 2)) continue;
      botSpawns.push({ x, z, y, rotY: Math.atan2(-x, -z) });
    }

    return {
      phase: 1,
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
            p.mesh.rotation.x += p.rx * dt;
            p.mesh.rotation.y += p.ry * dt;
          } else if (p.water) {
            p.t += dt;
            p.water.position.y = WATER_Y + Math.sin(p.t * 0.8) * 0.05;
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
