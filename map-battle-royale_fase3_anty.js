/**
 * CHRONO-BULLET — MAPA BATTLE ROYALE (ISLA CYBER-TÁCTICA 260m x 260m)
 *
 * Módulo independiente que construye la isla abierta con 5 Zonas con Nombre (POIs),
 * edificios transitables, rampas, naturaleza instanciada (InstancedMesh) y metadatos
 * para el Minimapa 2D, spawns de loot, cofres y combatientes (Jugador + Bots IA).
 */
(function () {
  'use strict';

  const ISLAND_SIZE = 260;
  const HALF = ISLAND_SIZE / 2; // 130m

  const POIS = [
    { id: 'torre',     name: 'TORRE CRONAL',      x: 0,   z: 0,   radius: 30, tier: 'high', color: '#f6d57a' },
    { id: 'hangares',  name: 'BASE DE HANGARES',  x: 0,   z: -78, radius: 34, tier: 'mid',  color: '#38e8ff' },
    { id: 'neon',      name: 'DISTRITO NEÓN',     x: 78,  z: 0,   radius: 34, tier: 'mid',  color: '#c084fc' },
    { id: 'energia',   name: 'PLANTA DE ENERGÍA', x: -78, z: 0,   radius: 34, tier: 'mid',  color: '#22d3ee' },
    { id: 'ruinas',    name: 'RUINAS DEL PORTAL', x: 0,   z: 78,  radius: 34, tier: 'high', color: '#fbbf24' }
  ];

  // Semilla determinista para que la isla sea consistente entre partidas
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

  function createIslandGroundTexture() {
    const c = document.createElement('canvas');
    c.width = 1024;
    c.height = 1024;
    const ctx = c.getContext('2d');

    // Base césped táctico estilizado
    ctx.fillStyle = '#3b5a42';
    ctx.fillRect(0, 0, 1024, 1024);

    // Manchas sutiles de terreno y tierra
    const rng = mulberry32(1337);
    for (let i = 0; i < 650; i++) {
      const x = rng() * 1024;
      const y = rng() * 1024;
      const r = 10 + rng() * 44;
      const gr = ctx.createRadialGradient(x, y, 2, x, y, r);
      const warm = rng() < 0.35;
      gr.addColorStop(0, warm ? 'rgba(92, 96, 68, 0.28)' : 'rgba(42, 74, 52, 0.32)');
      gr.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = gr;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }

    // Borde costero de arena clara alrededor de la isla
    ctx.strokeStyle = '#b9a67e';
    ctx.lineWidth = 46;
    ctx.strokeRect(23, 23, 978, 978);

    // Avenidas principales de concreto en cruz conectando los 5 POIs
    ctx.fillStyle = '#3d4756';
    ctx.fillRect(486, 95, 52, 834);  // Norte <-> Sur
    ctx.fillRect(95, 486, 834, 52);  // Oeste <-> Este

    // Líneas tácticas cian/amarillas en las avenidas
    ctx.strokeStyle = 'rgba(246, 213, 122, 0.45)';
    ctx.lineWidth = 3;
    ctx.setLineDash([16, 14]);
    ctx.beginPath();
    ctx.moveTo(512, 110); ctx.lineTo(512, 914);
    ctx.moveTo(110, 512); ctx.lineTo(914, 512);
    ctx.stroke();
    ctx.setLineDash([]);

    // Explanadas de concreto en los 5 POIs
    const toPx = (v) => ((v + HALF) / ISLAND_SIZE) * 1024;
    const plazas = [
      { x: 0,   z: 0,   r: 105, fill: '#2c3544', ring: '#38e8ff' },
      { x: 0,   z: -78, r: 120, fill: '#353f4d', ring: '#94a3b8' },
      { x: 78,  z: 0,   r: 118, fill: '#2d3345', ring: '#a855f7' },
      { x: -78, z: 0,   r: 116, fill: '#2a3946', ring: '#22d3ee' },
      { x: 0,   z: 78,  r: 112, fill: '#454842', ring: '#f59e0b' }
    ];
    plazas.forEach((p) => {
      const px = toPx(p.x);
      const pz = toPx(p.z);
      ctx.fillStyle = p.fill;
      ctx.beginPath();
      ctx.arc(px, pz, p.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = p.ring;
      ctx.globalAlpha = 0.42;
      ctx.lineWidth = 4;
      ctx.stroke();
      ctx.globalAlpha = 1;
    });

    const tex = new THREE.CanvasTexture(c);
    tex.encoding = THREE.sRGBEncoding;
    tex.anisotropy = 4;
    return tex;
  }

  function buildBattleRoyaleMap(ctx) {
    const {
      scene,
      envMeshes,
      mapColliders,
      walkableRamps,
      ambientLight,
      hemiLight,
      dirLight
    } = ctx;

    const minimapBuildings = [];
    const lootSpawns = [];
    const chestSpawns = [];
    const animatedProps = [];

    // Cielo luminoso abierto estilo isla Battle Royale + niebla atmosférica lejana
    scene.background = new THREE.Color(0x7eb8e8);
    scene.fog = new THREE.FogExp2(0x9bc7ea, 0.0026);

    if (ambientLight) {
      ambientLight.color.setHex(0xffffff);
      ambientLight.intensity = 0.52;
    }
    if (hemiLight) {
      hemiLight.color.setHex(0xd8eeff);
      hemiLight.groundColor.setHex(0x3a4a38);
      hemiLight.intensity = 0.72;
    }
    if (dirLight) {
      dirLight.color.setHex(0xfff4dd);
      dirLight.intensity = 1.25;
      dirLight.position.set(85, 130, 60);
    }

    // Materiales compartidos (muy pocas llamadas y bajo consumo de memoria)
    const matConcrete = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.82, metalness: 0.12 });
    const matWallDark = new THREE.MeshStandardMaterial({ color: 0x263244, roughness: 0.72, metalness: 0.28 });
    const matWallLight = new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.75, metalness: 0.18 });
    const matRoof = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.68, metalness: 0.35 });
    const matGold = new THREE.MeshStandardMaterial({ color: 0xd9a036, roughness: 0.38, metalness: 0.65 });
    const matCyanGlow = new THREE.MeshStandardMaterial({
      color: 0x38e8ff, emissive: 0x0ea5e9, emissiveIntensity: 0.95, roughness: 0.25, metalness: 0.2
    });
    const matPurpleGlow = new THREE.MeshStandardMaterial({
      color: 0xc084fc, emissive: 0x9333ea, emissiveIntensity: 0.85, roughness: 0.28, metalness: 0.2
    });
    const matAmberGlow = new THREE.MeshStandardMaterial({
      color: 0xfbbf24, emissive: 0xd97706, emissiveIntensity: 0.85, roughness: 0.3, metalness: 0.3
    });
    const matStone = new THREE.MeshStandardMaterial({ color: 0x6b7069, roughness: 0.92, metalness: 0.05 });
    const matCrateBlue = new THREE.MeshStandardMaterial({ color: 0x1d4ed8, roughness: 0.6, metalness: 0.35 });
    const matCrateRed = new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.6, metalness: 0.35 });
    const matCrateOrange = new THREE.MeshStandardMaterial({ color: 0xc2410c, roughness: 0.65, metalness: 0.25 });

    function addMesh(mesh) {
      scene.add(mesh);
      envMeshes.push(mesh);
      return mesh;
    }

    function addSolidBox(x, y, z, w, h, d, mat, recordMinimapColor = null) {
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
      mesh.position.set(x, y + h / 2, z);
      addMesh(mesh);
      const box = new THREE.Box3(
        new THREE.Vector3(x - w / 2, y, z - d / 2),
        new THREE.Vector3(x + w / 2, y + h, z + d / 2)
      );
      mapColliders.push(box);
      if (recordMinimapColor) {
        minimapBuildings.push({ x, z, w, d, color: recordMinimapColor });
      }
      return mesh;
    }

    function addRamp(x, z, w, d, axis, lowEnd, highEnd, yStart, yEnd, mat) {
      // Construir cuña visual inclinada + registrar en walkableRamps
      const rise = yEnd - yStart;
      const run = Math.abs(highEnd - lowEnd);
      const len = Math.hypot(run, rise);
      const angle = Math.atan2(rise, run);
      const thickness = 0.28;

      const geo = axis === 'z'
        ? new THREE.BoxGeometry(w, thickness, len)
        : new THREE.BoxGeometry(len, thickness, d);
      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.set(x, (yStart + yEnd) / 2 - thickness * 0.45, z);
      const dir = highEnd > lowEnd ? 1 : -1;
      if (axis === 'z') {
        mesh.rotation.x = -dir * angle;
      } else {
        mesh.rotation.z = dir * angle;
      }
      addMesh(mesh);

      walkableRamps.push({
        minX: x - w / 2,
        maxX: x + w / 2,
        minZ: z - d / 2,
        maxZ: z + d / 2,
        axis,
        startVal: lowEnd,
        endVal: highEnd,
        yStart,
        yEnd
      });
    }

    // Edificio transitable con 2 puertas abiertas (Norte y Sur o Este y Oeste) + techo caminable
    function addBuilding(cx, cz, w, d, h, wallMat, trimMat, minimapColor, doorAxis = 'z') {
      const t = 0.55;
      const doorW = 3.2;
      if (doorAxis === 'z') {
        // Paredes laterales completas (Oeste y Este)
        addSolidBox(cx - w / 2 + t / 2, 0, cz, t, h, d, wallMat);
        addSolidBox(cx + w / 2 - t / 2, 0, cz, t, h, d, wallMat);
        // Paredes Norte y Sur con puerta central
        const segW = Math.max(1.2, (w - doorW) / 2);
        addSolidBox(cx - w / 2 + segW / 2, 0, cz - d / 2 + t / 2, segW, h, t, wallMat);
        addSolidBox(cx + w / 2 - segW / 2, 0, cz - d / 2 + t / 2, segW, h, t, wallMat);
        addSolidBox(cx - w / 2 + segW / 2, 0, cz + d / 2 - t / 2, segW, h, t, wallMat);
        addSolidBox(cx + w / 2 - segW / 2, 0, cz + d / 2 - t / 2, segW, h, t, wallMat);
      } else {
        // Paredes Norte y Sur completas
        addSolidBox(cx, 0, cz - d / 2 + t / 2, w, h, t, wallMat);
        addSolidBox(cx, 0, cz + d / 2 - t / 2, w, h, t, wallMat);
        // Paredes Oeste y Este con puerta central
        const segD = Math.max(1.2, (d - doorW) / 2);
        addSolidBox(cx - w / 2 + t / 2, 0, cz - d / 2 + segD / 2, t, h, segD, wallMat);
        addSolidBox(cx - w / 2 + t / 2, 0, cz + d / 2 - segD / 2, t, h, segD, wallMat);
        addSolidBox(cx + w / 2 - t / 2, 0, cz - d / 2 + segD / 2, t, h, segD, wallMat);
        addSolidBox(cx + w / 2 - t / 2, 0, cz + d / 2 - segD / 2, t, h, segD, wallMat);
      }
      // Techo sólido (caminable si se llega por rampa)
      addSolidBox(cx, h, cz, w + 0.3, 0.35, d + 0.3, matRoof);
      // Tira neón superior decorativa
      if (trimMat) {
        const trim = new THREE.Mesh(new THREE.BoxGeometry(w + 0.45, 0.16, d + 0.45), trimMat);
        trim.position.set(cx, h + 0.42, cz);
        addMesh(trim);
      }
      minimapBuildings.push({ x: cx, z: cz, w, d, color: minimapColor || '#64748b' });
    }

    // --------------------------------------------------------
    // 1. SUELO DE LA ISLA + OCÉANO + BORDE ENERGÉTICO PERIMETRAL
    // --------------------------------------------------------
    const oceanGeo = new THREE.PlaneGeometry(760, 760);
    const oceanMat = new THREE.MeshStandardMaterial({ color: 0x0c4a6e, roughness: 0.25, metalness: 0.45 });
    const ocean = new THREE.Mesh(oceanGeo, oceanMat);
    ocean.rotation.x = -Math.PI / 2;
    ocean.position.y = -0.35;
    addMesh(ocean);

    const groundTex = createIslandGroundTexture();
    const groundGeo = new THREE.PlaneGeometry(ISLAND_SIZE, ISLAND_SIZE);
    const groundMat = new THREE.MeshStandardMaterial({ map: groundTex, roughness: 0.92, metalness: 0.04 });
    const ground = new THREE.Mesh(groundGeo, groundMat);
    ground.rotation.x = -Math.PI / 2;
    ground.position.y = 0;
    addMesh(ground);

    // Muro costero bajo en los 4 bordes de la isla
    addSolidBox(0, 0, -HALF, ISLAND_SIZE, 1.4, 1.2, matConcrete);
    addSolidBox(0, 0,  HALF, ISLAND_SIZE, 1.4, 1.2, matConcrete);
    addSolidBox(-HALF, 0, 0, 1.2, 1.4, ISLAND_SIZE, matConcrete);
    addSolidBox( HALF, 0, 0, 1.2, 1.4, ISLAND_SIZE, matConcrete);

    // --------------------------------------------------------
    // 2. POI 1: TORRE CRONAL (CENTRO 0, 0) — PLATAFORMA ELEVADA + 4 RAMPAS + ANILLOS GIRATORIOS
    // --------------------------------------------------------
    const towerY = 3.6;
    addSolidBox(0, 0, 0, 18, towerY, 18, matWallDark, '#f6d57a');
    // 4 Rampas anchas N, S, E, O
    addRamp(0, -14.5, 4.6, 11, 'z', -20, -9, 0, towerY, matConcrete);
    addRamp(0,  14.5, 4.6, 11, 'z',  20,  9, 0, towerY, matConcrete);
    addRamp(-14.5, 0, 11, 4.6, 'x', -20, -9, 0, towerY, matConcrete);
    addRamp( 14.5, 0, 11, 4.6, 'x',  20,  9, 0, towerY, matConcrete);

    // 4 Parapetos de cobertura en la plataforma superior
    addSolidBox(-6.5, towerY, -6.5, 3.6, 1.25, 0.55, matGold);
    addSolidBox( 6.5, towerY, -6.5, 3.6, 1.25, 0.55, matGold);
    addSolidBox(-6.5, towerY,  6.5, 3.6, 1.25, 0.55, matGold);
    addSolidBox( 6.5, towerY,  6.5, 3.6, 1.25, 0.55, matGold);

    // Obelisco central + anillos cronales rotativos (landmark visible desde toda la isla)
    addSolidBox(0, towerY, 0, 2.8, 12.5, 2.8, matRoof);
    const spireRing1 = new THREE.Mesh(new THREE.TorusGeometry(4.4, 0.24, 10, 32), matCyanGlow);
    spireRing1.position.set(0, towerY + 9.2, 0);
    addMesh(spireRing1);
    const spireRing2 = new THREE.Mesh(new THREE.TorusGeometry(3.2, 0.18, 10, 28), matGold);
    spireRing2.position.set(0, towerY + 9.2, 0);
    spireRing2.rotation.x = Math.PI / 2.5;
    addMesh(spireRing2);
    animatedProps.push({ mesh: spireRing1, rx: 0.35, ry: 0.8 });
    animatedProps.push({ mesh: spireRing2, rx: -0.5, ry: -0.65 });

    // Loot y cofres legendarios en Torre Cronal
    chestSpawns.push({ x: -4.2, z: -4.2, y: towerY, legendary: true });
    chestSpawns.push({ x:  4.2, z:  4.2, y: towerY, legendary: true });
    lootSpawns.push({ x: -5.5, z:  4.5, y: towerY, tier: 'high' });
    lootSpawns.push({ x:  5.5, z: -4.5, y: towerY, tier: 'high' });
    lootSpawns.push({ x:  0,   z: -24,  y: 0,      tier: 'mid' });
    lootSpawns.push({ x:  0,   z:  24,  y: 0,      tier: 'mid' });

    // --------------------------------------------------------
    // 3. POI 2: BASE DE HANGARES (NORTE 0, -78)
    // --------------------------------------------------------
    addBuilding(-16, -80, 14, 20, 5.2, matWallLight, matCyanGlow, '#38e8ff', 'z');
    addBuilding( 16, -80, 14, 20, 5.2, matWallLight, matCyanGlow, '#38e8ff', 'z');
    // Contenedores tácticos en el patio central
    addSolidBox(-4.5, 0, -74, 3.0, 2.8, 7.2, matCrateBlue, '#3b82f6');
    addSolidBox( 5.0, 0, -84, 3.0, 2.8, 7.2, matCrateOrange, '#f97316');
    addSolidBox( 0.0, 0, -64, 7.2, 2.6, 2.8, matCrateRed, '#ef4444');
    // Torre de vigilancia con rampa
    addSolidBox(0, 0, -96, 7.5, 3.4, 7.5, matWallDark, '#64748b');
    addRamp(0, -88.2, 3.2, 8.2, 'z', -84.1, -92.3, 0, 3.4, matConcrete);

    chestSpawns.push({ x: -16, z: -80, y: 0, legendary: false });
    chestSpawns.push({ x:  16, z: -80, y: 0, legendary: false });
    lootSpawns.push({ x: -16, z: -74, y: 0, tier: 'mid' });
    lootSpawns.push({ x:  16, z: -86, y: 0, tier: 'mid' });
    lootSpawns.push({ x:   0, z: -96, y: 3.4, tier: 'high' });
    lootSpawns.push({ x:   0, z: -74, y: 0, tier: 'low' });
    lootSpawns.push({ x: -26, z: -72, y: 0, tier: 'low' });
    lootSpawns.push({ x:  26, z: -72, y: 0, tier: 'low' });

    // --------------------------------------------------------
    // 4. POI 3: DISTRITO NEÓN (ESTE +78, 0)
    // --------------------------------------------------------
    addBuilding(68, -14, 12, 12, 4.0, matWallDark, matPurpleGlow, '#a855f7', 'x');
    addBuilding(88, -14, 12, 14, 4.8, matWallDark, matCyanGlow,   '#38e8ff', 'z');
    addBuilding(68,  14, 12, 12, 4.0, matWallDark, matCyanGlow,   '#38e8ff', 'x');
    addBuilding(88,  14, 14, 12, 4.4, matWallDark, matPurpleGlow, '#a855f7', 'z');
    // Rampa al techo del edificio NE
    addRamp(68, -24.5, 3.0, 9.0, 'z', -29.0, -20.0, 0, 4.0, matConcrete);
    // Barricadas en la calle central del distrito
    addSolidBox(78, 0, -4, 4.5, 1.3, 0.8, matConcrete);
    addSolidBox(78, 0,  5, 4.5, 1.3, 0.8, matConcrete);

    chestSpawns.push({ x: 88, z: -14, y: 0, legendary: false });
    lootSpawns.push({ x: 68, z: -14, y: 0, tier: 'mid' });
    lootSpawns.push({ x: 68, z: -14, y: 4.35, tier: 'high' });
    lootSpawns.push({ x: 68, z:  14, y: 0, tier: 'mid' });
    lootSpawns.push({ x: 88, z:  14, y: 0, tier: 'mid' });
    lootSpawns.push({ x: 78, z:   0, y: 0, tier: 'low' });
    lootSpawns.push({ x: 56, z:   0, y: 0, tier: 'low' });

    // --------------------------------------------------------
    // 5. POI 4: PLANTA DE ENERGÍA (OESTE -78, 0)
    // --------------------------------------------------------
    const reactorCoords = [[-88, -12], [-88, 12], [-68, -12], [-68, 12]];
    reactorCoords.forEach(([rx, rz]) => {
      const cyl = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 3.5, 7.6, 14), matWallLight);
      cyl.position.set(rx, 3.8, rz);
      addMesh(cyl);
      const band = new THREE.Mesh(new THREE.CylinderGeometry(3.45, 3.45, 0.55, 14), matCyanGlow);
      band.position.set(rx, 5.4, rz);
      addMesh(band);
      mapColliders.push(new THREE.Box3(
        new THREE.Vector3(rx - 3.3, 0, rz - 3.3),
        new THREE.Vector3(rx + 3.3, 7.6, rz + 3.3)
      ));
      minimapBuildings.push({ x: rx, z: rz, w: 6.8, d: 6.8, color: '#22d3ee' });
    });
    // Pasarela elevada central en la planta
    addSolidBox(-78, 0, 0, 10, 3.2, 16, matWallDark, '#38e8ff');
    addRamp(-78, -12.5, 3.6, 9.0, 'z', -17.0, -8.0, 0, 3.2, matConcrete);
    addRamp(-78,  12.5, 3.6, 9.0, 'z',  17.0,  8.0, 0, 3.2, matConcrete);

    chestSpawns.push({ x: -78, z: 0, y: 3.2, legendary: false });
    lootSpawns.push({ x: -78, z: -5, y: 3.2, tier: 'high' });
    lootSpawns.push({ x: -78, z:  5, y: 3.2, tier: 'mid' });
    lootSpawns.push({ x: -96, z:  0, y: 0, tier: 'mid' });
    lootSpawns.push({ x: -60, z: -8, y: 0, tier: 'low' });
    lootSpawns.push({ x: -60, z:  8, y: 0, tier: 'low' });

    // --------------------------------------------------------
    // 6. POI 5: RUINAS DEL PORTAL (SUR 0, +78)
    // --------------------------------------------------------
    // Gran arco de portal cronal antiguo
    addSolidBox(-8.5, 0, 82, 2.6, 10.5, 2.6, matStone, '#f59e0b');
    addSolidBox( 8.5, 0, 82, 2.6, 10.5, 2.6, matStone, '#f59e0b');
    const ruinArch = new THREE.Mesh(new THREE.TorusGeometry(8.5, 0.75, 10, 28, Math.PI), matAmberGlow);
    ruinArch.position.set(0, 8.2, 82);
    addMesh(ruinArch);

    // Muros en ruinas formando cobertura circular
    const ruinWalls = [
      [-18, 72, 8, 2.8, 1.4],
      [ 18, 72, 8, 2.8, 1.4],
      [-16, 92, 1.6, 3.2, 8],
      [ 16, 92, 1.6, 3.2, 8],
      [  0, 64, 9, 2.2, 1.4],
      [  0, 98, 10, 2.6, 1.4]
    ];
    ruinWalls.forEach(([wx, wz, ww, wh, wd]) => addSolidBox(wx, 0, wz, ww, wh, wd, matStone, '#d97706'));

    chestSpawns.push({ x: 0, z: 82, y: 0, legendary: false });
    lootSpawns.push({ x: -12, z: 78, y: 0, tier: 'high' });
    lootSpawns.push({ x:  12, z: 78, y: 0, tier: 'high' });
    lootSpawns.push({ x:   0, z: 72, y: 0, tier: 'mid' });
    lootSpawns.push({ x: -22, z: 84, y: 0, tier: 'low' });
    lootSpawns.push({ x:  22, z: 84, y: 0, tier: 'low' });

    // --------------------------------------------------------
    // 7. NATURALEZA INSTANCIADA (ÁRBOLES + ROCAS) Y COBERTURAS DE CAMPO
    // --------------------------------------------------------
    const rng = mulberry32(20261220);

    function isClearForProp(px, pz, minDistFromPoi = 26) {
      if (Math.abs(px) > HALF - 10 || Math.abs(pz) > HALF - 10) return false;
      // Mantener despejadas las 2 avenidas principales
      if (Math.abs(px) < 11 || Math.abs(pz) < 11) return false;
      for (let i = 0; i < POIS.length; i++) {
        const p = POIS[i];
        if (Math.hypot(px - p.x, pz - p.z) < (p.radius + minDistFromPoi * 0.45)) return false;
      }
      return true;
    }

    // Árboles estilizados (InstancedMesh: 1 draw call para troncos + 1 para copas)
    const treePositions = [];
    for (let attempt = 0; attempt < 420 && treePositions.length < 120; attempt++) {
      const tx = (rng() * 2 - 1) * (HALF - 12);
      const tz = (rng() * 2 - 1) * (HALF - 12);
      if (!isClearForProp(tx, tz, 20)) continue;
      let tooClose = false;
      for (let j = 0; j < treePositions.length; j++) {
        if (Math.hypot(tx - treePositions[j].x, tz - treePositions[j].z) < 6.5) {
          tooClose = true;
          break;
        }
      }
      if (!tooClose) {
        treePositions.push({ x: tx, z: tz, s: 0.85 + rng() * 0.55 });
      }
    }

    const trunkGeo = new THREE.CylinderGeometry(0.32, 0.48, 2.8, 7);
    const trunkMat = new THREE.MeshStandardMaterial({ color: 0x5c4033, roughness: 0.95 });
    const crownGeo = new THREE.ConeGeometry(2.35, 5.4, 7);
    const crownMat = new THREE.MeshStandardMaterial({ color: 0x22543d, roughness: 0.88 });

    const trunksInst = new THREE.InstancedMesh(trunkGeo, trunkMat, treePositions.length);
    const crownsInst = new THREE.InstancedMesh(crownGeo, crownMat, treePositions.length);
    const dummy = new THREE.Object3D();

    treePositions.forEach((tp, idx) => {
      dummy.position.set(tp.x, 1.4 * tp.s, tp.z);
      dummy.scale.set(tp.s, tp.s, tp.s);
      dummy.rotation.set(0, rng() * Math.PI * 2, 0);
      dummy.updateMatrix();
      trunksInst.setMatrixAt(idx, dummy.matrix);

      dummy.position.set(tp.x, 4.4 * tp.s, tp.z);
      dummy.updateMatrix();
      crownsInst.setMatrixAt(idx, dummy.matrix);

      // Colisión limpia del tronco (sirve como cobertura real)
      const r = 0.52 * tp.s;
      mapColliders.push(new THREE.Box3(
        new THREE.Vector3(tp.x - r, 0, tp.z - r),
        new THREE.Vector3(tp.x + r, 3.2 * tp.s, tp.z + r)
      ));
    });
    trunksInst.instanceMatrix.needsUpdate = true;
    crownsInst.instanceMatrix.needsUpdate = true;
    addMesh(trunksInst);
    addMesh(crownsInst);

    // Rocas tácticas instanciadas (1 draw call)
    const rockPositions = [];
    for (let attempt = 0; attempt < 260 && rockPositions.length < 65; attempt++) {
      const rx = (rng() * 2 - 1) * (HALF - 14);
      const rz = (rng() * 2 - 1) * (HALF - 14);
      if (!isClearForProp(rx, rz, 14)) continue;
      rockPositions.push({ x: rx, z: rz, sx: 1.4 + rng() * 1.6, sy: 1.0 + rng() * 1.1, sz: 1.3 + rng() * 1.5 });
    }
    const rockGeo = new THREE.DodecahedronGeometry(1.15, 0);
    const rocksInst = new THREE.InstancedMesh(rockGeo, matStone, rockPositions.length);
    rockPositions.forEach((rp, idx) => {
      dummy.position.set(rp.x, rp.sy * 0.55, rp.z);
      dummy.scale.set(rp.sx, rp.sy, rp.sz);
      dummy.rotation.set(rng() * 0.4, rng() * Math.PI * 2, rng() * 0.4);
      dummy.updateMatrix();
      rocksInst.setMatrixAt(idx, dummy.matrix);

      mapColliders.push(new THREE.Box3(
        new THREE.Vector3(rp.x - rp.sx * 0.85, 0, rp.z - rp.sz * 0.85),
        new THREE.Vector3(rp.x + rp.sx * 0.85, rp.sy * 1.35, rp.z + rp.sz * 0.85)
      ));
    });
    rocksInst.instanceMatrix.needsUpdate = true;
    addMesh(rocksInst);

    // Puntos extra de loot en zonas intermedias (cuadrantes NE, NO, SE, SO)
    const fieldLoot = [
      [-45, -45], [45, -45], [-45, 45], [45, 45],
      [-42, -88], [42, -88], [-42, 88], [42, 88],
      [-95, -45], [95, -45], [-95, 45], [95, 45]
    ];
    fieldLoot.forEach(([fx, fz]) => {
      addSolidBox(fx - 2.4, 0, fz, 1.4, 1.3, 1.4, matCrateBlue);
      lootSpawns.push({ x: fx, z: fz, y: 0, tier: 'low' });
    });

    // --------------------------------------------------------
    // 8. SPAWNS DE JUGADOR Y BOTS (24 POSICIONES BIEN DISTRIBUIDAS)
    // --------------------------------------------------------
    const botSpawns = [
      { x: -108, z: -104, rotY: 2.35 },
      { x:  108, z: -104, rotY: -2.35 },
      { x: -108, z:  104, rotY: 0.78 },
      { x:  108, z:  104, rotY: -0.78 },
      { x:    0, z: -112, rotY: Math.PI },
      { x:    0, z:  112, rotY: 0 },
      { x: -112, z:    0, rotY: -Math.PI / 2 },
      { x:  112, z:    0, rotY: Math.PI / 2 },
      { x:  -52, z:  -98, rotY: 2.6 },
      { x:   52, z:  -98, rotY: -2.6 },
      { x:  -52, z:   98, rotY: 0.5 },
      { x:   52, z:   98, rotY: -0.5 },
      { x:  -98, z:  -52, rotY: -2.0 },
      { x:   98, z:  -52, rotY: 2.0 },
      { x:  -98, z:   52, rotY: -1.1 },
      { x:   98, z:   52, rotY: 1.1 },
      { x:  -46, z:  -38, rotY: 2.2 },
      { x:   46, z:  -38, rotY: -2.2 },
      { x:  -46, z:   38, rotY: 0.9 },
      { x:   46, z:   38, rotY: -0.9 },
      { x:  -28, z:  -62, rotY: Math.PI },
      { x:   28, z:  -62, rotY: Math.PI },
      { x:  -28, z:   62, rotY: 0 },
      { x:   28, z:   62, rotY: 0 }
    ];

    return {
      islandSize: ISLAND_SIZE,
      bounds: {
        minX: -HALF + 2.2,
        maxX:  HALF - 2.2,
        minZ: -HALF + 2.2,
        maxZ:  HALF - 2.2
      },
      pois: POIS,
      minimapBuildings,
      lootSpawns,
      chestSpawns,
      botSpawns,
      update(dt) {
        for (let i = 0; i < animatedProps.length; i++) {
          const p = animatedProps[i];
          if (p.mesh) {
            p.mesh.rotation.x += p.rx * dt;
            p.mesh.rotation.y += p.ry * dt;
          }
        }
      }
    };
  }

  window.ChronoBattleRoyaleMap = {
    ISLAND_SIZE,
    POIS,
    build: buildBattleRoyaleMap
  };
})();
