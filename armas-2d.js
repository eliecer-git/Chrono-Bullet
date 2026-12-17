/**
 * CHRONO BULLET — SISTEMA DE ARMAS Y MANOS 2D EN PRIMERA PERSONA (ESTÉTICA MOTOR 3D)
 *
 * Implementado para:
 *  - Pistola Táctica ('pistol'): vista FPS 3/4 + mira ADS centrada + reloj cronal integrado
 *  - Escopeta de Combate ('shotgun'): vista FPS con ambos brazos del protagonista + mira ADS centrada + acción de bombeo
 *  - Manos desarmadas ('fist'): ambos brazos permanentes del protagonista con golpes alternados
 *
 * REVERSIBILIDAD INMEDIATA:
 *  - Cambiar `window.CHRONO_2D_WEAPONS.enabled = false` (o el botón en STATS / F3)
 *    restaura al instante el renderizado 3D original sin reiniciar.
 */
(function () {
  'use strict';

  const ASSET_VER = '?v=20261216_4';

  window.CHRONO_2D_WEAPONS = {
    enabled: false,
    supported: { pistol: true, shotgun: true, smg: true, rifle: true, sniper: true, fist: true }
  };

  // Registro por arma: anclajes medidos al píxel + perfil de retroceso/casquillos
  const WEAPON_SPECS = {
    pistol: {
      idle: {
        src: 'imagenes/armas_2d/pistola_idle_fps.png' + ASSET_VER,
        fallbackSrc: 'imagenes/armas_2d/pistola_idle_clean.png',
        w: 590,
        h: 524,
        pivotX: 355,
        pivotY: 400,
        muzzleX: 12,
        muzzleY: 42,
        barrelAngle: Math.atan2(-36, -174),
        chamberX: 86,
        chamberY: 46,
        stripX1: 18,
        stripY1: 97,
        stripX2: 42,
        stripY2: 113,
        portraitHFrac: 0.48,
        portraitWFrac: 0.80,
        landHFrac: 0.58,
        landWFrac: 0.38,
        padRight: 16,
        padBottom: 34,
        adsShiftXPort: 0.16,
        adsShiftXLand: 0.14,
        adsShiftY: 0.03
      },
      ads: {
        src: 'imagenes/armas_2d/pistola_ads_fps.png' + ASSET_VER,
        w: 595,
        h: 390,
        sightX: 368.5,
        sightY: 8.0,
        rearLeftDot: { x: 354, y: 20.5 },
        rearRightDot: { x: 385, y: 20.5 },
        frontDotColor: 'gold',
        muzzleX: 368.5,
        muzzleY: 3,
        chamberX: 410,
        chamberY: 66,
        watchRimX: 306,
        watchRimY: 96,
        adsFillRatio: 0.565
      },
      recoil: {
        kickBackAdd: 28,
        kickBackMax: 46,
        kickVel: -175,
        kickAngleAdd: 0.135,
        kickAngleMax: 0.22,
        kickAngleVel: -1.0,
        kickLift: -8,
        adsKickYAdd: 16,
        adsKickYMax: 26,
        adsKickYVel: -92,
        adsKickPunchAdd: 0.045,
        adsKickPunchMax: 0.065,
        adsRollBase: 0.011,
        flashScale: 1.0,
        flashDurIdle: 0.080,
        flashDurAds: 0.064,
        smokeCount: 2,
        isShotgunShell: false,
        pumpCycle: false
      }
    },

    shotgun: {
      // Anclajes medidos al píxel sobre `imagenes/armas_2d/escopeta_idle_fps.png` (760x363)
      idle: {
        src: 'imagenes/armas_2d/escopeta_idle_fps.png' + ASSET_VER,
        fallbackSrc: null,
        w: 760,
        h: 363,
        pivotX: 515,
        pivotY: 290,
        muzzleX: 196,
        muzzleY: 30,
        barrelAngle: Math.atan2(16 - 49, 233 - 478),
        chamberX: 362,
        chamberY: 96,
        stripX1: 231,
        stripY1: 71,
        stripX2: 262,
        stripY2: 87,
        portraitHFrac: 0.42,
        portraitWFrac: 0.62,
        landHFrac: 0.51,
        landWFrac: 0.37,
        padRight: 18,
        padBottom: 14,
        adsShiftXPort: 0.13,
        adsShiftXLand: 0.12,
        adsShiftY: 0.045
      },
      // Anclajes medidos al píxel sobre `imagenes/armas_2d/escopeta_ads_fps.png` (716x416)
      ads: {
        src: 'imagenes/armas_2d/escopeta_ads_fps.png' + ASSET_VER,
        w: 716,
        h: 416,
        sightX: 408.5,
        sightY: 18.6,
        rearLeftDot: { x: 360.1, y: 41.1 },
        rearRightDot: { x: 456.3, y: 41.1 },
        frontDotColor: 'cyan',
        muzzleX: 408.5,
        muzzleY: 10,
        chamberX: 515,
        chamberY: 138,
        watchRimX: 225,
        watchRimY: 265,
        adsFillRatio: 0.565
      },
      recoil: {
        kickBackAdd: 46,
        kickBackMax: 68,
        kickVel: -215,
        kickAngleAdd: 0.195,
        kickAngleMax: 0.30,
        kickAngleVel: -1.25,
        kickLift: -16,
        adsKickYAdd: 24,
        adsKickYMax: 38,
        adsKickYVel: -118,
        adsKickPunchAdd: 0.068,
        adsKickPunchMax: 0.095,
        adsRollBase: 0.017,
        flashScale: 1.38,
        flashDurIdle: 0.096,
        flashDurAds: 0.074,
        smokeCount: 4,
        isShotgunShell: true,
        pumpCycle: true
      }
    },

    smg: {
      // Anclajes medidos al píxel sobre `imagenes/armas_2d/subfusil_idle_fps.png` (750x426)
      idle: {
        src: 'imagenes/armas_2d/subfusil_idle_fps.png' + ASSET_VER,
        fallbackSrc: null,
        w: 750,
        h: 426,
        pivotX: 470,
        pivotY: 325,
        muzzleX: 152,
        muzzleY: 70,
        barrelAngle: Math.atan2(6 - 70, 207 - 359),
        chamberX: 280,
        chamberY: 105,
        stripX1: 256,
        stripY1: 156,
        stripX2: 266,
        stripY2: 226,
        portraitHFrac: 0.46,
        portraitWFrac: 0.72,
        landHFrac: 0.56,
        landWFrac: 0.42,
        padRight: 16,
        padBottom: 16,
        adsShiftXPort: 0.14,
        adsShiftXLand: 0.13,
        adsShiftY: 0.04
      },
      // Anclajes medidos al píxel sobre `imagenes/armas_2d/subfusil_ads_fps.png` (449x468)
      ads: {
        src: 'imagenes/armas_2d/subfusil_ads_fps.png' + ASSET_VER,
        w: 449,
        h: 468,
        sightX: 305.6,
        sightY: 10.0,
        rearLeftDot: { x: 294.4, y: 147.8 },
        rearRightDot: { x: 314.4, y: 147.7 },
        frontDotColor: 'cyan',
        muzzleX: 305.6,
        muzzleY: 4,
        chamberX: 365,
        chamberY: 160,
        watchRimX: 238,
        watchRimY: 255,
        adsFillRatio: 0.565
      },
      recoil: {
        kickBackAdd: 17,
        kickBackMax: 34,
        kickVel: -165,
        kickAngleAdd: 0.068,
        kickAngleMax: 0.14,
        kickAngleVel: -0.95,
        kickLift: -5,
        adsKickYAdd: 10,
        adsKickYMax: 18,
        adsKickYVel: -84,
        adsKickPunchAdd: 0.028,
        adsKickPunchMax: 0.048,
        adsRollBase: 0.009,
        flashScale: 0.92,
        flashDurIdle: 0.058,
        flashDurAds: 0.048,
        smokeCount: 1,
        isShotgunShell: false,
        pumpCycle: false
      }
    },

    rifle: {
      // Anclajes medidos al píxel sobre `imagenes/armas_2d/fusil_idle_fps.png` (760x364)
      idle: {
        src: 'imagenes/armas_2d/fusil_idle_fps.png' + ASSET_VER,
        fallbackSrc: null,
        w: 760,
        h: 364,
        pivotX: 505,
        pivotY: 285,
        muzzleX: 162,
        muzzleY: 36,
        barrelAngle: Math.atan2(22 - 105, 246 - 520),
        chamberX: 410,
        chamberY: 112,
        stripX1: 230,
        stripY1: 68,
        stripX2: 262,
        stripY2: 80,
        portraitHFrac: 0.42,
        portraitWFrac: 0.62,
        landHFrac: 0.51,
        landWFrac: 0.39,
        padRight: 16,
        padBottom: 14,
        adsShiftXPort: 0.14,
        adsShiftXLand: 0.13,
        adsShiftY: 0.045
      },
      // Anclajes medidos al píxel sobre `imagenes/armas_2d/fusil_ads_fps.png` (640x482)
      // Ventana reflex transparente abierta: x=[316..423], y=[24..108], centro exacto=(369.5, 66.0)
      ads: {
        src: 'imagenes/armas_2d/fusil_ads_fps.png' + ASSET_VER,
        w: 640,
        h: 482,
        sightX: 369.5,
        sightY: 66.0,
        reflexSight: {
          cx: 369.5,
          cy: 66.0,
          halfW: 48,
          halfH: 38
        },
        rearLeftDot: null,
        rearRightDot: null,
        frontDotColor: 'cyan',
        muzzleX: 369.5,
        muzzleY: 14,
        chamberX: 470,
        chamberY: 175,
        watchRimX: 236,
        watchRimY: 340,
        adsFillRatio: 0.565
      },
      recoil: {
        kickBackAdd: 24,
        kickBackMax: 44,
        kickVel: -175,
        kickAngleAdd: 0.095,
        kickAngleMax: 0.17,
        kickAngleVel: -1.0,
        kickLift: -7,
        adsKickYAdd: 13,
        adsKickYMax: 24,
        adsKickYVel: -92,
        adsKickPunchAdd: 0.036,
        adsKickPunchMax: 0.058,
        adsRollBase: 0.010,
        flashScale: 1.12,
        flashDurIdle: 0.068,
        flashDurAds: 0.056,
        smokeCount: 2,
        isShotgunShell: false,
        pumpCycle: false
      }
    },

    sniper: {
      // Anclajes medidos al píxel sobre `imagenes/armas_2d/franco_idle_fps.png` (496x329)
      idle: {
        src: 'imagenes/armas_2d/franco_idle_fps.png' + ASSET_VER,
        fallbackSrc: null,
        w: 496,
        h: 329,
        pivotX: 335,
        pivotY: 255,
        muzzleX: 106,
        muzzleY: 27,
        barrelAngle: Math.atan2(27 - 155, 106 - 335),
        chamberX: 258,
        chamberY: 148,
        stripX1: 196,
        stripY1: 104,
        stripX2: 207,
        stripY2: 140,
        portraitHFrac: 0.44,
        portraitWFrac: 0.68,
        landHFrac: 0.56,
        landWFrac: 0.43,
        padRight: 16,
        padBottom: 14,
        adsShiftXPort: 0.14,
        adsShiftXLand: 0.14,
        adsShiftY: 0.04
      },
      // Anclajes medidos al píxel sobre `imagenes/armas_2d/franco_ads_fps.png` (386x384)
      // Lente telescópico circular 100% transparente: centro=(235.3, 103.3), radio=69.6
      ads: {
        src: 'imagenes/armas_2d/franco_ads_fps.png' + ASSET_VER,
        w: 386,
        h: 384,
        sightX: 235.3,
        sightY: 103.3,
        sniperScope: {
          cx: 235.3,
          cy: 103.3,
          r: 70.5
        },
        rearLeftDot: null,
        rearRightDot: null,
        frontDotColor: 'cyan',
        muzzleX: 235.3,
        muzzleY: 18,
        chamberX: 320,
        chamberY: 245,
        watchRimX: 158,
        watchRimY: 318,
        adsFillRatio: 0.585
      },
      recoil: {
        kickBackAdd: 54,
        kickBackMax: 74,
        kickVel: -225,
        kickAngleAdd: 0.23,
        kickAngleMax: 0.34,
        kickAngleVel: -1.3,
        kickLift: -18,
        adsKickYAdd: 26,
        adsKickYMax: 42,
        adsKickYVel: -120,
        adsKickPunchAdd: 0.072,
        adsKickPunchMax: 0.10,
        adsRollBase: 0.016,
        flashScale: 1.42,
        flashDurIdle: 0.095,
        flashDurAds: 0.062,
        smokeCount: 4,
        isShotgunShell: false,
        pumpCycle: true
      }
    }
  };

  // Manos y antebrazos permanentes del protagonista cuando está desarmado ('fist')
  const HANDS_SPEC = {
    left: {
      src: 'imagenes/armas_2d/mano_izq_fps.png' + ASSET_VER,
      w: 582,
      h: 319,
      pivotX: 110,
      pivotY: 280,
      wristGlowX: 258,
      wristGlowY: 232
    },
    right: {
      src: 'imagenes/armas_2d/mano_der_fps.png' + ASSET_VER,
      w: 547,
      h: 270,
      pivotX: 435,
      pivotY: 235
    }
  };

  const canvas = document.getElementById('weapon-2d-canvas');
  const ctx = canvas ? canvas.getContext('2d') : null;

  // Acabado estilizado mate de motor 3D (Valorant / Fortnite): se hornea 1 sola vez al cargar el sprite
  // Reduce el brillo excesivo tipo IA y unifica iluminación/saturación con la arena 3D sin costo de FPS ni errores CORS
  function bakeEngineSprite(img, isHand) {
    if (!img || !img.naturalWidth || !img.naturalHeight) return img;
    try {
      const off = document.createElement('canvas');
      off.width = img.naturalWidth;
      off.height = img.naturalHeight;
      const octx = off.getContext('2d');
      if (!octx) return img;
      // Suavizar micro-contraste y sobre-saturación fotográfica de IA hacia un acabado mate PBR de videojuego
      octx.filter = isHand
        ? 'contrast(0.93) saturate(0.86) brightness(0.98)'
        : 'contrast(0.92) saturate(0.85) brightness(0.99)';
      octx.drawImage(img, 0, 0);
      octx.filter = 'none';

      // Iluminación ambiental fría-diurna superior y sombra mate inferior (igual que los materiales Three.js del suelo)
      octx.globalCompositeOperation = 'source-atop';
      const envGrad = octx.createLinearGradient(0, 0, 0, off.height);
      envGrad.addColorStop(0.0, 'rgba(205, 224, 245, 0.10)');
      envGrad.addColorStop(0.55, 'rgba(180, 198, 220, 0.02)');
      envGrad.addColorStop(1.0, 'rgba(12, 18, 30, 0.14)');
      octx.fillStyle = envGrad;
      octx.fillRect(0, 0, off.width, off.height);
      octx.globalCompositeOperation = 'source-over';
      return off;
    } catch (e) {
      return img;
    }
  }

  // Cargador de sprites por cada arma 2D registrada
  const weaponAssets = {};
  Object.keys(WEAPON_SPECS).forEach(function (key) {
    const spec = WEAPON_SPECS[key];
    const asset = {
      spec: spec,
      idleImg: new Image(),
      idleDraw: null,
      idleLoaded: false,
      idleFailed: false,
      usingFallbackIdle: false,
      adsImg: new Image(),
      adsDraw: null,
      adsLoaded: false
    };

    asset.idleImg.onload = function () {
      asset.idleDraw = bakeEngineSprite(asset.idleImg, false);
      asset.idleLoaded = true;
    };
    asset.idleImg.onerror = function () {
      if (!asset.usingFallbackIdle && spec.idle.fallbackSrc) {
        asset.usingFallbackIdle = true;
        asset.idleImg.src = spec.idle.fallbackSrc;
      } else {
        asset.idleFailed = true;
      }
    };
    asset.idleImg.src = spec.idle.src;

    asset.adsImg.onload = function () {
      asset.adsDraw = bakeEngineSprite(asset.adsImg, false);
      asset.adsLoaded = true;
    };
    asset.adsImg.onerror = function () { asset.adsLoaded = false; };
    asset.adsImg.src = spec.ads.src;

    weaponAssets[key] = asset;
  });

  // Carga de ambas manos desarmadas del protagonista
  const leftHandImg = new Image();
  let leftHandDraw = null;
  let leftHandLoaded = false;
  leftHandImg.onload = function () { leftHandDraw = bakeEngineSprite(leftHandImg, true); leftHandLoaded = true; };
  leftHandImg.src = HANDS_SPEC.left.src;

  const rightHandImg = new Image();
  let rightHandDraw = null;
  let rightHandLoaded = false;
  rightHandImg.onload = function () { rightHandDraw = bakeEngineSprite(rightHandImg, true); rightHandLoaded = true; };
  rightHandImg.src = HANDS_SPEC.right.src;

  // Estado dinámico de animación 2D
  let kickBack = 0;
  let kickVel = 0;
  let kickAngle = 0;
  let kickAngleVel = 0;
  let kickLift = 0;
  let pumpTimer = 0;
  const PUMP_DURATION = 0.42;

  let adsKickY = 0;
  let adsKickYVel = 0;
  let adsKickPunch = 0;
  let adsKickRoll = 0;

  let flashTimer = 0;
  let flashDuration = 0.075;
  let flashSeed = 0;
  let chamberHeat = 0;
  let watchAngle = -Math.PI * 0.35;
  let watchPulse = 0;
  let adsBlend = 0;
  let equipBlend = 1;
  let lastActiveMode = null;

  // Alternancia de golpe (derecha -> izquierda -> derecha) para puños 2D
  let wasPunching = false;
  let punchSide = 1;

  const shells2D = [];
  const smoke2D = [];

  function clamp(v, lo, hi) {
    return v < lo ? lo : (v > hi ? hi : v);
  }

  function smoothstep(edge0, edge1, x) {
    const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
    return t * t * (3 - 2 * t);
  }

  // Devuelve el tipo de arma 2D activo ('pistol', 'shotgun', 'smg', 'fist') o null
  // Nota: si el arma se queda sin balas (0/0), SIGUE en las manos del jugador hasta que la lance o cambie
  function getActiveMode(player) {
    if (!canvas || !ctx) return null;
    const cfg = window.CHRONO_2D_WEAPONS;
    if (!cfg || !cfg.enabled || !player) return null;

    if (!player.weapon) {
      return (cfg.supported && cfg.supported.fist) ? 'fist' : null;
    }

    const wType = player.weapon.type;
    const asset = weaponAssets[wType];
    if (asset && cfg.supported && cfg.supported[wType] && !asset.idleFailed) {
      return wType;
    }

    return null;
  }

  function shouldUse2D(player) {
    const mode = getActiveMode(player);
    if (!mode) return false;
    if (mode === 'fist') return (leftHandLoaded && rightHandLoaded);
    const asset = weaponAssets[mode];
    return !!(asset && !asset.idleFailed);
  }

  function resetState() {
    kickBack = 0;
    kickVel = 0;
    kickAngle = 0;
    kickAngleVel = 0;
    kickLift = 0;
    pumpTimer = 0;
    adsKickY = 0;
    adsKickYVel = 0;
    adsKickPunch = 0;
    adsKickRoll = 0;
    flashTimer = 0;
    chamberHeat = 0;
    watchPulse = 0;
    adsBlend = 0;
    equipBlend = 0;
    wasPunching = false;
    canvasSizeDirty = true;
    shells2D.length = 0;
    smoke2D.length = 0;
  }

  let cachedCssW = 1000;
  let cachedCssH = 650;
  let canvasSizeDirty = true;

  function markCanvasDirty() {
    canvasSizeDirty = true;
  }
  window.addEventListener('resize', markCanvasDirty, { passive: true });
  document.addEventListener('fullscreenchange', markCanvasDirty);

  function syncCanvasSize(refCanvas) {
    if (!canvas) return { w: 1, h: 1, dpr: 1 };
    const src = refCanvas || canvas;
    if (canvasSizeDirty || cachedCssW <= 1 || cachedCssH <= 1) {
      const cw = src.clientWidth || canvas.clientWidth || 1000;
      const ch = src.clientHeight || canvas.clientHeight || 650;
      if (cw > 1 && ch > 1) {
        cachedCssW = Math.round(cw);
        cachedCssH = Math.round(ch);
        canvasSizeDirty = false;
      }
    }
    const dpr = 1;
    const targetW = cachedCssW;
    const targetH = cachedCssH;
    if (canvas.width !== targetW || canvas.height !== targetH) {
      canvas.width = targetW;
      canvas.height = targetH;
    }
    return { w: cachedCssW, h: cachedCssH, dpr: dpr };
  }

  function localToScreen(lx, ly, pivotX, pivotY, pose) {
    const dx = (lx - pivotX) * pose.scale;
    const dy = (ly - pivotY) * pose.scale;
    const c = Math.cos(pose.rot);
    const s = Math.sin(pose.rot);
    return {
      x: pose.px + dx * c - dy * s,
      y: pose.py + dx * s + dy * c
    };
  }

  function computeIdlePose(spec, cw, ch, player) {
    const idle = spec.idle;
    const isPortrait = cw < ch * 0.92;
    const baseTargetH = isPortrait
      ? Math.min(ch * idle.portraitHFrac, cw * idle.portraitWFrac)
      : Math.min(ch * idle.landHFrac, cw * idle.landWFrac);

    const baseScale = baseTargetH / idle.h;
    const adsLiftPhase = smoothstep(0.0, 0.72, adsBlend);
    const scale = baseScale * (1 + adsLiftPhase * 0.08 + kickBack * 0.0014);
    const k = baseScale * 0.90;

    const dxToBR = (idle.w - idle.pivotX) * scale;
    const dyToBR = (idle.h - idle.pivotY) * scale;
    let px = cw - dxToBR + idle.padRight * k;
    let py = ch - dyToBR + idle.padBottom * k;
    let rot = 0.0;

    if (adsLiftPhase > 0.001) {
      px -= cw * (isPortrait ? idle.adsShiftXPort : idle.adsShiftXLand) * adsLiftPhase;
      py -= ch * idle.adsShiftY * adsLiftPhase;
      rot += 0.018 * adsLiftPhase;
    }

    if (player) {
      const bobReduce = 1 - adsBlend * 0.7;
      const bobX = Math.cos(player.bobTimer * 0.5) * 10 * k * bobReduce;
      const bobY = Math.abs(Math.sin(player.bobTimer)) * 9 * k * bobReduce;
      const bobRot = Math.sin(player.bobTimer * 0.5) * 0.017 * bobReduce;

      const breatheY = Math.sin(player.idleTimer * 2.1) * 2.5 * k;
      const breatheRot = Math.sin(player.idleTimer * 1.5) * 0.005;

      const swayX = -player.swayX * 200 * k;
      const swayY = player.swayY * 165 * k;
      const swayRot = -player.swayRotZ * 0.36;

      px += bobX + swayX;
      py += bobY + breatheY + swayY;
      rot += bobRot + breatheRot + swayRot;

      // Animación táctica de recarga en 3 fases
      if (player.isReloading && player.reloadDuration > 0) {
        const p = clamp(1 - (player.reloadTimer / player.reloadDuration), 0, 1);
        let relX = 0, relY = 0, relRot = 0;
        if (spec.recoil.pumpCycle) {
          // Recarga de escopeta: inclinar arma, cargar cartuchos con ritmo y bombear al cerrar
          if (p < 0.20) {
            const u = p / 0.20;
            const ease = u * u * (3 - 2 * u);
            relX = -22 * k * ease;
            relY = 48 * k * ease;
            relRot = -0.22 * ease;
          } else if (p < 0.80) {
            const u = (p - 0.20) / 0.60;
            const shellPulse = Math.abs(Math.sin(u * Math.PI * 3.0)) * -18 * k;
            relX = -22 * k + Math.sin(u * Math.PI * 3.0) * 6 * k;
            relY = 54 * k + shellPulse;
            relRot = -0.22 - Math.abs(Math.sin(u * Math.PI * 3.0)) * 0.05;
          } else {
            const u = (p - 0.80) / 0.20;
            const inv = 1 - (u * u * (3 - 2 * u));
            const rackKick = Math.sin(u * Math.PI) * -14 * k;
            relX = -22 * k * inv + Math.sin(u * Math.PI) * 14 * k;
            relY = 48 * k * inv + rackKick;
            relRot = -0.22 * inv + Math.sin(u * Math.PI) * 0.06;
          }
        } else {
          if (p < 0.28) {
            const u = p / 0.28;
            const ease = u * u * (3 - 2 * u);
            relX = -15 * k * ease;
            relY = 56 * k * ease;
            relRot = -0.19 * ease;
          } else if (p < 0.72) {
            const u = (p - 0.28) / 0.44;
            const slap = Math.exp(-Math.pow((u - 0.75) / 0.12, 2)) * -26 * k;
            relX = -15 * k + 8 * k * Math.sin(u * Math.PI);
            relY = (56 + Math.sin(u * Math.PI) * 62) * k + slap;
            relRot = -0.19 - Math.sin(u * Math.PI) * 0.12;
          } else {
            const u = (p - 0.72) / 0.28;
            const inv = 1 - (u * u * (3 - 2 * u));
            const overshoot = Math.sin(u * Math.PI) * -6 * k;
            relX = -15 * k * inv;
            relY = 56 * k * inv + overshoot;
            relRot = -0.19 * inv + Math.sin(u * Math.PI) * 0.035;
          }
        }
        px += relX;
        py += relY;
        rot += relRot;
      }
    }

    if (equipBlend < 0.999) {
      const inv = 1 - equipBlend;
      py += 92 * k * inv * inv;
      rot -= 0.15 * inv * inv;
    }

    // Ciclo táctico de acción de bombeo tras disparar la escopeta
    if (spec.recoil.pumpCycle && pumpTimer > 0) {
      const u = 1 - clamp(pumpTimer / PUMP_DURATION, 0, 1);
      if (u > 0.26) {
        const pu = (u - 0.26) / 0.74;
        const rackWave = Math.sin(pu * Math.PI);
        px += rackWave * 16 * k;
        py += rackWave * 22 * k;
        rot -= rackWave * 0.095;
      }
    }

    // Retroceso físico frontal FPS al disparar
    px += kickBack * k * 0.36;
    py += (kickBack * 0.56 + kickLift) * k;
    rot += kickAngle * 0.78;

    return { px: px, py: py, rot: rot, scale: scale, k: k };
  }

  function computeAdsPose(spec, cw, ch, player) {
    const ads = spec.ads;
    const enterEase = smoothstep(0.24, 1.0, adsBlend);
    const inv = 1 - enterEase;

    const distSightToBottom = ads.h - ads.sightY;
    const baseScale = (ch * (ads.adsFillRatio || 0.565)) / distSightToBottom;
    const scale = baseScale * (0.90 + 0.10 * enterEase + adsKickPunch);
    const k = baseScale;

    let px = cw * 0.5 + cw * 0.10 * inv;
    let py = ch * 0.500 + ch * 0.085 * inv;
    let rot = 0.08 * inv;

    if (player) {
      const bobX = Math.cos(player.bobTimer * 0.5) * 3.6 * k;
      const bobY = Math.abs(Math.sin(player.bobTimer)) * 3.0 * k;
      const bobRot = Math.sin(player.bobTimer * 0.5) * 0.005;

      const breatheX = Math.cos(player.idleTimer * 1.1) * 1.0 * k;
      const breatheY = Math.sin(player.idleTimer * 2.0) * 1.4 * k;

      const swayX = -player.swayX * 92 * k;
      const swayY = player.swayY * 74 * k;
      const swayRot = -player.swayRotZ * 0.17;

      px += bobX + breatheX + swayX;
      py += bobY + breatheY + swayY;
      rot += bobRot + swayRot;
    }

    // Bombeo sutil manteniendo alineación de mira en ADS
    if (spec.recoil.pumpCycle && pumpTimer > 0) {
      const u = 1 - clamp(pumpTimer / PUMP_DURATION, 0, 1);
      if (u > 0.28) {
        const pu = (u - 0.28) / 0.72;
        const rackWave = Math.sin(pu * Math.PI);
        py += rackWave * 11 * k;
        rot -= rackWave * 0.032;
      }
    }

    py -= adsKickY * k;
    rot += adsKickRoll;

    return { px: px, py: py, rot: rot, scale: scale, k: k, enterEase: enterEase };
  }

  // Render de las manos permanentes del protagonista en combate cuerpo a cuerpo ('fist')
  function renderUnarmedHands(cw, ch, player, timeScale) {
    if (!leftHandLoaded || !rightHandLoaded) return;

    const isPortrait = cw < ch * 0.92;
    const targetH = isPortrait
      ? Math.min(ch * 0.34, cw * 0.62)
      : Math.min(ch * 0.43, cw * 0.30);

    const scaleL = targetH / HANDS_SPEC.left.h;
    const scaleR = (targetH * 0.87) / HANDS_SPEC.right.h;
    const k = scaleL;

    const bobX = player ? Math.cos(player.bobTimer * 0.5) * 12 * k : 0;
    const bobY = player ? Math.abs(Math.sin(player.bobTimer)) * 11 * k : 0;
    const bobOpp = player ? Math.sin(player.bobTimer) * 7 * k : 0;
    const breatheY = player ? Math.sin(player.idleTimer * 2.1) * 3.5 * k : 0;
    const swayX = player ? -player.swayX * 210 * k : 0;
    const swayY = player ? player.swayY * 170 * k : 0;
    const equipDrop = (equipBlend < 0.999) ? (1 - equipBlend) * (1 - equipBlend) * 110 * k : 0;

    const punching = !!(player && player.isPunching);
    if (punching && !wasPunching) {
      punchSide = -punchSide;
    }
    wasPunching = punching;

    const pProg = punching ? clamp(player.punchProgress || 0, 0, 1) : 0;
    const strikeCurve = punching ? Math.sin(Math.pow(pProg, 0.62) * Math.PI) : 0;
    const isRightStrike = (punchSide > 0);

    // 1. MANO IZQUIERDA
    const lSpec = HANDS_SPEC.left;
    const lDxToBL = lSpec.pivotX * scaleL;
    const lDyToBL = (lSpec.h - lSpec.pivotY) * scaleL;
    let lx = lDxToBL - 22 * k + bobX + swayX;
    let ly = ch - lDyToBL + 24 * k + bobY + bobOpp + breatheY + swayY + equipDrop;
    let lRot = -0.02 + (player ? Math.sin(player.idleTimer * 1.4) * 0.008 : 0);
    let lScale = scaleL;

    if (punching) {
      if (!isRightStrike) {
        lx += cw * 0.19 * strikeCurve;
        ly -= ch * 0.16 * strikeCurve;
        lRot += 0.24 * strikeCurve;
        lScale *= (1 + 0.28 * strikeCurve);
      } else {
        lx -= cw * 0.04 * strikeCurve;
        ly += ch * 0.05 * strikeCurve;
        lRot -= 0.09 * strikeCurve;
      }
    }

    ctx.save();
    ctx.translate(lx, ly);
    ctx.rotate(lRot);
    ctx.scale(lScale, lScale);
    ctx.translate(-lSpec.pivotX, -lSpec.pivotY);
    ctx.drawImage(leftHandDraw || leftHandImg, 0, 0, lSpec.w, lSpec.h);

    const slowGlow = (typeof timeScale === 'number') ? Math.max(0, 1 - timeScale) : 0.9;
    if (slowGlow > 0.2) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const wg = ctx.createRadialGradient(
        lSpec.wristGlowX, lSpec.wristGlowY, 3,
        lSpec.wristGlowX, lSpec.wristGlowY, 55
      );
      wg.addColorStop(0, 'rgba(47, 224, 208, ' + (slowGlow * 0.24).toFixed(3) + ')');
      wg.addColorStop(1, 'rgba(0, 200, 255, 0)');
      ctx.fillStyle = wg;
      ctx.beginPath();
      ctx.arc(lSpec.wristGlowX, lSpec.wristGlowY, 55, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    ctx.restore();

    // 2. MANO DERECHA
    const rSpec = HANDS_SPEC.right;
    const rDxToBR = (rSpec.w - rSpec.pivotX) * scaleR;
    const rDyToBR = (rSpec.h - rSpec.pivotY) * scaleR;
    let rx = cw - rDxToBR + 22 * k + bobX + swayX;
    let ry = ch - rDyToBR + 24 * k + bobY - bobOpp + breatheY + swayY + equipDrop;
    let rRot = 0.02 - (player ? Math.sin(player.idleTimer * 1.4) * 0.008 : 0);
    let rScale = scaleR;

    if (punching) {
      if (isRightStrike) {
        rx -= cw * 0.21 * strikeCurve;
        ry -= ch * 0.17 * strikeCurve;
        rRot -= 0.26 * strikeCurve;
        rScale *= (1 + 0.30 * strikeCurve);
      } else {
        rx += cw * 0.04 * strikeCurve;
        ry += ch * 0.05 * strikeCurve;
        rRot += 0.09 * strikeCurve;
      }
    }

    ctx.save();
    ctx.translate(rx, ry);
    ctx.rotate(rRot);
    ctx.scale(rScale, rScale);
    ctx.translate(-rSpec.pivotX, -rSpec.pivotY);
    ctx.drawImage(rightHandDraw || rightHandImg, 0, 0, rSpec.w, rSpec.h);
    ctx.restore();

    if (punching && pProg > 0.16 && pProg < 0.58) {
      const arcAlpha = Math.sin(((pProg - 0.16) / 0.42) * Math.PI) * 0.38;
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.strokeStyle = 'rgba(47, 224, 208, ' + arcAlpha.toFixed(3) + ')';
      ctx.lineWidth = Math.max(2, 3.5 * k);
      ctx.lineCap = 'round';
      const arcR = Math.min(cw, ch) * 0.11;
      ctx.beginPath();
      if (isRightStrike) {
        ctx.arc(cw * 0.5, ch * 0.52, arcR, -Math.PI * 0.25, Math.PI * 0.28);
      } else {
        ctx.arc(cw * 0.5, ch * 0.52, arcR, Math.PI * 0.72, Math.PI * 1.25);
      }
      ctx.stroke();
      ctx.restore();
    }
  }

  // Fogonazo para vista 3/4 (cadera)
  function drawIdleMuzzleFlashLocal(spec) {
    if (flashTimer <= 0) return;
    const t = clamp(flashTimer / flashDuration, 0, 1);
    const ease = Math.sin(t * Math.PI * 0.85 + 0.15);
    const fs = spec.recoil.flashScale || 1.0;
    const mx = spec.idle.muzzleX;
    const my = spec.idle.muzzleY;

    ctx.save();
    ctx.globalCompositeOperation = 'source-over';

    const glowR = 72 * fs * (0.75 + 0.35 * ease);
    const amb = ctx.createRadialGradient(mx - 6, my, 2, mx + 2, my + 3, glowR);
    amb.addColorStop(0, 'rgba(255, 252, 225, ' + (0.94 * t).toFixed(3) + ')');
    amb.addColorStop(0.28, 'rgba(255, 168, 38, ' + (0.76 * t).toFixed(3) + ')');
    amb.addColorStop(0.58, 'rgba(255, 88, 18, ' + (0.40 * t).toFixed(3) + ')');
    amb.addColorStop(0.80, 'rgba(0, 200, 240, ' + (0.18 * t).toFixed(3) + ')');
    amb.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = amb;
    ctx.beginPath();
    ctx.arc(mx, my, glowR, 0, Math.PI * 2);
    ctx.fill();

    ctx.translate(mx, my);
    ctx.rotate(spec.idle.barrelAngle);

    const lenMain = (78 + (flashSeed % 20)) * fs * (0.68 + 0.40 * ease);
    const widMain = 18 * fs * (0.72 + 0.3 * ease);
    const spikes = [
      { ang: 0, len: lenMain, w: widMain },
      { ang: 0.42, len: lenMain * 0.64, w: widMain * 0.58 },
      { ang: -0.44, len: lenMain * 0.62, w: widMain * 0.58 },
      { ang: 0.90, len: lenMain * 0.42, w: widMain * 0.44 },
      { ang: -0.88, len: lenMain * 0.42, w: widMain * 0.44 }
    ];

    for (let i = 0; i < spikes.length; i++) {
      const sp = spikes[i];
      ctx.save();
      ctx.rotate(sp.ang + ((flashSeed * (i + 1)) % 7 - 3) * 0.02);

      const fg = ctx.createLinearGradient(0, 0, sp.len, 0);
      fg.addColorStop(0, 'rgba(255, 255, 240, ' + (0.98 * t).toFixed(3) + ')');
      fg.addColorStop(0.32, 'rgba(255, 190, 45, ' + (0.90 * t).toFixed(3) + ')');
      fg.addColorStop(0.68, 'rgba(255, 95, 20, ' + (0.70 * t).toFixed(3) + ')');
      fg.addColorStop(0.90, 'rgba(0, 215, 250, ' + (0.34 * t).toFixed(3) + ')');
      fg.addColorStop(1, 'rgba(0, 180, 240, 0)');
      ctx.fillStyle = fg;
      ctx.beginPath();
      ctx.moveTo(-4, 0);
      ctx.quadraticCurveTo(sp.len * 0.28, -sp.w, sp.len, 0);
      ctx.quadraticCurveTo(sp.len * 0.28, sp.w, -4, 0);
      ctx.closePath();
      ctx.fill();

      const coreLen = sp.len * 0.56;
      const coreW = sp.w * 0.42;
      ctx.fillStyle = 'rgba(255, 255, 238, ' + (0.95 * t).toFixed(3) + ')';
      ctx.beginPath();
      ctx.moveTo(-2, 0);
      ctx.quadraticCurveTo(coreLen * 0.3, -coreW, coreLen, 0);
      ctx.quadraticCurveTo(coreLen * 0.3, coreW, -2, 0);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    ctx.restore();
  }

  // Fogonazo compacto para ADS (no obstruye la visión del blanco)
  function drawAdsMuzzleFlashLocal(spec) {
    if (flashTimer <= 0) return;
    const t = clamp(flashTimer / flashDuration, 0, 1);
    const ease = Math.sin(t * Math.PI * 0.85 + 0.15);
    const fs = Math.min(1.22, spec.recoil.flashScale || 1.0);
    const mx = spec.ads.muzzleX;
    const my = spec.ads.muzzleY - 8;

    ctx.save();
    ctx.globalCompositeOperation = 'lighter';

    const glowR = 52 * fs * (0.75 + 0.32 * ease);
    const amb = ctx.createRadialGradient(mx, my, 2, mx, my, glowR);
    amb.addColorStop(0, 'rgba(255, 252, 230, ' + (0.70 * t).toFixed(3) + ')');
    amb.addColorStop(0.32, 'rgba(255, 178, 45, ' + (0.48 * t).toFixed(3) + ')');
    amb.addColorStop(0.66, 'rgba(0, 215, 245, ' + (0.22 * t).toFixed(3) + ')');
    amb.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = amb;
    ctx.beginPath();
    ctx.arc(mx, my, glowR, 0, Math.PI * 2);
    ctx.fill();

    ctx.translate(mx, my);
    const rotBase = ((flashSeed % 11) - 5) * 0.04;
    const rays = [
      { ang: -Math.PI * 0.5 + rotBase, len: 44 * fs * (0.7 + 0.35 * ease), w: 8.5 * fs },
      { ang: -Math.PI * 0.18 + rotBase, len: 40 * fs * (0.7 + 0.35 * ease), w: 7.5 * fs },
      { ang: -Math.PI * 0.82 + rotBase, len: 40 * fs * (0.7 + 0.35 * ease), w: 7.5 * fs },
      { ang: 0.14 + rotBase, len: 26 * fs * (0.7 + 0.3 * ease), w: 5.5 * fs },
      { ang: Math.PI - 0.14 + rotBase, len: 26 * fs * (0.7 + 0.3 * ease), w: 5.5 * fs }
    ];

    for (let i = 0; i < rays.length; i++) {
      const r = rays[i];
      ctx.save();
      ctx.rotate(r.ang);
      const fg = ctx.createLinearGradient(0, 0, r.len, 0);
      fg.addColorStop(0, 'rgba(255, 255, 240, ' + (0.78 * t).toFixed(3) + ')');
      fg.addColorStop(0.45, 'rgba(255, 170, 35, ' + (0.52 * t).toFixed(3) + ')');
      fg.addColorStop(0.85, 'rgba(0, 225, 255, ' + (0.26 * t).toFixed(3) + ')');
      fg.addColorStop(1, 'rgba(0, 180, 240, 0)');
      ctx.fillStyle = fg;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.quadraticCurveTo(r.len * 0.30, -r.w, r.len, 0);
      ctx.quadraticCurveTo(r.len * 0.30, r.w, 0, 0);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    ctx.restore();
  }

  function drawIdleAccentsLocal(spec, player) {
    const idle = spec.idle;
    const isBT = !!(player && player.isAiming && player.isBulletTime);

    if (chamberHeat > 0.02) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const cg = ctx.createRadialGradient(
        idle.chamberX, idle.chamberY, 2,
        idle.chamberX, idle.chamberY, 28
      );
      cg.addColorStop(0, 'rgba(255, 224, 130, ' + (chamberHeat * 0.50).toFixed(3) + ')');
      cg.addColorStop(1, 'rgba(255, 160, 40, 0)');
      ctx.fillStyle = cg;
      ctx.fillRect(idle.chamberX - 30, idle.chamberY - 30, 60, 60);
      ctx.restore();
    }

    if (isBT || watchPulse > 0.04) {
      const intensity = Math.min(0.82, (isBT ? 0.48 : 0) + watchPulse * 0.42);
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.strokeStyle = 'rgba(56, 232, 255, ' + intensity.toFixed(3) + ')';
      ctx.lineWidth = 4.5;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(idle.stripX1, idle.stripY1);
      ctx.lineTo(idle.stripX2, idle.stripY2);
      ctx.stroke();
      ctx.restore();
    }
  }

  function drawAdsSightAccentsLocal(spec, player) {
    const ads = spec.ads;
    const isBT = !!(player && player.isAiming && player.isBulletTime);
    const btBoost = isBT ? 0.32 : 0;

    ctx.save();
    ctx.globalCompositeOperation = 'lighter';

    if (ads.sniperScope) {
      // Mira telescópica de precisión Mil-Dot proyectada dentro del lente circular transparente (Francotirador)
      const sx = ads.sniperScope.cx;
      const sy = ads.sniperScope.cy;
      const sr = ads.sniperScope.r;

      ctx.save();
      ctx.globalCompositeOperation = 'source-over';
      ctx.beginPath();
      ctx.arc(sx, sy, sr, 0, Math.PI * 2);
      ctx.clip();

      // Sutil viñeta óptica en el borde interno del lente (sensación de cristal real sin oscurecer el centro)
      const lensVig = ctx.createRadialGradient(sx, sy, sr * 0.62, sx, sy, sr);
      lensVig.addColorStop(0, 'rgba(0, 0, 0, 0)');
      lensVig.addColorStop(0.84, 'rgba(8, 12, 24, 0.16)');
      lensVig.addColorStop(1, 'rgba(4, 6, 14, 0.62)');
      ctx.fillStyle = lensVig;
      ctx.fillRect(sx - sr, sy - sr, sr * 2, sr * 2);

      // Filamentos de cruz oscuros ultrafinos + segmentos exteriores gruesos
      ctx.strokeStyle = 'rgba(10, 14, 22, 0.78)';
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.moveTo(sx - sr, sy); ctx.lineTo(sx - 6, sy);
      ctx.moveTo(sx + 6, sy);  ctx.lineTo(sx + sr, sy);
      ctx.moveTo(sx, sy - sr); ctx.lineTo(sx, sy - 6);
      ctx.moveTo(sx, sy + 6);  ctx.lineTo(sx, sy + sr);
      ctx.stroke();

      // Postes gruesos en los bordes del lente (estilo Operator / Mil-Dot)
      ctx.strokeStyle = 'rgba(15, 23, 42, 0.92)';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(sx - sr, sy); ctx.lineTo(sx - sr * 0.64, sy);
      ctx.moveTo(sx + sr * 0.64, sy); ctx.lineTo(sx + sr, sy);
      ctx.moveTo(sx, sy + sr * 0.62); ctx.lineTo(sx, sy + sr);
      ctx.stroke();

      // Marcas Mil-Dot luminosas en violeta/cian
      ctx.globalCompositeOperation = 'lighter';
      ctx.strokeStyle = 'rgba(168, 85, 247, ' + (0.72 + btBoost * 0.4).toFixed(3) + ')';
      ctx.lineWidth = 1.25;
      for (let m = 1; m <= 3; m++) {
        const off = m * 14;
        const tick = (m === 2) ? 4.5 : 2.8;
        ctx.beginPath();
        ctx.moveTo(sx - off, sy - tick); ctx.lineTo(sx - off, sy + tick);
        ctx.moveTo(sx + off, sy - tick); ctx.lineTo(sx + off, sy + tick);
        ctx.moveTo(sx - tick, sy + off); ctx.lineTo(sx + tick, sy + off);
        ctx.stroke();
      }

      // Micro-punto central luminoso cian-violeta (precisión quirúrgica)
      const sDot = ctx.createRadialGradient(sx, sy, 0.3, sx, sy, 4.8);
      sDot.addColorStop(0, 'rgba(240, 255, 255, 0.98)');
      sDot.addColorStop(0.45, 'rgba(56, 232, 255, ' + (0.72 + btBoost * 0.25).toFixed(3) + ')');
      sDot.addColorStop(1, 'rgba(168, 85, 247, 0)');
      ctx.fillStyle = sDot;
      ctx.beginPath();
      ctx.arc(sx, sy, 4.8, 0, Math.PI * 2);
      ctx.fill();

      ctx.restore();
    } else if (ads.reflexSight) {
      // Retícula holográfica táctica proyectada dentro de la ventana transparente de la mira reflex (Fusil M4)
      const rx = ads.reflexSight.cx;
      const ry = ads.reflexSight.cy;
      const hw = ads.reflexSight.halfW;
      const hh = ads.reflexSight.halfH;

      // Brillo sutil de lente antirreflejo
      const lensGrad = ctx.createLinearGradient(rx - hw, ry - hh, rx + hw, ry + hh);
      lensGrad.addColorStop(0, 'rgba(56, 232, 255, ' + (0.045 + btBoost * 0.06).toFixed(3) + ')');
      lensGrad.addColorStop(0.5, 'rgba(16, 185, 129, 0.015)');
      lensGrad.addColorStop(1, 'rgba(56, 232, 255, ' + (0.035 + btBoost * 0.05).toFixed(3) + ')');
      ctx.fillStyle = lensGrad;
      ctx.fillRect(rx - hw + 4, ry - hh + 4, (hw - 4) * 2, (hh - 4) * 2);

      // Anillo holográfico segmentado + 4 micro-marcas cardinales + punto central nítido
      const holoR = 16;
      const holoAlpha = Math.min(0.95, 0.72 + btBoost * 0.55);
      ctx.strokeStyle = 'rgba(47, 235, 215, ' + holoAlpha.toFixed(3) + ')';
      ctx.lineWidth = 1.6;
      ctx.lineCap = 'round';
      const gapA = 0.24;
      for (let q = 0; q < 4; q++) {
        const a0 = q * (Math.PI * 0.5) + gapA;
        const a1 = (q + 1) * (Math.PI * 0.5) - gapA;
        ctx.beginPath();
        ctx.arc(rx, ry, holoR, a0, a1);
        ctx.stroke();
      }
      // Micro-marcas exteriores
      ctx.beginPath();
      ctx.moveTo(rx, ry - holoR - 5); ctx.lineTo(rx, ry - holoR - 1);
      ctx.moveTo(rx, ry + holoR + 1); ctx.lineTo(rx, ry + holoR + 5);
      ctx.moveTo(rx - holoR - 5, ry); ctx.lineTo(rx - holoR - 1, ry);
      ctx.moveTo(rx + holoR + 1, ry); ctx.lineTo(rx + holoR + 5, ry);
      ctx.stroke();

      // Punto holográfico central brillante
      const dotGlow = ctx.createRadialGradient(rx, ry, 0.4, rx, ry, 6.5);
      dotGlow.addColorStop(0, 'rgba(235, 255, 255, 0.98)');
      dotGlow.addColorStop(0.4, 'rgba(47, 235, 215, ' + (0.68 + btBoost * 0.3).toFixed(3) + ')');
      dotGlow.addColorStop(1, 'rgba(0, 210, 255, 0)');
      ctx.fillStyle = dotGlow;
      ctx.beginPath();
      ctx.arc(rx, ry, 6.5, 0, Math.PI * 2);
      ctx.fill();
    } else {
      const rearDots = [ads.rearLeftDot, ads.rearRightDot];
      for (let i = 0; i < rearDots.length; i++) {
        const d = rearDots[i];
        if (!d) continue;
        const rg = ctx.createRadialGradient(d.x, d.y, 0.5, d.x, d.y, 7.5);
        rg.addColorStop(0, 'rgba(180, 255, 255, ' + (0.46 + btBoost).toFixed(3) + ')');
        rg.addColorStop(0.5, 'rgba(0, 235, 255, ' + (0.22 + btBoost * 0.45).toFixed(3) + ')');
        rg.addColorStop(1, 'rgba(0, 200, 255, 0)');
        ctx.fillStyle = rg;
        ctx.beginPath();
        ctx.arc(d.x, d.y, 7.5, 0, Math.PI * 2);
        ctx.fill();
      }

      const fg = ctx.createRadialGradient(ads.sightX, ads.sightY, 0.5, ads.sightX, ads.sightY, 7.5);
      if (ads.frontDotColor === 'cyan') {
        fg.addColorStop(0, 'rgba(220, 255, 255, ' + (0.64 + btBoost * 0.38).toFixed(3) + ')');
        fg.addColorStop(0.45, 'rgba(47, 235, 215, ' + (0.34 + btBoost * 0.30).toFixed(3) + ')');
        fg.addColorStop(1, 'rgba(0, 215, 255, 0)');
      } else {
        fg.addColorStop(0, 'rgba(255, 255, 235, ' + (0.64 + btBoost * 0.38).toFixed(3) + ')');
        fg.addColorStop(0.45, 'rgba(240, 210, 105, ' + (0.32 + btBoost * 0.30).toFixed(3) + ')');
        fg.addColorStop(1, 'rgba(240, 190, 50, 0)');
      }
      ctx.fillStyle = fg;
      ctx.beginPath();
      ctx.arc(ads.sightX, ads.sightY, 7.5, 0, Math.PI * 2);
      ctx.fill();
    }

    // Pulso cronal sobrio en el bisel del reloj visible en el flanco izquierdo
    const watchAura = (isBT ? 0.34 : 0.08) + watchPulse * 0.34;
    if (watchAura > 0.04) {
      const wg = ctx.createRadialGradient(
        ads.watchRimX, ads.watchRimY, 3,
        ads.watchRimX, ads.watchRimY, 36
      );
      wg.addColorStop(0, 'rgba(47, 224, 208, ' + Math.min(0.55, watchAura).toFixed(3) + ')');
      wg.addColorStop(0.55, 'rgba(0, 210, 255, ' + Math.min(0.26, watchAura * 0.45).toFixed(3) + ')');
      wg.addColorStop(1, 'rgba(0, 180, 255, 0)');
      ctx.fillStyle = wg;
      ctx.beginPath();
      ctx.arc(ads.watchRimX, ads.watchRimY, 36, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }

  function drawAdsBulletTimeRing(cw, ch, player, adsAlpha) {
    if (!player || adsAlpha < 0.25) return;
    const isBT = !!(player.isAiming && player.isBulletTime);
    const hasCooldown = player.aimCooldown > 0;
    if (!isBT && !hasCooldown) return;

    const maxBt = (player.aimMaxDuration && player.aimMaxDuration > 0) ? player.aimMaxDuration : 2.0;
    const ratio = isBT
      ? clamp(player.aimTimer / maxBt, 0, 1)
      : clamp(1 - (player.aimCooldown / 30.0), 0, 1);

    const cx = cw * 0.5;
    const cy = ch * 0.5;
    const r = Math.min(cw, ch) * 0.082;
    const alpha = adsAlpha * (isBT ? 0.52 : 0.32);

    ctx.save();
    ctx.lineCap = 'round';

    const span = Math.PI * 0.42;
    const fillSpan = span * ratio;
    const color = isBT ? 'rgba(0, 240, 255, ' + alpha.toFixed(3) + ')' : 'rgba(245, 158, 11, ' + alpha.toFixed(3) + ')';
    const track = 'rgba(15, 23, 42, ' + (alpha * 0.42).toFixed(3) + ')';

    ctx.lineWidth = 2.0;
    ctx.strokeStyle = track;
    ctx.beginPath();
    ctx.arc(cx, cy, r, Math.PI - span * 0.5, Math.PI + span * 0.5);
    ctx.stroke();

    ctx.lineWidth = 1.9;
    ctx.strokeStyle = color;
    ctx.beginPath();
    ctx.arc(cx, cy, r, Math.PI - fillSpan * 0.5, Math.PI + fillSpan * 0.5);
    ctx.stroke();

    ctx.lineWidth = 2.0;
    ctx.strokeStyle = track;
    ctx.beginPath();
    ctx.arc(cx, cy, r, -span * 0.5, span * 0.5);
    ctx.stroke();

    ctx.lineWidth = 1.9;
    ctx.strokeStyle = color;
    ctx.beginPath();
    ctx.arc(cx, cy, r, -fillSpan * 0.5, fillSpan * 0.5);
    ctx.stroke();

    ctx.restore();
  }

  function updateAndDrawParticles(dt) {
    for (let i = smoke2D.length - 1; i >= 0; i--) {
      const sm = smoke2D[i];
      sm.age += dt;
      if (sm.age >= sm.life) {
        smoke2D.splice(i, 1);
        continue;
      }
      sm.x += sm.vx * dt;
      sm.y += sm.vy * dt;
      sm.vx *= Math.exp(-dt * (sm.isDrySmoke ? 1.8 : 1.0));
      sm.r += (sm.growRate || 24) * dt;
      const u = sm.age / sm.life;
      const fadeIn = sm.isDrySmoke ? Math.min(1, u * 5.0) : 1;
      const peakAlpha = sm.maxAlpha || 0.19;
      const alpha = (1 - u) * (1 - u * 0.35) * peakAlpha * fadeIn;
      const g = ctx.createRadialGradient(sm.x, sm.y, 1, sm.x, sm.y, sm.r);
      if (sm.isDrySmoke) {
        g.addColorStop(0, 'rgba(226, 234, 244, ' + alpha.toFixed(3) + ')');
        g.addColorStop(0.52, 'rgba(148, 163, 184, ' + (alpha * 0.72).toFixed(3) + ')');
        g.addColorStop(1, 'rgba(100, 116, 139, 0)');
      } else {
        g.addColorStop(0, 'rgba(220, 232, 245, ' + alpha.toFixed(3) + ')');
        g.addColorStop(1, 'rgba(220, 232, 245, 0)');
      }
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(sm.x, sm.y, sm.r, 0, Math.PI * 2);
      ctx.fill();
    }

    for (let i = shells2D.length - 1; i >= 0; i--) {
      const sh = shells2D[i];
      sh.age += dt;
      if (sh.age >= sh.life) {
        shells2D.splice(i, 1);
        continue;
      }
      sh.vy += sh.gravity * dt;
      sh.x += sh.vx * dt;
      sh.y += sh.vy * dt;
      sh.rot += sh.spin * dt;

      const fade = sh.age > sh.life * 0.75 ? 1 - (sh.age - sh.life * 0.75) / (sh.life * 0.25) : 1;
      ctx.save();
      ctx.globalAlpha = Math.max(0, fade);
      ctx.translate(sh.x, sh.y);
      ctx.rotate(sh.rot);

      const len = sh.len;
      const rad = sh.rad;
      if (sh.isShotgun) {
        // Cartucho calibre 12 rojo carmesí con culote de latón brillante
        const bodyLen = len * 0.68;
        const brassLen = len * 0.32;
        const rg = ctx.createLinearGradient(0, -rad, 0, rad);
        rg.addColorStop(0, '#f87171');
        rg.addColorStop(0.45, '#dc2626');
        rg.addColorStop(1, '#7f1d1d');
        ctx.fillStyle = rg;
        ctx.strokeStyle = 'rgba(24, 10, 10, 0.75)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.roundRect ? ctx.roundRect(-len * 0.5, -rad, bodyLen, rad * 2, rad * 0.3) : ctx.rect(-len * 0.5, -rad, bodyLen, rad * 2);
        ctx.fill();
        ctx.stroke();

        const bg = ctx.createLinearGradient(0, -rad, 0, rad);
        bg.addColorStop(0, '#fff2bc');
        bg.addColorStop(0.5, '#d9ab43');
        bg.addColorStop(1, '#714d12');
        ctx.fillStyle = bg;
        ctx.fillRect(-len * 0.5 + bodyLen, -rad * 1.04, brassLen, rad * 2.08);
        ctx.strokeRect(-len * 0.5 + bodyLen, -rad * 1.04, brassLen, rad * 2.08);
      } else {
        const bg = ctx.createLinearGradient(0, -rad, 0, rad);
        bg.addColorStop(0, '#fff2bc');
        bg.addColorStop(0.45, '#d9ab43');
        bg.addColorStop(1, '#6f4c12');
        ctx.fillStyle = bg;
        ctx.strokeStyle = 'rgba(24, 16, 4, 0.7)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.roundRect ? ctx.roundRect(-len * 0.5, -rad, len, rad * 2, rad * 0.45) : ctx.rect(-len * 0.5, -rad, len, rad * 2);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = '#fde68a';
        ctx.fillRect(len * 0.34, -rad * 1.08, len * 0.16, rad * 2.16);
      }
      ctx.restore();
    }
  }

  function onShoot(player, refCanvas) {
    if (!canvas || !ctx) return;
    const cfg = window.CHRONO_2D_WEAPONS;
    if (!cfg || !cfg.enabled || !player || !player.weapon || !cfg.supported || !cfg.supported[player.weapon.type]) return;

    const wType = player.weapon.type;
    const asset = weaponAssets[wType];
    if (!asset || asset.idleFailed) return;

    const spec = asset.spec;
    const rec = spec.recoil;
    const inAds = asset.adsLoaded && adsBlend > 0.5;

    if (inAds) {
      adsKickY = Math.min(rec.adsKickYMax, adsKickY + rec.adsKickYAdd);
      adsKickYVel = rec.adsKickYVel;
      adsKickPunch = Math.min(rec.adsKickPunchMax, adsKickPunch + rec.adsKickPunchAdd);
      adsKickRoll = ((flashSeed % 2 === 0) ? 1 : -1) * (rec.adsRollBase + Math.random() * 0.008);
    } else {
      kickBack = Math.min(rec.kickBackMax, kickBack + rec.kickBackAdd);
      kickVel = rec.kickVel;
      kickAngle = Math.min(rec.kickAngleMax, kickAngle + rec.kickAngleAdd);
      kickAngleVel = rec.kickAngleVel;
      kickLift = rec.kickLift;
    }

    if (rec.pumpCycle) {
      pumpTimer = PUMP_DURATION;
    }

    flashDuration = inAds ? rec.flashDurAds : rec.flashDurIdle;
    flashTimer = flashDuration;
    flashSeed = (flashSeed + 17) % 97;
    chamberHeat = 1.0;
    watchPulse = 1.0;

    const dims = syncCanvasSize(refCanvas);
    let chPos, mzPos, k;

    if (inAds) {
      const adsPose = computeAdsPose(spec, dims.w, dims.h, player);
      chPos = localToScreen(spec.ads.chamberX, spec.ads.chamberY, spec.ads.sightX, spec.ads.sightY, adsPose);
      mzPos = localToScreen(spec.ads.muzzleX, spec.ads.muzzleY, spec.ads.sightX, spec.ads.sightY, adsPose);
      k = adsPose.k;
    } else {
      const idlePose = computeIdlePose(spec, dims.w, dims.h, player);
      chPos = localToScreen(spec.idle.chamberX, spec.idle.chamberY, spec.idle.pivotX, spec.idle.pivotY, idlePose);
      mzPos = localToScreen(spec.idle.muzzleX, spec.idle.muzzleY, spec.idle.pivotX, spec.idle.pivotY, idlePose);
      k = idlePose.k;
    }

    shells2D.push({
      x: chPos.x,
      y: chPos.y,
      vx: ((inAds ? 255 : 175) + Math.random() * 88) * k,
      vy: (-(inAds ? 225 : 275) - Math.random() * 82) * k,
      gravity: 1120 * k,
      rot: Math.random() * Math.PI,
      spin: 14 + Math.random() * 11,
      len: Math.max(rec.isShotgunShell ? 18 : 10, (rec.isShotgunShell ? 24 : 15.5) * k),
      rad: Math.max(rec.isShotgunShell ? 5.2 : 3.2, (rec.isShotgunShell ? 6.8 : 4.6) * k),
      isShotgun: !!rec.isShotgunShell,
      age: 0,
      life: 0.62
    });

    if (!inAds) {
      const sCount = rec.smokeCount || 2;
      for (let s = 0; s < sCount; s++) {
        smoke2D.push({
          x: mzPos.x + (Math.random() - 0.5) * 14 * k,
          y: mzPos.y + (Math.random() - 0.5) * 10 * k,
          vx: (-18 + Math.random() * 28) * k,
          vy: (-32 - Math.random() * 26) * k,
          r: ((rec.isShotgunShell ? 14 : 9) + Math.random() * 9) * k,
          age: 0,
          life: 0.42 + Math.random() * 0.22
        });
      }
    }
  }

  // Disparo en seco (arma sin balas): pequeño golpe mecánico del gatillo + bocanada visible de humo por el cañón
  function onDryFire(player, refCanvas) {
    if (!canvas || !ctx) return;
    const cfg = window.CHRONO_2D_WEAPONS;
    if (!cfg || !cfg.enabled || !player || !player.weapon || !cfg.supported || !cfg.supported[player.weapon.type]) return;

    const wType = player.weapon.type;
    const asset = weaponAssets[wType];
    if (!asset || asset.idleFailed) return;

    const spec = asset.spec;
    const inAds = asset.adsLoaded && adsBlend > 0.5;

    if (inAds) {
      adsKickY = Math.min(10, adsKickY + 4.0);
      adsKickYVel = -45;
      adsKickRoll = ((Math.random() > 0.5) ? 1 : -1) * 0.005;
    } else {
      kickBack = Math.min(16, kickBack + 6.5);
      kickVel = -78;
      kickAngle = Math.min(0.06, kickAngle + 0.026);
      kickAngleVel = -0.45;
    }

    const dims = syncCanvasSize(refCanvas);
    let mzPos, k, dirX, dirY;
    if (inAds) {
      const adsPose = computeAdsPose(spec, dims.w, dims.h, player);
      mzPos = localToScreen(spec.ads.muzzleX, spec.ads.muzzleY - 4, spec.ads.sightX, spec.ads.sightY, adsPose);
      k = adsPose.k;
      dirX = 0;
      dirY = -1;
    } else {
      const idlePose = computeIdlePose(spec, dims.w, dims.h, player);
      mzPos = localToScreen(spec.idle.muzzleX, spec.idle.muzzleY, spec.idle.pivotX, spec.idle.pivotY, idlePose);
      k = idlePose.k;
      const ang = spec.idle.barrelAngle + idlePose.rot;
      dirX = Math.cos(ang);
      dirY = Math.sin(ang);
    }

    // 5 volutas escalonadas de humo gris-blanco saliendo directamente de la boca del cañón
    for (let s = 0; s < 5; s++) {
      const spread = (Math.random() - 0.5) * 38;
      const fwd = (26 + s * 14 + Math.random() * 18);
      smoke2D.push({
        x: mzPos.x + (Math.random() - 0.5) * 10 * k + dirX * s * 4 * k,
        y: mzPos.y + (Math.random() - 0.5) * 8 * k + dirY * s * 4 * k,
        vx: (dirX * fwd + spread) * k,
        vy: (dirY * fwd - 48 - Math.random() * 34) * k,
        r: (13 + s * 3.5 + Math.random() * 8) * k,
        growRate: 34 + Math.random() * 14,
        maxAlpha: 0.44 + Math.random() * 0.14,
        isDrySmoke: true,
        age: 0,
        life: 0.68 + Math.random() * 0.34
      });
    }
  }

  function updateAndRender(dt, timeScale, player, gameState, refCanvas) {
    if (!canvas || !ctx) return false;

    const activeGame = (gameState === 'playing' || gameState === 'paused' || gameState === 'dead' || gameState === 'won');
    const mode = activeGame ? getActiveMode(player) : null;
    const asset = (mode && mode !== 'fist') ? weaponAssets[mode] : null;
    const isReady = (mode === 'fist' && leftHandLoaded && rightHandLoaded) || (asset && asset.idleLoaded);
    const use2D = !!(mode && isReady);

    if (player && player.viewWeaponGroup) {
      player.viewWeaponGroup.visible = !use2D && !player._lastSniperScoped;
    }

    if (!use2D) {
      if (lastActiveMode !== null) {
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        resetState();
        lastActiveMode = null;
      }
      return false;
    }

    if (mode !== lastActiveMode) {
      lastActiveMode = mode;
      equipBlend = 0;
      adsBlend = 0;
      pumpTimer = 0;
      wasPunching = false;
    }

    const safeDt = clamp(dt || 0.016, 0.001, 0.05);
    equipBlend = Math.min(1, equipBlend + safeDt * 6.8);

    const dims = syncCanvasSize(refCanvas);
    ctx.setTransform(dims.dpr, 0, 0, dims.dpr, 0, 0);
    ctx.clearRect(0, 0, dims.w, dims.h);

    // MODO 1: MANOS PERMANENTES DESARMADAS DEL PROTAGONISTA ('fist')
    if (mode === 'fist') {
      adsBlend = Math.max(0, adsBlend - safeDt * 12);
      renderUnarmedHands(dims.w, dims.h, player, timeScale);
      updateAndDrawParticles(safeDt);
      return true;
    }

    // MODO 2: ARMA 2D CON BRAZOS DEL PROTAGONISTA + MIRA ADS CENTRADA ('pistol' | 'shotgun' | 'smg')
    const spec = asset.spec;
    const targetAds = (player.isAiming && !player.isReloading && player.weapon) ? 1 : 0;
    const adsSpeed = targetAds > adsBlend ? 15.5 : 13.5;
    adsBlend += (targetAds - adsBlend) * Math.min(1, safeDt * adsSpeed);
    if (Math.abs(targetAds - adsBlend) < 0.002) adsBlend = targetAds;

    if (player && player.isReloading) {
      watchAngle -= safeDt * 13.5;
    } else {
      const effScale = (typeof timeScale === 'number') ? timeScale : 0.04;
      watchAngle += safeDt * (0.18 + effScale * 2.65);
    }

    const decay = Math.exp(-safeDt * 15.5);
    kickBack = Math.max(0, (kickBack + kickVel * safeDt) * decay);
    kickVel *= decay;
    kickAngle = Math.max(0, (kickAngle + kickAngleVel * safeDt) * decay);
    kickAngleVel *= decay;
    kickLift *= decay;
    if (pumpTimer > 0) pumpTimer = Math.max(0, pumpTimer - safeDt);

    const adsDecay = Math.exp(-safeDt * 18.0);
    adsKickY = Math.max(0, (adsKickY + adsKickYVel * safeDt) * adsDecay);
    adsKickYVel *= adsDecay;
    adsKickPunch *= Math.exp(-safeDt * 20.0);
    adsKickRoll *= Math.exp(-safeDt * 16.0);

    if (flashTimer > 0) flashTimer = Math.max(0, flashTimer - safeDt);
    if (chamberHeat > 0) chamberHeat = Math.max(0, chamberHeat - safeDt * 5.5);
    if (watchPulse > 0) watchPulse = Math.max(0, watchPulse - safeDt * 3.8);

    const hasAdsSprite = asset.adsLoaded && !asset.usingFallbackIdle;
    const adsAlpha = hasAdsSprite ? smoothstep(0.28, 0.72, adsBlend) : 0;
    const idleAlpha = hasAdsSprite ? (1 - smoothstep(0.26, 0.68, adsBlend)) : 1;

    if (idleAlpha > 0.01) {
      const pose = computeIdlePose(spec, dims.w, dims.h, player);
      ctx.save();
      ctx.globalAlpha = idleAlpha;
      ctx.translate(pose.px, pose.py);
      ctx.rotate(pose.rot);
      ctx.scale(pose.scale, pose.scale);
      ctx.translate(-spec.idle.pivotX, -spec.idle.pivotY);

      drawIdleMuzzleFlashLocal(spec);
      ctx.drawImage(asset.idleDraw || asset.idleImg, 0, 0, spec.idle.w, spec.idle.h);

      if (!asset.usingFallbackIdle) {
        drawIdleAccentsLocal(spec, player);
      }

      ctx.restore();
    }

    if (adsAlpha > 0.01) {
      const adsPose = computeAdsPose(spec, dims.w, dims.h, player);
      // Viñeta periférica suave en mira telescópica 2D del francotirador (mantiene visible el tubo y guantes)
      if (spec.ads.sniperScope) {
        ctx.save();
        ctx.globalAlpha = adsAlpha * 0.42;
        const vig = ctx.createRadialGradient(
          dims.w * 0.5, dims.h * 0.5, Math.min(dims.w, dims.h) * 0.20,
          dims.w * 0.5, dims.h * 0.5, Math.max(dims.w, dims.h) * 0.68
        );
        vig.addColorStop(0, 'rgba(0, 0, 0, 0)');
        vig.addColorStop(1, 'rgba(4, 7, 15, 0.88)');
        ctx.fillStyle = vig;
        ctx.fillRect(0, 0, dims.w, dims.h);
        ctx.restore();
      }
      ctx.save();
      ctx.globalAlpha = adsAlpha;
      ctx.translate(adsPose.px, adsPose.py);
      ctx.rotate(adsPose.rot);
      ctx.scale(adsPose.scale, adsPose.scale);
      ctx.translate(-spec.ads.sightX, -spec.ads.sightY);

      drawAdsMuzzleFlashLocal(spec);
      ctx.drawImage(asset.adsDraw || asset.adsImg, 0, 0, spec.ads.w, spec.ads.h);
      drawAdsSightAccentsLocal(spec, player);

      ctx.restore();

      drawAdsBulletTimeRing(dims.w, dims.h, player, adsAlpha);
    }

    updateAndDrawParticles(safeDt);
    return true;
  }

  function setEnabled(flag) {
    window.CHRONO_2D_WEAPONS.enabled = !!flag;
    const btn = document.getElementById('btn-toggle-weapon-2d');
    if (btn) btn.textContent = 'Armas 2D/3D: ' + (window.CHRONO_2D_WEAPONS.enabled ? '2D' : '3D');
    try { window.dispatchEvent(new CustomEvent('chrono2d-toggle')); } catch (e) {}
    return window.CHRONO_2D_WEAPONS.enabled;
  }

  const toggleBtn = document.getElementById('btn-toggle-weapon-2d');
  if (toggleBtn) {
    toggleBtn.textContent = 'Armas 2D/3D: ' + (window.CHRONO_2D_WEAPONS.enabled ? '2D' : '3D');
    toggleBtn.addEventListener('click', function () {
      setEnabled(!window.CHRONO_2D_WEAPONS.enabled);
    });
  }

  function getAdsBlend() {
    const asset = (lastActiveMode && lastActiveMode !== 'fist') ? weaponAssets[lastActiveMode] : null;
    return (asset && asset.adsLoaded && !asset.usingFallbackIdle) ? adsBlend : 0;
  }

  function getDebugState() {
    const asset = (lastActiveMode && lastActiveMode !== 'fist') ? weaponAssets[lastActiveMode] : null;
    return {
      enabled: !!(window.CHRONO_2D_WEAPONS && window.CHRONO_2D_WEAPONS.enabled),
      mode: lastActiveMode,
      supported: window.CHRONO_2D_WEAPONS ? Object.assign({}, window.CHRONO_2D_WEAPONS.supported) : {},
      idleLoaded: asset ? asset.idleLoaded : weaponAssets.pistol.idleLoaded,
      adsLoaded: asset ? asset.adsLoaded : weaponAssets.pistol.adsLoaded,
      shotgunLoaded: weaponAssets.shotgun.idleLoaded && weaponAssets.shotgun.adsLoaded,
      smgLoaded: weaponAssets.smg.idleLoaded && weaponAssets.smg.adsLoaded,
      rifleLoaded: weaponAssets.rifle.idleLoaded && weaponAssets.rifle.adsLoaded,
      sniperLoaded: weaponAssets.sniper.idleLoaded && weaponAssets.sniper.adsLoaded,
      handsLoaded: leftHandLoaded && rightHandLoaded,
      kickBack: +kickBack.toFixed(2),
      adsKickY: +adsKickY.toFixed(2),
      pumpTimer: +pumpTimer.toFixed(2),
      flashTimer: +flashTimer.toFixed(3),
      shellsCount: shells2D.length,
      watchAngle: +watchAngle.toFixed(3),
      adsBlend: +adsBlend.toFixed(2)
    };
  }

  window.chronoWeapon2D = {
    shouldUse2D: shouldUse2D,
    getActiveMode: getActiveMode,
    onShoot: onShoot,
    onDryFire: onDryFire,
    updateAndRender: updateAndRender,
    setEnabled: setEnabled,
    reset: resetState,
    getAdsBlend: getAdsBlend,
    getDebugState: getDebugState
  };
})();
