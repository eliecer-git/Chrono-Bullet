// ============================================================
// CHRONO BULLET — MÓDULO DE SALAS HÍBRIDAS 2D+3D, ESCALERAS,
// PORTALES DE OLEADAS Y COFRE LEGENDARIO CENTRAL
// ============================================================
(function (global) {
  'use strict';

  const _texCache = new Map();
  let _sharedPickupMats = null;

  // ------------------------------------------------------------
  // 1. GENERADOR DE TEXTURAS 2D HD CON RELIEVE (BUMP/NORMAL)
  //    Estilo Chrono-Industrial (acero pizarra, bronce antiguo,
  //    circuitos cian, tragaluz, cajas tácticas, barreras, barriles)
  // ------------------------------------------------------------
  function makeCanvas(w, h) {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    return c;
  }

  function configureTex(canvas, repeat = true, isBump = false) {
    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = repeat ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
    tex.wrapT = repeat ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
    tex.anisotropy = 4;
    if (!isBump) tex.encoding = THREE.LinearEncoding;
    tex.needsUpdate = true;
    return tex;
  }

  // Paletas sutiles por sala manteniendo la identidad Chrono-Industrial de acero/bronce/cian
  const ROOM_VAULT_PALETTES = {
    crimson:      { wallA: '#334555', wallB: '#263442', trim: '#c79b4b', glow: '#38e8ff', accent: '#b83c3c', floorA: '#55616e', floorB: '#46515d', sky: 0x9ec0df, fog: 0x3b4d5e },
    cobalt:       { wallA: '#2d4158', wallB: '#203144', trim: '#c79b4b', glow: '#38e8ff', accent: '#2b6cb0', floorA: '#505e6e', floorB: '#414d5c', sky: 0x9bc4e8, fog: 0x314559 },
    amber:        { wallA: '#3c464f', wallB: '#2c343d', trim: '#d4a147', glow: '#45e6ff', accent: '#c97a2b', floorA: '#5a6066', floorB: '#484f57', sky: 0xbfd4e3, fog: 0x454e57 },
    obsidian:     { wallA: '#293543', wallB: '#1d2733', trim: '#c99c4a', glow: '#38e8ff', accent: '#475569', floorA: '#46505c', floorB: '#38424d', sky: 0x89aac9, fog: 0x2b3948 },
    emerald:      { wallA: '#2c444a', wallB: '#1f3338', trim: '#c9a154', glow: '#34f5c5', accent: '#10b981', floorA: '#4c5e61', floorB: '#3e4d50', sky: 0x9ed4ce, fog: 0x2f474c },
    violet:       { wallA: '#343954', wallB: '#252940', trim: '#cfa456', glow: '#60e8ff', accent: '#7c3aed', floorA: '#505469', floorB: '#404457', sky: 0xaab4e3, fog: 0x343a54 },
    crimson_gold: { wallA: '#3a3c48', wallB: '#292b36', trim: '#dfb155', glow: '#38e8ff', accent: '#b91c1c', floorA: '#555863', floorB: '#454854', sky: 0xc2c8d4, fog: 0x3f414d },
    boss_gold:    { wallA: '#283240', wallB: '#1a222d', trim: '#e6ba5c', glow: '#38e8ff', accent: '#d97706', floorA: '#4a525e', floorB: '#3a414d', sky: 0x8ea9cc, fog: 0x2a3545 }
  };

  function getVaultPalette(paletteKey) {
    return ROOM_VAULT_PALETTES[paletteKey] || ROOM_VAULT_PALETTES.crimson;
  }

  function createWallTextures(pal) {
    const S = 512;
    const colC = makeCanvas(S, S);
    const ctx = colC.getContext('2d');
    const bmpC = makeCanvas(S, S);
    const bctx = bmpC.getContext('2d');

    // Fondo metálico cepillado vertical
    const grad = ctx.createLinearGradient(0, 0, 0, S);
    grad.addColorStop(0, pal.wallA);
    grad.addColorStop(0.5, pal.wallB);
    grad.addColorStop(1, '#1e2a36');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, S, S);

    bctx.fillStyle = '#808080';
    bctx.fillRect(0, 0, S, S);

    // Grano metálico sutil
    for (let i = 0; i < 140; i++) {
      const y = (i * 19) % S;
      ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.025)' : 'rgba(0,0,0,0.04)';
      ctx.fillRect(0, y, S, 2);
    }

    // Paneles arquitectónicos remachados (2x2 cuadrantes con bisel 2D + relieve)
    const panels = [
      [14, 14, 232, 232],
      [266, 14, 232, 232],
      [14, 266, 232, 232],
      [266, 266, 232, 232]
    ];
    for (const [x, y, w, h] of panels) {
      // Surco exterior oscuro
      ctx.strokeStyle = '#111922';
      ctx.lineWidth = 6;
      ctx.strokeRect(x, y, w, h);

      // Bisel interior luminoso arriba/izquierda y sombra abajo/derecha
      ctx.strokeStyle = 'rgba(180, 215, 240, 0.20)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(x + 4, y + h - 4);
      ctx.lineTo(x + 4, y + 4);
      ctx.lineTo(x + w - 4, y + 4);
      ctx.stroke();

      ctx.strokeStyle = 'rgba(0, 0, 0, 0.38)';
      ctx.beginPath();
      ctx.moveTo(x + w - 4, y + 4);
      ctx.lineTo(x + w - 4, y + h - 4);
      ctx.lineTo(x + 4, y + h - 4);
      ctx.stroke();

      // Relieve en bump map
      bctx.strokeStyle = '#202020';
      bctx.lineWidth = 7;
      bctx.strokeRect(x, y, w, h);
      bctx.fillStyle = '#9c9c9c';
      bctx.fillRect(x + 5, y + 5, w - 10, h - 10);

      // Marco interior hundido sutil
      ctx.strokeStyle = 'rgba(15, 24, 34, 0.45)';
      ctx.lineWidth = 2;
      ctx.strokeRect(x + 22, y + 22, w - 44, h - 44);
      bctx.strokeStyle = '#555555';
      bctx.lineWidth = 3;
      bctx.strokeRect(x + 22, y + 22, w - 44, h - 44);

      // 4 remaches metálicos con tono bronce-acero
      const rivets = [
        [x + 14, y + 14], [x + w - 14, y + 14],
        [x + 14, y + h - 14], [x + w - 14, y + h - 14]
      ];
      for (const [rx, ry] of rivets) {
        ctx.fillStyle = '#0f161f';
        ctx.beginPath(); ctx.arc(rx, ry, 5, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#8fa3b5';
        ctx.beginPath(); ctx.arc(rx - 1, ry - 1, 3.2, 0, Math.PI * 2); ctx.fill();
        bctx.fillStyle = '#ffffff';
        bctx.beginPath(); bctx.arc(rx, ry, 4.5, 0, Math.PI * 2); bctx.fill();
      }
    }

    // Franja horizontal de moldura oscura con línea fina de bronce
    ctx.fillStyle = '#1b2633';
    ctx.fillRect(0, 246, S, 20);
    ctx.fillStyle = pal.trim;
    ctx.fillRect(0, 254, S, 3);
    bctx.fillStyle = '#c8c8c8';
    bctx.fillRect(0, 248, S, 16);

    // Micro conductos cian discretos en las juntas
    ctx.fillStyle = pal.glow;
    ctx.globalAlpha = 0.55;
    ctx.fillRect(253, 36, 5, 180);
    ctx.fillRect(253, 296, 5, 180);
    ctx.globalAlpha = 1.0;

    return {
      map: configureTex(colC, true, false),
      bumpMap: configureTex(bmpC, true, true)
    };
  }

  function createFloorTextures(pal) {
    const S = 512;
    const colC = makeCanvas(S, S);
    const ctx = colC.getContext('2d');
    const bmpC = makeCanvas(S, S);
    const bctx = bmpC.getContext('2d');

    ctx.fillStyle = pal.floorA;
    ctx.fillRect(0, 0, S, S);
    bctx.fillStyle = '#888888';
    bctx.fillRect(0, 0, S, S);

    // Variación sutil de placas de concreto-acero (2x2 losas)
    const cells = [[0, 0], [256, 0], [0, 256], [256, 256]];
    cells.forEach(([ox, oy], idx) => {
      ctx.fillStyle = idx % 2 === 0 ? pal.floorA : pal.floorB;
      ctx.fillRect(ox + 4, oy + 4, 248, 248);

      // Marco metálico interior con desgaste sutil
      ctx.strokeStyle = 'rgba(20, 28, 38, 0.72)';
      ctx.lineWidth = 5;
      ctx.strokeRect(ox + 3, oy + 3, 250, 250);

      // Bisel claro
      ctx.strokeStyle = 'rgba(205, 224, 242, 0.16)';
      ctx.lineWidth = 2;
      ctx.strokeRect(ox + 10, oy + 10, 236, 236);

      // Placa técnica interior
      ctx.strokeStyle = 'rgba(15, 22, 30, 0.35)';
      ctx.lineWidth = 2;
      ctx.strokeRect(ox + 32, oy + 32, 192, 192);

      // Esquinas de bronce sutiles
      ctx.fillStyle = pal.trim;
      ctx.globalAlpha = 0.55;
      ctx.fillRect(ox + 12, oy + 12, 14, 4);
      ctx.fillRect(ox + 12, oy + 12, 4, 14);
      ctx.fillRect(ox + 230, oy + 240, 14, 4);
      ctx.fillRect(ox + 240, oy + 230, 4, 14);
      ctx.globalAlpha = 1.0;

      // Bump map de juntas y relieves
      bctx.strokeStyle = '#181818';
      bctx.lineWidth = 7;
      bctx.strokeRect(ox + 3, oy + 3, 250, 250);
      bctx.strokeStyle = '#5a5a5a';
      bctx.lineWidth = 3;
      bctx.strokeRect(ox + 32, oy + 32, 192, 192);
    });

    // Trazos luminosos cian incrustados en las juntas (como en la imagen de referencia)
    ctx.strokeStyle = pal.glow;
    ctx.lineWidth = 3;
    ctx.globalAlpha = 0.75;
    ctx.beginPath();
    ctx.moveTo(256, 36); ctx.lineTo(256, 220);
    ctx.moveTo(256, 292); ctx.lineTo(256, 476);
    ctx.moveTo(48, 256); ctx.lineTo(212, 256);
    ctx.moveTo(300, 256); ctx.lineTo(464, 256);
    ctx.stroke();

    // Nodos circulares cian en el cruce
    ctx.fillStyle = '#bff6ff';
    ctx.beginPath(); ctx.arc(256, 256, 7, 0, Math.PI * 2); ctx.fill();
    ctx.globalAlpha = 1.0;

    return {
      map: configureTex(colC, true, false),
      bumpMap: configureTex(bmpC, true, true)
    };
  }

  function createCatwalkTextures() {
    const S = 256;
    const c = makeCanvas(S, S);
    const ctx = c.getContext('2d');
    const b = makeCanvas(S, S);
    const bctx = b.getContext('2d');

    ctx.fillStyle = '#364352';
    ctx.fillRect(0, 0, S, S);
    bctx.fillStyle = '#707070';
    bctx.fillRect(0, 0, S, S);

    // Rejilla industrial antiderrapante + líneas de agarre
    ctx.strokeStyle = '#1e2732';
    ctx.lineWidth = 4;
    for (let i = 0; i <= S; i += 32) {
      ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i, S); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, i); ctx.lineTo(S, i); ctx.stroke();
      bctx.strokeStyle = '#303030';
      bctx.lineWidth = 4;
      bctx.beginPath(); bctx.moveTo(i, 0); bctx.lineTo(i, S); bctx.stroke();
      bctx.beginPath(); bctx.moveTo(0, i); bctx.lineTo(S, i); bctx.stroke();
    }
    ctx.fillStyle = 'rgba(180,205,230,0.22)';
    bctx.fillStyle = '#d8d8d8';
    for (let y = 8; y < S; y += 32) {
      for (let x = 8; x < S; x += 32) {
        ctx.fillRect(x, y, 16, 4);
        ctx.fillRect(x + 4, y + 12, 16, 4);
        bctx.fillRect(x, y, 16, 4);
        bctx.fillRect(x + 4, y + 12, 16, 4);
      }
    }
    return {
      map: configureTex(c, true, false),
      bumpMap: configureTex(b, true, true)
    };
  }

  function createCrateTextures(pal) {
    const S = 256;
    const c = makeCanvas(S, S);
    const ctx = c.getContext('2d');
    const b = makeCanvas(S, S);
    const bctx = b.getContext('2d');

    // Cuerpo azul-pizarra blindado
    ctx.fillStyle = '#243445';
    ctx.fillRect(0, 0, S, S);
    bctx.fillStyle = '#808080';
    bctx.fillRect(0, 0, S, S);

    // Marco exterior oscuro
    ctx.strokeStyle = '#121b26';
    ctx.lineWidth = 14;
    ctx.strokeRect(7, 7, S - 14, S - 14);
    bctx.strokeStyle = '#c8c8c8';
    bctx.lineWidth = 14;
    bctx.strokeRect(7, 7, S - 14, S - 14);

    // Panel interior biselado
    ctx.fillStyle = '#2d4157';
    ctx.fillRect(24, 24, S - 48, S - 48);
    ctx.strokeStyle = '#101924';
    ctx.lineWidth = 4;
    ctx.strokeRect(24, 24, S - 48, S - 48);
    bctx.fillStyle = '#606060';
    bctx.fillRect(26, 26, S - 52, S - 52);

    // 4 esquineras blindadas de bronce/oro antiguo (fiel a las cajas de la imagen)
    ctx.fillStyle = pal.trim;
    const cs = 38;
    const corners = [
      [0, 0, cs, 14, 0, 0, 14, cs],
      [S - cs, 0, cs, 14, S - 14, 0, 14, cs],
      [0, S - 14, cs, 14, 0, S - cs, 14, cs],
      [S - cs, S - 14, cs, 14, S - 14, S - cs, 14, cs]
    ];
    for (const [x1, y1, w1, h1, x2, y2, w2, h2] of corners) {
      ctx.fillRect(x1, y1, w1, h1);
      ctx.fillRect(x2, y2, w2, h2);
      bctx.fillStyle = '#f0f0f0';
      bctx.fillRect(x1, y1, w1, h1);
      bctx.fillRect(x2, y2, w2, h2);
    }

    // Líneas diagonales emisivas cian en X + emblema central
    ctx.strokeStyle = pal.glow;
    ctx.lineWidth = 5;
    ctx.shadowColor = pal.glow;
    ctx.shadowBlur = 10;
    ctx.beginPath();
    ctx.moveTo(42, 42); ctx.lineTo(100, 100);
    ctx.moveTo(214, 42); ctx.lineTo(156, 100);
    ctx.moveTo(42, 214); ctx.lineTo(100, 156);
    ctx.moveTo(214, 214); ctx.lineTo(156, 156);
    ctx.stroke();

    // Hexágono/emblema central brillante
    ctx.beginPath();
    ctx.arc(128, 128, 26, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#d8fbff';
    ctx.beginPath();
    ctx.arc(128, 128, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;

    return {
      map: configureTex(c, false, false),
      bumpMap: configureTex(b, false, true)
    };
  }

  function createHazardBarrierTexture() {
    const S = 256;
    const c = makeCanvas(S, S);
    const ctx = c.getContext('2d');

    ctx.fillStyle = '#2d3540';
    ctx.fillRect(0, 0, S, S);

    // Banda superior amarilla con franjas diagonales negras (barrera táctica)
    ctx.fillStyle = '#d9a520';
    ctx.fillRect(0, 18, S, 118);

    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 18, S, 118);
    ctx.clip();
    ctx.fillStyle = '#181e26';
    for (let x = -140; x < S + 140; x += 48) {
      ctx.beginPath();
      ctx.moveTo(x, 18);
      ctx.lineTo(x + 22, 18);
      ctx.lineTo(x - 36, 136);
      ctx.lineTo(x - 58, 136);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();

    // Zócalo de concreto gris acero abajo con remaches
    ctx.fillStyle = '#47525e';
    ctx.fillRect(0, 136, S, 120);
    ctx.fillStyle = '#1d242d';
    ctx.fillRect(0, 134, S, 8);
    ctx.fillRect(0, 232, S, 24);
    ctx.fillStyle = '#9aa8b8';
    for (let x = 24; x < S; x += 52) {
      ctx.beginPath(); ctx.arc(x, 180, 4, 0, Math.PI * 2); ctx.fill();
    }

    return configureTex(c, false, false);
  }

  function createBarrelTexture(pal) {
    const S = 256;
    const c = makeCanvas(S, S);
    const ctx = c.getContext('2d');

    ctx.fillStyle = '#263545';
    ctx.fillRect(0, 0, S, S);

    // Aros superior/inferior de acero + bronce
    ctx.fillStyle = '#17212c';
    ctx.fillRect(0, 0, S, 36);
    ctx.fillRect(0, S - 36, S, 36);
    ctx.fillStyle = pal.trim;
    ctx.fillRect(0, 34, S, 8);
    ctx.fillRect(0, S - 42, S, 8);

    // Ventanas verticales con núcleo de energía cian
    for (let x = 24; x < S; x += 64) {
      ctx.fillStyle = '#0e1720';
      ctx.fillRect(x, 56, 32, S - 112);
      const g = ctx.createLinearGradient(x, 0, x + 32, 0);
      g.addColorStop(0, '#0ea5e9');
      g.addColorStop(0.5, '#d8fbff');
      g.addColorStop(1, '#0ea5e9');
      ctx.fillStyle = g;
      ctx.fillRect(x + 5, 62, 22, S - 124);
    }

    return configureTex(c, true, false);
  }

  function createClockDialTexture(isFloor = false, trimColor = '#c99c4a') {
    const S = 512;
    const c = makeCanvas(S, S);
    const ctx = c.getContext('2d');
    const cx = S / 2;
    const cy = S / 2;

    ctx.clearRect(0, 0, S, S);

    // Anillo exterior de engranaje en bronce antiguo
    ctx.fillStyle = trimColor;
    const teeth = 16;
    for (let i = 0; i < teeth; i++) {
      const a = (i / teeth) * Math.PI * 2;
      ctx.save();
      ctx.translate(cx + Math.cos(a) * 228, cy + Math.sin(a) * 228);
      ctx.rotate(a);
      ctx.fillRect(-16, -15, 32, 30);
      ctx.restore();
    }

    // Bisel circular exterior
    ctx.beginPath();
    ctx.arc(cx, cy, 224, 0, Math.PI * 2);
    ctx.fillStyle = '#8b6830';
    ctx.fill();

    ctx.beginPath();
    ctx.arc(cx, cy, 206, 0, Math.PI * 2);
    ctx.fillStyle = isFloor ? '#3f4954' : '#e8dcc0';
    ctx.fill();

    ctx.beginPath();
    ctx.arc(cx, cy, 198, 0, Math.PI * 2);
    ctx.strokeStyle = trimColor;
    ctx.lineWidth = 6;
    ctx.stroke();

    // Engranaje interior decorativo
    ctx.beginPath();
    ctx.arc(cx, cy, 128, 0, Math.PI * 2);
    ctx.strokeStyle = isFloor ? 'rgba(201,156,74,0.65)' : 'rgba(139,104,48,0.45)';
    ctx.lineWidth = 5;
    ctx.stroke();

    // Números romanos I–XII
    const romans = ['XII', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI'];
    ctx.fillStyle = isFloor ? '#d9b26a' : '#262018';
    ctx.font = 'bold 34px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2 - Math.PI / 2;
      const rx = cx + Math.cos(a) * 162;
      const ry = cy + Math.sin(a) * 162;
      ctx.save();
      ctx.translate(rx, ry);
      ctx.rotate(a + Math.PI / 2);
      ctx.fillText(romans[i], 0, 0);
      ctx.restore();
    }

    // Si es reloj de piso, dibujar manecillas fijas grabadas en bronce
    if (isFloor) {
      ctx.strokeStyle = '#d9b26a';
      ctx.lineCap = 'round';
      ctx.lineWidth = 10;
      ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx - 65, cy - 55); ctx.stroke();
      ctx.lineWidth = 7;
      ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx + 95, cy - 68); ctx.stroke();
      ctx.fillStyle = '#e6c278';
      ctx.beginPath(); ctx.arc(cx, cy, 14, 0, Math.PI * 2); ctx.fill();
    }

    return configureTex(c, false, false);
  }

  function createPortalVortexTexture() {
    const S = 256;
    const c = makeCanvas(S, S);
    const ctx = c.getContext('2d');
    const cx = S / 2;
    const cy = S / 2;

    ctx.clearRect(0, 0, S, S);

    // Halo radial brillante
    const rad = ctx.createRadialGradient(cx, cy, 12, cx, cy, 124);
    rad.addColorStop(0.0, 'rgba(210, 252, 255, 0.96)');
    rad.addColorStop(0.28, 'rgba(56, 232, 255, 0.80)');
    rad.addColorStop(0.62, 'rgba(14, 165, 233, 0.42)');
    rad.addColorStop(0.86, 'rgba(56, 232, 255, 0.14)');
    rad.addColorStop(1.0, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = rad;
    ctx.fillRect(0, 0, S, S);

    // Espirales eléctricas cronales
    for (let arm = 0; arm < 5; arm++) {
      const baseAngle = (arm / 5) * Math.PI * 2;
      ctx.strokeStyle = arm % 2 === 0 ? 'rgba(220, 252, 255, 0.85)' : 'rgba(56, 232, 255, 0.72)';
      ctx.lineWidth = arm % 2 === 0 ? 4 : 2.5;
      ctx.beginPath();
      for (let t = 0; t <= 42; t++) {
        const frac = t / 42;
        const r = 14 + frac * 100;
        const ang = baseAngle + frac * 3.8;
        const px = cx + Math.cos(ang) * r;
        const py = cy + Math.sin(ang) * r;
        if (t === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.stroke();
    }

    // Anillo exterior eléctrico
    ctx.strokeStyle = 'rgba(190, 248, 255, 0.9)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(cx, cy, 102, 0, Math.PI * 2);
    ctx.stroke();

    return configureTex(c, false, false);
  }

  function createExitChevronsTexture() {
    const S = 256;
    const c = makeCanvas(S, S);
    const ctx = c.getContext('2d');
    const g = ctx.createRadialGradient(S / 2, S / 2, 16, S / 2, S / 2, 150);
    g.addColorStop(0, '#a7f3d0');
    g.addColorStop(0.45, '#10b981');
    g.addColorStop(1, '#064e3b');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, S, S);

    // Flechas luminosas >>> en ambos lados
    ctx.strokeStyle = '#ecfdf5';
    ctx.lineWidth = 10;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    for (const sx of [56, 86]) {
      ctx.beginPath();
      ctx.moveTo(sx - 12, 92); ctx.lineTo(sx + 10, 128); ctx.lineTo(sx - 12, 164);
      ctx.stroke();
    }
    for (const sx of [200, 170]) {
      ctx.beginPath();
      ctx.moveTo(sx + 12, 92); ctx.lineTo(sx - 10, 128); ctx.lineTo(sx + 12, 164);
      ctx.stroke();
    }
    return configureTex(c, false, false);
  }

  function getTextures(paletteKey) {
    const key = paletteKey || 'crimson';
    if (_texCache.has(key)) return _texCache.get(key);
    const pal = getVaultPalette(key);
    const set = {
      pal,
      wall: createWallTextures(pal),
      floor: createFloorTextures(pal),
      catwalk: createCatwalkTextures(),
      crate: createCrateTextures(pal),
      barrier: createHazardBarrierTexture(),
      barrel: createBarrelTexture(pal),
      floorClock: createClockDialTexture(true, pal.trim),
      wallClock: createClockDialTexture(false, pal.trim),
      portal: createPortalVortexTexture(),
      exitPortal: createExitChevronsTexture()
    };
    _texCache.set(key, set);
    return set;
  }

  // ------------------------------------------------------------
  // 2. CONSTRUCTOR DE SALA HÍBRIDA 2D+3D + ESCALERAS REALES
  // ------------------------------------------------------------
  function buildVaultRoom(ctx) {
    const {
      scene, stageData, envMeshes, mapColliders, walkableRamps,
      forceMobileMode, ambientLight, hemiLight, dirLight,
      currentRoomIndex, totalRooms, buildRoomExitDoor
    } = ctx;

    const { w, d } = stageData.roomSize;
    const hw = w / 2;
    const hd = d / 2;
    const UPPER_Y = 3.2;
    const WALL_H = 8.8;
    const layout = stageData.layout || 'room1';
    const paletteKey = stageData.palette || 'crimson';
    const T = getTextures(paletteKey);
    const pal = T.pal;

    // Iluminación fría de tragaluz + luz direccional cálida sobre la arena
    if (scene.background && scene.background.isColor) {
      scene.background.setHex(pal.sky);
    } else {
      scene.background = new THREE.Color(pal.sky);
    }
    if (scene.fog && scene.fog.isFogExp2) {
      scene.fog.color.setHex(pal.fog);
      scene.fog.density = 0.009;
    } else {
      scene.fog = new THREE.FogExp2(pal.fog, 0.009);
    }
    ambientLight.color.setHex(0xdcebf7);
    ambientLight.intensity = 0.58;
    if (hemiLight) {
      hemiLight.color.setHex(0xd8eeff);
      hemiLight.groundColor.setHex(0x3a4552);
      hemiLight.intensity = 0.52;
    }
    dirLight.color.setHex(0xfff4e0);
    dirLight.intensity = 1.15;
    dirLight.position.set(10, 26, 12);
    if (dirLight.shadow && dirLight.shadow.camera) {
      dirLight.shadow.camera.left = -22;
      dirLight.shadow.camera.right = 22;
      dirLight.shadow.camera.top = 22;
      dirLight.shadow.camera.bottom = -22;
      dirLight.shadow.camera.updateProjectionMatrix();
    }

    // Caché de materiales reutilizables: MeshLambertMaterial en paredes/piso/pasarelas ahorra ~3x costo GPU manteniendo 100% el detalle 2D horneado
    const matCache = new Map();
    const makeTiledMat = (texPair, repX, repY) => {
      const rx = Math.max(1, Math.round(repX));
      const ry = Math.max(1, Math.round(repY));
      const k = `${texPair.map.uuid}_${rx}_${ry}`;
      if (matCache.has(k)) return matCache.get(k);
      const mTex = texPair.map.clone();
      mTex.repeat.set(rx, ry);
      mTex.needsUpdate = true;
      const mat = new THREE.MeshLambertMaterial({ map: mTex });
      matCache.set(k, mat);
      return mat;
    };

    const steelDarkMat = new THREE.MeshLambertMaterial({ color: 0x1d2733 });
    const steelMidMat  = new THREE.MeshLambertMaterial({ color: 0x2f3e4f });
    const bronzeMat    = new THREE.MeshLambertMaterial({ color: 0xc99c4a, emissive: 0x2a1d06, emissiveIntensity: 0.35 });
    const daisTopMat   = new THREE.MeshLambertMaterial({ color: 0x3b4857 });
    const cyanLedMat   = new THREE.MeshBasicMaterial({ color: pal.glow });
    const goldLedMat   = new THREE.MeshBasicMaterial({ color: 0xf6dc9b });
    const skyGlassMat  = new THREE.MeshBasicMaterial({ color: 0xcde9ff, transparent: true, opacity: 0.26, side: THREE.DoubleSide });

    const crateMat   = new THREE.MeshLambertMaterial({ map: T.crate.map });
    const barrierMat = new THREE.MeshLambertMaterial({ map: T.barrier });
    const barrelMat  = new THREE.MeshLambertMaterial({ map: T.barrel });

    function pushMesh(mesh, castShadow = true, receiveShadow = true) {
      mesh.castShadow = castShadow && !forceMobileMode;
      mesh.receiveShadow = receiveShadow && !forceMobileMode;
      scene.add(mesh);
      envMeshes.push(mesh);
      return mesh;
    }

    function addBox(cx, cy, cz, bw, bh, bd, mat, addCollider = true, castShadow = true) {
      const m = new THREE.Mesh(new THREE.BoxGeometry(bw, bh, bd), mat);
      m.position.set(cx, cy, cz);
      pushMesh(m, castShadow, true);
      if (addCollider) {
        mapColliders.push(new THREE.Box3(
          new THREE.Vector3(cx - bw * 0.5, cy - bh * 0.5, cz - bd * 0.5),
          new THREE.Vector3(cx + bw * 0.5, cy + bh * 0.5, cz + bd * 0.5)
        ));
      }
      return m;
    }

    // --- HELPER: CAJA TÁCTICA CHRONO (1 o 2 apiladas con relieve 2D+3D) ---
    function addCrate(cx, baseY, cz, size = 1.48, stacked = false) {
      addBox(cx, baseY + size * 0.5, cz, size, size, size, crateMat, true, true);
      if (stacked) {
        addBox(cx, baseY + size * 1.5, cz, size * 0.96, size * 0.96, size * 0.96, crateMat, true, true);
      }
    }

    // --- HELPER: BARRERA AMARILLO/NEGRO DE COBERTURA ---
    function addHazardBarrier(cx, baseY, cz, len = 2.4, rotY = 0) {
      const bw = rotY === 0 ? len : 0.64;
      const bd = rotY === 0 ? 0.64 : len;
      const bh = 1.18;
      addBox(cx, baseY + bh * 0.5, cz, bw, bh, bd, barrierMat, true, true);
    }

    // --- HELPER: BARRIL ENERGÉTICO CIAN ---
    function addEnergyBarrel(cx, baseY, cz) {
      const h = 1.24;
      const r = 0.44;
      const cyl = new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, 14), barrelMat);
      cyl.position.set(cx, baseY + h * 0.5, cz);
      pushMesh(cyl, true, true);
      const cap = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.82, r * 0.92, 0.08, 14), bronzeMat);
      cap.position.set(cx, baseY + h + 0.04, cz);
      pushMesh(cap, false, false);
      mapColliders.push(new THREE.Box3(
        new THREE.Vector3(cx - r, baseY, cz - r),
        new THREE.Vector3(cx + r, baseY + h, cz + r)
      ));
    }

    // --- HELPER: BARANDA METÁLICA DE PASARELA (visual estilizada sin tapar tiros) ---
    function addRailing(x1, z1, x2, z2, baseY) {
      const dx = x2 - x1;
      const dz = z2 - z1;
      const len = Math.hypot(dx, dz);
      if (len < 0.2) return;
      const mx = (x1 + x2) * 0.5;
      const mz = (z1 + z2) * 0.5;
      const isX = Math.abs(dx) >= Math.abs(dz);
      const railW = isX ? len : 0.08;
      const railD = isX ? 0.08 : len;
      // Pasamanos superior + travesaño medio
      addBox(mx, baseY + 0.96, mz, railW, 0.07, railD, steelDarkMat, false, false);
      addBox(mx, baseY + 0.52, mz, railW, 0.05, railD, bronzeMat, false, false);
      // Postes verticales cada ~2.4m
      const posts = Math.max(2, Math.round(len / 2.4) + 1);
      for (let i = 0; i < posts; i++) {
        const t = i / (posts - 1);
        const px = x1 + dx * t;
        const pz = z1 + dz * t;
        addBox(px, baseY + 0.48, pz, 0.08, 0.96, 0.08, steelDarkMat, false, false);
      }
    }

    // --- HELPER: ESCALERA METÁLICA REAL 3D (con rampa invisible suave para caminar/IA sin atascos) ---
    function addStairs(minX, maxX, zLow, zHigh, yLow, yHigh, railSide = 0) {
      const rw = maxX - minX;
      const cx = (minX + maxX) * 0.5;
      const dz = zHigh - zLow;
      const dy = yHigh - yLow;
      const slopeLen = Math.hypot(dz, dy);
      const minZ = Math.min(zLow, zHigh);
      const maxZ = Math.max(zLow, zHigh);
      const dirSign = (zHigh < zLow) ? -1 : 1;

      // 1) Registrar superficie inclinada continua para física de jugador e IA (cero vibración al subir)
      walkableRamps.push({
        minX, maxX, minZ, maxZ,
        axis: 'z',
        startVal: zLow,
        endVal: zHigh,
        yStart: yLow,
        yEnd: yHigh,
        railSide,
        centerX: cx,
        topX: cx,
        topZ: zHigh + dirSign * 0.78,
        bottomX: cx,
        bottomZ: zLow - dirSign * 0.85,
        boundsBox: new THREE.Box3(
          new THREE.Vector3(minX - (railSide < 0 ? 0.34 : 0), yLow, minZ),
          new THREE.Vector3(maxX + (railSide > 0 ? 0.34 : 0), yHigh + 0.95, maxZ)
        )
      });

      // 2) Peldaños reales 3D (13 escalones metálicos con nariz de bronce/acero)
      const stepCount = 13;
      const stepH = dy / stepCount;
      const stepD = Math.abs(dz) / stepCount;
      const stepMat = makeTiledMat(T.catwalk, Math.max(1, rw / 1.4), 1, 0.52, 0.48);

      for (let i = 0; i < stepCount; i++) {
        const t = (i + 0.5) / stepCount;
        const sy = yLow + (i + 1) * stepH;
        const sz = zLow + dz * t;
        // Peldaño con contrahuella sólida
        addBox(cx, sy - stepH * 0.55, sz, rw - 0.14, stepH * 1.05, stepD + 0.04, stepMat, false, true);
        // Filo delantero luminoso sutil cada 2 escalones / bronce
        const edgeZ = sz - dirSign * (stepD * 0.48);
        addBox(cx, sy - 0.02, edgeZ, rw - 0.18, 0.035, 0.04, (i % 3 === 0) ? cyanLedMat : bronzeMat, false, false);
      }

      // 3) Zancas / vigas laterales inclinadas (estructura metálica de escalera industrial)
      const pitchAngle = Math.atan2(dy, Math.abs(dz)) * (zHigh < zLow ? 1 : -1);
      const midY = (yLow + yHigh) * 0.5;
      const midZ = (zLow + zHigh) * 0.5;
      for (const sx of [minX + 0.06, maxX - 0.06]) {
        const stringer = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.36, slopeLen + 0.18), steelDarkMat);
        stringer.position.set(sx, midY - 0.16, midZ);
        stringer.rotation.x = pitchAngle;
        pushMesh(stringer, true, true);
      }

      // 4) Barandilla metálica con pasamanos inclinado y postes verticales
      const railSides = railSide === 0 ? [-1, 1] : [railSide];
      for (const rs of railSides) {
        const rx = rs < 0 ? (minX + 0.05) : (maxX - 0.05);
        const topRail = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, slopeLen + 0.1), steelDarkMat);
        topRail.position.set(rx, midY + 0.96, midZ);
        topRail.rotation.x = pitchAngle;
        pushMesh(topRail, false, false);

        const midRail = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.05, slopeLen + 0.1), bronzeMat);
        midRail.position.set(rx, midY + 0.54, midZ);
        midRail.rotation.x = pitchAngle;
        pushMesh(midRail, false, false);

        for (let p = 0; p <= 4; p++) {
          const f = p / 4;
          const pz = zLow + dz * f;
          const py = yLow + dy * f;
          addBox(rx, py + 0.48, pz, 0.08, 0.96, 0.08, steelDarkMat, false, false);
        }
      }

      // 5) Soporte inferior limpio bajo la zona alta de la escalera
      addBox(cx, yLow + (dy * 0.45), zHigh - dirSign * 0.7, rw - 0.25, dy * 0.90, 0.32, steelDarkMat, false, true);
    }

    // ------------------------------------------------------------
    // A. PISO PRINCIPAL 2D+RELIEVE + RELOJ ROMANO INCRUSTADO
    // ------------------------------------------------------------
    const floorMat = makeTiledMat(T.floor, Math.round(w / 3.4), Math.round(d / 3.4), 0.58, 0.26);
    const floorMesh = new THREE.Mesh(new THREE.PlaneGeometry(w, d), floorMat);
    floorMesh.rotation.x = -Math.PI / 2;
    pushMesh(floorMesh, false, true);

    // Reloj romano de bronce incrustado en el piso frente al spawn (como en la imagen de referencia)
    const floorClockMat = new THREE.MeshStandardMaterial({
      map: T.floorClock,
      transparent: true,
      roughness: 0.42,
      metalness: 0.58,
      depthWrite: false
    });
    const floorClock = new THREE.Mesh(new THREE.PlaneGeometry(5.4, 5.4), floorClockMat);
    floorClock.rotation.x = -Math.PI / 2;
    floorClock.position.set(-4.2, 0.018, 6.2);
    pushMesh(floorClock, false, true);

    // ------------------------------------------------------------
    // B. PAREDES PERIMETRALES 2D+RELIEVE + COLUMNAS 3D CON LED CIAN
    // ------------------------------------------------------------
    const wallMatLong = makeTiledMat(T.wall, Math.round(w / 4.2), 2, 0.58, 0.32);
    const wallSpecs = [
      { cx: 0, cz: -hd - 0.4, bw: w + 1.6, bd: 0.8 },
      { cx: 0, cz:  hd + 0.4, bw: w + 1.6, bd: 0.8 },
      { cx: -hw - 0.4, cz: 0, bw: 0.8, bd: d + 1.6 },
      { cx:  hw + 0.4, cz: 0, bw: 0.8, bd: d + 1.6 }
    ];
    for (const ws of wallSpecs) {
      addBox(ws.cx, WALL_H * 0.5, ws.cz, ws.bw, WALL_H, ws.bd, wallMatLong, false, false);
    }

    // Pilares arquitectónicos oscuros con tiras LED cian verticales cada ~5.6m en los 4 muros
    const pillarStops = [-13.5, -7.8, -2.6, 2.6, 7.8, 13.5];
    for (const p of pillarStops) {
      // Norte y Sur (excepto el hueco central de la puerta Norte)
      if (Math.abs(p) > 2.2) {
        addBox(p, WALL_H * 0.5, -hd + 0.24, 0.72, WALL_H, 0.52, steelDarkMat, false, false);
        addBox(p, WALL_H * 0.5, -hd + 0.52, 0.10, WALL_H - 1.0, 0.06, cyanLedMat, false, false);
      }
      addBox(p, WALL_H * 0.5, hd - 0.24, 0.72, WALL_H, 0.52, steelDarkMat, false, false);
      addBox(p, WALL_H * 0.5, hd - 0.52, 0.10, WALL_H - 1.0, 0.06, cyanLedMat, false, false);
      // Oeste y Este
      addBox(-hw + 0.24, WALL_H * 0.5, p, 0.52, WALL_H, 0.72, steelDarkMat, false, false);
      addBox(-hw + 0.52, WALL_H * 0.5, p, 0.06, WALL_H - 1.0, 0.10, cyanLedMat, false, false);
      addBox( hw - 0.24, WALL_H * 0.5, p, 0.52, WALL_H, 0.72, steelDarkMat, false, false);
      addBox( hw - 0.52, WALL_H * 0.5, p, 0.06, WALL_H - 1.0, 0.10, cyanLedMat, false, false);
    }

    // Molduras horizontales de bronce + tiras LED superiores
    addBox(0, WALL_H - 0.55, -hd + 0.35, w, 0.38, 0.45, steelDarkMat, false, false);
    addBox(0, WALL_H - 0.55,  hd - 0.35, w, 0.38, 0.45, steelDarkMat, false, false);
    addBox(-hw + 0.35, WALL_H - 0.55, 0, 0.45, 0.38, d, steelDarkMat, false, false);
    addBox( hw - 0.35, WALL_H - 0.55, 0, 0.45, 0.38, d, steelDarkMat, false, false);

    // ------------------------------------------------------------
    // C. TECHO INDUSTRIAL CON TRAGALUZ DE VIDRIO Y VIGAS DE ACERO
    // ------------------------------------------------------------
    const ceilY = WALL_H - 0.15;
    // Marco perimetral sólido del techo
    addBox(0, ceilY, -hd + 3.2, w, 0.55, 6.4, steelMidMat, false, false);
    addBox(0, ceilY,  hd - 3.2, w, 0.55, 6.4, steelMidMat, false, false);
    addBox(-hw + 3.2, ceilY, 0, 6.4, 0.55, d - 12.8, steelMidMat, false, false);
    addBox( hw - 3.2, ceilY, 0, 6.4, 0.55, d - 12.8, steelMidMat, false, false);

    // Rejilla de vigas metálicas cruzando el tragaluz central + vidriera translúcida
    for (const bx of [-7.0, 0, 7.0]) {
      addBox(bx, ceilY + 0.05, 0, 0.42, 0.60, d - 12.0, steelDarkMat, false, false);
      addBox(bx, ceilY - 0.28, 0, 0.12, 0.06, d - 13.0, cyanLedMat, false, false);
    }
    for (const bz of [-6.0, 0, 6.0]) {
      addBox(0, ceilY + 0.05, bz, w - 12.0, 0.60, 0.42, steelDarkMat, false, false);
      addBox(0, ceilY - 0.28, bz, w - 13.0, 0.06, 0.12, cyanLedMat, false, false);
    }
    const skylight = new THREE.Mesh(new THREE.PlaneGeometry(w - 12.6, d - 12.6), skyGlassMat);
    skylight.rotation.x = Math.PI / 2;
    skylight.position.set(0, ceilY + 0.32, 0);
    pushMesh(skylight, false, false);

    // ------------------------------------------------------------
    // D. RELOJ GIGANTE DE ENGRANAJES EN LA PARED NORTE (SOBRE LA PUERTA)
    // ------------------------------------------------------------
    const animatedClockParts = [];
    const clockGroup = new THREE.Group();
    clockGroup.position.set(0, 5.65, -hd + 0.46);

    const dialMesh = new THREE.Mesh(
      new THREE.CircleGeometry(1.55, 32),
      new THREE.MeshStandardMaterial({ map: T.wallClock, transparent: true, roughness: 0.42, metalness: 0.45 })
    );
    clockGroup.add(dialMesh);

    // Manecillas 3D giratorias (sincronizadas con timeScale!)
    const hourPivot = new THREE.Group();
    hourPivot.position.z = 0.05;
    const hourBar = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.72, 0.05), steelDarkMat);
    hourBar.position.y = 0.28;
    hourPivot.add(hourBar);
    hourPivot.rotation.z = -0.8;

    const minPivot = new THREE.Group();
    minPivot.position.z = 0.08;
    const minBar = new THREE.Mesh(new THREE.BoxGeometry(0.07, 1.02, 0.05), bronzeMat);
    minBar.position.y = 0.42;
    minPivot.add(minBar);
    minPivot.rotation.z = 0.5;

    const centerPin = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.12, 12), bronzeMat);
    centerPin.rotation.x = Math.PI / 2;
    centerPin.position.z = 0.07;

    clockGroup.add(hourPivot, minPivot, centerPin);
    scene.add(clockGroup);
    envMeshes.push(clockGroup);
    animatedClockParts.push({ obj: minPivot, speed: -0.35 }, { obj: hourPivot, speed: -0.06 });

    // Engranajes decorativos de bronce (1 solo draw call por engranaje mediante Shape + ExtrudeGeometry!)
    function addWallGear(gx, gy, gz, radius, speed) {
      const shape = new THREE.Shape();
      const teeth = 8;
      const rOut = radius * 1.18;
      const rIn = radius * 0.92;
      for (let i = 0; i < teeth * 2; i++) {
        const a0 = (i / (teeth * 2)) * Math.PI * 2;
        const a1 = ((i + 0.55) / (teeth * 2)) * Math.PI * 2;
        const r = (i % 2 === 0) ? rOut : rIn;
        const x0 = Math.cos(a0) * r;
        const y0 = Math.sin(a0) * r;
        const x1 = Math.cos(a1) * r;
        const y1 = Math.sin(a1) * r;
        if (i === 0) shape.moveTo(x0, y0);
        else shape.lineTo(x0, y0);
        shape.lineTo(x1, y1);
      }
      shape.closePath();
      const hole = new THREE.Path();
      hole.absarc(0, 0, radius * 0.52, 0, Math.PI * 2, true);
      shape.holes.push(hole);
      const gearGeo = new THREE.ExtrudeGeometry(shape, { depth: 0.12, bevelEnabled: false });
      const gearMesh = new THREE.Mesh(gearGeo, bronzeMat);
      gearMesh.position.set(gx, gy, gz);
      scene.add(gearMesh);
      envMeshes.push(gearMesh);
      // Marcamos como dinámico para que no se fusione en el batch estático y pueda rotar
      gearMesh.userData = { isAnimatedEnv: true };
      animatedClockParts.push({ obj: gearMesh, speed });
    }
    addWallGear(5.2, 2.3, -hd + 0.45, 0.85, 0.45);
    addWallGear(6.65, 3.05, -hd + 0.45, 0.58, -0.68);
    addWallGear(-5.2, 2.3, -hd + 0.45, 0.72, -0.42);

    // ------------------------------------------------------------
    // E. PLATAFORMA CENTRAL ELEVADA CHRONO (CON 4 ESCALONES REALES)
    //    Aquí aparece el Cofre Legendario al terminar la ola
    // ------------------------------------------------------------
    const DAIS_Z = -1.2;
    const DAIS_Y = 0.64;
    // 4 niveles de escalones suaves (0.16m cada uno -> se suben fluidamente caminando!)
    const daisSteps = [
      { w: 7.4, d: 7.4, y0: 0.00, h: 0.16 },
      { w: 6.5, d: 6.5, y0: 0.16, h: 0.16 },
      { w: 5.6, d: 5.6, y0: 0.32, h: 0.16 },
      { w: 4.8, d: 4.8, y0: 0.48, h: 0.16 }
    ];
    for (const st of daisSteps) {
      addBox(0, st.y0 + st.h * 0.5, DAIS_Z, st.w, st.h, st.d, daisTopMat, true, true);
      // Filo frontal de bronce/acero
      addBox(0, st.y0 + st.h - 0.015, DAIS_Z + st.d * 0.5, st.w, 0.03, 0.05, bronzeMat, false, false);
    }
    // Anillo dorado central sobre la plataforma donde emerge el Cofre Legendario
    const daisRing = new THREE.Mesh(new THREE.RingGeometry(1.45, 1.72, 32), goldLedMat);
    daisRing.rotation.x = -Math.PI / 2;
    daisRing.position.set(0, DAIS_Y + 0.016, DAIS_Z);
    pushMesh(daisRing, false, false);

    // ------------------------------------------------------------
    // F. PASARELAS ELEVADAS, ESCALERAS REALES Y COBERTURAS 3D POR SALA
    // ------------------------------------------------------------
    const catwalkMat = makeTiledMat(T.catwalk, 6, 2, 0.50, 0.45);
    const catwalkSideMat = makeTiledMat(T.catwalk, 2, 5, 0.50, 0.45);

    // Portales de enemigos por sala (piso + zonas altas) — se devuelven al motor de oleadas
    let roomPortals = [];

    // Pasarelas base laterales (Izquierda y Derecha) estilo referencia + variaciones por sala
    const buildStandardBalconies = (withNorthBridge = true) => {
      if (withNorthBridge) {
        // Pasarela Norte sobre la puerta (con espacio central para que el reloj gigante brille encima)
        addBox(-11.2, UPPER_Y - 0.18, -13.6, 10.8, 0.36, 6.0, catwalkMat, true, true);
        addBox( 11.2, UPPER_Y - 0.18, -13.6, 10.8, 0.36, 6.0, catwalkMat, true, true);
        addBox(0, UPPER_Y - 0.18, -14.8, 11.6, 0.36, 3.6, catwalkMat, true, true);
        addRailing(-11.6, -10.65, -5.8, -10.65, UPPER_Y);
        addRailing( 5.8, -10.65, 11.6, -10.65, UPPER_Y);
        addRailing(-5.8, -13.05,  5.8, -13.05, UPPER_Y);
      }
      // Pasarela Oeste (izquierda) + baranda
      addBox(-14.3, UPPER_Y - 0.18, -3.2, 4.6, 0.36, 14.8, catwalkSideMat, true, true);
      addBox(-12.02, UPPER_Y - 0.16, -3.2, 0.16, 0.40, 14.8, bronzeMat, false, false);
      addRailing(-12.05, -10.5, -12.05, 4.0, UPPER_Y);
      // Pasarela Este (derecha) + baranda
      addBox( 14.3, UPPER_Y - 0.18, -3.2, 4.6, 0.36, 14.8, catwalkSideMat, true, true);
      addBox( 12.02, UPPER_Y - 0.16, -3.2, 0.16, 0.40, 14.8, bronzeMat, false, false);
      addRailing( 12.05, -10.5,  12.05, 4.0, UPPER_Y);
      // Columnas de soporte metálicas con zapata de bronce
      const cols = [[-12.1, -10.4], [12.1, -10.4], [-12.1, -3.2], [12.1, -3.2], [-12.1, 3.8], [12.1, 3.8], [-5.8, -12.8], [5.8, -12.8]];
      for (const [cx, cz] of cols) {
        addBox(cx, (UPPER_Y - 0.36) * 0.5, cz, 0.56, UPPER_Y - 0.36, 0.56, steelDarkMat, true, true);
        addBox(cx, 0.12, cz, 0.76, 0.24, 0.76, bronzeMat, false, false);
      }
    };

    if (layout === 'room2' || layout === 'room5') {
      // Salas con pasarelas simétricas + 2 escaleras gemelas frontales hacia las pasarelas laterales
      buildStandardBalconies(true);
      addStairs(-15.8, -12.4, 11.4, 4.2, 0, UPPER_Y, 1);
      addStairs( 12.4,  15.8, 11.4, 4.2, 0, UPPER_Y, -1);

      // Coberturas tácticas estilo Chrono Vault (cajas, barreras, barriles)
      addCrate(-8.4, 0,  4.2, 1.52, true);
      addCrate(-6.8, 0,  4.5, 1.32, false);
      addCrate( 8.4, 0,  4.2, 1.52, true);
      addCrate( 6.8, 0,  4.5, 1.32, false);
      addHazardBarrier(-6.2, 0, -6.2, 2.5, 0);
      addHazardBarrier( 6.2, 0, -6.2, 2.5, 0);
      addEnergyBarrel(-9.4, 0, -2.0);
      addEnergyBarrel( 9.4, 0, -2.0);
      addEnergyBarrel(-5.2, 0,  8.6);
      addEnergyBarrel( 5.2, 0,  8.6);
      addCrate(-14.2, UPPER_Y, -7.2, 1.32, false);
      addCrate( 14.2, UPPER_Y, -7.2, 1.32, false);

      roomPortals = [
        { x: -16.2, y: 1.5, z: -2.6, dirX: 1, dirZ: 0, spawnX: -14.2, spawnY: 0, spawnZ: -2.6 },
        { x:  16.2, y: 1.5, z: -2.6, dirX: -1, dirZ: 0, spawnX:  14.2, spawnY: 0, spawnZ: -2.6 },
        { x: -16.2, y: UPPER_Y + 1.5, z: -3.2, dirX: 1, dirZ: 0, spawnX: -14.0, spawnY: UPPER_Y, spawnZ: -3.2 },
        { x:  16.2, y: UPPER_Y + 1.5, z: -3.2, dirX: -1, dirZ: 0, spawnX:  14.0, spawnY: UPPER_Y, spawnZ: -3.2 },
        { x:  -9.0, y: 1.5, z: -16.2, dirX: 0, dirZ: 1, spawnX: -9.0, spawnY: 0, spawnZ: -14.2 },
        { x:   9.0, y: 1.5, z: -16.2, dirX: 0, dirZ: 1, spawnX:  9.0, spawnY: 0, spawnZ: -14.2 }
      ];

    } else if (layout === 'room3' || layout === 'room6') {
      // Salas con pasarelas + escalera central lateral + bunkers en altura
      buildStandardBalconies(true);
      addStairs(-15.8, -12.4, 11.4, 4.2, 0, UPPER_Y, 1);
      addStairs( 12.4,  15.8, 11.4, 4.2, 0, UPPER_Y, -1);
      // Puente adicional conectando pasarela Oeste y Este al Norte
      addBox(-7.4, UPPER_Y - 0.18, -8.2, 4.8, 0.36, 4.8, catwalkMat, true, true);
      addBox( 7.4, UPPER_Y - 0.18, -8.2, 4.8, 0.36, 4.8, catwalkMat, true, true);

      addCrate(-9.2, 0,  1.2, 1.50, true);
      addCrate( 9.2, 0,  1.2, 1.50, true);
      addHazardBarrier(-5.8, 0,  6.2, 2.6, 0);
      addHazardBarrier( 5.8, 0,  6.2, 2.6, 0);
      addHazardBarrier(-7.8, 0, -7.6, 2.4, 0);
      addHazardBarrier( 7.8, 0, -7.6, 2.4, 0);
      addEnergyBarrel(-10.2, 0, -6.4);
      addEnergyBarrel( 10.2, 0, -6.4);
      addCrate(-7.4, UPPER_Y, -7.2, 1.32, false);
      addCrate( 7.4, UPPER_Y, -7.2, 1.32, false);

      roomPortals = [
        { x: -16.2, y: 1.5, z:  1.4, dirX: 1, dirZ: 0, spawnX: -14.2, spawnY: 0, spawnZ:  1.4 },
        { x:  16.2, y: 1.5, z:  1.4, dirX: -1, dirZ: 0, spawnX:  14.2, spawnY: 0, spawnZ:  1.4 },
        { x: -16.2, y: UPPER_Y + 1.5, z: -5.4, dirX: 1, dirZ: 0, spawnX: -14.0, spawnY: UPPER_Y, spawnZ: -5.4 },
        { x:  16.2, y: UPPER_Y + 1.5, z: -5.4, dirX: -1, dirZ: 0, spawnX:  14.0, spawnY: UPPER_Y, spawnZ: -5.4 },
        { x:  -9.6, y: UPPER_Y + 1.5, z: -16.2, dirX: 0, dirZ: 1, spawnX: -9.6, spawnY: UPPER_Y, spawnZ: -14.0 },
        { x:   9.6, y: UPPER_Y + 1.5, z: -16.2, dirX: 0, dirZ: 1, spawnX:  9.6, spawnY: UPPER_Y, spawnZ: -14.0 }
      ];

    } else if (layout === 'room8') {
      // SALA 8: TRONO DEL COMANDANTE CRONAL (Santuario imperial simétrico con 3 escaleras)
      buildStandardBalconies(true);
      addStairs(-15.8, -12.4, 11.4, 4.2, 0, UPPER_Y, 1);
      addStairs( 12.4,  15.8, 11.4, 4.2, 0, UPPER_Y, -1);

      addCrate(-8.8, 0,  4.8, 1.55, true);
      addCrate( 8.8, 0,  4.8, 1.55, true);
      addCrate(-9.0, 0, -7.2, 1.55, true);
      addCrate( 9.0, 0, -7.2, 1.55, true);
      addHazardBarrier(-5.6, 0,  6.8, 2.6, 0);
      addHazardBarrier( 5.6, 0,  6.8, 2.6, 0);
      addEnergyBarrel(-6.8, 0, -1.2);
      addEnergyBarrel( 6.8, 0, -1.2);

      roomPortals = [
        { x:  -8.4, y: 1.5, z: -16.2, dirX: 0, dirZ: 1, spawnX: -8.4, spawnY: 0, spawnZ: -14.0 },
        { x:   8.4, y: 1.5, z: -16.2, dirX: 0, dirZ: 1, spawnX:  8.4, spawnY: 0, spawnZ: -14.0 },
        { x: -16.2, y: 1.5, z: -2.0, dirX: 1, dirZ: 0, spawnX: -14.2, spawnY: 0, spawnZ: -2.0 },
        { x:  16.2, y: 1.5, z: -2.0, dirX: -1, dirZ: 0, spawnX:  14.2, spawnY: 0, spawnZ: -2.0 },
        { x: -16.2, y: UPPER_Y + 1.5, z: -4.2, dirX: 1, dirZ: 0, spawnX: -14.0, spawnY: UPPER_Y, spawnZ: -4.2 },
        { x:  16.2, y: UPPER_Y + 1.5, z: -4.2, dirX: -1, dirZ: 0, spawnX:  14.0, spawnY: UPPER_Y, spawnZ: -4.2 }
      ];

    } else {
      // SALAS 1, 4, 7: BÓVEDA CRONAL CLÁSICA (fiel 1:1 a la imagen de referencia!)
      buildStandardBalconies(true);
      // 2 escaleras metálicas reales subiendo a las pasarelas laterales Oeste y Este
      addStairs(-15.8, -12.4, 11.4, 4.2, 0, UPPER_Y, 1);
      addStairs( 12.4,  15.8, 11.4, 4.2, 0, UPPER_Y, -1);

      // Cajas tácticas apiladas a izquierda y derecha (como en primer plano de la imagen!)
      addCrate(-10.4, 0,  6.2, 1.55, true);
      addCrate(-8.7,  0,  6.5, 1.36, false);
      addCrate( 10.4, 0,  6.2, 1.55, true);
      addCrate( 8.7,  0,  6.5, 1.36, false);

      // Barreras amarillo/negro + cajas + barriles energéticos alrededor de la arena
      addHazardBarrier(-8.2, 0, -4.6, 2.5, 0);
      addHazardBarrier( 8.2, 0, -4.6, 2.5, 0);
      addCrate(-8.6, 0, -10.8, 1.44, false);
      addCrate( 8.6, 0, -10.8, 1.44, true);
      addEnergyBarrel( 9.6, 0, -8.4);
      addEnergyBarrel(-9.6, 0, -8.4);
      addEnergyBarrel( 7.6, 0,  1.8);
      addEnergyBarrel(-7.6, 0,  1.8);

      // Coberturas en las pasarelas altas
      addCrate(-14.2, UPPER_Y, -8.4, 1.34, false);
      addCrate( 14.2, UPPER_Y, -8.4, 1.34, false);

      roomPortals = [
        // Portales planta baja (pared izquierda, derecha y norte)
        { x: -16.2, y: 1.5, z: -1.8, dirX:  1, dirZ: 0, spawnX: -14.1, spawnY: 0, spawnZ: -1.8 },
        { x:  16.2, y: 1.5, z: -1.8, dirX: -1, dirZ: 0, spawnX:  14.1, spawnY: 0, spawnZ: -1.8 },
        { x:  -7.2, y: 1.5, z: -16.2, dirX: 0, dirZ: 1, spawnX:  -7.2, spawnY: 0, spawnZ: -14.1 },
        { x:   7.2, y: 1.5, z: -16.2, dirX: 0, dirZ: 1, spawnX:   7.2, spawnY: 0, spawnZ: -14.1 },
        // Portales pasarelas altas (izquierda y derecha, exactamente como en la imagen!)
        { x: -16.2, y: UPPER_Y + 1.5, z: -3.2, dirX:  1, dirZ: 0, spawnX: -14.0, spawnY: UPPER_Y, spawnZ: -3.2 },
        { x:  16.2, y: UPPER_Y + 1.5, z: -3.2, dirX: -1, dirZ: 0, spawnX:  14.0, spawnY: UPPER_Y, spawnZ: -3.2 }
      ];
    }

    // ------------------------------------------------------------
    // G. PUERTA NORTE VERDE HACIA ZONA SEGURA (con textura de flechas)
    // ------------------------------------------------------------
    buildRoomExitDoor(-hd, currentRoomIndex >= totalRooms - 1);

    return {
      daisCenter: { x: 0, y: DAIS_Y, z: DAIS_Z },
      portals: roomPortals,
      animatedClockParts,
      exitPortalTex: T.exitPortal,
      portalTex: T.portal
    };
  }

  // ------------------------------------------------------------
  // 3. PORTALES LUMINOSOS 3D + CONTROLADOR DE OLEADAS DE ENEMIGOS
  // ------------------------------------------------------------
  class PortalWaveSystem {
    constructor() {
      this.activePortals = [];
      this.pendingQueue = [];
      this.currentWave = 0;
      this.totalWaves = 1;
      this.waveSpecs = [];
      this.spawnTimer = 0;
      this.isClosing = false;
      this.closed = false;
      this.daisCenter = { x: 0, y: 0.64, z: -1.2 };
      this.animatedClockParts = [];
      this.legendaryChest = null;
      this.legendaryBeam = null;
      this.legendarySpawned = false;
      this.pickups = [];
      this._scene = null;
    }

    clear(scene) {
      const sc = scene || this._scene;
      for (const p of this.activePortals) {
        if (sc && p.group) sc.remove(p.group);
      }
      this.activePortals = [];
      if (this.legendaryBeam && sc) {
        sc.remove(this.legendaryBeam);
        this.legendaryBeam.traverse((o) => {
          if (o.geometry) o.geometry.dispose();
          if (o.material) o.material.dispose();
        });
      }
      this.legendaryBeam = null;
      this.legendaryChest = null;
      this.legendarySpawned = false;
      for (const pk of this.pickups) {
        if (sc && pk.group) sc.remove(pk.group);
      }
      this.pickups = [];
      this.pendingQueue = [];
      this.waveSpecs = [];
      this.animatedClockParts = [];
      this.currentWave = 0;
      this.totalWaves = 1;
      this.isClosing = false;
      this.closed = false;
    }

    setupForRoom(scene, roomMeta, roomCfg, helpers) {
      this.clear(scene);
      this._scene = scene;
      this._helpers = helpers;
      this.daisCenter = (roomMeta && roomMeta.daisCenter) ? roomMeta.daisCenter : { x: 0, y: 0.64, z: -1.2 };
      this.animatedClockParts = (roomMeta && roomMeta.animatedClockParts) ? roomMeta.animatedClockParts : [];
      const portalSpots = (roomMeta && roomMeta.portals) ? roomMeta.portals : [];
      const portalTex = (roomMeta && roomMeta.portalTex) ? roomMeta.portalTex : createPortalVortexTexture();

      // Construir los portales luminosos 3D en muros de piso y zonas altas
      portalSpots.forEach((pt, idx) => {
        const g = new THREE.Group();
        g.position.set(pt.x, pt.y, pt.z);
        if (pt.dirX > 0.5) g.rotation.y = Math.PI / 2;
        else if (pt.dirX < -0.5) g.rotation.y = -Math.PI / 2;
        else if (pt.dirZ < -0.5) g.rotation.y = Math.PI;

        const matA = new THREE.MeshBasicMaterial({
          map: portalTex,
          transparent: true,
          opacity: 0.92,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
          side: THREE.DoubleSide
        });
        const matB = new THREE.MeshBasicMaterial({
          map: portalTex,
          color: 0x7dd3fc,
          transparent: true,
          opacity: 0.65,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
          side: THREE.DoubleSide
        });
        const discA = new THREE.Mesh(new THREE.PlaneGeometry(2.75, 3.05), matA);
        const discB = new THREE.Mesh(new THREE.PlaneGeometry(2.25, 2.55), matB);
        discB.position.z = 0.06;

        const ringMat = new THREE.MeshBasicMaterial({
          color: 0x38e8ff,
          transparent: true,
          opacity: 0.72,
          blending: THREE.AdditiveBlending,
          depthWrite: false
        });
        const ring = new THREE.Mesh(new THREE.TorusGeometry(1.18, 0.055, 8, 28), ringMat);
        ring.scale.set(0.95, 1.12, 1);

        g.add(discA, discB, ring);
        g.scale.setScalar(0.01);
        scene.add(g);

        this.activePortals.push({
          idx,
          spec: pt,
          group: g,
          discA,
          discB,
          ring,
          scale: 0.01,
          flare: 0
        });
      });

      // Dividir enemigos de la sala en oleadas dinámicas (Salas 1-2: 1 oleada fluida; Salas 3-8: 2 oleadas!)
      const rawEnemies = (roomCfg && roomCfg.enemies) ? roomCfg.enemies.slice() : [];
      const isBossRoom = !!(roomCfg && roomCfg.isBossRoom);
      if (rawEnemies.length >= 6 && !isBossRoom) {
        const splitAt = Math.ceil(rawEnemies.length * 0.55);
        this.waveSpecs = [rawEnemies.slice(0, splitAt), rawEnemies.slice(splitAt)];
      } else {
        this.waveSpecs = [rawEnemies];
      }
      this.totalWaves = this.waveSpecs.length;
      this.currentWave = 0;
      this.startNextWave();
    }

    startNextWave() {
      if (this.currentWave >= this.totalWaves) return false;
      const list = this.waveSpecs[this.currentWave] || [];
      this.currentWave++;
      this.pendingQueue = list.map((cfg, i) => ({
        cfg,
        delay: i === 0 ? 0.35 : 0.70
      }));
      this.spawnTimer = 0.20;
      if (this._helpers && this._helpers.showRoomBanner && this.currentWave > 1) {
        this._helpers.showRoomBanner(
          `⚡ OLEADA ${this.currentWave} / ${this.totalWaves}`,
          'NUEVOS ENEMIGOS EMERGIENDO DE LOS PORTALES',
          'info',
          2600
        );
      }
      return true;
    }

    getRemainingCount(aliveEnemiesCount) {
      let futureWaves = 0;
      for (let w = this.currentWave; w < this.totalWaves; w++) {
        futureWaves += (this.waveSpecs[w] ? this.waveSpecs[w].length : 0);
      }
      return aliveEnemiesCount + this.pendingQueue.length + futureWaves;
    }

    hasPendingEnemies() {
      if (this.pendingQueue.length > 0) return true;
      return this.currentWave < this.totalWaves;
    }

    _pickPortalForEnemy(cfg) {
      if (this.activePortals.length === 0) return null;
      const wantHigh = (cfg.y || 0) >= 2.0;
      const candidates = this.activePortals.filter((p) => wantHigh ? (p.spec.spawnY >= 2.0) : (p.spec.spawnY < 1.5));
      const pool = candidates.length > 0 ? candidates : this.activePortals;
      // Elegir el portal más cercano al punto original del enemigo o rotar
      let best = pool[0];
      let bestD = Infinity;
      for (const p of pool) {
        const d = Math.hypot((p.spec.spawnX - (cfg.x || 0)), (p.spec.spawnZ - (cfg.z || 0)));
        if (d < bestD) { bestD = d; best = p; }
      }
      return best;
    }

    spawnCentralLegendaryChest(scene) {
      if (this.legendarySpawned || !this._helpers) return;
      this.legendarySpawned = true;
      this.isClosing = true;

      const { x, y, z } = this.daisCenter;
      const chest = this._helpers.createLegendaryChest(x, z, y);
      this.legendaryChest = chest;

      // Haz de luz dorado vertical sobre el Cofre Legendario (igual a la imagen!)
      const beamGroup = new THREE.Group();
      beamGroup.position.set(x, y, z);
      const beamGeo = new THREE.CylinderGeometry(0.55, 1.25, 6.2, 16, 1, true);
      const beamMat = new THREE.MeshBasicMaterial({
        color: 0xffd75e,
        transparent: true,
        opacity: 0.28,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide
      });
      const beamMesh = new THREE.Mesh(beamGeo, beamMat);
      beamMesh.position.y = 3.1;

      const coreGeo = new THREE.CylinderGeometry(0.18, 0.52, 5.8, 12, 1, true);
      const coreMat = new THREE.MeshBasicMaterial({
        color: 0xfff3b0,
        transparent: true,
        opacity: 0.36,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide
      });
      const coreMesh = new THREE.Mesh(coreGeo, coreMat);
      coreMesh.position.y = 2.9;

      beamGroup.add(beamMesh, coreMesh);
      scene.add(beamGroup);
      this.legendaryBeam = beamGroup;

      if (this._helpers.showRoomBanner) {
        this._helpers.showRoomBanner(
          '¡OLA COMPLETADA! · COFRE LEGENDARIO DESBLOQUEADO',
          'ABRE EL COFRE CENTRAL PARA ARMA, MUNICIÓN Y BOTIQUINES · PUERTA VERDE ABIERTA',
          'victory',
          4600
        );
      }
    }

    spawnLegendaryRewards(scene, chestPos, activeWeaponType = 'rifle') {
      // Al abrir el Cofre Legendario, atenúa el haz y suelta 2 botiquines 3D + 1 caja de munición 3D acorde al arma
      if (this.legendaryBeam) {
        scene.remove(this.legendaryBeam);
        this.legendaryBeam = null;
      }
      const bx = chestPos.x;
      const by = chestPos.y;
      const bz = chestPos.z;
      this._createPickup(scene, 'medkit', bx - 1.55, by, bz + 0.85, null);
      this._createPickup(scene, 'medkit', bx + 1.55, by, bz + 0.85, null);
      this._createPickup(scene, 'ammo',   bx,        by, bz + 1.55, activeWeaponType || 'rifle');
    }

    spawnAmmoDrop(scene, x, baseY, z, weaponType = 'pistol') {
      if (!scene) return;
      this._createPickup(scene, 'ammo', x, baseY || 0, z, weaponType || 'pistol');
    }

    _createPickup(scene, kind, x, baseY, z, weaponType = null) {
      if (!_sharedPickupMats) {
        _sharedPickupMats = {
          medBody: new THREE.MeshStandardMaterial({ color: 0x10b981, emissive: 0x059669, emissiveIntensity: 0.45, roughness: 0.35, metalness: 0.2 }),
          medCross: new THREE.MeshBasicMaterial({ color: 0xffffff }),
          ammoBody: new THREE.MeshStandardMaterial({ color: 0xd4a147, emissive: 0x926212, emissiveIntensity: 0.35, roughness: 0.35, metalness: 0.65 }),
          ammoTrim: new THREE.MeshStandardMaterial({ color: 0x1f2937, roughness: 0.5, metalness: 0.5 }),
          ringMed: new THREE.MeshBasicMaterial({ color: 0x34d399, transparent: true, opacity: 0.65, side: THREE.DoubleSide }),
          ringAmmo: new THREE.MeshBasicMaterial({ color: 0xfacc15, transparent: true, opacity: 0.65, side: THREE.DoubleSide }),
          ringAmmoPistol: new THREE.MeshBasicMaterial({ color: 0x6ee7b7, transparent: true, opacity: 0.65, side: THREE.DoubleSide }),
          ringAmmoSmg: new THREE.MeshBasicMaterial({ color: 0x38e8ff, transparent: true, opacity: 0.70, side: THREE.DoubleSide }),
          ringAmmoRifle: new THREE.MeshBasicMaterial({ color: 0x84cc16, transparent: true, opacity: 0.65, side: THREE.DoubleSide }),
          ringAmmoShotgun: new THREE.MeshBasicMaterial({ color: 0xef4444, transparent: true, opacity: 0.70, side: THREE.DoubleSide }),
          ringAmmoSniper: new THREE.MeshBasicMaterial({ color: 0xf59e0b, transparent: true, opacity: 0.72, side: THREE.DoubleSide }),
          ringAmmoPlasma: new THREE.MeshBasicMaterial({ color: 0x22f0ff, transparent: true, opacity: 0.80, side: THREE.DoubleSide })
        };
      }
      const g = new THREE.Group();
      g.position.set(x, baseY + 0.45, z);

      if (kind === 'medkit') {
        const customMed = (this._helpers && typeof this._helpers.createMedkitMesh === 'function')
          ? this._helpers.createMedkitMesh()
          : null;
        if (customMed) {
          g.add(customMed);
        } else {
          const box = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.42, 0.24), _sharedPickupMats.medBody);
          const cV = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.26, 0.26), _sharedPickupMats.medCross);
          const cH = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.10, 0.26), _sharedPickupMats.medCross);
          const handle = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.06, 0.08), _sharedPickupMats.ammoTrim);
          handle.position.y = 0.24;
          g.add(box, cV, cH, handle);
        }
      } else {
        const customAmmo = (this._helpers && typeof this._helpers.createAmmoBoxMesh === 'function')
          ? this._helpers.createAmmoBoxMesh(weaponType)
          : null;
        if (customAmmo) {
          g.add(customAmmo);
        } else {
          const box = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.34, 0.36), _sharedPickupMats.ammoBody);
          const lid = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.08, 0.40), _sharedPickupMats.ammoTrim);
          lid.position.y = 0.17;
          const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.64, 0.08, 0.38), _sharedPickupMats.medCross);
          g.add(box, lid, stripe);
        }
      }

      let ringMat = _sharedPickupMats.ringAmmo;
      if (kind === 'medkit') {
        ringMat = _sharedPickupMats.ringMed;
      } else if (weaponType === 'pistol') {
        ringMat = _sharedPickupMats.ringAmmoPistol;
      } else if (weaponType === 'smg') {
        ringMat = _sharedPickupMats.ringAmmoSmg;
      } else if (weaponType === 'rifle') {
        ringMat = _sharedPickupMats.ringAmmoRifle;
      } else if (weaponType === 'shotgun') {
        ringMat = _sharedPickupMats.ringAmmoShotgun;
      } else if (weaponType === 'sniper') {
        ringMat = _sharedPickupMats.ringAmmoSniper;
      } else if (weaponType === 'plasma') {
        ringMat = _sharedPickupMats.ringAmmoPlasma;
      }

      const ring = new THREE.Mesh(
        new THREE.RingGeometry(0.32, 0.42, 20),
        ringMat
      );
      ring.rotation.x = -Math.PI / 2;
      ring.position.y = -0.41;
      g.add(ring);

      scene.add(g);
      this.pickups.push({
        kind,
        weaponType: weaponType || null,
        group: g,
        x,
        baseY,
        z,
        age: 0,
        pickupDelay: 0.45
      });
    }

    update(dt, timeScale, player, enemies, scene) {
      // 1) Reloj gigante y engranajes de la sala giran según timeScale (se frenan en Bullet-Time!)
      const clockDt = dt * Math.max(0.05, timeScale);
      for (let i = 0; i < this.animatedClockParts.length; i++) {
        const p = this.animatedClockParts[i];
        p.obj.rotation.z += clockDt * p.speed;
      }

      // 2) Animar portales luminosos (apertura, vórtice rotatorio, destello al salir enemigo, cierre al limpiar)
      for (let i = 0; i < this.activePortals.length; i++) {
        const p = this.activePortals[i];
        const targetScale = this.isClosing ? 0.001 : 1.0;
        p.scale += (targetScale - p.scale) * Math.min(1, dt * (this.isClosing ? 3.5 : 4.5));
        if (p.flare > 0) p.flare = Math.max(0, p.flare - dt * 2.4);
        const s = Math.max(0.001, p.scale * (1 + p.flare * 0.28));
        p.group.scale.setScalar(s);
        p.group.visible = p.scale > 0.015;
        if (p.group.visible) {
          p.discA.rotation.z += dt * (1.8 + p.flare * 3.5);
          p.discB.rotation.z -= dt * (2.6 + p.flare * 4.0);
          p.ring.rotation.z += dt * 1.2;
        }
      }

      // 3) Despacho escalonado de enemigos desde los portales
      if (!this.isClosing && this.pendingQueue.length > 0 && this._helpers) {
        this.spawnTimer -= dt * Math.max(0.25, timeScale);
        if (this.spawnTimer <= 0) {
          const next = this.pendingQueue.shift();
          const portal = this._pickPortalForEnemy(next.cfg);
          const spawnX = portal ? portal.spec.spawnX : next.cfg.x;
          const spawnY = portal ? portal.spec.spawnY : (next.cfg.y || 0);
          const spawnZ = portal ? portal.spec.spawnZ : next.cfg.z;
          if (portal) portal.flare = 1.0;

          this._helpers.spawnEnemyFromPortal(next.cfg, spawnX, spawnY, spawnZ, portal ? portal.spec : null);
          this.spawnTimer = this.pendingQueue.length > 0 ? this.pendingQueue[0].delay : 0;
        }
      } else if (!this.isClosing && this.pendingQueue.length === 0 && enemies.length === 0 && this.currentWave < this.totalWaves) {
        // Iniciar la siguiente oleada cuando se limpia la anterior
        this.startNextWave();
      }

      // 4) Animar haz de luz dorado del Cofre Legendario
      if (this.legendaryBeam) {
        this.legendaryBeam.rotation.y += dt * 0.85;
        const pulse = 0.92 + Math.sin(performance.now() * 0.005) * 0.12;
        this.legendaryBeam.scale.set(pulse, 1, pulse);
      }

      // 5) Actualizar y recoger recompensas del Cofre Legendario (Botiquines + Munición)
      for (let i = this.pickups.length - 1; i >= 0; i--) {
        const pk = this.pickups[i];
        pk.age += dt;
        if (pk.pickupDelay > 0) pk.pickupDelay = Math.max(0, pk.pickupDelay - dt);
        pk.group.rotation.y += dt * 2.1;
        pk.group.position.y = pk.baseY + 0.45 + Math.sin(pk.age * 3.8) * 0.09;

        if (player && pk.pickupDelay <= 0) {
          const distH = Math.hypot(player.position.x - pk.x, player.position.z - pk.z);
          const distY = Math.abs((player.feetY || 0) - pk.baseY);
          if (distH < 1.45 && distY < 1.5) {
            let consumed = false;
            if (pk.kind === 'medkit') {
              if (player.medkits < (player.maxMedkits || 4)) {
                player.medkits++;
                if (typeof player.syncMedkitSlot === 'function') player.syncMedkitSlot(false);
                consumed = true;
              } else if (player.hp < player.maxHp) {
                player.hp = Math.min(player.maxHp, player.hp + 40);
                consumed = true;
              }
              if (consumed && this._helpers && this._helpers.onPickupMedkit) {
                this._helpers.onPickupMedkit();
              }
            } else if (pk.kind === 'ammo') {
              const targetCaliber = pk.weaponType || ((player.weapon && player.weapon.kind === 'gun') ? player.weapon.type : 'pistol');
              if (typeof player.addAmmoToPool === 'function') {
                const boxAmounts = { pistol: 30, smg: 45, rifle: 45, shotgun: 10, sniper: 8, plasma: 6 };
                const amount = boxAmounts[targetCaliber] || 30;
                const added = player.addAmmoToPool(targetCaliber, amount);
                if (added > 0) {
                  consumed = true;
                  if (this._helpers && this._helpers.onPickupAmmo) {
                    this._helpers.onPickupAmmo({ type: targetCaliber, added });
                  }
                }
              } else {
                const gun = (typeof player.getFirearmForAmmoShop === 'function') ? player.getFirearmForAmmoShop() : player.weapon;
                if (gun && gun.kind === 'gun') {
                  const maxA = gun.maxAmmo || 15;
                  const maxR = Math.max(gun.maxReserve || 120, maxA * 5);
                  if (gun.ammo < maxA || (gun.reserveAmmo || 0) < maxR) {
                    gun.ammo = maxA;
                    gun.reserveAmmo = Math.min(maxR, (gun.reserveAmmo || 0) + maxA * 2);
                    consumed = true;
                    if (this._helpers && this._helpers.onPickupAmmo) {
                      this._helpers.onPickupAmmo(gun);
                    }
                  }
                }
              }
            }
            if (consumed) {
              if (scene) scene.remove(pk.group);
              this.pickups.splice(i, 1);
            }
          }
        }
      }
    }
  }

  global.ChronoMapEngine = {
    getTextures,
    buildVaultRoom,
    portalWaveSystem: new PortalWaveSystem()
  };
})(window);
