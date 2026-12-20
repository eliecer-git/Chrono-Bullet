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
    // Lomitas suaves
    const hills = fbm(x / 40 + 3.1, z / 40 - 1.7, 1234, 4);
    let h = 0.55 + Math.pow(hills, 1.35) * 3.6;
    // Colinas del Este un poco más altas (buenas para francotiradores)
    h += 2.4 * Math.exp(-((x - 72) * (x - 72) + (z - 6) * (z - 6)) / (2 * 26 * 26));
    // Bajada suave hacia la playa
    const land = smoothstep(1.0, 0.78, t);
    h = lerp(0.12, h, land);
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

  // Caminos de tierra: del claro central hacia cada zona
  function pathDist(x, z) {
    let best = 1e9;
    for (let i = 1; i < POIS.length; i++) {
      const p = POIS[i];
      const len2 = p.x * p.x + p.z * p.z;
      let t = clamp((x * p.x + z * p.z) / len2, 0, 1);
      // leve curva para que no se vea tan recto
      const wob = Math.sin(t * Math.PI * 2 + i) * 4 * Math.sin(t * Math.PI);
      const px = p.x * t + (-p.z / Math.sqrt(len2)) * wob;
      const pz = p.z * t + (p.x / Math.sqrt(len2)) * wob;
      best = Math.min(best, Math.hypot(x - px, z - pz));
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

    if (ambientLight) { ambientLight.color.setHex(0xffffff); ambientLight.intensity = 0.36; }
    if (hemiLight) { hemiLight.color.setHex(0xdff1ff); hemiLight.groundColor.setHex(0x4a6a3a); hemiLight.intensity = 0.5; }
    if (dirLight) { dirLight.color.setHex(0xfff1d6); dirLight.intensity = 1.05; dirLight.position.set(90, 140, 50); }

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
      walkableRamps.push({ minX: x - w / 2, maxX: x + w / 2, minZ: z - d / 2, maxZ: z + d / 2, axis, startVal: lowEnd, endVal: highEnd, yStart, yEnd });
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
    const cSand = new THREE.Color(0xe2cf98), cSandWet = new THREE.Color(0xb9a571);
    const cGrassA = new THREE.Color(0x5f9e3c), cGrassB = new THREE.Color(0x7fb84a), cGrassDark = new THREE.Color(0x3f7a33);
    const cDirt = new THREE.Color(0x9a7a4e), cRock = new THREE.Color(0x8b8d84), cPlaza = new THREE.Color(0xa89a7c);
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i), z = pos.getZ(i);
      const ix = Math.round((x + HALF) / CELL), iz = Math.round((z + HALF) / CELL);
      const h = heights[iz * (GRID + 1) + ix];
      pos.setY(i, h);

      const n = fbm(x / 18, z / 18, 555, 3);
      col.copy(cGrassA).lerp(cGrassB, n);
      const forest = fbm(x / 55 + 9, z / 55 - 4, 777, 3);
      if (forest > 0.56) col.lerp(cGrassDark, smoothstep(0.56, 0.72, forest) * 0.7);
      // caminos de tierra
      const pd = pathDist(x, z);
      if (pd < 3.2) col.lerp(cDirt, smoothstep(3.2, 1.6, pd) * 0.85);
      // plazas de las zonas
      const poi = nearPoi(x, z, 0);
      if (poi) {
        const dd = Math.hypot(x - poi.x, z - poi.z) / poi.radius;
        col.lerp(poi.id === 'playa' ? cSand : cPlaza, smoothstep(1.0, 0.65, dd) * (poi.id === 'playa' ? 0.9 : 0.55));
      }
      // playa y orilla
      if (h < 0.75) col.lerp(cSand, smoothstep(0.75, 0.35, h));
      if (h < 0.05) col.lerp(cSandWet, smoothstep(0.05, -0.3, h));
      colors[i * 3] = col.r; colors[i * 3 + 1] = col.g; colors[i * 3 + 2] = col.b;
    }
    // Roca en pendientes (segunda pasada, ya con alturas puestas)
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i), z = pos.getZ(i);
      const s = slopeAt(x, z);
      if (s > 0.32 && pos.getY(i) > 0.8) {
        col.setRGB(colors[i * 3], colors[i * 3 + 1], colors[i * 3 + 2]).lerp(cRock, smoothstep(0.32, 0.55, s) * 0.8);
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
    // 4. NATURALEZA (InstancedMesh)
    // --------------------------------------------------------
    function goodSpot(x, z, poiMargin, pathMargin) {
      if (!isLand(x, z, 0.9)) return false;
      if (heightAt(x, z) < 0.6) return false;               // no en la playa
      if (nearPoi(x, z, poiMargin)) return false;
      if (pathDist(x, z) < pathMargin) return false;
      return true;
    }

    // 4.1 Árboles: pinos y árboles redondos, agrupados en bosques
    const pines = [], rounds = [];
    const TREE_TARGET = IS_MOBILE ? 170 : 260;
    for (let a = 0; a < 4000 && pines.length + rounds.length < TREE_TARGET; a++) {
      const x = (rng() * 2 - 1) * (BORDER_R - 8);
      const z = (rng() * 2 - 1) * (BORDER_R - 8);
      if (!goodSpot(x, z, 6, 4)) continue;
      const forest = fbm(x / 55 + 9, z / 55 - 4, 777, 3);
      const nearNorth = Math.hypot(x - POIS[1].x, z - POIS[1].z) < 46;
      const keep = forest > 0.52 || nearNorth ? 0.9 : 0.12;
      if (rng() > keep) continue;
      let ok = true;
      const all = pines.concat(rounds);
      for (let j = 0; j < all.length; j++) {
        if (Math.hypot(x - all[j].x, z - all[j].z) < 4.6) { ok = false; break; }
      }
      if (!ok) continue;
      const t = { x, z, y: heightAt(x, z), s: 0.8 + rng() * 0.6, r: rng() * Math.PI * 2 };
      (nearNorth || rng() < 0.55 ? pines : rounds).push(t);
    }

    const trunkGeo = new THREE.CylinderGeometry(0.26, 0.42, 2.6, 6);
    trunkGeo.translate(0, 1.3, 0);
    const pineGeo = new THREE.ConeGeometry(2.2, 5.6, 7);
    pineGeo.translate(0, 4.9, 0);
    const pineGeo2 = new THREE.ConeGeometry(1.6, 3.6, 7);
    pineGeo2.translate(0, 7.2, 0);
    const roundGeo = new THREE.IcosahedronGeometry(2.4, 0);
    roundGeo.scale(1, 0.9, 1);
    roundGeo.translate(0, 4.2, 0);
    const trunkMat = new THREE.MeshStandardMaterial({ color: 0x6b4a30, roughness: 0.95, flatShading: true });
    const leafMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.85, flatShading: true });

    const allTrees = pines.concat(rounds);
    const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, allTrees.length);
    const pineLow = new THREE.InstancedMesh(pineGeo, leafMat, pines.length);
    const pineTop = new THREE.InstancedMesh(pineGeo2, leafMat, pines.length);
    const roundCrowns = new THREE.InstancedMesh(roundGeo, leafMat, rounds.length);
    const pineCols = [0x2f6b3a, 0x2a5f34, 0x367a40, 0x24553a];
    const roundCols = [0x5c9e3a, 0x4f8f35, 0x72ad45, 0x8bb94a, 0xc9a53c]; // uno que otro amarillito de otoño

    function placeTree(t, idx, mesh) {
      dummy.position.set(t.x, t.y - 0.15, t.z);
      dummy.rotation.set(0, t.r, 0);
      dummy.scale.setScalar(t.s);
      dummy.updateMatrix();
      mesh.setMatrixAt(idx, dummy.matrix);
    }
    allTrees.forEach((t, i) => {
      placeTree(t, i, trunks);
      const r = 0.45 * t.s;
      mapColliders.push(new THREE.Box3(new THREE.Vector3(t.x - r, t.y - 0.2, t.z - r), new THREE.Vector3(t.x + r, t.y + 3.2 * t.s, t.z + r)));
    });
    pines.forEach((t, i) => {
      placeTree(t, i, pineLow);
      placeTree(t, i, pineTop);
      col.setHex(pineCols[i % pineCols.length]);
      pineLow.setColorAt(i, col);
      pineTop.setColorAt(i, col.multiplyScalar(1.12));
    });
    rounds.forEach((t, i) => {
      placeTree(t, i, roundCrowns);
      col.setHex(roundCols[(i * 7) % roundCols.length]);
      roundCrowns.setColorAt(i, col);
    });
    [trunks, pineLow, pineTop, roundCrowns].forEach((m) => {
      m.instanceMatrix.needsUpdate = true;
      if (m.instanceColor) m.instanceColor.needsUpdate = true;
      m.castShadow = true;
      addMesh(m);
    });

    // 4.2 Arbustos (sin colisión: esconden pero no tapan las balas)
    const bushes = [];
    for (let a = 0; a < 2500 && bushes.length < (IS_MOBILE ? 110 : 180); a++) {
      const x = (rng() * 2 - 1) * (BORDER_R - 8), z = (rng() * 2 - 1) * (BORDER_R - 8);
      if (!goodSpot(x, z, 2, 2.5)) continue;
      bushes.push({ x, z, y: heightAt(x, z), s: 0.7 + rng() * 0.7 });
    }
    const bushGeo = new THREE.IcosahedronGeometry(1.0, 0);
    bushGeo.scale(1.2, 0.75, 1.2);
    bushGeo.translate(0, 0.45, 0);
    const bushMesh = new THREE.InstancedMesh(bushGeo, leafMat, bushes.length);
    bushes.forEach((b, i) => {
      dummy.position.set(b.x, b.y, b.z);
      dummy.rotation.set(0, rng() * 6.28, 0);
      dummy.scale.setScalar(b.s);
      dummy.updateMatrix();
      bushMesh.setMatrixAt(i, dummy.matrix);
      col.setHex([0x4f8f35, 0x3f7f30, 0x5e9a3c][i % 3]);
      bushMesh.setColorAt(i, col);
    });
    bushMesh.instanceMatrix.needsUpdate = true;
    if (bushMesh.instanceColor) bushMesh.instanceColor.needsUpdate = true;
    addMesh(bushMesh);

    // 4.3 Matas de pasto (decorativas, 1 draw call)
    const tuftGeo = new THREE.BufferGeometry();
    {
      const v = [];
      for (let k = 0; k < 3; k++) {
        const a = (k / 3) * Math.PI;
        const dx = Math.cos(a) * 0.22, dz = Math.sin(a) * 0.22;
        const lean = (k - 1) * 0.12;
        v.push(-dx, 0, -dz, dx, 0, dz, lean, 0.42 + k * 0.06, lean * 0.5);
      }
      tuftGeo.setAttribute('position', new THREE.Float32BufferAttribute(v, 3));
      tuftGeo.computeVertexNormals();
    }
    const grassMat = new THREE.MeshLambertMaterial({ color: 0xffffff, side: THREE.DoubleSide });
    const GRASS = IS_MOBILE ? 2200 : 5000;
    const grassPts = [];
    for (let a = 0; a < GRASS * 3 && grassPts.length < GRASS; a++) {
      const x = (rng() * 2 - 1) * (BORDER_R - 6), z = (rng() * 2 - 1) * (BORDER_R - 6);
      if (!isLand(x, z, 0.9) || heightAt(x, z) < 0.7) continue;
      if (pathDist(x, z) < 2.2) continue;
      const p = nearPoi(x, z, -4);
      if (p) continue;
      grassPts.push({ x, z });
    }
    const grass = new THREE.InstancedMesh(tuftGeo, grassMat, grassPts.length);
    grassPts.forEach((g, i) => {
      dummy.position.set(g.x, heightAt(g.x, g.z) - 0.05, g.z);
      dummy.rotation.set(0, rng() * 6.28, 0);
      dummy.scale.setScalar(0.7 + rng() * 0.6);
      dummy.updateMatrix();
      grass.setMatrixAt(i, dummy.matrix);
      col.setHex(0x5d9a36).lerp(new THREE.Color(0x7fb347), rng());
      grass.setColorAt(i, col);
    });
    grass.instanceMatrix.needsUpdate = true;
    if (grass.instanceColor) grass.instanceColor.needsUpdate = true;
    addMesh(grass);

    // 4.4 Flores (puntitos de color en el pasto)
    const flowerGeo = new THREE.IcosahedronGeometry(0.13, 0);
    const flowerCount = IS_MOBILE ? 350 : 800;
    const flowers = new THREE.InstancedMesh(flowerGeo, new THREE.MeshLambertMaterial({ color: 0xffffff }), flowerCount);
    const fCols = [0xfde047, 0xf472b6, 0xffffff, 0x60a5fa];
    for (let i = 0; i < flowerCount; i++) {
      const g = grassPts[Math.floor(rng() * grassPts.length)];
      const x = g.x + (rng() - 0.5) * 1.5, z = g.z + (rng() - 0.5) * 1.5;
      dummy.position.set(x, heightAt(x, z) + 0.25, z);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.setScalar(1);
      dummy.updateMatrix();
      flowers.setMatrixAt(i, dummy.matrix);
      flowers.setColorAt(i, col.setHex(fCols[i % fCols.length]));
    }
    flowers.instanceMatrix.needsUpdate = true;
    if (flowers.instanceColor) flowers.instanceColor.needsUpdate = true;
    addMesh(flowers);

    // 4.5 Rocas (con colisión: buena cobertura)
    const rocks = [];
    for (let a = 0; a < 3000 && rocks.length < 75; a++) {
      const x = (rng() * 2 - 1) * (BORDER_R - 10), z = (rng() * 2 - 1) * (BORDER_R - 10);
      if (!isLand(x, z, 0.92) || nearPoi(x, z, 4) || pathDist(x, z) < 4) continue;
      const big = rng() < 0.3;
      rocks.push({ x, z, y: heightAt(x, z), sx: (big ? 2.2 : 1.1) + rng() * 1.3, sy: (big ? 1.6 : 0.8) + rng() * 0.9, sz: (big ? 2.0 : 1.0) + rng() * 1.3 });
    }
    const rockGeo = new THREE.DodecahedronGeometry(1.0, 0);
    const rockMesh = new THREE.InstancedMesh(rockGeo, matStone, rocks.length);
    rocks.forEach((r, i) => {
      dummy.position.set(r.x, r.y + r.sy * 0.35, r.z);
      dummy.rotation.set(rng() * 0.5, rng() * 6.28, rng() * 0.5);
      dummy.scale.set(r.sx, r.sy, r.sz);
      dummy.updateMatrix();
      rockMesh.setMatrixAt(i, dummy.matrix);
      rockMesh.setColorAt(i, col.setHex(0x8a8f86).multiplyScalar(0.8 + rng() * 0.35));
      mapColliders.push(new THREE.Box3(
        new THREE.Vector3(r.x - r.sx * 0.75, r.y - 0.3, r.z - r.sz * 0.75),
        new THREE.Vector3(r.x + r.sx * 0.75, r.y + r.sy * 1.2, r.z + r.sz * 0.75)
      ));
      if (r.sx > 2.2) minimapBuildings.push({ x: r.x, z: r.z, w: r.sx * 1.5, d: r.sz * 1.5, color: '#6b7280' });
    });
    rockMesh.instanceMatrix.needsUpdate = true;
    if (rockMesh.instanceColor) rockMesh.instanceColor.needsUpdate = true;
    rockMesh.castShadow = true;
    addMesh(rockMesh);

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
