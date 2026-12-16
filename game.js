/**
 * CHRONO BULLET - 3D FIRST PERSON SHOOTER ENGINE (SUPERHOT INSPIRED)
 * Built with Three.js (WebGL), Native JavaScript & Web Audio API
 * Features: 3D FPS Camera, Time Dilation, Faceted Red Crystal Enemies,
 * Multi-colored Energy Weapons, 3D Interactive Cyber Chests, 3/5 Lives System.
 */

(function () {
  'use strict';

  // ========================================================
  // 1. CONFIGURACIÓN Y CONSTANTES DEL MOTOR 3D
  // ========================================================
  const TIME_SCALE_STOPPED = 0.04;
  const TIME_SCALE_ACTIVE = 1.0;
  const TIME_LERP_SPEED = 0.22;
  const PLAYER_HEIGHT = 1.7; // metros de altura de ojos
  const PLAYER_RADIUS = 0.45; // radio de colisión del jugador

  // Paletas globales de color (5 Temas)
  const THEME_PALETTES = {
    cyan: {
      key: 'cyan', name: 'CIAN',
      primaryHex: 0x00f0ff, primaryCss: '#00f0ff',
      glowCss: 'rgba(0, 240, 255, 0.85)',
      bulletHex: 0x00f0ff, muzzleHex: 0x00f0ff,
      reticleCss: '#00f0ff'
    },
    crimson: {
      key: 'crimson', name: 'ROJO',
      primaryHex: 0xff2052, primaryCss: '#ff2052',
      glowCss: 'rgba(255, 32, 82, 0.85)',
      bulletHex: 0xff3366, muzzleHex: 0xff2052,
      reticleCss: '#ff2052'
    },
    white: {
      key: 'white', name: 'BLANCO',
      primaryHex: 0xffffff, primaryCss: '#f8fafc',
      glowCss: 'rgba(255, 255, 255, 0.9)',
      bulletHex: 0xffffff, muzzleHex: 0xffffff,
      reticleCss: '#ffffff'
    },
    purple: {
      key: 'purple', name: 'PÚRPURA',
      primaryHex: 0xd946ef, primaryCss: '#d946ef',
      glowCss: 'rgba(217, 70, 239, 0.85)',
      bulletHex: 0xe879f9, muzzleHex: 0xd946ef,
      reticleCss: '#d946ef'
    },
    amber: {
      key: 'amber', name: 'ÁMBAR',
      primaryHex: 0xf59e0b, primaryCss: '#f59e0b',
      glowCss: 'rgba(245, 158, 11, 0.85)',
      bulletHex: 0xfbbf24, muzzleHex: 0xf59e0b,
      reticleCss: '#f59e0b'
    }
  };

  let currentGlobalTheme = 'cyan';
  try {
    const savedTheme = localStorage.getItem('chrono_theme');
    if (savedTheme && THEME_PALETTES[savedTheme]) {
      currentGlobalTheme = savedTheme;
    }
  } catch (e) {}

  function applyGlobalTheme(themeKey) {
    if (!THEME_PALETTES[themeKey]) themeKey = 'cyan';
    currentGlobalTheme = themeKey;
    try {
      localStorage.setItem('chrono_theme', themeKey);
    } catch (e) {}
    document.documentElement.setAttribute('data-theme', themeKey);

    document.querySelectorAll('.palette-btn').forEach(btn => {
      if (btn.getAttribute('data-color') === themeKey) {
        btn.classList.add('active');
      } else {
        btn.classList.remove('active');
      }
    });

    const pal = THEME_PALETTES[themeKey];
    const crosshair = document.getElementById('fps-crosshair');
    if (crosshair) {
      crosshair.style.setProperty('--reticle-color', pal.reticleCss);
    }

    if (player && player.viewWeapon) {
      player.updateViewWeaponModel();
    }
  }

  // ========================================================
  // 2. DIFICULTADES Y 8 SALAS CONECTADAS + JEFE FINAL + SECTORES INFINITOS
  // ========================================================
  const DIFFICULTY_PRESETS = {
    easy:    { id: 'easy',    name: 'FÁCIL',   hp: 100, medkits: 3, enemySpeedMod: 0.85, enemyHpMod: 0.80, enemyDmgMod: 0.72, coinMult: 0.85, finalBonus: 60  },
    normal:  { id: 'normal',  name: 'NORMAL',  hp: 100, medkits: 2, enemySpeedMod: 1.00, enemyHpMod: 1.00, enemyDmgMod: 1.00, coinMult: 1.00, finalBonus: 100 },
    hard:    { id: 'hard',    name: 'DIFÍCIL', hp: 100, medkits: 2, enemySpeedMod: 1.18, enemyHpMod: 1.20, enemyDmgMod: 1.28, coinMult: 1.35, finalBonus: 150 },
    extreme: { id: 'extreme', name: 'EXTREMO', hp: 100, medkits: 1, enemySpeedMod: 1.32, enemyHpMod: 1.40, enemyDmgMod: 1.55, coinMult: 1.80, finalBonus: 220 }
  };

  const CAMPAIGN_ROOMS = [
    {
      id: 1,
      name: 'PATIO CARMESÍ',
      layout: 'room1',
      palette: 'crimson',
      accentHex: 0x961d1d,
      skyHex: 0xc5dcf2,
      fogHex: 0xd2e3f4,
      difficultyMod: 1.0,
      clearReward: 20,
      playerSpawn: { x: 0, y: 0, z: 11.5, rotY: 0 },
      roomSize: { w: 34, d: 34, h: 8.6 },
      chests: [
        { x:  9.4, z:   7.6, y: 0   },
        { x: -9.2, z: -13.0, y: 3.2 }
      ],
      enemies: [
        { x: -7.2, z:  -1.4, y: 0,   model: 'soldadoNegro', weapon: 'pistol' },
        { x:  0.8, z:  -6.8, y: 0,   model: 'soldadoGris',  weapon: 'pistol' },
        { x:  7.8, z:  -5.2, y: 0,   model: 'soldadoGris',  weapon: 'rifle'  },
        { x:  0.4, z: -10.8, y: 3.2, model: 'soldadoNegro', weapon: 'smg'    }
      ]
    },
    {
      id: 2,
      name: 'PASARELA COBALTO',
      layout: 'room2',
      palette: 'cobalt',
      accentHex: 0x1d4e89,
      skyHex: 0xc7e2f7,
      fogHex: 0xd4e7f7,
      difficultyMod: 1.06,
      clearReward: 30,
      playerSpawn: { x: 0, y: 0, z: 12.2, rotY: 0 },
      roomSize: { w: 34, d: 34, h: 8.6 },
      chests: [
        { x: -12.2, z:   2.2, y: 0   },
        { x:   0.0, z: -13.4, y: 3.2 }
      ],
      enemies: [
        { x: -5.2, z:  -0.8, y: 0,   model: 'soldadoNegro', weapon: 'smg'     },
        { x:  5.4, z:  -1.6, y: 0,   model: 'soldadoGris',  weapon: 'shotgun' },
        { x: -0.4, z:  -8.4, y: 0,   model: 'soldadoNegro', weapon: 'pistol'  },
        { x: -8.7, z:  -6.8, y: 3.2, model: 'soldadoGris',  weapon: 'rifle'   },
        { x:  0.0, z:  -1.5, y: 3.2, model: 'soldadoNegro', weapon: 'pistol'  }
      ]
    },
    {
      id: 3,
      name: 'CÁMARA ÁMBAR',
      layout: 'room3',
      palette: 'amber',
      accentHex: 0xb45309,
      skyHex: 0xd8e6f2,
      fogHex: 0xe3ebf2,
      difficultyMod: 1.12,
      clearReward: 40,
      playerSpawn: { x: 0, y: 0, z: 13.4, rotY: 0 },
      roomSize: { w: 34, d: 34, h: 8.6 },
      chests: [
        { x: 12.4, z:  4.0, y: 0   },
        { x:  0.0, z: -1.8, y: 3.2 }
      ],
      enemies: [
        { x: -9.8, z:   2.2, y: 0,   model: 'soldadoNegro', weapon: 'smg'     },
        { x:  9.8, z:   1.6, y: 0,   model: 'soldadoGris',  weapon: 'shotgun' },
        { x: -6.2, z: -12.4, y: 0,   model: 'soldadoNegro', weapon: 'pistol'  },
        { x: -2.4, z:  -1.8, y: 3.2, model: 'soldadoGris',  weapon: 'rifle'   },
        { x:  2.6, z:  -2.2, y: 3.2, model: 'soldadoNegro', weapon: 'smg'     },
        { x:  8.4, z: -12.6, y: 3.2, model: 'soldadoGris',  weapon: 'rifle'   }
      ]
    },
    {
      id: 4,
      name: 'NÚCLEO OBSIDIANA',
      layout: 'room4',
      palette: 'obsidian',
      accentHex: 0x1e293b,
      skyHex: 0xa8c7e8,
      fogHex: 0xbed4ec,
      difficultyMod: 1.18,
      clearReward: 50,
      playerSpawn: { x: 0, y: 0, z: 12.5, rotY: 0 },
      roomSize: { w: 34, d: 34, h: 8.6 },
      chests: [
        { x: -10.2, z:   6.4, y: 0   },
        { x:  10.2, z: -13.0, y: 3.2 }
      ],
      enemies: [
        { x: -8.6,  z:   0.8, y: 0,   model: 'soldadoNegro', weapon: 'pistol'  },
        { x:  0.4,  z:  -5.6, y: 0,   model: 'soldadoGris',  weapon: 'shotgun' },
        { x:  8.6,  z:  -0.4, y: 0,   model: 'soldadoGris',  weapon: 'rifle'   },
        { x: -6.6,  z: -12.4, y: 0,   model: 'soldadoNegro', weapon: 'pistol'  },
        { x: -13.9, z:  -4.8, y: 3.2, model: 'soldadoNegro', weapon: 'pistol'  },
        { x:  0.0,  z: -11.4, y: 3.2, model: 'soldadoGris',  weapon: 'sniper'  },
        { x:  13.9, z:  -4.8, y: 3.2, model: 'soldadoGris',  weapon: 'rifle'   }
      ]
    },
    {
      id: 5,
      name: 'BASTIÓN ESMERALDA',
      layout: 'room5',
      palette: 'emerald',
      accentHex: 0x047857,
      skyHex: 0xbce7d8,
      fogHex: 0xcdece1,
      difficultyMod: 1.22,
      clearReward: 60,
      playerSpawn: { x: 0, y: 0, z: 12.6, rotY: 0 },
      roomSize: { w: 34, d: 34, h: 8.6 },
      chests: [
        { x:  0.0, z:   2.6, y: 0   },
        { x: -9.6, z: -13.2, y: 3.2 }
      ],
      enemies: [
        { x: -8.2,  z:  2.4,  y: 0,   model: 'soldadoNegro', weapon: 'smg'     },
        { x:  8.2,  z:  2.4,  y: 0,   model: 'soldadoGris',  weapon: 'shotgun' },
        { x:  0.0,  z: -7.8,  y: 0,   model: 'soldadoGris',  weapon: 'rifle'   },
        { x: -7.4,  z: -4.2,  y: 3.2, model: 'soldadoNegro', weapon: 'rifle'   },
        { x:  7.4,  z: -4.2,  y: 3.2, model: 'soldadoGris',  weapon: 'sniper'  },
        { x:  0.0,  z: -12.4, y: 3.2, model: 'soldadoNegro', weapon: 'smg'     }
      ]
    },
    {
      id: 6,
      name: 'NEXUS VIOLETA',
      layout: 'room6',
      palette: 'violet',
      accentHex: 0x6d28d9,
      skyHex: 0xd0c8f4,
      fogHex: 0xddd7f7,
      difficultyMod: 1.26,
      clearReward: 70,
      playerSpawn: { x: 0, y: 0, z: 13.0, rotY: 0 },
      roomSize: { w: 34, d: 34, h: 8.6 },
      chests: [
        { x: -11.6, z:  8.2, y: 0   },
        { x:   0.0, z:  2.4, y: 3.2 }
      ],
      enemies: [
        { x: -5.4,  z:  -0.6, y: 0,   model: 'soldadoNegro', weapon: 'pistol'  },
        { x:  5.4,  z:  -0.6, y: 0,   model: 'soldadoGris',  weapon: 'shotgun' },
        { x: -8.8,  z: -12.0, y: 0,   model: 'soldadoGris',  weapon: 'rifle'   },
        { x:  8.8,  z: -12.0, y: 0,   model: 'soldadoNegro', weapon: 'pistol'  },
        { x: -13.9, z:  -4.0, y: 3.2, model: 'soldadoGris',  weapon: 'rifle'   },
        { x:  13.9, z:  -4.0, y: 3.2, model: 'soldadoGris',  weapon: 'sniper'  },
        { x:   0.0, z: -12.0, y: 3.2, model: 'soldadoNegro', weapon: 'rifle'   }
      ]
    },
    {
      id: 7,
      name: 'FORJA TITÁN',
      layout: 'room7',
      palette: 'crimson_gold',
      accentHex: 0x7f1d1d,
      skyHex: 0xe2cfb8,
      fogHex: 0xebdcc9,
      difficultyMod: 1.32,
      clearReward: 85,
      playerSpawn: { x: 0, y: 0, z: 13.2, rotY: 0 },
      roomSize: { w: 34, d: 34, h: 8.6 },
      chests: [
        { x:  11.6, z:   8.2, y: 0   },
        { x: -11.6, z: -13.0, y: 3.2 }
      ],
      enemies: [
        { x: -9.4, z:  3.4,  y: 0,   model: 'soldadoNegro', weapon: 'smg'     },
        { x:  9.4, z:  3.4,  y: 0,   model: 'soldadoGris',  weapon: 'shotgun' },
        { x: -4.2, z: -6.4,  y: 0,   model: 'soldadoGris',  weapon: 'rifle'   },
        { x:  4.2, z: -6.4,  y: 0,   model: 'soldadoNegro', weapon: 'smg'     },
        { x: -8.6, z: -11.2, y: 3.2, model: 'soldadoGris',  weapon: 'rifle'   },
        { x:  0.0, z: -12.0, y: 3.2, model: 'soldadoGris',  weapon: 'sniper'  },
        { x:  8.6, z: -11.2, y: 3.2, model: 'soldadoNegro', weapon: 'rifle'   },
        { x:  0.0, z: -13.4, y: 0,   model: 'soldadoNegro', weapon: 'shotgun' }
      ]
    },
    {
      id: 8,
      name: 'TRONO DEL COMANDANTE',
      layout: 'room8',
      palette: 'boss_gold',
      accentHex: 0x18181b,
      skyHex: 0x8aa8d6,
      fogHex: 0xa4bde0,
      difficultyMod: 1.36,
      clearReward: 120,
      isBossRoom: true,
      playerSpawn: { x: 0, y: 0, z: 13.0, rotY: 0 },
      roomSize: { w: 34, d: 34, h: 8.6 },
      chests: [
        { x: -10.5, z: 7.2, y: 0 },
        { x:  10.5, z: 7.2, y: 0 }
      ],
      enemies: [
        { x:  0.0,  z: -11.2, y: 3.2, model: 'soldadoGris',  weapon: 'boss',    isBoss: true, bossName: 'COMANDANTE CRONAL' },
        { x: -7.8,  z:  -1.8, y: 0,   model: 'soldadoNegro', weapon: 'rifle'   },
        { x:  7.8,  z:  -1.8, y: 0,   model: 'soldadoGris',  weapon: 'shotgun' },
        { x: -13.8, z:  -5.4, y: 3.2, model: 'soldadoNegro', weapon: 'pistol'  },
        { x:  13.8, z:  -5.4, y: 3.2, model: 'soldadoGris',  weapon: 'sniper'  }
      ]
    }
  ];

  const BASE_STAGE = {
    playerSpawn: CAMPAIGN_ROOMS[0].playerSpawn,
    startWeapon: { type: 'pistol', name: 'PISTOLA TÁCTICA 9MM', ammo: 15, maxAmmo: 15, reserveAmmo: 60, maxReserve: 120, reloadTime: 1.2 },
    roomSize: CAMPAIGN_ROOMS[0].roomSize
  };
  // ========================================================
  // 3. INICIALIZACIÓN DE THREE.JS (ESCENA, CÁMARA, RENDERER)
  // ========================================================
  const canvas = document.getElementById('gameCanvas');
  const pointerLockPrompt = document.getElementById('pointer-lock-prompt');

  // ========================================================
  // SISTEMA DE RETÍCULA DINÁMICA 2D (ESTILO FORTNITE & MODERN SHOOTERS)
  // ========================================================
  const crosshairCanvas = document.getElementById('crosshairCanvas');
  const crosshairCtx = crosshairCanvas ? crosshairCanvas.getContext('2d') : null;

  let crosshairSpread = 0;
  let crosshairBurstSpread = 0;
  let hitmarkerTimer = 0;
  let reticlePulseTimer = 0;
  let isCritHitmarker = false;
  let floatingDamageTexts = [];

  function triggerHitmarker(dmgAmount = 1, worldPos = null, isCrit = false, isShield = false) {
    hitmarkerTimer = 0.28;
    isCritHitmarker = isCrit;
    addFloatingDamageText(dmgAmount, worldPos, isCrit, isShield);
  }

  function addFloatingDamageText(dmgAmount, worldPos = null, isCrit = false, isShield = false) {
    if (!crosshairCanvas) return;
    let scrX = crosshairCanvas.width / 2;
    let scrY = crosshairCanvas.height / 2 - 20;

    if (worldPos && camera) {
      const proj = worldPos.clone().project(camera);
      if (proj.z < 1) {
        scrX = (proj.x * 0.5 + 0.5) * crosshairCanvas.width;
        scrY = (-proj.y * 0.5 + 0.5) * crosshairCanvas.height;
      }
    }

    scrX += (Math.random() - 0.5) * 28;
    scrY += (Math.random() - 0.5) * 14;

    let color = '#ffffff';
    let labelText = `-${dmgAmount}`;
    let scale = 1.1;

    if (isCrit) {
      color = '#ffd700';
      labelText = `-${dmgAmount} CRIT!`;
      scale = 1.6;
    } else if (isShield) {
      color = '#38bdf8';
      scale = 1.25;
    } else if (dmgAmount >= 3) {
      color = '#ff2052';
      scale = 1.35;
    }

    floatingDamageTexts.push({
      text: labelText,
      x: scrX,
      y: scrY,
      vy: 48 + Math.random() * 18,
      alpha: 1.0,
      color: color,
      scale: scale
    });
  }

  function triggerReticlePulse() {
    reticlePulseTimer = 0.35;
  }

  const _crosshairCamPos = new THREE.Vector3();
  const _crosshairCamDir = new THREE.Vector3();
  const _crosshairEnemyCenter = new THREE.Vector3();
  const _crosshairToEnemy = new THREE.Vector3();
  const _crosshairClosestPt = new THREE.Vector3();
  const _hudPlayerPos3D = new THREE.Vector3();

  function isCrosshairTargetingEnemy() {
    if (!player || gameState !== 'playing' || enemies.length === 0) return false;
    camera.getWorldPosition(_crosshairCamPos);
    camera.getWorldDirection(_crosshairCamDir);

    for (let i = 0; i < enemies.length; i++) {
      const en = enemies[i];
      if (!en || en.hp <= 0) continue;
      _crosshairEnemyCenter.set(en.position.x, en.position.y + 1.1, en.position.z);
      _crosshairToEnemy.subVectors(_crosshairEnemyCenter, _crosshairCamPos);
      const distAlongRay = _crosshairToEnemy.dot(_crosshairCamDir);
      if (distAlongRay > 0.5 && distAlongRay < 55) {
        _crosshairClosestPt.copy(_crosshairCamPos).addScaledVector(_crosshairCamDir, distAlongRay);
        const perpDist = _crosshairEnemyCenter.distanceTo(_crosshairClosestPt);
        if (perpDist < (en.radius + 0.55)) {
          return true;
        }
      }
    }
    return false;
  }

  let crosshairSizeDirty = true;
  function renderDynamicCrosshair(dt) {
    if (!crosshairCanvas || !crosshairCtx) return;

    if (crosshairSizeDirty || crosshairCanvas.width <= 1 || crosshairCanvas.height <= 1) {
      const cw = Math.max(1, Math.round(canvas.clientWidth || 1000));
      const ch = Math.max(1, Math.round(canvas.clientHeight || 650));
      if (crosshairCanvas.width !== cw || crosshairCanvas.height !== ch) {
        crosshairCanvas.width = cw;
        crosshairCanvas.height = ch;
      }
      crosshairSizeDirty = false;
    }

    const ctx = crosshairCtx;
    ctx.clearRect(0, 0, crosshairCanvas.width, crosshairCanvas.height);

    if (gameState !== 'playing' && gameState !== 'dead' && gameState !== 'won') return;

    const centerX = crosshairCanvas.width / 2;
    const centerY = crosshairCanvas.height / 2;

    hitmarkerTimer = Math.max(0, hitmarkerTimer - dt * 3.8);
    reticlePulseTimer = Math.max(0, reticlePulseTimer - dt * 2.8);
    crosshairBurstSpread = Math.max(0, crosshairBurstSpread - dt * 22);

    const wType = (player && player.weapon && player.weapon.ammo > 0) ? player.weapon.type : 'fist';

    const isMoving = player ? (keys.KeyW || keys.KeyA || keys.KeyS || keys.KeyD || (joystick.active && Math.hypot(joystick.dirX, joystick.dirY) > 0.1)) : false;

    let targetSpread = 0;
    if (isMoving) {
      targetSpread += (wType === 'sniper') ? 28 : 12;
    }
    if (player && player.isAiming) {
      targetSpread = Math.max(0, targetSpread - 6);
    }
    targetSpread += crosshairBurstSpread;

    crosshairSpread += (targetSpread - crosshairSpread) * Math.min(1.0, dt * 14);

    const isTargeting = isCrosshairTargetingEnemy();

    const pal = THEME_PALETTES[currentGlobalTheme] || THEME_PALETTES.cyan;
    const mainColor = isTargeting ? '#ff2052' : pal.reticleCss;
    const outlineColor = '#000000';

    const S = crosshairSpread;
    const pulseFactor = 1.0 + reticlePulseTimer * 0.35;

    ctx.save();
    // Sin shadowBlur en Canvas 2D (drawStrokedPath ya dibuja contorno negro nítido, ahorrando ~3ms CPU por frame)
    ctx.shadowBlur = 0;

    function drawStrokedPath(drawFn, strokeWidth = 2) {
      ctx.lineWidth = strokeWidth + 2;
      ctx.strokeStyle = outlineColor;
      drawFn();
      ctx.stroke();

      ctx.lineWidth = strokeWidth;
      ctx.strokeStyle = mainColor;
      drawFn();
      ctx.stroke();
    }

    function drawStrokedCircle(x, y, radius) {
      ctx.beginPath();
      ctx.arc(x, y, radius + 1, 0, Math.PI * 2);
      ctx.fillStyle = outlineColor;
      ctx.fill();

      ctx.beginPath();
      ctx.arc(x, y, radius, 0, Math.PI * 2);
      ctx.fillStyle = mainColor;
      ctx.fill();
    }

    // A) PUNTO CENTRAL DE ALTA PRECISIÓN ("DOT")
    const weaponAds2D = ((wType === 'pistol' || wType === 'shotgun' || wType === 'smg') && window.chronoWeapon2D && typeof window.chronoWeapon2D.getAdsBlend === 'function')
      ? window.chronoWeapon2D.getAdsBlend()
      : 0;
    const dotRadius = (weaponAds2D > 0.05) ? (2.0 - weaponAds2D * 0.55) : 2.0;
    drawStrokedCircle(centerX, centerY, dotRadius * pulseFactor);

    // B) EFECTO DE PULSO AL CAMBIAR DE ARMA / RECARGAR
    if (reticlePulseTimer > 0) {
      const pulseRadius = (14 + (0.35 - reticlePulseTimer) * 50) * pulseFactor;
      ctx.beginPath();
      ctx.arc(centerX, centerY, pulseRadius, 0, Math.PI * 2);
      ctx.lineWidth = 1.5;
      ctx.strokeStyle = `rgba(0, 240, 255, ${(reticlePulseTimer / 0.35).toFixed(2)})`;
      ctx.stroke();
    }

    // C) RETÍCULAS ESPECÍFICAS SEGÚN EL ARMA EQUIPADA
    if (wType === 'pistol') {
      // 1. PISTOLA TÁCTICA 9MM: Cruz limpia de 4 líneas (se desvanece suavemente al apuntar por la mira 2D)
      const hipAlpha = Math.max(0, 1 - weaponAds2D * 1.45);
      if (hipAlpha > 0.02) {
        const gap = ((7 + S) * (1 - weaponAds2D * 0.35)) * pulseFactor;
        const len = 9 * (1 - weaponAds2D * 0.30);

        ctx.save();
        ctx.globalAlpha = hipAlpha;
        drawStrokedPath(() => {
          ctx.beginPath();
          ctx.moveTo(centerX, centerY - gap);
          ctx.lineTo(centerX, centerY - gap - len);
          ctx.moveTo(centerX, centerY + gap);
          ctx.lineTo(centerX, centerY + gap + len);
          ctx.moveTo(centerX - gap, centerY);
          ctx.lineTo(centerX - gap - len, centerY);
          ctx.moveTo(centerX + gap, centerY);
          ctx.lineTo(centerX + gap + len, centerY);
        }, 2.0);
        ctx.restore();
      }

    } else if (wType === 'shotgun') {
      // 2. ESCOPETA DE COMBATE: Círculo mediano segmentado en 4 arcos + 4 esquineros (se cierra y desvanece al apuntar por la mira 2D)
      const hipAlpha = Math.max(0, 1 - weaponAds2D * 1.45);
      if (hipAlpha > 0.02) {
        const R = ((22 + S * 0.75) * (1 - weaponAds2D * 0.38)) * pulseFactor;

        ctx.save();
        ctx.globalAlpha = hipAlpha;
        drawStrokedPath(() => {
          ctx.beginPath();
          const gapAngle = 0.28;
          ctx.arc(centerX, centerY, R, -Math.PI / 2 + gapAngle, 0 - gapAngle);
          ctx.moveTo(centerX + R * Math.cos(gapAngle), centerY + R * Math.sin(gapAngle));
          ctx.arc(centerX, centerY, R, 0 + gapAngle, Math.PI / 2 - gapAngle);
          ctx.moveTo(centerX - R * Math.cos(gapAngle), centerY + R * Math.sin(gapAngle));
          ctx.arc(centerX, centerY, R, Math.PI / 2 + gapAngle, Math.PI - gapAngle);
          ctx.moveTo(centerX - R * Math.cos(gapAngle), centerY - R * Math.sin(gapAngle));
          ctx.arc(centerX, centerY, R, Math.PI + gapAngle, 3 * Math.PI / 2 - gapAngle);
        }, 2.0);

        const B = R + 5;
        const L = 6;
        drawStrokedPath(() => {
          ctx.beginPath();
          // Top-Left ┌
          ctx.moveTo(centerX - B, centerY - B + L);
          ctx.lineTo(centerX - B, centerY - B);
          ctx.lineTo(centerX - B + L, centerY - B);
          // Top-Right ┐
          ctx.moveTo(centerX + B - L, centerY - B);
          ctx.lineTo(centerX + B, centerY - B);
          ctx.lineTo(centerX + B, centerY - B + L);
          // Bottom-Left └
          ctx.moveTo(centerX - B, centerY + B - L);
          ctx.lineTo(centerX - B, centerY + B);
          ctx.lineTo(centerX - B + L, centerY + B);
          // Bottom-Right ┘
          ctx.moveTo(centerX + B - L, centerY + B);
          ctx.lineTo(centerX + B, centerY + B);
          ctx.lineTo(centerX + B, centerY + B - L);
        }, 1.5);
        ctx.restore();
      }

    } else if (wType === 'smg' || wType === 'rifle' || wType === 'plasma') {
      // 3. SUBFUSIL / RIFLE AUTOMÁTICO: Cruz compacta + 4 Flechas direccionales exteriores (se desvanece en ADS 2D)
      const hipAlpha = (wType === 'smg') ? Math.max(0, 1 - weaponAds2D * 1.45) : 1;
      if (hipAlpha > 0.02) {
        const adsTight = (wType === 'smg') ? (1 - weaponAds2D * 0.35) : 1;
        const gap = ((6 + S * 0.45) * adsTight) * pulseFactor;
        const len = 7 * (wType === 'smg' ? (1 - weaponAds2D * 0.30) : 1);

        ctx.save();
        ctx.globalAlpha = hipAlpha;
        drawStrokedPath(() => {
          ctx.beginPath();
          ctx.moveTo(centerX, centerY - gap);
          ctx.lineTo(centerX, centerY - gap - len);
          ctx.moveTo(centerX, centerY + gap);
          ctx.lineTo(centerX, centerY + gap + len);
          ctx.moveTo(centerX - gap, centerY);
          ctx.lineTo(centerX - gap - len, centerY);
          ctx.moveTo(centerX + gap, centerY);
          ctx.lineTo(centerX + gap + len, centerY);
        }, 2.0);

        const outerDist = gap + len + 5 + S * 0.6;
        const arrowSz = 5;

        drawStrokedPath(() => {
          ctx.beginPath();
          // Chevron Top ^
          ctx.moveTo(centerX - arrowSz, centerY - outerDist + arrowSz);
          ctx.lineTo(centerX, centerY - outerDist);
          ctx.lineTo(centerX + arrowSz, centerY - outerDist + arrowSz);

          // Chevron Bottom v
          ctx.moveTo(centerX - arrowSz, centerY + outerDist - arrowSz);
          ctx.lineTo(centerX, centerY + outerDist);
          ctx.lineTo(centerX + arrowSz, centerY + outerDist - arrowSz);

          // Chevron Left <
          ctx.moveTo(centerX - outerDist + arrowSz, centerY - arrowSz);
          ctx.lineTo(centerX - outerDist, centerY);
          ctx.lineTo(centerX - outerDist + arrowSz, centerY + arrowSz);

          // Chevron Right >
          ctx.moveTo(centerX + outerDist - arrowSz, centerY - arrowSz);
          ctx.lineTo(centerX + outerDist, centerY);
          ctx.lineTo(centerX + outerDist - arrowSz, centerY + arrowSz);
        }, 1.8);
        ctx.restore();
      }

    } else if (wType === 'sniper') {
      // 4. FRANCOTIRADOR PESADO: Mira telescópica circular con escala Mil-Dot
      const R = (28 + S * 0.9) * pulseFactor;

      drawStrokedPath(() => {
        ctx.beginPath();
        ctx.arc(centerX, centerY, R, 0, Math.PI * 2);
      }, 1.8);

      const gap = 5;
      drawStrokedPath(() => {
        ctx.beginPath();
        ctx.moveTo(centerX - R - 6, centerY);
        ctx.lineTo(centerX - gap, centerY);
        ctx.moveTo(centerX + gap, centerY);
        ctx.lineTo(centerX + R + 6, centerY);

        ctx.moveTo(centerX, centerY - R - 6);
        ctx.lineTo(centerX, centerY - gap);
        ctx.moveTo(centerX, centerY + gap);
        ctx.lineTo(centerX, centerY + R + 6);
      }, 1.5);

      const tickDistances = [10, 18, 26];
      drawStrokedPath(() => {
        ctx.beginPath();
        for (const d of tickDistances) {
          if (d < R - 2) {
            ctx.moveTo(centerX - d, centerY - 2.5);
            ctx.lineTo(centerX - d, centerY + 2.5);
            ctx.moveTo(centerX + d, centerY - 2.5);
            ctx.lineTo(centerX + d, centerY + 2.5);

            ctx.moveTo(centerX - 2.5, centerY - d);
            ctx.lineTo(centerX + 2.5, centerY - d);
            ctx.moveTo(centerX - 2.5, centerY + d);
            ctx.lineTo(centerX + 2.5, centerY + d);
          }
        }
      }, 1.2);
    }

    // D) INDICADOR DE IMPACTO (HITMARKERS 'X' DIAGONALES FLASHEANDO EN EL CENTRO)
    if (hitmarkerTimer > 0) {
      const alpha = Math.min(1.0, hitmarkerTimer / 0.28);
      const hmSize = isCritHitmarker ? 12 : 9;
      const hmGap = 4;
      const hmColor = isCritHitmarker ? `rgba(255, 215, 0, ${alpha})` : `rgba(255, 32, 82, ${alpha})`;

      ctx.save();
      ctx.lineWidth = 3.5;
      ctx.strokeStyle = '#000000';
      ctx.beginPath();
      ctx.moveTo(centerX - hmSize, centerY - hmSize);
      ctx.lineTo(centerX - hmGap, centerY - hmGap);
      ctx.moveTo(centerX + hmSize, centerY - hmSize);
      ctx.lineTo(centerX + hmGap, centerY - hmGap);
      ctx.moveTo(centerX - hmSize, centerY + hmSize);
      ctx.lineTo(centerX - hmGap, centerY + hmGap);
      ctx.moveTo(centerX + hmSize, centerY + hmSize);
      ctx.lineTo(centerX + hmGap, centerY + hmGap);
      ctx.stroke();

      ctx.lineWidth = 2.2;
      ctx.strokeStyle = hmColor;
      ctx.stroke();
      ctx.restore();
    }

    // E) CIRCULO DE PROGRESO DE RECARGA FORTNITE (RELOAD PROGRESS RING)
    if (player && player.isReloading) {
      const progress = Math.max(0, Math.min(1.0, 1.0 - (player.reloadTimer / player.reloadDuration)));
      const ringRadius = 26 * pulseFactor;

      ctx.save();
      // Track fondo
      ctx.beginPath();
      ctx.arc(centerX, centerY, ringRadius, 0, Math.PI * 2);
      ctx.lineWidth = 4.5;
      ctx.strokeStyle = 'rgba(0, 0, 0, 0.65)';
      ctx.stroke();

      // Arc de carga
      ctx.beginPath();
      ctx.arc(centerX, centerY, ringRadius, -Math.PI / 2, -Math.PI / 2 + (Math.PI * 2 * progress));
      ctx.lineWidth = 3.0;
      ctx.strokeStyle = '#eab308';
      ctx.stroke();

      // Texto de recarga
      ctx.font = 'bold 12px "Orbitron", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'top';
      ctx.fillStyle = '#ffffff';
      ctx.lineWidth = 2.5;
      ctx.strokeStyle = '#000000';
      ctx.strokeText(`RECARGANDO... ${Math.floor(progress * 100)}%`, centerX, centerY + ringRadius + 6);
      ctx.fillText(`RECARGANDO... ${Math.floor(progress * 100)}%`, centerX, centerY + ringRadius + 6);
      ctx.restore();
    }

    // F) BARRA Y ESTADO DE MUNICIÓN FLOTANTE SOBRE/DEBAJO DEL JUGADOR (FORTNITE LOOT HUD)
    if (player && gameState === 'playing') {
      _hudPlayerPos3D.set(player.position.x, player.position.y - 0.65, player.position.z);
      const proj = _hudPlayerPos3D.project(camera);

      if (proj.z < 1) {
        const pX = (proj.x * 0.5 + 0.5) * crosshairCanvas.width;
        const pY = (-proj.y * 0.5 + 0.5) * crosshairCanvas.height;

        if (pX > 40 && pX < crosshairCanvas.width - 40 && pY > 40 && pY < crosshairCanvas.height - 40) {
          const wData = player.weapon || WEAPONS_BASE.pistol;
          const wBase = WEAPONS_BASE[wData.type] || {};
          const rarityColor = wData.rarityColor || wBase.rarityColor || '#9e9e9e';
          const rarityName = wData.rarityName || wBase.rarityName || 'COMÚN';
          const ammo = wData.ammo !== undefined ? wData.ammo : 0;
          const max = wData.maxAmmo || wBase.maxAmmo || 6;
          const reserve = wData.reserveAmmo !== undefined ? wData.reserveAmmo : (wBase.reserveAmmo || 60);

          ctx.save();
          ctx.translate(pX, pY);

          // Tarjeta flotante
          const cardW = 110;
          const cardH = 26;
          const left = -cardW / 2;
          const top = 0;

          ctx.fillStyle = 'rgba(15, 23, 42, 0.82)';
          ctx.strokeStyle = rarityColor;
          ctx.lineWidth = 1.5;

          ctx.beginPath();
          ctx.roundRect(left, top, cardW, cardH, 4);
          ctx.fill();
          ctx.stroke();

          // Insignia de rareza
          ctx.fillStyle = rarityColor;
          ctx.beginPath();
          ctx.roundRect(left + 3, top + 3, 26, cardH - 6, 3);
          ctx.fill();

          ctx.font = 'bold 9px "Orbitron", sans-serif';
          ctx.fillStyle = '#ffffff';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(rarityName.slice(0, 3), left + 16, top + cardH / 2);

          // Texto de munición (Cargador / Reserva)
          ctx.font = 'bold 12px "Rajdhani", sans-serif';
          ctx.textAlign = 'right';
          ctx.fillStyle = ammo === 0 ? '#ef4444' : '#ffffff';
          ctx.fillText(`${ammo} | ${reserve}`, left + cardW - 8, top + cardH / 2 - 2);

          // Barra de munición mini
          const barW = cardW - 36;
          const barRatio = Math.max(0, Math.min(1.0, ammo / max));
          ctx.fillStyle = 'rgba(255, 255, 255, 0.15)';
          ctx.fillRect(left + 32, top + cardH - 6, barW, 3);
          ctx.fillStyle = ammo === 0 ? '#ef4444' : rarityColor;
          ctx.fillRect(left + 32, top + cardH - 6, barW * barRatio, 3);

          ctx.restore();
        }
      }
    }

    // G) RENDERIZADO DE NÚMEROS DE DAÑO FLOTANTES
    ctx.font = 'bold 22px "Rajdhani", "Orbitron", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    for (let i = floatingDamageTexts.length - 1; i >= 0; i--) {
      const ft = floatingDamageTexts[i];
      ft.y -= ft.vy * dt;
      ft.alpha -= dt * 1.6;

      if (ft.alpha <= 0) {
        floatingDamageTexts.splice(i, 1);
        continue;
      }

      ctx.save();
      ctx.globalAlpha = Math.max(0, ft.alpha);
      const scale = ft.scale || 1.0;
      ctx.translate(ft.x, ft.y);
      ctx.scale(scale, scale);

      ctx.lineWidth = 3;
      ctx.strokeStyle = '#000000';
      ctx.strokeText(ft.text, 0, 0);

      ctx.fillStyle = ft.color || '#ff2052';
      ctx.fillText(ft.text, 0, 0);

      ctx.restore();
    }

    ctx.restore();
  }

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(75, 1000 / 650, 0.1, 500);

  let isMobileDevice = /Android|iPhone|iPad|iPod|Windows Phone/i.test(navigator.userAgent) || ('ontouchstart' in window);
  // Permitir forzar modo móvil para pruebas en PC
  let forceMobileMode = isMobileDevice;

  // Resolución interna equilibrada: 1.0 por defecto para 60 FPS sólidos en PC y móvil (hasta 1.25x si sobra GPU)
  const MAX_PIXEL_RATIO = Math.min(window.devicePixelRatio || 1, forceMobileMode ? 1.0 : 1.25);
  let currentPixelRatio = Math.min(MAX_PIXEL_RATIO, 1.0);
  const renderer = new THREE.WebGLRenderer({
    canvas: canvas,
    alpha: false,
    antialias: !forceMobileMode,
    powerPreference: 'high-performance',
    precision: forceMobileMode ? 'mediump' : 'highp'
  });
  renderer.setSize(1000, 650, false);
  renderer.setPixelRatio(currentPixelRatio);
  // Sombras y tone mapping: PCFShadowMap es 3x más rápido que PCFSoftShadowMap manteniendo bordes limpios
  renderer.shadowMap.enabled = !forceMobileMode;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  if (!forceMobileMode) {
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.1;
  }

  // ========================================================
  // POST-PROCESSING: UNREAL BLOOM OPCIONAL (OFF POR DEFECTO PARA 2x-4x FPS EN PC)
  // El render directo activa MSAA por hardware en 1 sola pasada en lugar de 11 pasadas de blur
  // ========================================================
  let composer = null;
  let bloomPass = null;
  let bloomEnabled = false;
  function ensureBloomComposer() {
    if (composer || typeof THREE.EffectComposer === 'undefined') return;
    composer = new THREE.EffectComposer(renderer);
    const renderPass = new THREE.RenderPass(scene, camera);
    composer.addPass(renderPass);
    const bw = Math.max(256, Math.round((canvas.clientWidth || 1000) * 0.5));
    const bh = Math.max(160, Math.round((canvas.clientHeight || 650) * 0.5));
    bloomPass = new THREE.UnrealBloomPass(
      new THREE.Vector2(bw, bh),
      0.35,  // strength
      0.55,  // radius
      0.95   // threshold
    );
    composer.addPass(bloomPass);
  }

  // ========================================================
  // IMAGE BASED LIGHTING (IBL) - REFLEJOS PROFESIONALES (Secreto de Fortnite)
  // Genera un mapa de entorno procedural para que el PBR refleje el cielo y el suelo.
  // Sin esto, los metales se ven como plástico negro mate.
  // ========================================================
  const pmremGenerator = new THREE.PMREMGenerator(renderer);
  pmremGenerator.compileEquirectangularShader();
  
  const envCanvas = document.createElement('canvas');
  envCanvas.width = 512;
  envCanvas.height = 512;
  const envCtx = envCanvas.getContext('2d');
  const envGrad = envCtx.createLinearGradient(0, 0, 0, 512);
  envGrad.addColorStop(0, '#cdd6e0');    // Cielo difuso (no tan quemado para no lavar los negros)
  envGrad.addColorStop(0.3, '#7da2c8');  // Azul atmosférico
  envGrad.addColorStop(0.5, '#445566');  // Horizonte gris metálico
  envGrad.addColorStop(1, '#050508');    // Suelo oscuro (sombras fuertes)
  envCtx.fillStyle = envGrad;
  envCtx.fillRect(0, 0, 512, 512);
  
  const envTex = new THREE.CanvasTexture(envCanvas);
  envTex.mapping = THREE.EquirectangularReflectionMapping;
  const envRenderTarget = pmremGenerator.fromEquirectangular(envTex);
  scene.environment = envRenderTarget.texture; // Aplica los reflejos globales a todos los materiales Standard
  envTex.dispose();
  pmremGenerator.dispose();

  // Luces de la escena optimizadas: 1 luz direccional + hemisférica/ambiental (evita 3x costo PBR por píxel)
  const ambientLight = new THREE.AmbientLight(0xffffff, 0.34);
  scene.add(ambientLight);

  const hemiLight = new THREE.HemisphereLight(0xf8fafc, 0x334155, 0.45);
  hemiLight.position.set(0, 20, 0);
  scene.add(hemiLight);

  const dirLight = new THREE.DirectionalLight(0xffffff, 1.35);
  dirLight.position.set(12, 24, 14);
  dirLight.castShadow = !isMobileDevice;
  dirLight.shadow.mapSize.width = isMobileDevice ? 512 : 768;
  dirLight.shadow.mapSize.height = isMobileDevice ? 512 : 768;
  dirLight.shadow.camera.near = 0.5;
  dirLight.shadow.camera.far = 70;
  const shadowD = 24;
  dirLight.shadow.camera.left = -shadowD;
  dirLight.shadow.camera.right = shadowD;
  dirLight.shadow.camera.top = shadowD;
  dirLight.shadow.camera.bottom = -shadowD;
  dirLight.shadow.bias = -0.0004;
  scene.add(dirLight);

  // Contenedor de la cámara FPS (para orientación Yaw y Pitch desacoplados)
  const cameraPitchObject = new THREE.Object3D();
  cameraPitchObject.add(camera);

  const cameraRig = new THREE.Object3D();
  cameraRig.position.set(0, PLAYER_HEIGHT, 0);
  cameraRig.add(cameraPitchObject);
  scene.add(cameraRig);

  // Luz puntual dinámica para fogonazos y disparos (solo en PC; en móvil ahorra shader ALU)
  const muzzleLight = new THREE.PointLight(0x00f0ff, 0, 12);
  if (!isMobileDevice) camera.add(muzzleLight);

  // ========================================================
  // 4. ESTADO GLOBAL DEL JUEGO
  // ========================================================
  let gameState = 'instructions'; // 'instructions', 'menu', 'shop', 'playing', 'dead', 'won'
  let previousMenuState = 'menu'; // para volver desde la tienda
  let timeScale = TIME_SCALE_STOPPED;
  let targetTimeScale = TIME_SCALE_STOPPED;
  let lastTimestamp = 0;
  let isPointerLocked = false;

  // ========================================================
  // 4.1 SISTEMA DE ECONOMÍA, MONEDAS, ARSENAL Y SKINS
  // ========================================================
  const WEAPONS_BASE = {
    pistol:  { type: 'pistol',  name: 'PISTOLA TÁCTICA 9MM',   ammo: 15, maxAmmo: 15, reserveAmmo: 60,  maxReserve: 120, rarity: 'common',    rarityName: 'COMÚN',       rarityColor: '#9e9e9e', rarityHex: 0x9e9e9e, reloadTime: 1.2 },
    shotgun: { type: 'shotgun', name: 'ESCOPETA DE COMBATE',   ammo: 6,  maxAmmo: 6,  reserveAmmo: 24,  maxReserve: 48,  rarity: 'rare',      rarityName: 'RARA',        rarityColor: '#3b82f6', rarityHex: 0x3b82f6, reloadTime: 1.8 },
    smg:     { type: 'smg',     name: 'SUBFUSIL VECTOR',       ammo: 30, maxAmmo: 30, reserveAmmo: 120, maxReserve: 240, rarity: 'uncommon',  rarityName: 'POCO COMÚN',  rarityColor: '#22c55e', rarityHex: 0x22c55e, reloadTime: 1.4 },
    rifle:   { type: 'rifle',   name: 'FUSIL DE ASALTO M4',    ammo: 30, maxAmmo: 30, reserveAmmo: 120, maxReserve: 240, rarity: 'epic',      rarityName: 'ÉPICA',       rarityColor: '#a855f7', rarityHex: 0xa855f7, reloadTime: 1.6 },
    sniper:  { type: 'sniper',  name: 'FRANCOTIRADOR PESADO',  ammo: 5,  maxAmmo: 5,  reserveAmmo: 15,  maxReserve: 30,  rarity: 'legendary', rarityName: 'LEGENDARIA',  rarityColor: '#eab308', rarityHex: 0xeab308, reloadTime: 2.2 },
    plasma:  { type: 'plasma',  name: 'CAÑÓN DE PLASMA HEAVY', ammo: 5,  maxAmmo: 5,  reserveAmmo: 15,  maxReserve: 30,  rarity: 'legendary', rarityName: 'LEGENDARIA',  rarityColor: '#ff0a85', rarityHex: 0xff0a85, reloadTime: 2.2 }
  };

  const SKINS_DATA = {
    skin_default: {
      id: 'skin_default',
      name: 'Cyber Clásica',
      type: 'skin',
      desc: 'Acabado estándar reactivo al color del sistema cibernético seleccionado.',
      price: 0,
      icon: '💎',
      badge: 'BÁSICA',
      badgeClass: 'badge-skin',
      neonHex: null
    },
    skin_gold: {
      id: 'skin_gold',
      name: 'Gold Legend (Oro Puro)',
      type: 'skin',
      desc: 'Aleación de oro macizo pulido con destellos dorados relucientes.',
      price: 150,
      icon: '👑',
      badge: 'LEGENDARIA',
      badgeClass: 'badge-skin',
      neonHex: 0xffd700,
      steelColor: 0xd4af37,
      chromeColor: 0xfff3a0
    },
    skin_vortex: {
      id: 'skin_vortex',
      name: 'Vortex Void (Obsidiana)',
      type: 'skin',
      desc: 'Materia cósmica de agujero negro con conductos de energía violeta estelar.',
      price: 120,
      icon: '🌌',
      badge: 'ÉPICA',
      badgeClass: 'badge-skin',
      neonHex: 0xc084fc,
      steelColor: 0x07050d,
      chromeColor: 0x2e1065
    },
    skin_matrix: {
      id: 'skin_matrix',
      name: 'Matrix Hacker (Verde Neón)',
      type: 'skin',
      desc: 'Armazón táctico militar con circuitos verdes de terminal cyberpunk.',
      price: 100,
      icon: '💻',
      badge: 'TÁCTICA',
      badgeClass: 'badge-skin',
      neonHex: 0x22c55e,
      steelColor: 0x0f172a,
      chromeColor: 0x334155
    },
    skin_inferno: {
      id: 'skin_inferno',
      name: 'Inferno Crimson (Magma)',
      type: 'skin',
      desc: 'Acabado de roca volcánica ardiente con destellos de fuego puro.',
      price: 130,
      icon: '🔥',
      badge: 'ÉPICA',
      badgeClass: 'badge-skin',
      neonHex: 0xff2b2b,
      steelColor: 0x220c0c,
      chromeColor: 0x7f1d1d
    }
  };

  const WEAPONS_SHOP_DATA = {
    pistol: {
      id: 'pistol',
      name: 'Pistola Táctica 9mm (15 Balas)',
      type: 'arsenal',
      weaponType: 'pistol',
      desc: 'Arma de mano estándar de alta precisión. Cargada con 15 balas al desplegarte.',
      price: 0,
      icon: '🔫',
      badge: 'INICIAL',
      badgeClass: 'badge-weapon'
    },
    shotgun: {
      id: 'shotgun',
      name: 'Escopeta de Combate (6 Balas)',
      type: 'arsenal',
      weaponType: 'shotgun',
      desc: 'Despliega con escopeta de perdigones de dispersión masiva cargada con 6 balas.',
      price: 75,
      icon: '💥',
      badge: 'PESADA',
      badgeClass: 'badge-weapon'
    },
    smg: {
      id: 'smg',
      name: 'Subfusil Automático SMG (30 Balas)',
      type: 'arsenal',
      weaponType: 'smg',
      desc: 'Subametralladora compacta de alta cadencia de fuego, ráfagas continuas y gran supresión.',
      price: 90,
      icon: '⚡',
      badge: 'RÁPIDA',
      badgeClass: 'badge-weapon'
    },
    rifle: {
      id: 'rifle',
      name: 'Fusil de Asalto M4 (30 Balas)',
      type: 'arsenal',
      weaponType: 'rifle',
      desc: 'Despliega con rifle automático de 30 cartuchos y disparo continuo.',
      price: 110,
      icon: '⚡',
      badge: 'AUTOMÁTICA',
      badgeClass: 'badge-weapon'
    },
    sniper: {
      id: 'sniper',
      name: 'Rifle Francotirador (5 Balas)',
      type: 'arsenal',
      weaponType: 'sniper',
      desc: 'Despliega con rifle cinético de largo alcance que atraviesa múltiples objetivos.',
      price: 160,
      icon: '🎯',
      badge: 'PRECISIÓN',
      badgeClass: 'badge-weapon'
    },
    plasma: {
      id: 'plasma',
      name: 'Cañón de Plasma (5 Balas)',
      type: 'arsenal',
      weaponType: 'plasma',
      desc: 'Despliega con el cañón pesado de esferas de energía y daño explosivo.',
      price: 220,
      icon: '🔮',
      badge: 'SUPER ARMA',
      badgeClass: 'badge-weapon'
    }
  };

  function readGuestEconomyFromLocal() {
    let coins = 0;
    try { coins = parseInt(localStorage.getItem('chrono_coins'), 10) || 0; } catch (e) {}

    let weapons = ['pistol'];
    try {
      const savedW = JSON.parse(localStorage.getItem('chrono_unlocked_weapons'));
      if (Array.isArray(savedW)) weapons = savedW.slice();
      if (!weapons.includes('pistol')) weapons.push('pistol');
    } catch (e) {}

    let startW = 'default';
    try {
      const savedEqW = localStorage.getItem('chrono_start_weapon');
      if (savedEqW) startW = savedEqW;
    } catch (e) {}

    let skins = ['skin_default'];
    try {
      const savedS = JSON.parse(localStorage.getItem('chrono_unlocked_skins'));
      if (Array.isArray(savedS)) skins = savedS.slice();
      if (!skins.includes('skin_default')) skins.push('skin_default');
    } catch (e) {}

    let skin = 'skin_default';
    try {
      const savedSkin = localStorage.getItem('chrono_active_skin');
      if (savedSkin && SKINS_DATA[savedSkin]) skin = savedSkin;
    } catch (e) {}

    let medkits = 0;
    try { medkits = parseInt(localStorage.getItem('chrono_hard_medkits'), 10) || 0; } catch (e) {}

    return {
      coins: coins,
      unlockedWeapons: weapons,
      equippedStartWeapon: startW,
      unlockedSkins: skins,
      activeSkin: skin,
      hardMedkitsReserve: medkits
    };
  }

  function writeGuestEconomyToLocal(state) {
    try {
      localStorage.setItem('chrono_coins', state.coins.toString());
      localStorage.setItem('chrono_unlocked_weapons', JSON.stringify(state.unlockedWeapons));
      localStorage.setItem('chrono_start_weapon', state.equippedStartWeapon);
      localStorage.setItem('chrono_unlocked_skins', JSON.stringify(state.unlockedSkins));
      localStorage.setItem('chrono_active_skin', state.activeSkin);
      localStorage.setItem('chrono_hard_medkits', state.hardMedkitsReserve.toString());
    } catch (e) {}
  }

  const initialGuestEconomy = readGuestEconomyFromLocal();
  let playerCoins = initialGuestEconomy.coins;
  let unlockedWeapons = initialGuestEconomy.unlockedWeapons;
  let equippedStartWeapon = initialGuestEconomy.equippedStartWeapon;
  let unlockedSkins = initialGuestEconomy.unlockedSkins;
  let activeSkin = initialGuestEconomy.activeSkin;
  let hardMedkitsReserve = initialGuestEconomy.hardMedkitsReserve;

  function getCurrentEconomyObject() {
    return {
      coins: playerCoins,
      unlockedWeapons: unlockedWeapons.slice(),
      equippedStartWeapon: equippedStartWeapon,
      unlockedSkins: unlockedSkins.slice(),
      activeSkin: activeSkin,
      hardMedkitsReserve: hardMedkitsReserve
    };
  }

  function applyEconomyObject(state) {
    if (!state) return;
    playerCoins = Math.max(0, parseInt(state.coins, 10) || 0);
    unlockedWeapons = Array.isArray(state.unlockedWeapons) ? state.unlockedWeapons.slice() : ['pistol'];
    if (!unlockedWeapons.includes('pistol')) unlockedWeapons.push('pistol');
    equippedStartWeapon = state.equippedStartWeapon || 'default';
    unlockedSkins = Array.isArray(state.unlockedSkins) ? state.unlockedSkins.slice() : ['skin_default'];
    if (!unlockedSkins.includes('skin_default')) unlockedSkins.push('skin_default');
    activeSkin = (state.activeSkin && SKINS_DATA[state.activeSkin]) ? state.activeSkin : 'skin_default';
    hardMedkitsReserve = Math.max(0, parseInt(state.hardMedkitsReserve, 10) || 0);
    updateCoinDisplays();
    if (player && player.viewWeaponGroup) {
      player.updateViewWeaponModel();
    }
  }

  function saveEconomyState() {
    let sessType = null;
    let sessUid = null;
    try {
      sessType = localStorage.getItem('chrono_session');
      sessUid = localStorage.getItem('chrono_session_uid');
    } catch (e) {}

    if ((sessType === 'google' || sessType === 'chrono') && sessUid && window.chronoAuth && typeof window.chronoAuth.saveCloudProfile === 'function') {
      // En cuenta (Google o Chrono): guarda en Firestore sin tocar el progreso local de invitado
      window.chronoAuth.saveCloudProfile(sessUid, getCurrentEconomyObject());
    } else {
      // En modo Invitado: guarda en el localStorage de este dispositivo
      writeGuestEconomyToLocal(getCurrentEconomyObject());
    }
    updateCoinDisplays();
  }

  let matchCoinsEarned = 0;
  let coinPopTimer = null;

  function updateCoinDisplays() {
    const menuCoins = document.getElementById('menu-coin-count');
    const shopCoins = document.getElementById('shop-coin-count');
    const hudCoins = document.getElementById('hud-coin-count');
    if (menuCoins) menuCoins.textContent = playerCoins;
    if (shopCoins) shopCoins.textContent = playerCoins;
    if (hudCoins) hudCoins.textContent = playerCoins;
  }

  function addCoins(amount) {
    playerCoins += amount;
    saveEconomyState();
  }

  function awardMatchCoins(amount, label = '') {
    if (!amount || amount <= 0) return;
    const diffMult = (currentDifficultyConfig && currentDifficultyConfig.coinMult) ? currentDifficultyConfig.coinMult : 1.0;
    const sectorMult = 1 + Math.max(0, currentSector - 1) * 0.50;
    const scaled = Math.max(1, Math.round(amount * diffMult * sectorMult));
    matchCoinsEarned += scaled;
    addCoins(scaled);
    const popEl = document.getElementById('hud-coin-pop');
    if (popEl) {
      popEl.textContent = label ? `+${scaled} 🪙 ${label}` : `+${scaled} 🪙`;
      popEl.classList.remove('pop');
      void popEl.offsetWidth;
      popEl.classList.add('pop');
      if (coinPopTimer) clearTimeout(coinPopTimer);
      coinPopTimer = setTimeout(() => popEl.classList.remove('pop'), 1500);
    }
  }

  function spendCoins(amount) {
    if (playerCoins >= amount) {
      playerCoins -= amount;
      saveEconomyState();
      return true;
    }
    return false;
  }

  // Estado del Jugador y Entidades 3D
  let player = null;
  let enemies = [];
  let dyingEnemies = []; // Soldados reproduciendo su animación de muerte antes de limpiarse
  let bullets = [];
  let thrownWeapons = [];
  let groundWeapons = [];
  let chests = [];
  let crystalShards = [];
  let mapColliders = []; // cajas de colisión AABB 3D para paredes, bloques y plataformas
  let walkableRamps = []; // rampas inclinadas transitables { minX, maxX, minZ, maxZ, axis, startVal, endVal, yStart, yEnd }
  let envMeshes = []; // mallas del entorno del mapa actual
  let currentMapTheme = 'lab';
  let currentRoomBounds = null; // Límites infranqueables de la sala { minX, maxX, minZ, maxZ }
  let currentMapDifficultyMod = 1.0; // Multiplicador de agresividad enemiga por mapa (1.0 = normal, >1 = más difícil)
  let matchElapsedSec = 0; // Reloj limpio de partida (mm:ss)
  let aimedChestTarget = null; // Cofre cercano al que el jugador apunta directamente

  // Teclado y Controles
  const keys = {
    KeyW: false, KeyA: false, KeyS: false, KeyD: false,
    ArrowUp: false, ArrowLeft: false, ArrowDown: false, ArrowRight: false,
    Space: false, KeyE: false, KeyQ: false
  };

  // Joystick Virtual y Toques Móviles
  const joystick = {
    active: false,
    touchId: null,
    startX: 0,
    startY: 0,
    dirX: 0,
    dirY: 0,
    maxRadius: 50
  };
  let lookTouchId = null;
  let lookLastX = 0;
  let lookLastY = 0;
  let isTouchActive = false;
  let isHoldingTouchChest = false;

  // ========================================================
  // SHADER ESTILIZADO "FORTNITE" (GLSL inyectado en el PBR de Three.js)
  // Equivalente web de lo que Epic hace con Substance Painter + materiales de Unreal:
  //  1) Edge Highlight: los biseles (chaflanes) se pintan más claros y pulidos -> delinea la forma sin contornos negros.
  //  2) Gradiente vertical: caras que miran arriba más claras, las de abajo más oscuras (peso visual / AO falso).
  //  3) Rim light: borde de luz tenue que separa el arma de fondos oscuros.
  // El detector de bisel usa la normal local: en piezas extruidas el eje Z local es el de extrusión,
  // así que una cara de bisel mezcla Z con XY. Las caras planas y las tapas no se ven afectadas.
  // ========================================================
  function fortniteShaderCacheKey() { return 'fn-stylized-v1'; }
  function fortniteShaderPatch(shader) {
    shader.uniforms.uFnEdge = { value: this.userData.fnEdge };
    shader.uniforms.uFnGrad = { value: this.userData.fnGrad };
    shader.uniforms.uFnRim = { value: this.userData.fnRim };

    shader.vertexShader = 'varying vec3 vFnObjN;\n' + shader.vertexShader.replace(
      '#include <beginnormal_vertex>',
      '#include <beginnormal_vertex>\n  vFnObjN = objectNormal;'
    );

    shader.fragmentShader =
      'uniform float uFnEdge;\nuniform float uFnGrad;\nuniform float uFnRim;\nvarying vec3 vFnObjN;\n' +
      shader.fragmentShader
        .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
  {
    vec3 fnN = normalize(vFnObjN);
    float fnBevel = min(abs(fnN.z), length(fnN.xy));
    float fnEdge = smoothstep(0.28, 0.6, fnBevel) * uFnEdge;
    diffuseColor.rgb = mix(diffuseColor.rgb, min(diffuseColor.rgb * 1.45 + 0.04, vec3(1.0)), fnEdge);
    roughnessFactor = mix(roughnessFactor, roughnessFactor * 0.55, fnEdge);
    float fnUp = clamp(normal.y * 0.5 + 0.5, 0.0, 1.0);
    diffuseColor.rgb *= mix(1.0 - uFnGrad, 1.0 + uFnGrad * 0.5, fnUp);
  }`)
        .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
  {
    float fnRim = pow(1.0 - clamp(dot(normal, normalize(vViewPosition)), 0.0, 1.0), 3.0);
    totalEmissiveRadiance += diffuseColor.rgb * fnRim * uFnRim;
  }`);
  }
  function applyFortniteShader(material, opts = {}) {
    // En modo móvil (Redmi 10 y similares), apagamos el shader GLSL personalizado onBeforeCompile
    // para evitar recompilaciones y sobrecarga de fragmentos en GPUs Mali/Adreno
    if (forceMobileMode) {
      return material;
    }
    material.userData.fnStylized = true;
    material.userData.fnEdge = opts.edge !== undefined ? opts.edge : 0.0;
    material.userData.fnGrad = opts.grad !== undefined ? opts.grad : 0.18;
    material.userData.fnRim = opts.rim !== undefined ? opts.rim : 0.10;
    material.onBeforeCompile = fortniteShaderPatch;
    material.customProgramCacheKey = fortniteShaderCacheKey;
    return material;
  }

  // Caché de materiales reutilizables para evitar crear duplicados
  const materialCache = new Map();

  // Función para crear materiales PBR o Lambert simplificado en móvil
  function createStylizedPBR(hexColor, emissiveHex = 0x000000, emissiveInt = 0, roughness = 0.3, metalness = 0.1) {
    const cacheKey = `${hexColor}_${emissiveHex}_${emissiveInt}_${roughness}_${metalness}_${forceMobileMode}`;
    if (materialCache.has(cacheKey)) {
      return materialCache.get(cacheKey);
    }

    let mat;
    if (forceMobileMode) {
      // En móvil: MeshLambertMaterial es ultra-ligero (Gouraud shading por vértice, sin cálculos caros de microfacetas PBR)
      mat = new THREE.MeshLambertMaterial({
        color: hexColor,
        emissive: emissiveHex,
        emissiveIntensity: emissiveInt * 1.5
      });
    } else {
      mat = new THREE.MeshStandardMaterial({
        color: hexColor,
        emissive: emissiveHex,
        emissiveIntensity: emissiveInt * 2.5,
        roughness: roughness,
        metalness: metalness
      });
    }

    materialCache.set(cacheKey, mat);
    return mat;
  }

  // ========================================================
  // 4.4 CARGADOR Y CACHÉ DE MODELOS 3D .GLB (GLTF + DRACO)
  // ========================================================
  const WEAPON_GLB_CONFIG = {
    pistol: {
      url: 'modelos/pistola.glb',
      targetLength: 0.45,
      rotX: 0,
      rotY: -Math.PI / 2,
      rotZ: 0,
      offsetX: 0.0,
      offsetY: -0.175,
      offsetZ: -0.075
    },
    smg: {
      url: 'modelos/subfusil.glb',
      targetLength: 0.65,
      rotX: 0,
      rotY: -Math.PI / 2,
      rotZ: 0,
      offsetX: 0.0,
      offsetY: -0.205,
      offsetZ: -0.015
    },
    rifle: {
      url: 'modelos/fusil.glb',
      targetLength: 0.85,
      rotX: 0,
      rotY: -Math.PI / 2,
      rotZ: 0,
      offsetX: 0.0,
      offsetY: -0.185,
      offsetZ: -0.010
    },
    shotgun: {
      url: 'modelos/escopeta.glb',
      targetLength: 0.86,
      rotX: 0,
      rotY: -Math.PI / 2,
      rotZ: 0,
      offsetX: 0.0,
      offsetY: -0.015,
      offsetZ: 0.010
    },
    sniper: {
      url: 'modelos/francotirador.glb',
      targetLength: 1.05,
      rotX: 0,
      rotY: -Math.PI / 2,
      rotZ: 0,
      offsetX: 0.0,
      offsetY: -0.005,
      offsetZ: -0.045
    },
    plasma: {
      url: 'modelos/canon_plasma.glb',
      targetLength: 0.76,
      rotX: 0,
      rotY: -Math.PI / 2,
      rotZ: 0,
      offsetX: 0.0,
      offsetY: -0.175,
      offsetZ: -0.065
    }
  };

  const weaponGLBCache = new Map();
  const weaponGLBSkinMatCache = new Map();
  let weaponModelsReady = false;
  let weaponModelsPreloadPromise = null;

  function decodeBase64ToArrayBuffer(b64) {
    const binStr = atob(b64);
    const len = binStr.length;
    const bytes = new Uint8Array(len);
    for (let i = 0; i < len; i++) {
      bytes[i] = binStr.charCodeAt(i);
    }
    return bytes.buffer;
  }

  function preloadWeaponGLBModels() {
    if (weaponModelsPreloadPromise) return weaponModelsPreloadPromise;

    const btnStartGame = document.getElementById('btn-start-game');
    const origStartHtml = btnStartGame ? btnStartGame.innerHTML : '';
    if (btnStartGame) {
      btnStartGame.disabled = true;
      btnStartGame.innerHTML = '<span class="btn-icon">⏳</span> CARGANDO ARMAS 3D...';
    }

    if (typeof THREE.GLTFLoader === 'undefined') {
      console.warn('GLTFLoader no disponible; usando modelos procedurales de respaldo.');
      weaponModelsReady = true;
      if (btnStartGame) {
        btnStartGame.disabled = false;
        btnStartGame.innerHTML = origStartHtml;
      }
      weaponModelsPreloadPromise = Promise.resolve();
      return weaponModelsPreloadPromise;
    }

    const gltfLoader = new THREE.GLTFLoader();
    if (typeof THREE.DRACOLoader !== 'undefined') {
      const dracoLoader = new THREE.DRACOLoader();
      dracoLoader.setDecoderPath('https://cdn.jsdelivr.net/npm/three@0.128.0/examples/js/libs/draco/');
      gltfLoader.setDRACOLoader(dracoLoader);
    }

    const entries = Object.entries(WEAPON_GLB_CONFIG);
    const loadPromises = entries.map(([weaponType, cfg]) => {
      return new Promise((resolve) => {
        const onGltfSuccess = (gltf) => {
          try {
            const sceneRoot = gltf.scene || (gltf.scenes && gltf.scenes[0]);
            if (!sceneRoot) {
              resolve(false);
              return;
            }
            sceneRoot.updateMatrixWorld(true);
            const invRoot = new THREE.Matrix4().copy(sceneRoot.matrixWorld).invert();
            const rawBox = new THREE.Box3().setFromObject(sceneRoot);
            const rawSize = new THREE.Vector3();
            rawBox.getSize(rawSize);

            const rawLength = Math.max(rawSize.x, rawSize.z, 0.001);
            const uniformScale = cfg.targetLength / rawLength;

            const parts = [];
            sceneRoot.traverse((child) => {
              if (!child.isMesh || !child.geometry) return;
              child.updateMatrixWorld(true);
              const localMatrix = new THREE.Matrix4().multiplyMatrices(invRoot, child.matrixWorld);

              child.geometry.userData = child.geometry.userData || {};
              child.geometry.userData.isSharedGLBAsset = true;

              const baseMat = Array.isArray(child.material) ? child.material[0] : child.material;
              if (baseMat) {
                baseMat.userData = baseMat.userData || {};
                baseMat.userData.isSharedGLBAsset = true;
                if (baseMat.map) {
                  // Alinear encoding con renderer (LinearEncoding) para evitar oscurecimiento sRGB->Linear sin salida sRGB
                  baseMat.map.encoding = THREE.LinearEncoding;
                  if (renderer && renderer.capabilities) {
                    baseMat.map.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
                  }
                  baseMat.map.needsUpdate = true;
                }
                baseMat.normalMap = null;
                if (baseMat.roughness !== undefined) baseMat.roughness = 0.34;
                if (baseMat.metalness !== undefined) baseMat.metalness = 0.26;
                if (baseMat.envMapIntensity !== undefined) baseMat.envMapIntensity = 1.3;
                applyFortniteShader(baseMat, { edge: 0.42, grad: 0.16, rim: 0.26 });
                baseMat.needsUpdate = true;
              }

              const mobileMat = new THREE.MeshLambertMaterial({
                color: (baseMat && baseMat.color) ? baseMat.color.clone() : new THREE.Color(0xffffff),
                map: (baseMat && baseMat.map) ? baseMat.map : null
              });
              mobileMat.userData = { isSharedGLBAsset: true };

              parts.push({
                name: child.name || weaponType,
                geometry: child.geometry,
                baseMat: baseMat,
                mobileMat: mobileMat,
                localMatrix: localMatrix
              });
            });

            if (parts.length > 0) {
              weaponGLBCache.set(weaponType, {
                cfg: cfg,
                uniformScale: uniformScale,
                parts: parts
              });
              resolve(true);
            } else {
              resolve(false);
            }
          } catch (err) {
            console.warn(`Error preparando modelo ${cfg.url}:`, err);
            resolve(false);
          }
        };

        const onGltfError = (err) => {
          console.warn(`No se pudo cargar ${cfg.url}, usando arma procedural de respaldo.`, err);
          resolve(false);
        };

        // Si existe el bundle Base64 (modelos/armas_glb_bundle.js), parsear en memoria sin XMLHttpRequest
        // para que funcione tanto al abrir index.html con doble clic (file://) como en servidor HTTP
        if (window.CHRONO_GLB_BASE64 && window.CHRONO_GLB_BASE64[weaponType]) {
          try {
            const arrayBuffer = decodeBase64ToArrayBuffer(window.CHRONO_GLB_BASE64[weaponType]);
            gltfLoader.parse(arrayBuffer, '', onGltfSuccess, onGltfError);
          } catch (err) {
            onGltfError(err);
          }
        } else {
          gltfLoader.load(cfg.url, onGltfSuccess, undefined, onGltfError);
        }
      });
    });

    weaponModelsPreloadPromise = Promise.allSettled(loadPromises).then(() => {
      weaponModelsReady = true;
      if (typeof weaponShopPreviewCache !== 'undefined') weaponShopPreviewCache.clear();
      if (btnStartGame) {
        btnStartGame.disabled = false;
        btnStartGame.innerHTML = origStartHtml;
      }
      if (player && typeof player.updateViewWeaponModel === 'function') {
        player.updateViewWeaponModel();
      }
      if (typeof gameState !== 'undefined' && gameState === 'shop' && typeof currentShopTab !== 'undefined' && currentShopTab === 'arsenal' && typeof renderShop === 'function') {
        renderShop('arsenal');
      }
    });

    return weaponModelsPreloadPromise;
  }

  function applySkinTintToClonedMaterial(mat, skinId) {
    if (!mat) return mat;
    if (skinId === 'skin_gold') {
      if (mat.color) mat.color.setHex(0xffd54f);
      if (mat.emissive) {
        mat.emissive.setHex(0x664400);
        mat.emissiveIntensity = 0.35;
      }
      if (mat.metalness !== undefined) mat.metalness = 0.85;
      if (mat.roughness !== undefined) mat.roughness = 0.25;
    } else if (skinId === 'skin_vortex') {
      if (mat.color) mat.color.setHex(0xa855f7);
      if (mat.emissive) {
        mat.emissive.setHex(0x3b0764);
        mat.emissiveIntensity = 0.40;
      }
    } else if (skinId === 'skin_matrix') {
      if (mat.color) mat.color.setHex(0x34d399);
      if (mat.emissive) {
        mat.emissive.setHex(0x064e3b);
        mat.emissiveIntensity = 0.38;
      }
    } else if (skinId === 'skin_inferno') {
      if (mat.color) mat.color.setHex(0xf87171);
      if (mat.emissive) {
        mat.emissive.setHex(0x7f1d1d);
        mat.emissiveIntensity = 0.40;
      }
    }
    return mat;
  }

  // ========================================================
  // SPRITE 3D ORIENTADO A CÁMARA PARA ARMAS 2D EN EL SUELO / LANZADAS
  // Usa LinearFilter sin mipmaps (100% compatible NPOT en WebGL1/WebGL2)
  // y siempre mira a cámara para no desaparecer de canto ni al mirar al piso
  // ========================================================
  const WORLD_2D_WEAPONS = {
    pistol: { url: 'imagenes/armas_2d/pistola_suelo.png?v=20261215_5', aspect: 862 / 553, scaleH: 0.44 },
    pistol_right: { url: 'imagenes/armas_2d/pistola_suelo_der.png?v=20261215_5', aspect: 862 / 553, scaleH: 0.44 },
    pistol_front: { url: 'imagenes/armas_2d/pistola_frente.png?v=20261215_5', aspect: 84 / 320, scaleH: 0.44 },
    shotgun: { url: 'imagenes/armas_2d/escopeta_suelo.png?v=20261215_24', aspect: 860 / 208, scaleH: 0.21 },
    shotgun_right: { url: 'imagenes/armas_2d/escopeta_suelo_der.png?v=20261215_24', aspect: 860 / 208, scaleH: 0.21 },
    shotgun_front: { url: 'imagenes/armas_2d/escopeta_frente.png?v=20261215_24', aspect: 150 / 360, scaleH: 0.21 },
    shotgun_top: { url: 'imagenes/armas_2d/escopeta_arriba.png?v=20261215_24', aspect: 860 / 80, scaleH: 0.08 },
    shotgun_bottom: { url: 'imagenes/armas_2d/escopeta_abajo.png?v=20261215_24', aspect: 860 / 79, scaleH: 0.08 },
    smg: { url: 'imagenes/armas_2d/subfusil_suelo.png?v=20261215_27', aspect: 860 / 430, scaleH: 0.34 },
    smg_right: { url: 'imagenes/armas_2d/subfusil_suelo_der.png?v=20261215_27', aspect: 860 / 429, scaleH: 0.34 },
    smg_front: { url: 'imagenes/armas_2d/subfusil_frente.png?v=20261215_27', aspect: 92 / 480, scaleH: 0.34 },
    smg_top: { url: 'imagenes/armas_2d/subfusil_arriba.png?v=20261215_27', aspect: 860 / 93, scaleH: 0.08 },
    smg_bottom: { url: 'imagenes/armas_2d/subfusil_abajo.png?v=20261215_27', aspect: 860 / 83, scaleH: 0.08 }
  };
  const _world2DWeaponTexCache = new Map();

  function getWorld2DWeaponTexture(weaponType) {
    const spec = WORLD_2D_WEAPONS[weaponType];
    if (!spec) return null;
    if (_world2DWeaponTexCache.has(weaponType)) {
      return _world2DWeaponTexCache.get(weaponType);
    }
    const tex = new THREE.Texture();
    tex.minFilter = THREE.LinearFilter;
    tex.magFilter = THREE.LinearFilter;
    tex.generateMipmaps = false;
    tex.wrapS = THREE.ClampToEdgeWrapping;
    tex.wrapT = THREE.ClampToEdgeWrapping;
    tex.userData = { isSharedGLBAsset: true };

    const bundledDataUri = (window.CHRONO_2D_WORLD_TEXTURES && window.CHRONO_2D_WORLD_TEXTURES[weaponType])
      ? window.CHRONO_2D_WORLD_TEXTURES[weaponType]
      : null;

    const img = new Image();
    if (!bundledDataUri && location.protocol !== 'file:') {
      img.crossOrigin = 'anonymous';
    }
    img.onload = function () {
      tex.image = img;
      tex.needsUpdate = true;
      const baseKey = weaponType.split('_')[0];
      if (typeof weaponShopPreviewCache !== 'undefined' && weaponShopPreviewCache.has(baseKey)) {
        weaponShopPreviewCache.delete(baseKey);
        if (typeof gameState !== 'undefined' && gameState === 'shop' && typeof currentShopTab !== 'undefined' && currentShopTab === 'arsenal' && typeof renderShop === 'function') {
          renderShop('arsenal');
        }
      }
    };
    img.src = bundledDataUri || spec.url;
    if (img.complete && img.naturalWidth > 0) {
      tex.image = img;
      tex.needsUpdate = true;
    }

    const entry = { tex, spec };
    _world2DWeaponTexCache.set(weaponType, entry);
    return entry;
  }

  function createWorld2DWeaponSprite(weaponType, scaleMult = 1.0) {
    if (!window.CHRONO_2D_WEAPONS || !window.CHRONO_2D_WEAPONS.enabled) return null;
    const entry = getWorld2DWeaponTexture(weaponType);
    if (!entry) return null;

    const mat = new THREE.SpriteMaterial({
      map: entry.tex,
      transparent: true,
      alphaTest: 0.08,
      depthTest: true,
      depthWrite: true
    });
    const sprite = new THREE.Sprite(mat);
    const h = entry.spec.scaleH * scaleMult;
    const w = h * entry.spec.aspect;
    sprite.scale.set(w, h, 1);
    sprite.userData = { isWorld2DSprite: true };
    return sprite;
  }

  let _rigidPistol2DAssets = null;
  function getRigidPistol2DAssets() {
    if (_rigidPistol2DAssets) return _rigidPistol2DAssets;
    const entry = getWorld2DWeaponTexture('pistol');
    if (!entry) return null;
    const rightEntry = getWorld2DWeaponTexture('pistol_right') || entry;
    const frontEntry = getWorld2DWeaponTexture('pistol_front');

    function makeUVBandPlane(pw, ph, uMin, uMax, vMin, vMax) {
      const g = new THREE.PlaneGeometry(pw, ph);
      const uv = g.attributes.uv;
      // Orden de vértices de PlaneGeometry(1,1): top-left, top-right, bottom-left, bottom-right
      uv.setXY(0, uMin, vMax);
      uv.setXY(1, uMax, vMax);
      uv.setXY(2, uMin, vMin);
      uv.setXY(3, uMax, vMin);
      uv.needsUpdate = true;
      g.userData = { isSharedGLBAsset: true };
      return g;
    }

    const w = 0.46;
    const h = w / entry.spec.aspect; // Proporción exacta 862x553 (~0.295)
    const halfBody = 0.023;
    // En pistola_frente.png el cuerpo principal ocupa ~74% del ancho (el resto es el borde del reloj)
    const frontFullW = (halfBody * 2) / 0.74;

    const faceGeo = new THREE.PlaneGeometry(w, h);
    // 3 franjas reales de la vista frontal ubicadas cada una a su profundidad real en la pistola:
    // 1) Boca del cañón + corredera + riel (40% superior: v=0.60..1.00)
    const muzzleFrontGeo = makeUVBandPlane(frontFullW, h * 0.40, 0, 1, 0.60, 1.00);
    // 2) Solo el arco estrecho del guardamonte (u=0.28..0.66, v=0.40..0.60)
    const guardFrontGeo = makeUVBandPlane(frontFullW * 0.38, h * 0.20, 0.28, 0.66, 0.40, 0.60);
    // 3) Frente texturizado de la empuñadura + base dorada al ras entre caras laterales (v=0.00..0.42)
    const gripFrontGeo = makeUVBandPlane(halfBody * 1.86, h * 0.42, 0.10, 0.88, 0.00, 0.42);

    // Núcleos internos estrictamente DETRÁS de las caras frontales para que jamás sobresalgan
    const slideCoreGeo = new THREE.BoxGeometry(w * 0.83, h * 0.22, halfBody * 1.90);
    // Parte superior biselada (corona central + chaflanes laterales a 45° + ranuras + miras 3D)
    const slideCrownGeo = new THREE.BoxGeometry(w * 0.82, h * 0.045, halfBody * 1.24);
    const slideBevelGeo = new THREE.BoxGeometry(w * 0.82, h * 0.036, halfBody * 0.42);
    const ejectionRecessGeo = new THREE.BoxGeometry(w * 0.17, h * 0.018, halfBody * 1.32);
    const chamberTopGeo = new THREE.BoxGeometry(w * 0.145, h * 0.032, halfBody * 1.18);
    const topRibGeo = new THREE.BoxGeometry(w * 0.014, h * 0.012, halfBody * 1.22);
    const rearSightEarGeo = new THREE.BoxGeometry(w * 0.042, h * 0.068, halfBody * 0.34);
    const frontSightPostGeo = new THREE.BoxGeometry(w * 0.038, h * 0.068, halfBody * 0.24);
    const sightDotGeo = new THREE.BoxGeometry(w * 0.012, h * 0.020, halfBody * 0.16);
    const gripCoreGeo = new THREE.BoxGeometry(w * 0.19, h * 0.47, halfBody * 1.62);
    // Único gatillo 3D curvo centrado (z = 0) + puente inferior sólido del guardamonte (elimina gatillo doble)
    const triggerUpperGeo = new THREE.BoxGeometry(w * 0.024, h * 0.082, halfBody * 0.46);
    const triggerLowerGeo = new THREE.BoxGeometry(w * 0.020, h * 0.086, halfBody * 0.44);
    const guardBottomGeo = new THREE.BoxGeometry(w * 0.165, h * 0.028, halfBody * 1.86);
    // Bisel 3D del reloj cronal únicamente en el flanco izquierdo + tiras emisivas cian del riel
    const watchBezelGeo = new THREE.TorusGeometry(h * 0.102, h * 0.016, 8, 20);
    const watchCrownGeo = new THREE.CylinderGeometry(h * 0.015, h * 0.015, h * 0.026, 8);
    const railStripGeo = new THREE.BoxGeometry(w * 0.17, h * 0.018, 0.004);

    // Materiales PBR iluminados calibrados al mismo acero oscuro mate de la pistola del jugador
    const leftFaceMat = new THREE.MeshStandardMaterial({
      map: entry.tex,
      color: 0xbac2ce,
      roughness: 0.56,
      metalness: 0.30,
      transparent: false,
      alphaTest: 0.32,
      side: THREE.DoubleSide
    });
    const rightFaceMat = new THREE.MeshStandardMaterial({
      map: rightEntry.tex,
      color: 0xbac2ce,
      roughness: 0.56,
      metalness: 0.30,
      transparent: false,
      alphaTest: 0.32,
      side: THREE.DoubleSide
    });
    const frontMat = frontEntry
      ? new THREE.MeshStandardMaterial({
          map: frontEntry.tex,
          color: 0xbac2ce,
          roughness: 0.56,
          metalness: 0.30,
          transparent: false,
          alphaTest: 0.32,
          side: THREE.DoubleSide
        })
      : null;
    const coreMat = new THREE.MeshStandardMaterial({
      color: 0x242933,
      roughness: 0.54,
      metalness: 0.42
    });
    const slideTopMat = new THREE.MeshStandardMaterial({
      color: 0x1e232c,
      roughness: 0.46,
      metalness: 0.52
    });
    const darkDetailMat = new THREE.MeshStandardMaterial({
      color: 0x12151b,
      roughness: 0.68,
      metalness: 0.32
    });
    const gripCoreMat = new THREE.MeshStandardMaterial({
      color: 0x191c22,
      roughness: 0.80,
      metalness: 0.14
    });
    const chamberMat = new THREE.MeshStandardMaterial({
      color: 0xb89a62,
      roughness: 0.38,
      metalness: 0.72
    });
    const watchBezelMat = new THREE.MeshStandardMaterial({
      color: 0x9c8353,
      roughness: 0.38,
      metalness: 0.72
    });
    const tritiumCyanMat = new THREE.MeshBasicMaterial({ color: 0x2fe0d0 });
    const tritiumFrontMat = new THREE.MeshBasicMaterial({ color: 0xfef3c7 });
    const cyanRailMat = new THREE.MeshBasicMaterial({ color: 0x38e8ff });

    const allAssets = [
      faceGeo, slideCoreGeo, slideCrownGeo, slideBevelGeo, ejectionRecessGeo,
      chamberTopGeo, topRibGeo, rearSightEarGeo, frontSightPostGeo, sightDotGeo, gripCoreGeo,
      triggerUpperGeo, triggerLowerGeo, guardBottomGeo,
      watchBezelGeo, watchCrownGeo, railStripGeo,
      leftFaceMat, rightFaceMat, coreMat, slideTopMat, darkDetailMat, gripCoreMat,
      chamberMat, watchBezelMat, tritiumCyanMat, tritiumFrontMat, cyanRailMat
    ];
    if (frontMat) allAssets.push(frontMat);
    allAssets.forEach((a) => {
      a.userData = { isSharedGLBAsset: true };
    });

    _rigidPistol2DAssets = {
      faceGeo, muzzleFrontGeo, guardFrontGeo, gripFrontGeo,
      slideCoreGeo, slideCrownGeo, slideBevelGeo, ejectionRecessGeo,
      chamberTopGeo, topRibGeo, rearSightEarGeo, frontSightPostGeo, sightDotGeo, gripCoreGeo,
      triggerUpperGeo, triggerLowerGeo, guardBottomGeo,
      watchBezelGeo, watchCrownGeo, railStripGeo,
      leftFaceMat, rightFaceMat, frontMat, coreMat, slideTopMat, darkDetailMat, gripCoreMat,
      chamberMat, watchBezelMat, tritiumCyanMat, tritiumFrontMat, cyanRailMat,
      w, h, halfBody
    };
    return _rigidPistol2DAssets;
  }

  function buildPistol2DWorldMesh(targetGroup) {
    const assets = getRigidPistol2DAssets();
    if (!assets) return false;

    const holder = new THREE.Group();
    holder.name = 'pistol_2d_rigid_holder';
    // El sprite lateral apunta hacia +X; rotar -90° en Y alinea el cañón con +Z (dirección natural del brazo del enemigo)
    holder.rotation.y = -Math.PI / 2;
    // Encajar la empuñadura en la mano del enemigo y proyectar el cañón hacia adelante
    holder.position.set(0, -0.02, 0.12);

    // Flanco izquierdo CON reloj cronal y flanco derecho LIMPIO sin reloj duplicado
    const leftFace = new THREE.Mesh(assets.faceGeo, assets.leftFaceMat);
    leftFace.position.z = assets.halfBody;
    leftFace.userData = { isGLBMesh: true };

    const rightFace = new THREE.Mesh(assets.faceGeo, assets.rightFaceMat);
    rightFace.position.z = -assets.halfBody;
    rightFace.userData = { isGLBMesh: true };

    // Bisel metálico 3D + corona del reloj integrados únicamente sobre el flanco izquierdo
    const watchBezel = new THREE.Mesh(assets.watchBezelGeo, assets.watchBezelMat);
    watchBezel.position.set(-assets.w * 0.288, assets.h * 0.295, assets.halfBody + 0.002);
    watchBezel.userData = { isGLBMesh: true };

    const watchCrown = new THREE.Mesh(assets.watchCrownGeo, assets.watchBezelMat);
    watchCrown.rotation.z = Math.PI / 2;
    watchCrown.position.set(-assets.w * 0.365, assets.h * 0.295, assets.halfBody + 0.003);
    watchCrown.userData = { isGLBMesh: true };

    // Tira cian emisiva del riel inferior en ambos flancos (idéntica a la del jugador)
    const railStripL = new THREE.Mesh(assets.railStripGeo, assets.cyanRailMat);
    railStripL.position.set(assets.w * 0.258, assets.h * 0.155, assets.halfBody + 0.002);
    railStripL.userData = { isGLBMesh: true };

    const railStripR = new THREE.Mesh(assets.railStripGeo, assets.cyanRailMat);
    railStripR.position.set(assets.w * 0.258, assets.h * 0.155, -(assets.halfBody + 0.002));
    railStripR.userData = { isGLBMesh: true };

    // Caras frontales divididas por profundidad real (boquilla adelante, guardamonte en medio, empuñadura atrás)
    if (assets.frontMat) {
      // 1) Boca del cañón + corredera delantera (por delante del núcleo interno, nada la tapa)
      const muzzleFront = new THREE.Mesh(assets.muzzleFrontGeo, assets.frontMat);
      muzzleFront.rotation.y = Math.PI / 2;
      muzzleFront.position.set(assets.w * 0.482, assets.h * 0.30, -0.003);
      muzzleFront.userData = { isGLBMesh: true };

      // 2) Frente del guardamonte en su posición real
      const guardFront = new THREE.Mesh(assets.guardFrontGeo, assets.frontMat);
      guardFront.rotation.y = Math.PI / 2;
      guardFront.position.set(assets.w * 0.088, 0.0, 0);
      guardFront.userData = { isGLBMesh: true };

      // 3) Frente de la empuñadura + base dorada alineado con la empuñadura real en la mano
      const gripFront = new THREE.Mesh(assets.gripFrontGeo, assets.frontMat);
      gripFront.rotation.y = Math.PI / 2;
      gripFront.rotation.z = -0.14;
      gripFront.position.set(-assets.w * 0.195, -assets.h * 0.29, 0);
      gripFront.userData = { isGLBMesh: true };

      holder.add(muzzleFront, guardFront, gripFront);
    }

    // Núcleo de corredera contenido estrictamente detrás de la boquilla (x = -0.375w .. +0.455w)
    const slideCore = new THREE.Mesh(assets.slideCoreGeo, assets.coreMat);
    slideCore.position.set(assets.w * 0.04, assets.h * 0.295, 0);
    slideCore.userData = { isGLBMesh: true };

    // Corona superior biselada + chaflanes laterales a 45° para eliminar el techo plano
    const slideCrown = new THREE.Mesh(assets.slideCrownGeo, assets.slideTopMat);
    slideCrown.position.set(assets.w * 0.04, assets.h * 0.420, 0);
    slideCrown.userData = { isGLBMesh: true };

    const bevelL = new THREE.Mesh(assets.slideBevelGeo, assets.coreMat);
    bevelL.position.set(assets.w * 0.04, assets.h * 0.410, assets.halfBody * 0.74);
    bevelL.rotation.x = 0.62;
    bevelL.userData = { isGLBMesh: true };

    const bevelR = new THREE.Mesh(assets.slideBevelGeo, assets.coreMat);
    bevelR.position.set(assets.w * 0.04, assets.h * 0.410, -assets.halfBody * 0.74);
    bevelR.rotation.x = -0.62;
    bevelR.userData = { isGLBMesh: true };

    // Ventana de eyección rebajada + recámara de bronce cepillado integrada en la parte superior
    const ejectionRecess = new THREE.Mesh(assets.ejectionRecessGeo, assets.darkDetailMat);
    ejectionRecess.position.set(assets.w * 0.025, assets.h * 0.438, 0);
    ejectionRecess.userData = { isGLBMesh: true };

    const chamberTop = new THREE.Mesh(assets.chamberTopGeo, assets.chamberMat);
    chamberTop.position.set(assets.w * 0.025, assets.h * 0.440, 0);
    chamberTop.userData = { isGLBMesh: true };

    // Ranuras tácticas mecanizadas sobre la corona superior (zona trasera y delantera)
    const ribXs = [-0.24, -0.20, -0.16, 0.26, 0.30, 0.34];
    for (let i = 0; i < ribXs.length; i++) {
      const rib = new THREE.Mesh(assets.topRibGeo, assets.darkDetailMat);
      rib.position.set(assets.w * ribXs[i], assets.h * 0.444, 0);
      rib.userData = { isGLBMesh: true };
      holder.add(rib);
    }

    // Mira trasera U-notch 3D con dos puntos luminosos cian de tritio
    const rearSightL = new THREE.Mesh(assets.rearSightEarGeo, assets.darkDetailMat);
    rearSightL.position.set(-assets.w * 0.33, assets.h * 0.468, assets.halfBody * 0.36);
    rearSightL.userData = { isGLBMesh: true };

    const rearSightR = new THREE.Mesh(assets.rearSightEarGeo, assets.darkDetailMat);
    rearSightR.position.set(-assets.w * 0.33, assets.h * 0.468, -assets.halfBody * 0.36);
    rearSightR.userData = { isGLBMesh: true };

    const rearDotL = new THREE.Mesh(assets.sightDotGeo, assets.tritiumCyanMat);
    rearDotL.position.set(-assets.w * 0.352, assets.h * 0.474, assets.halfBody * 0.36);
    rearDotL.userData = { isGLBMesh: true };

    const rearDotR = new THREE.Mesh(assets.sightDotGeo, assets.tritiumCyanMat);
    rearDotR.position.set(-assets.w * 0.352, assets.h * 0.474, -assets.halfBody * 0.36);
    rearDotR.userData = { isGLBMesh: true };

    // Guion delantero centrado con punto luminoso dorado-blanco
    const frontSight = new THREE.Mesh(assets.frontSightPostGeo, assets.darkDetailMat);
    frontSight.position.set(assets.w * 0.425, assets.h * 0.468, 0);
    frontSight.userData = { isGLBMesh: true };

    const frontDot = new THREE.Mesh(assets.sightDotGeo, assets.tritiumFrontMat);
    frontDot.position.set(assets.w * 0.405, assets.h * 0.475, 0);
    frontDot.userData = { isGLBMesh: true };

    // Núcleo de empuñadura contenido detrás del frente de la empuñadura (x = -0.32w)
    const gripCore = new THREE.Mesh(assets.gripCoreGeo, assets.gripCoreMat);
    gripCore.position.set(-assets.w * 0.315, -assets.h * 0.24, 0);
    gripCore.rotation.z = -0.19;
    gripCore.userData = { isGLBMesh: true };

    // Único gatillo 3D curvo centrado en z = 0 (imposible que se vea doble desde ningún ángulo)
    const triggerUpper = new THREE.Mesh(assets.triggerUpperGeo, assets.darkDetailMat);
    triggerUpper.position.set(-assets.w * 0.072, assets.h * 0.082, 0);
    triggerUpper.rotation.z = 0.16;
    triggerUpper.userData = { isGLBMesh: true };

    const triggerLower = new THREE.Mesh(assets.triggerLowerGeo, assets.darkDetailMat);
    triggerLower.position.set(-assets.w * 0.052, assets.h * 0.018, 0);
    triggerLower.rotation.z = 0.68;
    triggerLower.userData = { isGLBMesh: true };

    // Base sólida del guardamonte cerrando la unión entre ambas caras laterales
    const guardBottom = new THREE.Mesh(assets.guardBottomGeo, assets.gripCoreMat);
    guardBottom.position.set(-assets.w * 0.008, -assets.h * 0.053, 0);
    guardBottom.userData = { isGLBMesh: true };

    holder.add(
      leftFace, rightFace, watchBezel, watchCrown, railStripL, railStripR,
      slideCore, slideCrown, bevelL, bevelR,
      ejectionRecess, chamberTop, rearSightL, rearSightR, rearDotL, rearDotR,
      frontSight, frontDot, gripCore, triggerUpper, triggerLower, guardBottom
    );
    targetGroup.userData.muzzleForwardSign = 1;
    targetGroup.add(holder);
    return true;
  }

  // ========================================================
  // ESCOPETA DE COMBATE 2D RÍGIDA DE 6 CARAS (LATERALES + ARRIBA + ABAJO + FRENTE + GATILLO ÚNICO 3D)
  // ========================================================
  let _rigidShotgun2DAssets = null;
  function getRigidShotgun2DAssets() {
    if (_rigidShotgun2DAssets) return _rigidShotgun2DAssets;
    const entry = getWorld2DWeaponTexture('shotgun');
    if (!entry) return null;
    const rightEntry = getWorld2DWeaponTexture('shotgun_right') || entry;
    const frontEntry = getWorld2DWeaponTexture('shotgun_front');
    const topEntry = getWorld2DWeaponTexture('shotgun_top');
    const bottomEntry = getWorld2DWeaponTexture('shotgun_bottom');

    function makeUVBandPlane(pw, ph, uMin, uMax, vMin, vMax) {
      const g = new THREE.PlaneGeometry(pw, ph);
      const uv = g.attributes.uv;
      uv.setXY(0, uMin, vMax);
      uv.setXY(1, uMax, vMax);
      uv.setXY(2, uMin, vMin);
      uv.setXY(3, uMax, vMin);
      uv.needsUpdate = true;
      g.userData = { isSharedGLBAsset: true };
      return g;
    }

    const w = 0.86;
    const h = w / entry.spec.aspect; // 860x208 -> ~0.208 m
    const halfBody = 0.029;
    const bodyW = halfBody * 2.02;
    const pumpW = halfBody * 2.18;

    const faceGeo = new THREE.PlaneGeometry(w, h);

    // 3 franjas reales de la vista SUPERIOR (culata, cajón/riel, guardamanos ventilado de titanio)
    const topStockGeo = makeUVBandPlane(w * 0.19, bodyW * 0.92, 0.00, 0.19, 0.08, 0.92);
    const topReceiverGeo = makeUVBandPlane(w * 0.315, bodyW, 0.19, 0.505, 0.04, 0.96);
    const topBarrelGeo = makeUVBandPlane(w * 0.495, bodyW * 1.02, 0.505, 1.00, 0.04, 0.96);

    // 3 franjas reales de la vista INFERIOR (compuerta de carga en bronce, tubo cargador, bombeo acanalado)
    const botReceiverGeo = makeUVBandPlane(w * 0.155, bodyW * 0.96, 0.355, 0.510, 0.06, 0.94);
    const botTubeGeo = makeUVBandPlane(w * 0.095, bodyW * 0.78, 0.510, 0.605, 0.14, 0.86);
    const botPumpGeo = makeUVBandPlane(w * 0.390, pumpW, 0.605, 0.995, 0.02, 0.98);

    // 3 bandas de la vista FRONTAL colocadas a su profundidad real (boca+tubo, frente del bombeo, empuñadura)
    const frontFullW = h * (150 / 360);
    const muzzleFrontGeo = makeUVBandPlane(frontFullW * 0.92, h * 0.54, 0.04, 0.96, 0.44, 1.00);
    const pumpFrontGeo = makeUVBandPlane(pumpW * 1.08, h * 0.30, 0.02, 0.98, 0.24, 0.54);
    const gripFrontGeo = makeUVBandPlane(halfBody * 1.72, h * 0.38, 0.24, 0.76, 0.00, 0.30);

    // Núcleos sólidos internos estrictamente contenidos dentro de la silueta (sin huecos desde ningún ángulo)
    const stockCoreGeo = new THREE.BoxGeometry(w * 0.175, h * 0.23, halfBody * 1.78);
    const buttPadGeo = new THREE.BoxGeometry(w * 0.038, h * 0.49, halfBody * 1.82);
    const receiverCoreGeo = new THREE.BoxGeometry(w * 0.305, h * 0.32, halfBody * 1.90);
    const barrelCoreGeo = new THREE.BoxGeometry(w * 0.470, h * 0.16, halfBody * 1.56);
    const pumpCoreGeo = new THREE.BoxGeometry(w * 0.215, h * 0.21, halfBody * 1.96);
    const gripCoreGeo = new THREE.BoxGeometry(w * 0.078, h * 0.44, halfBody * 1.54);

    // Único gatillo 3D curvo centrado en z = 0 (hueco del guardamonte 100% vacío en ambos sprites laterales -> 0 doble gatillo)
    const triggerUpperGeo = new THREE.BoxGeometry(w * 0.012, h * 0.068, halfBody * 0.42);
    const triggerLowerGeo = new THREE.BoxGeometry(w * 0.010, h * 0.064, halfBody * 0.40);
    const guardBottomGeo = new THREE.BoxGeometry(w * 0.095, h * 0.024, halfBody * 1.66);

    // Bisel 3D del reloj cronal únicamente en el flanco izquierdo + tiras emisivas cian del guardamanos
    const watchBezelGeo = new THREE.TorusGeometry(h * 0.128, h * 0.018, 8, 22);
    const watchCrownGeo = new THREE.CylinderGeometry(h * 0.016, h * 0.016, h * 0.028, 8);
    const railStripGeo = new THREE.BoxGeometry(w * 0.155, h * 0.022, 0.004);
    const rearSightEarGeo = new THREE.BoxGeometry(w * 0.038, h * 0.072, halfBody * 0.32);
    const frontSightPostGeo = new THREE.BoxGeometry(w * 0.028, h * 0.072, halfBody * 0.24);
    const sightDotGeo = new THREE.BoxGeometry(w * 0.010, h * 0.020, halfBody * 0.16);

    const makeFaceMat = (texEntry) => new THREE.MeshStandardMaterial({
      map: texEntry.tex,
      color: 0xc2cbd6,
      roughness: 0.54,
      metalness: 0.32,
      transparent: false,
      alphaTest: 0.32,
      side: THREE.DoubleSide
    });

    const leftFaceMat = makeFaceMat(entry);
    const rightFaceMat = makeFaceMat(rightEntry);
    const frontMat = frontEntry ? makeFaceMat(frontEntry) : null;
    const topMat = topEntry ? makeFaceMat(topEntry) : null;
    const bottomMat = bottomEntry ? makeFaceMat(bottomEntry) : null;

    const coreMat = new THREE.MeshStandardMaterial({ color: 0x222731, roughness: 0.56, metalness: 0.42 });
    const gripCoreMat = new THREE.MeshStandardMaterial({ color: 0x181b22, roughness: 0.80, metalness: 0.14 });
    const darkDetailMat = new THREE.MeshStandardMaterial({ color: 0x11141a, roughness: 0.66, metalness: 0.34 });
    const watchBezelMat = new THREE.MeshStandardMaterial({ color: 0x9f7e4d, roughness: 0.38, metalness: 0.72 });
    const tritiumCyanMat = new THREE.MeshBasicMaterial({ color: 0x2fe0d0 });
    const cyanRailMat = new THREE.MeshBasicMaterial({ color: 0x38e8ff });

    const allAssets = [
      faceGeo, topStockGeo, topReceiverGeo, topBarrelGeo,
      botReceiverGeo, botTubeGeo, botPumpGeo,
      muzzleFrontGeo, pumpFrontGeo, gripFrontGeo,
      stockCoreGeo, buttPadGeo, receiverCoreGeo, barrelCoreGeo, pumpCoreGeo, gripCoreGeo,
      triggerUpperGeo, triggerLowerGeo, guardBottomGeo,
      watchBezelGeo, watchCrownGeo, railStripGeo,
      rearSightEarGeo, frontSightPostGeo, sightDotGeo,
      leftFaceMat, rightFaceMat, coreMat, gripCoreMat, darkDetailMat,
      watchBezelMat, tritiumCyanMat, cyanRailMat
    ];
    if (frontMat) allAssets.push(frontMat);
    if (topMat) allAssets.push(topMat);
    if (bottomMat) allAssets.push(bottomMat);
    allAssets.forEach((a) => { a.userData = { isSharedGLBAsset: true }; });

    _rigidShotgun2DAssets = {
      faceGeo, topStockGeo, topReceiverGeo, topBarrelGeo,
      botReceiverGeo, botTubeGeo, botPumpGeo,
      muzzleFrontGeo, pumpFrontGeo, gripFrontGeo,
      stockCoreGeo, buttPadGeo, receiverCoreGeo, barrelCoreGeo, pumpCoreGeo, gripCoreGeo,
      triggerUpperGeo, triggerLowerGeo, guardBottomGeo,
      watchBezelGeo, watchCrownGeo, railStripGeo,
      rearSightEarGeo, frontSightPostGeo, sightDotGeo,
      leftFaceMat, rightFaceMat, frontMat, topMat, bottomMat,
      coreMat, gripCoreMat, darkDetailMat, watchBezelMat, tritiumCyanMat, cyanRailMat,
      w, h, halfBody
    };
    return _rigidShotgun2DAssets;
  }

  function buildShotgun2DWorldMesh(targetGroup) {
    const assets = getRigidShotgun2DAssets();
    if (!assets) return false;

    const holder = new THREE.Group();
    holder.name = 'shotgun_2d_rigid_holder';
    // Alinear el cañón (+X en sprite) con +Z (dirección natural de disparo del enemigo)
    holder.rotation.y = -Math.PI / 2;
    // Centrar la empuñadura (x ≈ -0.245) en la mano derecha del soldado proyectando el cañón hacia adelante
    holder.position.set(0, 0.01, 0.24);

    const tag = (mesh) => { mesh.userData = { isGLBMesh: true }; return mesh; };

    // 1. Flancos laterales: izquierdo CON reloj cronal, derecho LIMPIO con cerrojo de bronce
    const leftFace = tag(new THREE.Mesh(assets.faceGeo, assets.leftFaceMat));
    leftFace.position.z = assets.halfBody;

    const rightFace = tag(new THREE.Mesh(assets.faceGeo, assets.rightFaceMat));
    rightFace.position.z = -assets.halfBody;
    holder.add(leftFace, rightFace);

    // 2. Cara SUPERIOR real escalonada en 3 tramos (culata, riel Picatinny, guardamanos ventilado)
    if (assets.topMat) {
      const topStock = tag(new THREE.Mesh(assets.topStockGeo, assets.topMat));
      topStock.rotation.x = -Math.PI / 2;
      topStock.position.set(-assets.w * 0.405, assets.h * 0.236, 0);

      const topReceiver = tag(new THREE.Mesh(assets.topReceiverGeo, assets.topMat));
      topReceiver.rotation.x = -Math.PI / 2;
      topReceiver.position.set(-assets.w * 0.1525, assets.h * 0.415, 0);

      const topBarrel = tag(new THREE.Mesh(assets.topBarrelGeo, assets.topMat));
      topBarrel.rotation.x = -Math.PI / 2;
      topBarrel.position.set(assets.w * 0.2525, assets.h * 0.386, 0);

      holder.add(topStock, topReceiver, topBarrel);
    }

    // 3. Cara INFERIOR real escalonada en 3 tramos (compuerta de carga bronce, tubo cargador, bombeo acanalado)
    if (assets.bottomMat) {
      const botReceiver = tag(new THREE.Mesh(assets.botReceiverGeo, assets.bottomMat));
      botReceiver.rotation.x = Math.PI / 2;
      botReceiver.position.set(-assets.w * 0.0675, assets.h * 0.032, 0);

      const botTube = tag(new THREE.Mesh(assets.botTubeGeo, assets.bottomMat));
      botTube.rotation.x = Math.PI / 2;
      botTube.position.set(assets.w * 0.0575, assets.h * 0.048, 0);

      const botPump = tag(new THREE.Mesh(assets.botPumpGeo, assets.bottomMat));
      botPump.rotation.x = Math.PI / 2;
      botPump.position.set(assets.w * 0.300, -assets.h * 0.015, 0);

      holder.add(botReceiver, botTube, botPump);
    }

    // 4. Caras FRONTALES reales por profundidad (boca del cañón, frente del bombeo, frente de la empuñadura)
    if (assets.frontMat) {
      const muzzleFront = tag(new THREE.Mesh(assets.muzzleFrontGeo, assets.frontMat));
      muzzleFront.rotation.y = Math.PI / 2;
      muzzleFront.position.set(assets.w * 0.494, assets.h * 0.208, 0);

      const pumpFront = tag(new THREE.Mesh(assets.pumpFrontGeo, assets.frontMat));
      pumpFront.rotation.y = Math.PI / 2;
      pumpFront.position.set(assets.w * 0.314, assets.h * 0.105, 0);

      const gripFront = tag(new THREE.Mesh(assets.gripFrontGeo, assets.frontMat));
      gripFront.rotation.y = Math.PI / 2;
      gripFront.rotation.z = -0.22;
      gripFront.position.set(-assets.w * 0.246, -assets.h * 0.26, 0);

      holder.add(muzzleFront, pumpFront, gripFront);
    }

    // 5. Núcleos sólidos internos contenidos detrás de las caras texturizadas
    const stockCore = tag(new THREE.Mesh(assets.stockCoreGeo, assets.gripCoreMat));
    stockCore.position.set(-assets.w * 0.398, assets.h * 0.115, 0);

    const buttPad = tag(new THREE.Mesh(assets.buttPadGeo, assets.gripCoreMat));
    buttPad.position.set(-assets.w * 0.474, -assets.h * 0.02, 0);

    const receiverCore = tag(new THREE.Mesh(assets.receiverCoreGeo, assets.coreMat));
    receiverCore.position.set(-assets.w * 0.148, assets.h * 0.235, 0);

    const barrelCore = tag(new THREE.Mesh(assets.barrelCoreGeo, assets.coreMat));
    barrelCore.position.set(assets.w * 0.245, assets.h * 0.265, 0);

    const pumpCore = tag(new THREE.Mesh(assets.pumpCoreGeo, assets.gripCoreMat));
    pumpCore.position.set(assets.w * 0.212, assets.h * 0.105, 0);

    const gripCore = tag(new THREE.Mesh(assets.gripCoreGeo, assets.gripCoreMat));
    gripCore.position.set(-assets.w * 0.285, -assets.h * 0.26, 0);
    gripCore.rotation.z = -0.24;

    // 6. Único gatillo 3D curvo centrado en z = 0 + puente inferior del guardamonte (CERO doble gatillo)
    const triggerUpper = tag(new THREE.Mesh(assets.triggerUpperGeo, assets.darkDetailMat));
    triggerUpper.position.set(-assets.w * 0.194, -assets.h * 0.018, 0);
    triggerUpper.rotation.z = 0.16;

    const triggerLower = tag(new THREE.Mesh(assets.triggerLowerGeo, assets.darkDetailMat));
    triggerLower.position.set(-assets.w * 0.183, -assets.h * 0.072, 0);
    triggerLower.rotation.z = 0.65;

    const guardBottom = tag(new THREE.Mesh(assets.guardBottomGeo, assets.gripCoreMat));
    guardBottom.position.set(-assets.w * 0.190, -assets.h * 0.144, 0);

    // 7. Reloj cronal 3D únicamente en el flanco izquierdo + tiras cian emisivas + miras de tritio 3D
    const watchBezel = tag(new THREE.Mesh(assets.watchBezelGeo, assets.watchBezelMat));
    watchBezel.position.set(-assets.w * 0.165, assets.h * 0.215, assets.halfBody + 0.002);

    const watchCrown = tag(new THREE.Mesh(assets.watchCrownGeo, assets.watchBezelMat));
    watchCrown.rotation.z = Math.PI / 2;
    watchCrown.position.set(-assets.w * 0.128, assets.h * 0.215, assets.halfBody + 0.003);

    const railStripL = tag(new THREE.Mesh(assets.railStripGeo, assets.cyanRailMat));
    railStripL.position.set(assets.w * 0.212, assets.h * 0.157, assets.halfBody + 0.0025);

    const railStripR = tag(new THREE.Mesh(assets.railStripGeo, assets.cyanRailMat));
    railStripR.position.set(assets.w * 0.212, assets.h * 0.157, -(assets.halfBody + 0.0025));

    const rearSightL = tag(new THREE.Mesh(assets.rearSightEarGeo, assets.darkDetailMat));
    rearSightL.position.set(-assets.w * 0.188, assets.h * 0.452, assets.halfBody * 0.36);

    const rearSightR = tag(new THREE.Mesh(assets.rearSightEarGeo, assets.darkDetailMat));
    rearSightR.position.set(-assets.w * 0.188, assets.h * 0.452, -assets.halfBody * 0.36);

    const rearDotL = tag(new THREE.Mesh(assets.sightDotGeo, assets.tritiumCyanMat));
    rearDotL.position.set(-assets.w * 0.204, assets.h * 0.458, assets.halfBody * 0.36);

    const rearDotR = tag(new THREE.Mesh(assets.sightDotGeo, assets.tritiumCyanMat));
    rearDotR.position.set(-assets.w * 0.204, assets.h * 0.458, -assets.halfBody * 0.36);

    const frontSight = tag(new THREE.Mesh(assets.frontSightPostGeo, assets.darkDetailMat));
    frontSight.position.set(assets.w * 0.432, assets.h * 0.422, 0);

    const frontDot = tag(new THREE.Mesh(assets.sightDotGeo, assets.tritiumCyanMat));
    frontDot.position.set(assets.w * 0.418, assets.h * 0.430, 0);

    holder.add(
      stockCore, buttPad, receiverCore, barrelCore, pumpCore, gripCore,
      triggerUpper, triggerLower, guardBottom,
      watchBezel, watchCrown, railStripL, railStripR,
      rearSightL, rearSightR, rearDotL, rearDotR, frontSight, frontDot
    );
    targetGroup.userData.muzzleForwardSign = 1;
    targetGroup.add(holder);
    return true;
  }

  // ========================================================
  // SUBFUSIL VECTOR 2D RÍGIDO DE 6 CARAS (LATERALES + ARRIBA + ABAJO + FRENTE + GATILLO ÚNICO 3D)
  // ========================================================
  let _rigidSmg2DAssets = null;
  function getRigidSmg2DAssets() {
    if (_rigidSmg2DAssets) return _rigidSmg2DAssets;
    const entry = getWorld2DWeaponTexture('smg');
    if (!entry) return null;
    const rightEntry = getWorld2DWeaponTexture('smg_right') || entry;
    const frontEntry = getWorld2DWeaponTexture('smg_front');
    const topEntry = getWorld2DWeaponTexture('smg_top');
    const bottomEntry = getWorld2DWeaponTexture('smg_bottom');

    function makeUVBandPlane(pw, ph, uMin, uMax, vMin, vMax) {
      const g = new THREE.PlaneGeometry(pw, ph);
      const uv = g.attributes.uv;
      uv.setXY(0, uMin, vMax);
      uv.setXY(1, uMax, vMax);
      uv.setXY(2, uMin, vMin);
      uv.setXY(3, uMax, vMin);
      uv.needsUpdate = true;
      g.userData = { isSharedGLBAsset: true };
      return g;
    }

    const w = 0.68;
    const h = w / entry.spec.aspect; // 860x430 -> 0.34 m
    const halfBody = 0.027;
    const bodyW = halfBody * 2.04;

    const faceGeo = new THREE.PlaneGeometry(w, h);

    // 3 franjas reales de la vista SUPERIOR (culata plegable, cajón+riel Picatinny+reloj, freno de boca)
    const topStockGeo = makeUVBandPlane(w * 0.30, bodyW * 0.88, 0.00, 0.30, 0.14, 0.86);
    const topReceiverGeo = makeUVBandPlane(w * 0.585, bodyW * 1.18, 0.30, 0.885, 0.02, 0.98);
    const topBrakeGeo = makeUVBandPlane(w * 0.115, bodyW * 0.72, 0.885, 1.00, 0.24, 0.76);

    // 4 franjas reales de la vista INFERIOR (barra culata, carcasa Vector, riel frontal, freno de boca)
    const botStockGeo = makeUVBandPlane(w * 0.26, bodyW * 0.80, 0.04, 0.30, 0.18, 0.82);
    const botShroudGeo = makeUVBandPlane(w * 0.19, bodyW * 1.06, 0.48, 0.67, 0.06, 0.94);
    const botForeRailGeo = makeUVBandPlane(w * 0.165, bodyW * 0.96, 0.72, 0.885, 0.10, 0.90);
    const botBrakeGeo = makeUVBandPlane(w * 0.115, bodyW * 0.72, 0.885, 1.00, 0.24, 0.76);

    // Bandas reales de la vista FRONTAL (freno de boca, nariz superior, carcasa Vector cobriza, cargador inclinado)
    const frontFullW = h * (92 / 480);
    const brakeFrontGeo = makeUVBandPlane(frontFullW * 0.62, h * 0.16, 0.20, 0.80, 0.56, 0.76);
    const noseFrontGeo = makeUVBandPlane(frontFullW * 1.02, h * 0.34, 0.00, 1.00, 0.54, 1.00);
    const shroudFrontGeo = makeUVBandPlane(frontFullW * 0.86, h * 0.33, 0.08, 0.92, 0.30, 0.60);
    const magFrontGeo = makeUVBandPlane(frontFullW * 0.62, h * 0.34, 0.22, 0.78, 0.00, 0.32);

    // Núcleos sólidos internos estrictamente contenidos dentro de la silueta
    const stockBarGeo = new THREE.BoxGeometry(w * 0.26, h * 0.11, halfBody * 1.56);
    const receiverCoreGeo = new THREE.BoxGeometry(w * 0.54, h * 0.21, halfBody * 1.88);
    const shroudCoreGeo = new THREE.BoxGeometry(w * 0.19, h * 0.31, halfBody * 1.84);
    const gripCoreGeo = new THREE.BoxGeometry(w * 0.072, h * 0.26, halfBody * 1.50);
    const magCoreGeo = new THREE.BoxGeometry(w * 0.065, h * 0.31, halfBody * 1.32);
    const brakeCoreGeo = new THREE.BoxGeometry(w * 0.095, h * 0.075, halfBody * 1.10);

    // Único gatillo 3D curvo centrado en z = 0 dentro del guardamonte vacío (0 doble gatillo)
    const triggerUpperGeo = new THREE.BoxGeometry(w * 0.013, h * 0.056, halfBody * 0.42);
    const triggerLowerGeo = new THREE.BoxGeometry(w * 0.011, h * 0.054, halfBody * 0.40);
    const guardBottomGeo = new THREE.BoxGeometry(w * 0.092, h * 0.020, halfBody * 1.62);

    // Bisel 3D del reloj cronal únicamente en el flanco izquierdo + miras de tritio cian
    const watchBezelGeo = new THREE.TorusGeometry(h * 0.092, h * 0.015, 8, 22);
    const watchCrownGeo = new THREE.CylinderGeometry(h * 0.014, h * 0.014, h * 0.024, 8);
    const sightDotGeo = new THREE.BoxGeometry(w * 0.010, h * 0.018, halfBody * 0.18);

    const makeFaceMat = (texEntry) => new THREE.MeshStandardMaterial({
      map: texEntry.tex,
      color: 0xc4cdd8,
      roughness: 0.50,
      metalness: 0.34,
      transparent: false,
      alphaTest: 0.32,
      side: THREE.DoubleSide
    });

    const leftFaceMat = makeFaceMat(entry);
    const rightFaceMat = makeFaceMat(rightEntry);
    const frontMat = frontEntry ? makeFaceMat(frontEntry) : null;
    const topMat = topEntry ? makeFaceMat(topEntry) : null;
    const bottomMat = bottomEntry ? makeFaceMat(bottomEntry) : null;

    const coreMat = new THREE.MeshStandardMaterial({ color: 0x222938, roughness: 0.52, metalness: 0.44 });
    const gripCoreMat = new THREE.MeshStandardMaterial({ color: 0x171b24, roughness: 0.78, metalness: 0.16 });
    const darkDetailMat = new THREE.MeshStandardMaterial({ color: 0x11151d, roughness: 0.64, metalness: 0.34 });
    const watchBezelMat = new THREE.MeshStandardMaterial({ color: 0xb08448, roughness: 0.36, metalness: 0.74 });
    const tritiumCyanMat = new THREE.MeshBasicMaterial({ color: 0x38e8ff });

    const allAssets = [
      faceGeo, topStockGeo, topReceiverGeo, topBrakeGeo,
      botStockGeo, botShroudGeo, botForeRailGeo, botBrakeGeo,
      brakeFrontGeo, noseFrontGeo, shroudFrontGeo, magFrontGeo,
      stockBarGeo, receiverCoreGeo, shroudCoreGeo, gripCoreGeo, magCoreGeo, brakeCoreGeo,
      triggerUpperGeo, triggerLowerGeo, guardBottomGeo,
      watchBezelGeo, watchCrownGeo, sightDotGeo,
      leftFaceMat, rightFaceMat, coreMat, gripCoreMat, darkDetailMat, watchBezelMat, tritiumCyanMat
    ];
    if (frontMat) allAssets.push(frontMat);
    if (topMat) allAssets.push(topMat);
    if (bottomMat) allAssets.push(bottomMat);
    allAssets.forEach((a) => { a.userData = { isSharedGLBAsset: true }; });

    _rigidSmg2DAssets = {
      faceGeo, topStockGeo, topReceiverGeo, topBrakeGeo,
      botStockGeo, botShroudGeo, botForeRailGeo, botBrakeGeo,
      brakeFrontGeo, noseFrontGeo, shroudFrontGeo, magFrontGeo,
      stockBarGeo, receiverCoreGeo, shroudCoreGeo, gripCoreGeo, magCoreGeo, brakeCoreGeo,
      triggerUpperGeo, triggerLowerGeo, guardBottomGeo,
      watchBezelGeo, watchCrownGeo, sightDotGeo,
      leftFaceMat, rightFaceMat, frontMat, topMat, bottomMat,
      coreMat, gripCoreMat, darkDetailMat, watchBezelMat, tritiumCyanMat,
      w, h, halfBody
    };
    return _rigidSmg2DAssets;
  }

  function buildSmg2DWorldMesh(targetGroup) {
    const assets = getRigidSmg2DAssets();
    if (!assets) return false;

    const holder = new THREE.Group();
    holder.name = 'smg_2d_rigid_holder';
    // Alinear el cañón (+X en sprite) con +Z (dirección natural de disparo)
    holder.rotation.y = -Math.PI / 2;
    // Centrar la empuñadura (x ≈ -0.078) en la mano del soldado
    holder.position.set(0, -0.02, 0.09);

    const tag = (mesh) => { mesh.userData = { isGLBMesh: true }; return mesh; };

    // 1. Flancos laterales: izquierdo CON reloj cronal, derecho LIMPIO con selector bronce
    const leftFace = tag(new THREE.Mesh(assets.faceGeo, assets.leftFaceMat));
    leftFace.position.z = assets.halfBody;
    const rightFace = tag(new THREE.Mesh(assets.faceGeo, assets.rightFaceMat));
    rightFace.position.z = -assets.halfBody;
    holder.add(leftFace, rightFace);

    // 2. Cara SUPERIOR real escalonada en 3 tramos (culata, riel Picatinny completo, freno de boca)
    if (assets.topMat) {
      const topStock = tag(new THREE.Mesh(assets.topStockGeo, assets.topMat));
      topStock.rotation.x = -Math.PI / 2;
      topStock.position.set(-assets.w * 0.35, assets.h * 0.365, 0);

      const topReceiver = tag(new THREE.Mesh(assets.topReceiverGeo, assets.topMat));
      topReceiver.rotation.x = -Math.PI / 2;
      topReceiver.position.set(assets.w * 0.0925, assets.h * 0.432, 0);

      const topBrake = tag(new THREE.Mesh(assets.topBrakeGeo, assets.topMat));
      topBrake.rotation.x = -Math.PI / 2;
      topBrake.position.set(assets.w * 0.4425, assets.h * 0.288, 0);

      holder.add(topStock, topReceiver, topBrake);
    }

    // 3. Cara INFERIOR real escalonada (barra culata, base Vector, riel frontal, freno de boca)
    if (assets.bottomMat) {
      const botStock = tag(new THREE.Mesh(assets.botStockGeo, assets.bottomMat));
      botStock.rotation.x = Math.PI / 2;
      botStock.position.set(-assets.w * 0.33, assets.h * 0.225, 0);

      const botShroud = tag(new THREE.Mesh(assets.botShroudGeo, assets.bottomMat));
      botShroud.rotation.x = Math.PI / 2;
      botShroud.position.set(assets.w * 0.075, -assets.h * 0.165, 0);

      const botForeRail = tag(new THREE.Mesh(assets.botForeRailGeo, assets.bottomMat));
      botForeRail.rotation.x = Math.PI / 2;
      botForeRail.position.set(assets.w * 0.3025, assets.h * 0.140, 0);

      const botBrake = tag(new THREE.Mesh(assets.botBrakeGeo, assets.bottomMat));
      botBrake.rotation.x = Math.PI / 2;
      botBrake.position.set(assets.w * 0.4425, assets.h * 0.193, 0);

      holder.add(botStock, botShroud, botForeRail, botBrake);
    }

    // 4. Caras FRONTALES reales por profundidad (freno de boca, nariz superior, carcasa Vector y cargador)
    if (assets.frontMat) {
      const brakeFront = tag(new THREE.Mesh(assets.brakeFrontGeo, assets.frontMat));
      brakeFront.rotation.y = Math.PI / 2;
      brakeFront.position.set(assets.w * 0.494, assets.h * 0.242, 0);

      const noseFront = tag(new THREE.Mesh(assets.noseFrontGeo, assets.frontMat));
      noseFront.rotation.y = Math.PI / 2;
      noseFront.position.set(assets.w * 0.380, assets.h * 0.270, 0);

      const shroudFront = tag(new THREE.Mesh(assets.shroudFrontGeo, assets.frontMat));
      shroudFront.rotation.y = Math.PI / 2;
      shroudFront.rotation.z = -0.34;
      shroudFront.position.set(assets.w * 0.190, -assets.h * 0.015, 0);

      const magFront = tag(new THREE.Mesh(assets.magFrontGeo, assets.frontMat));
      magFront.rotation.y = Math.PI / 2;
      magFront.rotation.z = -0.32;
      magFront.position.set(assets.w * 0.118, -assets.h * 0.315, 0);

      holder.add(brakeFront, noseFront, shroudFront, magFront);
    }

    // 5. Núcleos sólidos internos contenidos detrás de las caras texturizadas
    const stockBar = tag(new THREE.Mesh(assets.stockBarGeo, assets.coreMat));
    stockBar.position.set(-assets.w * 0.34, assets.h * 0.30, 0);

    const receiverCore = tag(new THREE.Mesh(assets.receiverCoreGeo, assets.coreMat));
    receiverCore.position.set(assets.w * 0.09, assets.h * 0.31, 0);

    const shroudCore = tag(new THREE.Mesh(assets.shroudCoreGeo, assets.coreMat));
    shroudCore.position.set(assets.w * 0.11, assets.h * 0.00, 0);
    shroudCore.rotation.z = -0.30;

    const gripCore = tag(new THREE.Mesh(assets.gripCoreGeo, assets.gripCoreMat));
    gripCore.position.set(-assets.w * 0.125, assets.h * 0.03, 0);
    gripCore.rotation.z = -0.30;

    const magCore = tag(new THREE.Mesh(assets.magCoreGeo, assets.gripCoreMat));
    magCore.position.set(assets.w * 0.090, -assets.h * 0.31, 0);
    magCore.rotation.z = -0.32;

    const brakeCore = tag(new THREE.Mesh(assets.brakeCoreGeo, assets.darkDetailMat));
    brakeCore.position.set(assets.w * 0.440, assets.h * 0.242, 0);

    // 6. Único gatillo 3D curvo centrado en z = 0 + base inferior del guardamonte (CERO doble gatillo)
    const triggerUpper = tag(new THREE.Mesh(assets.triggerUpperGeo, assets.darkDetailMat));
    triggerUpper.position.set(-assets.w * 0.056, assets.h * 0.155, 0);
    triggerUpper.rotation.z = 0.18;

    const triggerLower = tag(new THREE.Mesh(assets.triggerLowerGeo, assets.darkDetailMat));
    triggerLower.position.set(-assets.w * 0.044, assets.h * 0.106, 0);
    triggerLower.rotation.z = 0.66;

    const guardBottom = tag(new THREE.Mesh(assets.guardBottomGeo, assets.coreMat));
    guardBottom.position.set(-assets.w * 0.032, assets.h * 0.064, 0);

    // 7. Bisel 3D del reloj cronal únicamente en el flanco izquierdo + puntos de mira de tritio cian
    const watchBezel = tag(new THREE.Mesh(assets.watchBezelGeo, assets.watchBezelMat));
    watchBezel.position.set(-assets.w * 0.065, assets.h * 0.290, assets.halfBody + 0.002);

    const watchCrown = tag(new THREE.Mesh(assets.watchCrownGeo, assets.watchBezelMat));
    watchCrown.rotation.z = Math.PI / 2;
    watchCrown.position.set(-assets.w * 0.015, assets.h * 0.290, assets.halfBody + 0.003);

    const rearDotL = tag(new THREE.Mesh(assets.sightDotGeo, assets.tritiumCyanMat));
    rearDotL.position.set(-assets.w * 0.095, assets.h * 0.472, assets.halfBody * 0.32);

    const rearDotR = tag(new THREE.Mesh(assets.sightDotGeo, assets.tritiumCyanMat));
    rearDotR.position.set(-assets.w * 0.095, assets.h * 0.472, -assets.halfBody * 0.32);

    const frontDot = tag(new THREE.Mesh(assets.sightDotGeo, assets.tritiumCyanMat));
    frontDot.position.set(assets.w * 0.335, assets.h * 0.472, 0);

    holder.add(
      stockBar, receiverCore, shroudCore, gripCore, magCore, brakeCore,
      triggerUpper, triggerLower, guardBottom,
      watchBezel, watchCrown, rearDotL, rearDotR, frontDot
    );
    targetGroup.userData.muzzleForwardSign = 1;
    targetGroup.add(holder);
    return true;
  }

  function instantiateCachedGLBWeapon(weaponType, targetGroup, skinId) {
    const entry = weaponGLBCache.get(weaponType);
    if (!entry) return false;

    const cfg = entry.cfg;
    const holder = new THREE.Group();
    holder.name = `${weaponType}_glb_holder`;
    holder.rotation.set(cfg.rotX || 0, cfg.rotY || 0, cfg.rotZ || 0);
    // Escala UNIFORME (mismo factor en X, Y y Z) para no deformar el modelo
    holder.scale.set(entry.uniformScale, entry.uniformScale, entry.uniformScale);
    holder.position.set(cfg.offsetX || 0, cfg.offsetY || 0, cfg.offsetZ || 0);

    const isCustomSkin = (skinId && skinId !== 'skin_default');

    for (let i = 0; i < entry.parts.length; i++) {
      const part = entry.parts[i];
      const sharedMat = forceMobileMode ? part.mobileMat : part.baseMat;
      let matToUse = sharedMat;

      // Reutilizar material con tinte de skin desde caché para evitar clonar en cada instancia
      if (isCustomSkin && sharedMat) {
        const skinKey = `${weaponType}_${i}_${skinId}_${forceMobileMode ? 1 : 0}`;
        if (weaponGLBSkinMatCache.has(skinKey)) {
          matToUse = weaponGLBSkinMatCache.get(skinKey);
        } else {
          matToUse = sharedMat.clone();
          matToUse.userData = { isSharedGLBAsset: true };
          applySkinTintToClonedMaterial(matToUse, skinId);
          weaponGLBSkinMatCache.set(skinKey, matToUse);
        }
      }

      const mesh = new THREE.Mesh(part.geometry, matToUse);
      mesh.name = part.name;
      mesh.applyMatrix4(part.localMatrix);
      // No proyectar sombras desde mallas de armas de alta densidad hacia el shadowMap global (ahorra ~50% de triángulos por frame)
      mesh.castShadow = false;
      mesh.receiveShadow = false;
      mesh.userData.isGLBMesh = true;
      holder.add(mesh);
    }

    targetGroup.add(holder);
    return true;
  }

  // Iniciar precarga de modelos .glb y texturas 2D del mundo inmediatamente al arrancar el script
  preloadWeaponGLBModels();
  getWorld2DWeaponTexture('pistol');
  getWorld2DWeaponTexture('pistol_right');
  getWorld2DWeaponTexture('pistol_front');
  getWorld2DWeaponTexture('shotgun');
  getWorld2DWeaponTexture('shotgun_right');
  getWorld2DWeaponTexture('shotgun_front');
  getWorld2DWeaponTexture('shotgun_top');
  getWorld2DWeaponTexture('shotgun_bottom');
  getWorld2DWeaponTexture('smg');
  getWorld2DWeaponTexture('smg_right');
  getWorld2DWeaponTexture('smg_front');
  getWorld2DWeaponTexture('smg_top');
  getWorld2DWeaponTexture('smg_bottom');

  // ========================================================
  // 4.5 CONSTRUCTOR DE ARMAS 3D (ESTILOS Y SILUETAS TOTALMENTE ÚNICAS)
  // ========================================================
  function createWeaponMesh3D(weaponType, isViewModel = false, themeKey = 'cyan') {
    const group = new THREE.Group();
    const pal = THEME_PALETTES[themeKey] || THEME_PALETTES.cyan;

    const isGold = (activeSkin === 'skin_gold');
    const isVortex = (activeSkin === 'skin_vortex');
    const isMatrix = (activeSkin === 'skin_matrix');
    const isInferno = (activeSkin === 'skin_inferno');

    // Neón hiper-luminoso según la skin activa o el tema (cacheado vía createStylizedPBR)
    const neonHex = isGold ? 0xffea00 : (isVortex ? 0xc084fc : (isMatrix ? 0x22c55e : (isInferno ? 0xff3b30 : pal.primaryHex)));
    const skinNeonMat = createStylizedPBR(neonHex, neonHex, 1.8, 0.1, 0.2);

    let usedGLB = false;

    if (!weaponType || weaponType === 'fist') {
      // ========================================================
      // 1. PUÑOS: GUANTELETES DE COMBATE CON PISTONES HIDRÁULICOS
      // ========================================================
      const steelDarkMat = createStylizedPBR(
        isGold ? 0xffea00 : (isVortex ? 0x1a0f30 : (isMatrix ? 0x064e3b : (isInferno ? 0x3d0b0b : 0x242a3a))),
        isGold ? 0x996515 : (isVortex ? 0x4c1d95 : (isMatrix ? 0x047857 : (isInferno ? 0x7f1d1d : 0x000000))),
        isGold ? 0.38 : (isVortex ? 0.45 : (isMatrix ? 0.4 : (isInferno ? 0.45 : 0))),
        0.4, 0.2
      );
      const chromeBrightMat = createStylizedPBR(
        isGold ? 0xfff59d : (isVortex ? 0x4c1d95 : (isMatrix ? 0x10b981 : (isInferno ? 0xef4444 : 0xe2e8f0))),
        isGold ? 0xffd700 : (isVortex ? 0x7e22ce : (isMatrix ? 0x059669 : (isInferno ? 0x991b1b : 0x000000))),
        isGold ? 0.48 : (isVortex ? 0.5 : (isMatrix ? 0.45 : (isInferno ? 0.5 : 0))),
        0.2, 0.7
      );
      const militarySlateMat = createStylizedPBR(
        isGold ? 0xffc107 : (isVortex ? 0x1e0b36 : (isMatrix ? 0x047857 : (isInferno ? 0x7f1d1d : 0x64748b))),
        isGold ? 0x854d0e : (isVortex ? 0x5b21b6 : (isMatrix ? 0x065f46 : (isInferno ? 0x450a0a : 0x000000))),
        isGold ? 0.35 : (isVortex ? 0.42 : (isMatrix ? 0.38 : (isInferno ? 0.42 : 0))),
        0.4, 0.1
      );

      const bracer = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.14, 0.26), militarySlateMat);
      bracer.position.set(0, 0, 0.06);
      group.add(bracer);

      const pistonGeo = new THREE.CylinderGeometry(0.012, 0.012, 0.2, 10);
      const pistonL = new THREE.Mesh(pistonGeo, chromeBrightMat);
      pistonL.rotation.x = Math.PI / 2;
      pistonL.position.set(-0.075, 0.02, 0.05);
      const pistonR = pistonL.clone();
      pistonR.position.x = 0.075;
      group.add(pistonL, pistonR);

      const fistBox = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.13, 0.16), steelDarkMat);
      fistBox.position.set(0, 0, -0.12);
      group.add(fistBox);

      const knuckleBar = new THREE.Mesh(new THREE.BoxGeometry(0.142, 0.045, 0.035), chromeBrightMat);
      knuckleBar.position.set(0, 0.03, -0.2);
      group.add(knuckleBar);

      for (let k = 0; k < 4; k++) {
        const stud = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.022, 0.02), skinNeonMat);
        stud.position.set(-0.048 + k * 0.032, 0.03, -0.218);
        group.add(stud);
      }

      const conduit = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.018, 0.22), skinNeonMat);
      conduit.position.set(0, 0.076, -0.02);
      group.add(conduit);

    } else if (weaponType === 'pistol') {
      if (!isViewModel && window.CHRONO_2D_WEAPONS && window.CHRONO_2D_WEAPONS.enabled && buildPistol2DWorldMesh(group)) {
        usedGLB = true;
      } else if (instantiateCachedGLBWeapon('pistol', group, activeSkin)) {
        usedGLB = true;
      } else if (typeof buildPistolMesh === 'function') {
        buildPistolMesh(group, { activeSkin, createStylizedPBR, applyFortniteShader });
      }
    } else if (weaponType === 'shotgun') {
      if (!isViewModel && window.CHRONO_2D_WEAPONS && window.CHRONO_2D_WEAPONS.enabled && buildShotgun2DWorldMesh(group)) {
        usedGLB = true;
      } else if (instantiateCachedGLBWeapon('shotgun', group, activeSkin)) {
        usedGLB = true;
      } else if (typeof buildShotgunMesh === 'function') {
        buildShotgunMesh(group, { activeSkin, createStylizedPBR, applyFortniteShader });
      }
    } else if (weaponType === 'smg') {
      if (!isViewModel && window.CHRONO_2D_WEAPONS && window.CHRONO_2D_WEAPONS.enabled && buildSmg2DWorldMesh(group)) {
        usedGLB = true;
      } else if (instantiateCachedGLBWeapon('smg', group, activeSkin)) {
        usedGLB = true;
      } else if (typeof buildSmgMesh === 'function') {
        buildSmgMesh(group, { activeSkin, createStylizedPBR, applyFortniteShader, skinNeonMat, getSmgGradientTexture });
      }
    } else if (weaponType === 'rifle') {
      if (instantiateCachedGLBWeapon('rifle', group, activeSkin)) {
        usedGLB = true;
      } else if (typeof buildRifleMesh === 'function') {
        buildRifleMesh(group, { activeSkin, createStylizedPBR, applyFortniteShader, skinNeonMat, getScarGradientTexture });
      }
    } else if (weaponType === 'sniper') {
      if (instantiateCachedGLBWeapon('sniper', group, activeSkin)) {
        usedGLB = true;
      } else if (typeof buildSniperMesh === 'function') {
        buildSniperMesh(group, { activeSkin, createStylizedPBR, applyFortniteShader, skinNeonMat });
      }
    } else if (weaponType === 'plasma') {
      if (instantiateCachedGLBWeapon('plasma', group, activeSkin)) {
        usedGLB = true;
      } else if (typeof buildPlasmaMesh === 'function') {
        buildPlasmaMesh(group, { activeSkin, createStylizedPBR, applyFortniteShader });
      }
    }

    if (isViewModel && weaponType && weaponType !== 'fist') {
      addPlayerHandsToWeapon(group, weaponType, neonHex, skinNeonMat, usedGLB);
    }

    // Si está en modo móvil o para reducir llamadas de dibujo, optimizamos la jerarquía del arma
    // fusionando piezas estáticas con el mismo material mientras protegemos piezas dinámicas
    optimizeWeaponMeshes(group);

    // Conservar proporción uniforme 1:1:1 en modelos 3D .glb; escala Chunky solo en armas procedurales
    if (!usedGLB) {
      group.scale.set(1.2, 1.2, 1.0);
    }

    return group;
  }

  // ========================================================
  // OPTIMIZACIÓN: FUSIÓN DE PIEZAS ESTÁTICAS DE ARMAS (MERGE BUFFER GEOMETRIES)
  // Agrupa mallas hijas que comparten el mismo material exacto, conservando sus transformaciones
  // Protege explícitamente: balaIndicador_1 a 5, reloj, piezas de skin oUserData
  // ========================================================
  function optimizeWeaponMeshes(rootGroup) {
    if (!rootGroup || !rootGroup.children || rootGroup.children.length === 0) return;

    // Recolectar todas las mallas estáticas agrupadas por material
    const meshesByMaterial = new Map();
    const protectedMeshes = new Set();

    rootGroup.traverse((child) => {
      if (!child.isMesh) return;

      // Proteger piezas que tengan nombres especiales, mallas GLB compartidas o userData dinámico
      const name = child.name || (child.parent ? child.parent.name : '');
      const isProtected = 
        child.userData.isGLBMesh ||
        name.includes('balaIndicador') || 
        name.includes('anilloReloj') || 
        name.includes('nucleo') || 
        child.userData.dynamic ||
        (child.parent && child.parent.userData && child.parent.userData.dynamic);

      if (isProtected) {
        protectedMeshes.add(child);
        return;
      }

      const mat = child.material;
      if (!mat) return;

      if (!meshesByMaterial.has(mat)) {
        meshesByMaterial.set(mat, []);
      }
      meshesByMaterial.get(mat).push(child);
    });

    // Actualizar matrices de mundo relativas al rootGroup
    rootGroup.updateMatrixWorld(true);
    const invRootMatrix = new THREE.Matrix4().copy(rootGroup.matrixWorld).invert();

    // Para cada material con múltiples mallas estáticas, fusionamos sus geometrías
    meshesByMaterial.forEach((meshList, mat) => {
      if (meshList.length <= 1) return; // Nada que fusionar si es solo 1 malla

      const geomsToMerge = [];
      for (const m of meshList) {
        if (!m.geometry) continue;

        // Clonar y transformar la geometría al espacio local del rootGroup
        const geomClone = m.geometry.clone();
        m.updateMatrixWorld(true);
        const relativeMatrix = new THREE.Matrix4().multiplyMatrices(invRootMatrix, m.matrixWorld);
        geomClone.applyMatrix4(relativeMatrix);

        // Asegurarse de que tenga normales y coordenadas consistentes
        if (!geomClone.attributes.normal) {
          geomClone.computeVertexNormals();
        }
        geomsToMerge.push(geomClone);
      }

      if (geomsToMerge.length > 1) {
        const mergedGeom = mergeBufferGeometriesCustom(geomsToMerge);
        if (mergedGeom) {
          // Crear la malla combinada
          const mergedMesh = new THREE.Mesh(mergedGeom, mat);
          mergedMesh.name = (meshList[0].name || 'mergedMesh') + '_batched';
          mergedMesh.castShadow = !forceMobileMode;
          mergedMesh.receiveShadow = !forceMobileMode;

          // Remover las mallas originales individuales de sus padres
          for (const m of meshList) {
            if (m.parent) {
              m.parent.remove(m);
            }
            if (m.geometry && m.geometry.dispose) {
              m.geometry.dispose();
            }
          }

          // Añadir la malla combinada directamente al rootGroup
          rootGroup.add(mergedMesh);
        }
      }
    });
  }

  // Función nativa para fusionar geometrías BufferGeometry sin dependencias externas
  function mergeBufferGeometriesCustom(geometries) {
    if (!geometries || geometries.length === 0) return null;
    if (geometries.length === 1) return geometries[0];

    // Contar total de vértices e índices
    let totalPosCount = 0;
    let totalNormCount = 0;
    let totalUvCount = 0;
    let totalIndexCount = 0;
    let hasIndices = false;

    for (const g of geometries) {
      if (g.attributes.position) totalPosCount += g.attributes.position.array.length;
      if (g.attributes.normal) totalNormCount += g.attributes.normal.array.length;
      if (g.attributes.uv) totalUvCount += g.attributes.uv.array.length;
      if (g.index) {
        hasIndices = true;
        totalIndexCount += g.index.array.length;
      } else if (g.attributes.position) {
        totalIndexCount += g.attributes.position.count;
      }
    }

    const merged = new THREE.BufferGeometry();
    const posArray = new Float32Array(totalPosCount);
    const normArray = totalNormCount > 0 ? new Float32Array(totalNormCount) : null;
    const uvArray = totalUvCount > 0 ? new Float32Array(totalUvCount) : null;
    const indexArray = new Uint32Array(totalIndexCount);

    let posOffset = 0;
    let normOffset = 0;
    let uvOffset = 0;
    let indexOffset = 0;
    let vertexCountOffset = 0;

    for (const g of geometries) {
      const pos = g.attributes.position;
      if (!pos) continue;

      posArray.set(pos.array, posOffset);

      if (normArray && g.attributes.normal) {
        normArray.set(g.attributes.normal.array, normOffset);
      }
      if (uvArray && g.attributes.uv) {
        uvArray.set(g.attributes.uv.array, uvOffset);
      }

      if (g.index) {
        const idx = g.index.array;
        for (let i = 0; i < idx.length; i++) {
          indexArray[indexOffset + i] = idx[i] + vertexCountOffset;
        }
        indexOffset += idx.length;
      } else {
        for (let i = 0; i < pos.count; i++) {
          indexArray[indexOffset + i] = i + vertexCountOffset;
        }
        indexOffset += pos.count;
      }

      posOffset += pos.array.length;
      if (normArray && g.attributes.normal) normOffset += g.attributes.normal.array.length;
      if (uvArray && g.attributes.uv) uvOffset += g.attributes.uv.array.length;
      vertexCountOffset += pos.count;
    }

    merged.setAttribute('position', new THREE.BufferAttribute(posArray, 3));
    if (normArray) merged.setAttribute('normal', new THREE.BufferAttribute(normArray, 3));
    if (uvArray) merged.setAttribute('uv', new THREE.BufferAttribute(uvArray, 2));
    merged.setIndex(new THREE.BufferAttribute(indexArray, 1));

    return merged;
  }

  let _cachedHandAssets = null;
  function getSharedHandMaterials() {
    if (_cachedHandAssets) return _cachedHandAssets;
    const gripTex = getTacticalGripTextures();
    const bmTex = getBrushedMetalTextures();

    // Estética coherente con el protagonista de la portada y las manos 2D:
    // Cuero táctico oscuro mate + armadura grafito + hebillas bronce cepillado + costura cian fina
    const gloveMat = new THREE.MeshStandardMaterial({
      color: 0x1e222b,
      map: gripTex.map,
      bumpMap: gripTex.bump,
      bumpScale: 0.025,
      roughness: 0.72,
      metalness: 0.14
    });
    gloveMat.userData = { isSharedGLBAsset: true };

    const armorPlateMat = new THREE.MeshStandardMaterial({
      color: 0x2a3446,
      map: bmTex.map,
      bumpMap: bmTex.bump,
      bumpScale: 0.02,
      roughness: 0.36,
      metalness: 0.65
    });
    armorPlateMat.userData = { isSharedGLBAsset: true };

    const brassMat = new THREE.MeshStandardMaterial({
      color: 0xb69352,
      roughness: 0.34,
      metalness: 0.80
    });
    brassMat.userData = { isSharedGLBAsset: true };

    const cyanSeamMat = new THREE.MeshBasicMaterial({
      color: 0x2fe0d0
    });
    cyanSeamMat.userData = { isSharedGLBAsset: true };

    const palmGeo = new THREE.BoxGeometry(0.068, 0.066, 0.074);
    const knuckleGeo = new THREE.BoxGeometry(0.072, 0.024, 0.044);
    const fingerGeo = new THREE.CylinderGeometry(0.0085, 0.0075, 0.056, 8);
    const thumbGeo = new THREE.CylinderGeometry(0.010, 0.0085, 0.052, 8);
    const cuffGeo = new THREE.CylinderGeometry(0.045, 0.047, 0.040, 12);
    const brassBuckleGeo = new THREE.BoxGeometry(0.030, 0.034, 0.016);
    const forearmGeo = new THREE.CylinderGeometry(0.043, 0.055, 0.42, 12);
    const forearmPlateGeo = new THREE.BoxGeometry(0.052, 0.24, 0.024);
    const cyanSeamGeo = new THREE.BoxGeometry(0.007, 0.20, 0.006);
    const watchBezelGeo = new THREE.CylinderGeometry(0.026, 0.028, 0.012, 16);

    [palmGeo, knuckleGeo, fingerGeo, thumbGeo, cuffGeo, brassBuckleGeo, forearmGeo, forearmPlateGeo, cyanSeamGeo, watchBezelGeo].forEach((g) => {
      g.userData = { isSharedGLBAsset: true };
    });

    _cachedHandAssets = {
      gloveMat, armorPlateMat, brassMat, cyanSeamMat,
      palmGeo, knuckleGeo, fingerGeo, thumbGeo, cuffGeo, brassBuckleGeo,
      forearmGeo, forearmPlateGeo, cyanSeamGeo, watchBezelGeo
    };
    return _cachedHandAssets;
  }

  function addPlayerHandsToWeapon(group, weaponType, neonHex, skinNeonMat, isGLB) {
    const handGroup = new THREE.Group();
    handGroup.name = 'player_hands_3d';
    const H = getSharedHandMaterials();

    function makeArm(isLeft) {
      const armRoot = new THREE.Group();
      const side = isLeft ? -1 : 1;

      const palm = new THREE.Mesh(H.palmGeo, H.gloveMat);
      palm.userData = { isGLBMesh: true };
      armRoot.add(palm);

      const knuckles = new THREE.Mesh(H.knuckleGeo, H.armorPlateMat);
      knuckles.position.set(0, 0.028, -0.014);
      knuckles.userData = { isGLBMesh: true };
      palm.add(knuckles);

      // Dedos envueltos firmemente sobre la empuñadura / guardamanos
      for (let f = 0; f < 4; f++) {
        const finger = new THREE.Mesh(H.fingerGeo, H.gloveMat);
        finger.rotation.x = Math.PI / 2 - 0.55;
        finger.position.set(-0.024 + f * 0.016, -0.014, -0.042);
        finger.userData = { isGLBMesh: true };
        palm.add(finger);
      }

      const thumb = new THREE.Mesh(H.thumbGeo, H.gloveMat);
      thumb.position.set(-side * 0.038, 0.014, -0.012);
      thumb.rotation.z = side * 0.55;
      thumb.rotation.x = -0.35;
      thumb.userData = { isGLBMesh: true };
      palm.add(thumb);

      // Antebrazo blindado alineado limpiamente hacia atrás (+Z) en un sub-pivote propio
      const forearmPivot = new THREE.Group();
      forearmPivot.position.set(0, -0.010, 0.032);
      forearmPivot.rotation.set(0.24, side * 0.14, 0);

      // Manguito / brazalete con hebilla de bronce cepillado
      const cuff = new THREE.Mesh(H.cuffGeo, H.armorPlateMat);
      cuff.rotation.x = Math.PI / 2;
      cuff.position.set(0, 0, 0.038);
      cuff.userData = { isGLBMesh: true };
      forearmPivot.add(cuff);

      const buckle = new THREE.Mesh(H.brassBuckleGeo, H.brassMat);
      buckle.position.set(0, 0.042, 0.038);
      buckle.rotation.x = Math.PI / 2;
      buckle.userData = { isGLBMesh: true };
      forearmPivot.add(buckle);

      // Cuerpo del antebrazo blindado
      const forearm = new THREE.Mesh(H.forearmGeo, H.gloveMat);
      forearm.rotation.x = Math.PI / 2;
      forearm.position.set(0, 0, 0.25);
      forearm.userData = { isGLBMesh: true };
      forearmPivot.add(forearm);

      // Placa dorsal grafito + fina costura cian luminosa (igual que las manos 2D y portada)
      const dorsalPlate = new THREE.Mesh(H.forearmPlateGeo, H.armorPlateMat);
      dorsalPlate.rotation.x = Math.PI / 2;
      dorsalPlate.position.set(0, 0.038, 0.21);
      dorsalPlate.userData = { isGLBMesh: true };
      forearmPivot.add(dorsalPlate);

      const cyanSeam = new THREE.Mesh(H.cyanSeamGeo, H.cyanSeamMat);
      cyanSeam.rotation.x = Math.PI / 2;
      cyanSeam.position.set(side * 0.036, 0.022, 0.20);
      cyanSeam.userData = { isGLBMesh: true };
      forearmPivot.add(cyanSeam);

      // Detalle de módulo cronográfico en la muñeca izquierda (igual que mano_izq_fps.png)
      if (isLeft) {
        const wristWatch = new THREE.Mesh(H.watchBezelGeo, H.brassMat);
        wristWatch.position.set(0, 0.048, 0.115);
        wristWatch.userData = { isGLBMesh: true };
        forearmPivot.add(wristWatch);
      }

      armRoot.add(forearmPivot);
      armRoot.userData.forearmPivot = forearmPivot;
      return armRoot;
    }

    // --- MANO Y ANTEBRAZO DERECHO (siempre presente en la empuñadura) ---
    const rightArmGroup = makeArm(false);
    const rPivot = rightArmGroup.userData.forearmPivot;

    if (isGLB) {
      if (weaponType === 'pistol') {
        rightArmGroup.position.set(0.012, -0.095, 0.055);
        rightArmGroup.rotation.set(-0.14, 0.06, 0);
        rPivot.rotation.set(0.30, 0.24, 0);
      } else if (weaponType === 'smg') {
        rightArmGroup.position.set(0.016, -0.095, 0.115);
        rightArmGroup.rotation.set(-0.16, 0.06, 0);
        rPivot.rotation.set(0.24, 0.26, 0);
      } else if (weaponType === 'rifle') {
        rightArmGroup.position.set(0.018, -0.090, 0.140);
        rightArmGroup.rotation.set(-0.16, 0.06, 0);
        rPivot.rotation.set(0.22, 0.26, 0);
      } else if (weaponType === 'shotgun') {
        rightArmGroup.position.set(0.018, -0.075, 0.200);
        rightArmGroup.rotation.set(-0.14, 0.06, 0);
        rPivot.rotation.set(0.24, 0.24, 0);
      } else if (weaponType === 'sniper') {
        rightArmGroup.position.set(0.018, -0.072, 0.185);
        rightArmGroup.rotation.set(-0.14, 0.06, 0);
        rPivot.rotation.set(0.22, 0.26, 0);
      } else if (weaponType === 'plasma') {
        rightArmGroup.position.set(0.024, -0.095, 0.145);
        rightArmGroup.rotation.set(-0.16, 0.06, 0);
        rPivot.rotation.set(0.24, 0.28, 0);
      }
    } else {
      if (weaponType === 'pistol') {
        rightArmGroup.position.set(0.015, -0.08, 0.05);
        rightArmGroup.rotation.x = -0.16;
        rPivot.rotation.set(0.48, 0.20, 0);
      } else if (weaponType === 'smg') {
        rightArmGroup.position.set(0.01, -0.12, 0.08);
        rightArmGroup.rotation.x = -0.20;
      } else if (weaponType === 'shotgun') {
        rightArmGroup.position.set(0, -0.15, 0.28);
        rightArmGroup.rotation.x = -0.16;
      } else if (weaponType === 'rifle') {
        rightArmGroup.position.set(0.01, -0.13, 0.10);
        rightArmGroup.rotation.x = -0.18;
      } else if (weaponType === 'sniper') {
        rightArmGroup.position.set(0.01, -0.13, 0.12);
        rightArmGroup.rotation.x = -0.18;
      } else if (weaponType === 'plasma') {
        rightArmGroup.position.set(0.02, -0.12, 0.10);
        rightArmGroup.rotation.x = -0.18;
      }
    }

    handGroup.add(rightArmGroup);

    // --- MANO Y ANTEBRAZO IZQUIERDO DE APOYO (armas largas y pesadas) ---
    if (weaponType !== 'pistol' && weaponType !== 'fist') {
      const leftArmGroup = makeArm(true);
      const lPivot = leftArmGroup.userData.forearmPivot;

      if (isGLB) {
        if (weaponType === 'shotgun') {
          leftArmGroup.position.set(-0.036, -0.052, -0.175);
          leftArmGroup.rotation.set(-0.12, 0.26, -0.22);
          lPivot.rotation.set(0.16, -0.46, 0);
        } else if (weaponType === 'smg') {
          leftArmGroup.position.set(-0.044, -0.062, -0.115);
          leftArmGroup.rotation.set(-0.14, 0.28, -0.24);
          lPivot.rotation.set(0.18, -0.48, 0);
        } else if (weaponType === 'rifle') {
          leftArmGroup.position.set(-0.048, -0.055, -0.165);
          leftArmGroup.rotation.set(-0.14, 0.28, -0.24);
          lPivot.rotation.set(0.16, -0.48, 0);
        } else if (weaponType === 'sniper') {
          leftArmGroup.position.set(-0.048, -0.048, -0.195);
          leftArmGroup.rotation.set(-0.14, 0.26, -0.22);
          lPivot.rotation.set(0.16, -0.46, 0);
        } else if (weaponType === 'plasma') {
          leftArmGroup.position.set(-0.072, -0.062, -0.115);
          leftArmGroup.rotation.set(-0.14, 0.30, -0.26);
          lPivot.rotation.set(0.18, -0.46, 0);
        }
      } else {
        if (weaponType === 'shotgun') {
          leftArmGroup.position.set(0, -0.06, -0.25);
        } else if (weaponType === 'smg') {
          leftArmGroup.position.set(-0.030, -0.055, -0.08);
          leftArmGroup.rotation.set(-0.20, 0.15, -0.12);
        } else if (weaponType === 'rifle') {
          leftArmGroup.position.set(-0.035, -0.065, -0.09);
          leftArmGroup.rotation.set(-0.22, 0.18, -0.15);
        } else if (weaponType === 'sniper') {
          leftArmGroup.position.set(-0.035, -0.065, -0.16);
          leftArmGroup.rotation.set(-0.20, 0.16, -0.14);
        } else if (weaponType === 'plasma') {
          leftArmGroup.position.set(-0.075, -0.065, -0.08);
          leftArmGroup.rotation.set(-0.22, 0.22, -0.16);
        }
      }

      handGroup.add(leftArmGroup);
    }

    group.add(handGroup);
  }

  // ========================================================
  // 4.8 CLASE EJECTED SHELL 3D (CASQUILLOS DE BALA EYECTADOS EN 3D)
  // ========================================================
  let ejectedShells = [];
  let _sharedShellGeo = null;
  let _sharedBrassShellMat = null;
  let _sharedRedShellMat = null;

  class EjectedShell3D {
    constructor(spawnPos, shootDir, isBrass = true) {
      if (!_sharedShellGeo) {
        _sharedShellGeo = new THREE.CylinderGeometry(0.012, 0.012, 0.045, 8);
        _sharedBrassShellMat = new THREE.MeshToonMaterial({
          color: 0xf59e0b,
          emissive: 0xd97706,
          emissiveIntensity: 0.2
        });
        _sharedRedShellMat = new THREE.MeshToonMaterial({
          color: 0xff3b30,
          emissive: 0x000000,
          emissiveIntensity: 0.2
        });
      }
      this.mesh = new THREE.Mesh(
        _sharedShellGeo,
        isBrass ? _sharedBrassShellMat : _sharedRedShellMat
      );
      this.mesh.rotation.z = Math.PI / 2;
      this.mesh.position.copy(spawnPos);

      const right = new THREE.Vector3(1, 0, 0).applyQuaternion(camera.quaternion);
      const up = new THREE.Vector3(0, 1, 0).applyQuaternion(camera.quaternion);

      this.velocity = right.clone().multiplyScalar(1.6 + Math.random() * 0.8)
        .addScaledVector(up, 1.1 + Math.random() * 0.5)
        .addScaledVector(shootDir, -0.3);

      this.rotSpeed = new THREE.Vector3(
        (Math.random() - 0.5) * 16,
        (Math.random() - 0.5) * 16,
        (Math.random() - 0.5) * 16
      );

      this.life = 2.5;
      scene.add(this.mesh);
    }

    update(dt, timeScale) {
      const effDt = dt * timeScale;
      this.life -= effDt;
      if (this.life <= 0) {
        scene.remove(this.mesh);
        return true;
      }

      this.velocity.y -= 9.8 * effDt;
      this.mesh.position.addScaledVector(this.velocity, effDt);
      this.mesh.rotation.x += this.rotSpeed.x * effDt;
      this.mesh.rotation.y += this.rotSpeed.y * effDt;

      if (this.mesh.position.y <= 0.02) {
        this.mesh.position.y = 0.02;
        this.velocity.y *= -0.35;
        this.velocity.x *= 0.6;
        this.velocity.z *= 0.6;
      }
      return false;
    }

    destroy() {
      scene.remove(this.mesh);
    }
  }

  // ========================================================
  // 5. CLASE FPS PLAYER (CONTROLADOR DE PRIMERA PERSONA)
  // ========================================================
  class FPSPlayer {
    constructor(spawnX, spawnZ, startRotY, weaponData, initialHp = 100, initialMedkits = 2) {
      this.position = new THREE.Vector3(spawnX, PLAYER_HEIGHT, spawnZ);
      this.yaw = startRotY || 0;
      this.pitch = 0;
      this.speed = 10.5; // m/s en tiempo real
      this.radius = PLAYER_RADIUS;
      this.hp = initialHp;
      this.maxHp = initialHp;
      this.medkits = initialMedkits; // Según dificultad seleccionada
      this.maxMedkits = initialMedkits;
      this.invulnTimer = 0;
      this.weapon = weaponData ? { ...weaponData } : null;

      // Física vertical (salto, rampas y plataformas de 2 niveles)
      this.feetY = 0;
      this.velY = 0;
      this.isGrounded = true;
      this.coyoteTimer = 0.11;
      this.landDip = 0;

      // Variables de Apuntado ADS & Crono Bullet-Time (2.0s suelo + 3.5s bonus aéreo, recarga 30s)
      this.isAiming = false;       // El jugador puede seguir apuntando sin límite
      this.isBulletTime = false;   // Solo true mientras quede tiempo cronal activo
      this.isAerialBulletTime = false;
      this.aerialBonusGranted = false;
      this.aimTimer = 2.0;         // 2.0s en suelo (5.5s desde altura en el aire)
      this.maxAimTimer = 2.0;
      this.aimCooldown = 0.0;      // 30.0s de recarga tras usar Bullet-Time
      this.maxAimCooldown = 30.0;

      // Sistema de Recarga Táctica estilo Fortnite
      this.isReloading = false;
      this.reloadTimer = 0;
      this.reloadDuration = 1.5;

      // Variables de Animación Dinámica (Viewmodel Sway, Bobbing, Recoil y Punch)
      this.isPunching = false;
      this.punchProgress = 0;
      this.recoilZ = 0;
      this.recoilRot = 0;
      this.recoilX = 0;
      this.bobTimer = 0;
      this.idleTimer = 0;
      this.swayX = 0;
      this.swayY = 0;
      this.swayRotZ = 0;
      this.strafeTilt = 0;
      this.cameraShakePitch = 0;

      // Crear Modelo de Arma en Primera Persona (In-Hand View Model)
      this.viewWeaponGroup = new THREE.Group();
      this.viewWeaponGroup.position.set(0.30, -0.26, -0.62);
      cameraPitchObject.add(this.viewWeaponGroup);

      this.updateViewWeaponModel();
      this.updateCameraTransform();
    }

    startReload() {
      if (!this.weapon || this.isReloading || gameState !== 'playing') return false;
      const wBase = WEAPONS_BASE[this.weapon.type] || {};
      const max = this.weapon.maxAmmo || wBase.maxAmmo || 6;
      if (this.weapon.ammo >= max) return false;
      
      const reserve = (this.weapon.reserveAmmo !== undefined) ? this.weapon.reserveAmmo : (wBase.reserveAmmo || 60);
      if (reserve <= 0) {
        window.chronoAudio.playEmptyClick();
        return false;
      }

      this.isReloading = true;
      this.reloadDuration = this.weapon.reloadTime || wBase.reloadTime || 1.5;
      this.reloadTimer = this.reloadDuration;
      window.chronoAudio.playPickup();
      triggerReticlePulse();
      updateHUD();
      return true;
    }

    jump() {
      if (gameState !== 'playing') return false;
      if (this.isGrounded || this.coyoteTimer > 0) {
        this.velY = 8.4;
        this.isGrounded = false;
        this.coyoteTimer = 0;
        return true;
      }
      return false;
    }

    startAiming() {
      this.isAiming = true;
      if (this.aimCooldown <= 0 && !this.isBulletTime) {
        this.isBulletTime = true;
        // Bonus aéreo (+3.5s) si activas la mira saltando/cayendo desde una zona elevada
        const isHighAir = (!this.isGrounded && this.feetY >= 1.35);
        this.isAerialBulletTime = isHighAir;
        this.aerialBonusGranted = isHighAir;
        this.maxAimTimer = isHighAir ? 5.5 : 2.0;
        this.aimTimer = this.maxAimTimer;
      }
    }

    stopAiming() {
      if (!this.isAiming) return;
      this.isAiming = false;
      if (this.isBulletTime) {
        this.isBulletTime = false;
        this.isAerialBulletTime = false;
        this.aerialBonusGranted = false;
        this.aimTimer = 0;
        this.aimCooldown = this.maxAimCooldown; // 30s de recarga tras usar Bullet-Time
      }
    }

    addSway(deltaX, deltaY) {
      this.swayX = Math.max(-0.065, Math.min(0.065, this.swayX - deltaX * 0.00085));
      this.swayY = Math.max(-0.045, Math.min(0.045, this.swayY + deltaY * 0.0007));
      this.swayRotZ = Math.max(-0.08, Math.min(0.08, this.swayRotZ + deltaX * 0.0012));
    }

    useMedkit() {
      if (gameState !== 'playing') return false;
      if (this.medkits <= 0) {
        window.chronoAudio.playEmptyClick();
        return false;
      }
      if (this.hp >= this.maxHp) {
        window.chronoAudio.playEmptyClick();
        return false;
      }

      this.medkits--;
      // Cada botiquín restaura +40% de vida (respetando el 100% máximo)
      this.hp = Math.min(this.maxHp, this.hp + Math.round(this.maxHp * 0.40));
      window.chronoAudio.playHeal();
      triggerScreenGreenFlash();
      updateHUD(true);
      return true;
    }

    takeDamage(amount = 18) {
      if (this.invulnTimer > 0 || gameState !== 'playing') return;
      this.hp = Math.max(0, Math.round(this.hp - amount));
      this.invulnTimer = 0.38;

      window.chronoAudio.playPlayerHurt();
      triggerScreenRedFlash();
      updateHUD();

      if (this.hp <= 0) {
        triggerPlayerDeath();
      }
    }

    update(dt, isMoving) {
      if (this.invulnTimer > 0) {
        this.invulnTimer -= dt;
      }

      this.idleTimer += dt;

      // Procesamiento de Recarga de Munición Táctica estilo Fortnite
      if (this.isReloading) {
        this.reloadTimer -= dt;
        this.recoilZ = Math.sin((this.reloadDuration - this.reloadTimer) * Math.PI * 5) * 0.06;
        this.recoilRot = Math.sin((this.reloadDuration - this.reloadTimer) * Math.PI * 5) * 0.10;
        if (this.reloadTimer <= 0) {
          this.isReloading = false;
          this.reloadTimer = 0;
          if (this.weapon) {
            const wBase = WEAPONS_BASE[this.weapon.type] || {};
            const max = this.weapon.maxAmmo || wBase.maxAmmo || 6;
            const needed = max - this.weapon.ammo;
            if (this.weapon.reserveAmmo === undefined) this.weapon.reserveAmmo = wBase.reserveAmmo || 60;
            const fill = Math.min(needed, this.weapon.reserveAmmo);
            this.weapon.ammo += fill;
            this.weapon.reserveAmmo -= fill;
          }
          this.updateViewWeaponModel();
          updateHUD();
        }
      }

      // Actualizar animación diegética y rotación de plasma en el arma activa
      if (this.viewWeaponGroup && this.viewWeaponGroup.children[0]) {
        const wModel = this.viewWeaponGroup.children[0];
        if (wModel.userData && wModel.userData.updatePlasma) {
          const ammo = this.weapon ? this.weapon.ammo : 0;
          wModel.userData.updatePlasma(dt, ammo, this.isReloading, this.reloadTimer, this.reloadDuration);
        }
      }

      // Lógica corregida de Bullet-Time: al llegar a 0s el tiempo vuelve INMEDIATAMENTE a velocidad normal
      if (this.isBulletTime) {
        // Si saltas desde altura mientras ya estabas en Bullet-Time, activa el bonus aéreo (+3.5s) una vez
        if (!this.aerialBonusGranted && !this.isGrounded && this.feetY >= 1.5) {
          this.aerialBonusGranted = true;
          this.isAerialBulletTime = true;
          this.aimTimer += 3.5;
          this.maxAimTimer = 5.5;
        }
        this.aimTimer -= dt;
        if (this.aimTimer <= 0) {
          this.aimTimer = 0;
          this.isBulletTime = false;
          this.isAerialBulletTime = false;
          this.aerialBonusGranted = false;
          this.aimCooldown = this.maxAimCooldown; // 30s de recarga obligatoria
        }
      } else if (this.aimCooldown > 0) {
        this.aimCooldown = Math.max(0, this.aimCooldown - dt);
        if (this.aimCooldown <= 0) {
          this.aimCooldown = 0;
          this.aimTimer = 2.0;
          this.maxAimTimer = 2.0;
        }
      }

      // Animación de zoom de cámara FOV y alineación ADS (solo actualiza matriz cuando cambia el FOV)
      let targetFOV = 75;
      if (this.isAiming && this.weapon && this.weapon.ammo > 0) {
        targetFOV = (this.weapon.type === 'sniper') ? 22 : 45;
      }
      if (Math.abs(camera.fov - targetFOV) > 0.01) {
        camera.fov = THREE.MathUtils.lerp(camera.fov, targetFOV, dt * 14);
        if (Math.abs(camera.fov - targetFOV) <= 0.01) camera.fov = targetFOV;
        camera.updateProjectionMatrix();
      }

      // Control del HUD para mira de sniper y crosshair (cacheado y actualizado solo al cambiar)
      const isSniperScoped = !!(this.isAiming && this.weapon && this.weapon.type === 'sniper');
      if (isSniperScoped !== this._lastSniperScoped) {
        this._lastSniperScoped = isSniperScoped;
        if (!this._sniperOverlayEl) this._sniperOverlayEl = document.getElementById('sniper-scope-overlay');
        if (!this._fpsCrosshairEl) this._fpsCrosshairEl = document.getElementById('fps-crosshair');
        if (this._sniperOverlayEl) this._sniperOverlayEl.classList.toggle('hidden', !isSniperScoped);
        if (this._fpsCrosshairEl) this._fpsCrosshairEl.style.opacity = isSniperScoped ? '0' : '1';
      }

      // Recuperación suave del retroceso y temblor
      this.recoilZ = THREE.MathUtils.lerp(this.recoilZ, 0, dt * 9.5);
      this.recoilRot = THREE.MathUtils.lerp(this.recoilRot, 0, dt * 9.5);
      this.recoilX = THREE.MathUtils.lerp(this.recoilX, 0, dt * 9.5);
      this.cameraShakePitch = THREE.MathUtils.lerp(this.cameraShakePitch, 0, dt * 12);

      // Recuperación elástica del balanceo por ratón (Sway)
      this.swayX = THREE.MathUtils.lerp(this.swayX, 0, dt * 9.0);
      this.swayY = THREE.MathUtils.lerp(this.swayY, 0, dt * 9.0);
      this.swayRotZ = THREE.MathUtils.lerp(this.swayRotZ, 0, dt * 9.0);

      // Animación de puño marcial
      if (this.isPunching) {
        this.punchProgress += dt * 5.2;
        if (this.punchProgress >= 1.0) {
          this.isPunching = false;
          this.punchProgress = 0;
        }
      }

      // Cálculo de movimiento en espacio 3D
      let moveZ = 0;
      let moveX = 0;

      if (keys.KeyW || keys.ArrowUp) moveZ += 1;
      if (keys.KeyS || keys.ArrowDown) moveZ -= 1;
      if (keys.KeyA || keys.ArrowLeft) moveX -= 1;
      if (keys.KeyD || keys.ArrowRight) moveX += 1;

      if (joystick.active) {
        moveX += joystick.dirX;
        moveZ -= joystick.dirY;
      }

      const inputLen = Math.hypot(moveX, moveZ);
      if (inputLen > 0.01) {
        const norm = Math.min(1.0, inputLen) / inputLen;
        moveX *= norm;
        moveZ *= norm;
        if (this.isGrounded) {
          this.bobTimer += dt * 8.5;
        }
      } else {
        this.bobTimer = THREE.MathUtils.lerp(this.bobTimer, 0, dt * 6);
      }

      const targetStrafeTilt = moveX * -0.035;
      this.strafeTilt = THREE.MathUtils.lerp(this.strafeTilt, targetStrafeTilt, dt * 7.5);

      const forwardX = -Math.sin(this.yaw);
      const forwardZ = -Math.cos(this.yaw);
      const rightX = -forwardZ;
      const rightZ = forwardX;

      // Caída y desplazamiento en cámara lenta cuando apuntas en el aire con Bullet-Time (estilo Max Payne)
      const isAerialSlowMo = !!(this.isBulletTime && !this.isGrounded);
      const airMoveMult = isAerialSlowMo ? 0.42 : 1.0;

      const vx = (forwardX * moveZ + rightX * moveX) * this.speed * airMoveMult;
      const vz = (forwardZ * moveZ + rightZ * moveX) * this.speed * airMoveMult;

      const newPos = this.position.clone();
      newPos.x += vx * dt;
      resolveCircleAABBCollision(newPos, this.radius, 'x', this.feetY);

      newPos.z += vz * dt;
      resolveCircleAABBCollision(newPos, this.radius, 'z', this.feetY);

      if (currentRoomBounds) {
        newPos.x = Math.max(currentRoomBounds.minX, Math.min(currentRoomBounds.maxX, newPos.x));
        newPos.z = Math.max(currentRoomBounds.minZ, Math.min(currentRoomBounds.maxZ, newPos.z));
      }

      // Física vertical real: rampas, plataformas elevadas, salto con Espacio y caída lenta en Bullet-Time aéreo
      const supportY = getSupportHeightAt(newPos.x, newPos.z, this.radius, this.feetY, 0.62);
      if (this.isGrounded) {
        if (supportY >= this.feetY - 0.65) {
          this.feetY = supportY;
          this.velY = 0;
          this.coyoteTimer = 0.11;
        } else {
          this.isGrounded = false;
          this.coyoteTimer = 0.11;
        }
      }

      if (!this.isGrounded) {
        this.coyoteTimer = Math.max(0, this.coyoteTimer - dt);
        const gravScale = isAerialSlowMo ? 0.22 : 1.0;
        this.velY -= 22.0 * dt * gravScale;
        if (isAerialSlowMo && this.velY < -2.4) {
          // Freno suave al activar la mira en plena caída desde un piso alto
          this.velY = THREE.MathUtils.lerp(this.velY, -2.4, Math.min(1, dt * 10));
        }
        const fallStepScale = isAerialSlowMo ? 0.36 : 1.0;
        let nextFeetY = this.feetY + this.velY * dt * fallStepScale;

        // Evitar atravesar techos/losas desde abajo al saltar
        if (this.velY > 0) {
          const rHead = this.radius * 0.8;
          for (let i = 0; i < mapColliders.length; i++) {
            const box = mapColliders[i];
            if (
              newPos.x + rHead > box.min.x && newPos.x - rHead < box.max.x &&
              newPos.z + rHead > box.min.z && newPos.z - rHead < box.max.z &&
              box.min.y >= this.feetY + PLAYER_HEIGHT - 0.25 &&
              box.min.y <= nextFeetY + PLAYER_HEIGHT + 0.08
            ) {
              nextFeetY = box.min.y - PLAYER_HEIGHT - 0.08;
              this.velY = 0;
              break;
            }
          }
        }

        if (this.velY <= 0 && nextFeetY <= supportY) {
          const impactSpeed = -this.velY;
          nextFeetY = supportY;
          this.velY = 0;
          this.isGrounded = true;
          this.coyoteTimer = 0.11;
          if (impactSpeed > 5.0) {
            this.landDip = Math.min(0.18, impactSpeed * 0.014);
          }
        }
        this.feetY = Math.max(0, nextFeetY);
      }

      this.landDip = THREE.MathUtils.lerp(this.landDip, 0, dt * 12);
      newPos.y = this.feetY + PLAYER_HEIGHT - this.landDip;

      this.position.copy(newPos);
      this.updateCameraTransform();

      this.checkWeaponPickup();
    }

    updateCameraTransform() {
      cameraRig.position.copy(this.position);
      cameraRig.rotation.y = this.yaw;
      cameraPitchObject.rotation.x = this.pitch + this.cameraShakePitch;
      cameraPitchObject.rotation.z = this.strafeTilt;

      const bobX = Math.cos(this.bobTimer * 0.5) * 0.048;
      const bobY = Math.abs(Math.sin(this.bobTimer)) * 0.038;
      const bobRotZ = Math.sin(this.bobTimer * 0.5) * 0.055;
      const bobRotX = Math.sin(this.bobTimer) * 0.035;

      const idleBreatheY = Math.sin(this.idleTimer * 2.2) * 0.008;
      const idleBreatheRotX = Math.sin(this.idleTimer * 1.6) * 0.008;

      const punchOffsetZ = this.isPunching ? Math.sin(this.punchProgress * Math.PI) * -0.68 : 0;
      const punchRotY = this.isPunching ? Math.sin(this.punchProgress * Math.PI) * 0.35 : 0;
      const punchRotZ = this.isPunching ? Math.sin(this.punchProgress * Math.PI) * -0.28 : 0;

      // Posicionamiento de arma con interpolación suave hacia el centro al apuntar (ADS)
      let targetX = 0.30;
      let targetY = -0.26;
      let targetZ = -0.62;

      if (this.isAiming && this.weapon && this.weapon.ammo > 0) {
        targetX = 0;
        targetY = -0.16;
        targetZ = -0.38;
      }

      const lerpFactor = this.isAiming ? 0.85 : 0.15;
      const currX = THREE.MathUtils.lerp(0.30, targetX, lerpFactor);
      const currY = THREE.MathUtils.lerp(-0.26, targetY, lerpFactor);
      const currZ = THREE.MathUtils.lerp(-0.62, targetZ, lerpFactor);

      this.viewWeaponGroup.position.set(
        currX + bobX + this.swayX + this.recoilX,
        currY - bobY + idleBreatheY + this.swayY,
        currZ + this.recoilZ + punchOffsetZ
      );

      this.viewWeaponGroup.rotation.set(
        this.recoilRot + bobRotX + idleBreatheRotX,
        punchRotY,
        bobRotZ + this.swayRotZ + punchRotZ
      );
    }

    destroy() {
      cameraPitchObject.remove(this.viewWeaponGroup);
    }

    updateViewWeaponModel() {
      // Liberar geometrías y materiales huérfanos de la VRAM sin destruir assets compartidos en caché (.glb)
      function disposeHierarchy(obj) {
        if (!obj) return;
        if (obj.children) {
          for (let i = obj.children.length - 1; i >= 0; i--) {
            disposeHierarchy(obj.children[i]);
          }
        }
        if (obj.geometry && (!obj.geometry.userData || !obj.geometry.userData.isSharedGLBAsset)) {
          obj.geometry.dispose();
        }
        if (obj.material) {
          const safeDisposeMat = (m) => {
            if (m && (!m.userData || !m.userData.isSharedGLBAsset)) {
              m.dispose();
            }
          };
          if (Array.isArray(obj.material)) {
            obj.material.forEach(safeDisposeMat);
          } else {
            safeDisposeMat(obj.material);
          }
        }
      }

      while (this.viewWeaponGroup.children.length > 0) {
        const obj = this.viewWeaponGroup.children[0];
        this.viewWeaponGroup.remove(obj);
        disposeHierarchy(obj);
      }

      if (!this.weapon || this.weapon.ammo <= 0) {
        const model = createWeaponMesh3D('fist', true, currentGlobalTheme);
        this.viewWeaponGroup.add(model);
      } else {
        const model = createWeaponMesh3D(this.weapon.type, true, currentGlobalTheme);
        this.viewWeaponGroup.add(model);
      }
      triggerReticlePulse();
    }

    shoot() {
      if (this.isReloading) return false;

      if (this.weapon && this.weapon.ammo > 0) {
        const using2DWeapon = !!(window.chronoWeapon2D && window.chronoWeapon2D.shouldUse2D(this));
        this.weapon.ammo--;
        crosshairBurstSpread = Math.min(26, crosshairBurstSpread + 7.5);

        // Calibre del arma determina el retroceso y la sacudida de pantalla (Screen Shake)
        if (this.weapon.type === 'sniper') {
          this.recoilZ = 0.52;
          this.recoilRot = 0.60;
          this.recoilX = (Math.random() - 0.5) * 0.06;
          this.cameraShakePitch = 0.075;
        } else if (this.weapon.type === 'shotgun') {
          this.recoilZ = 0.40;
          this.recoilRot = 0.48;
          this.recoilX = (Math.random() - 0.5) * 0.05;
          this.cameraShakePitch = 0.050;
        } else if (this.weapon.type === 'plasma') {
          this.recoilZ = 0.32;
          this.recoilRot = 0.35;
          this.recoilX = (Math.random() - 0.5) * 0.04;
          this.cameraShakePitch = 0.038;
        } else if (this.weapon.type === 'rifle') {
          this.recoilZ = 0.20;
          this.recoilRot = 0.24;
          this.recoilX = (Math.random() - 0.5) * 0.03;
          this.cameraShakePitch = 0.022;
        } else if (this.weapon.type === 'smg') {
          this.recoilZ = 0.09;
          this.recoilRot = 0.11;
          this.recoilX = (Math.random() - 0.5) * 0.02;
          this.cameraShakePitch = 0.009;
        } else {
          this.recoilZ = 0.14;
          this.recoilRot = 0.16;
          this.recoilX = (Math.random() - 0.5) * 0.025;
          this.cameraShakePitch = 0.015;
        }

        // Dirección hacia donde mira la cámara 3D
        const shootDir = new THREE.Vector3();
        camera.getWorldDirection(shootDir);

        // Posición de inicio del proyectil (desde el cañón en 3D)
        const spawnPos = new THREE.Vector3();
        camera.getWorldPosition(spawnPos);
        spawnPos.addScaledVector(shootDir, 0.65);

        const pal = THEME_PALETTES[currentGlobalTheme] || THEME_PALETTES.cyan;
        const isCustomSkin = (activeSkin !== 'skin_default');
        const customSkinNeon = (SKINS_DATA[activeSkin] && SKINS_DATA[activeSkin].neonHex) ? SKINS_DATA[activeSkin].neonHex : null;

        const bulletColor = (isCustomSkin && customSkinNeon) ? customSkinNeon : null;

        if (using2DWeapon) {
          window.chronoWeapon2D.onShoot(this, canvas);
        } else {
          // Fogonazo Poligonal Estrella (Muzzle Flash Starburst Fortnite VFX)
          muzzleFlashes.push(new MuzzleFlashStar3D(spawnPos, shootDir, bulletColor || 0xffd700));

          // Generar humo sutil de fogonazo solo cuando NO se está apuntando con mira limpia
          if (!this.isAiming) {
            smokeParticles.push(new SmokeParticle3D(spawnPos, shootDir));
          }
        }

        if (this.weapon.type === 'pistol') {
          const col = bulletColor || pal.bulletHex;
          bullets.push(new Bullet3D(spawnPos, shootDir, 48, false, 'pistol', col));
          window.chronoAudio.playPistol();
          triggerMuzzleLight(col);

        } else if (this.weapon.type === 'shotgun') {
          const col = bulletColor || 0xf59e0b;
          const count = 6;
          for (let i = 0; i < count; i++) {
            const spreadDir = shootDir.clone();
            spreadDir.x += (Math.random() - 0.5) * 0.09;
            spreadDir.y += (Math.random() - 0.5) * 0.09;
            spreadDir.z += (Math.random() - 0.5) * 0.09;
            spreadDir.normalize();
            bullets.push(new Bullet3D(spawnPos, spreadDir, 44 + Math.random() * 6, false, 'shotgun', col));
          }
          window.chronoAudio.playShotgun();
          triggerMuzzleLight(col);

        } else if (this.weapon.type === 'smg') {
          const col = bulletColor || 0x38bdf8;
          const spreadDir = shootDir.clone();
          spreadDir.x += (Math.random() - 0.5) * 0.045;
          spreadDir.y += (Math.random() - 0.5) * 0.045;
          spreadDir.z += (Math.random() - 0.5) * 0.045;
          spreadDir.normalize();
          bullets.push(new Bullet3D(spawnPos, spreadDir, 58, false, 'smg', col));
          window.chronoAudio.playRifle();
          triggerMuzzleLight(col);

        } else if (this.weapon.type === 'rifle') {
          const col = bulletColor || 0x10b981;
          const spreadDir = shootDir.clone();
          spreadDir.x += (Math.random() - 0.5) * 0.035;
          spreadDir.y += (Math.random() - 0.5) * 0.035;
          spreadDir.z += (Math.random() - 0.5) * 0.035;
          spreadDir.normalize();
          bullets.push(new Bullet3D(spawnPos, spreadDir, 62, false, 'rifle', col));
          window.chronoAudio.playRifle();
          triggerMuzzleLight(col);

        } else if (this.weapon.type === 'sniper') {
          const col = bulletColor || 0xa855f7;
          bullets.push(new Bullet3D(spawnPos, shootDir, 95, false, 'sniper', col));
          window.chronoAudio.playSniper();
          triggerMuzzleLight(col);

        } else if (this.weapon.type === 'plasma') {
          const col = bulletColor || 0xff0a85;
          bullets.push(new Bullet3D(spawnPos, shootDir, 34, false, 'plasma', col));
          window.chronoAudio.playPlasma();
          triggerMuzzleLight(col);
        }

        if (!using2DWeapon && this.weapon.type !== 'fist' && this.weapon.type !== 'plasma') {
          ejectedShells.push(new EjectedShell3D(spawnPos, shootDir, this.weapon.type !== 'shotgun'));
        }

        updateHUD();
        // Si se acabó el cargador: recargar automáticamente si queda reserva, o pasar a puños si no queda nada
        if (this.weapon.ammo <= 0) {
          const wBase = WEAPONS_BASE[this.weapon.type] || {};
          const reserve = (this.weapon.reserveAmmo !== undefined) ? this.weapon.reserveAmmo : 0;
          if (reserve > 0 && typeof this.startReload === 'function') {
            this.startReload();
          } else {
            this.updateViewWeaponModel();
          }
        }
        return true;
      } else if (this.weapon && this.weapon.ammo <= 0) {
        const reserve = (this.weapon.reserveAmmo !== undefined) ? this.weapon.reserveAmmo : 0;
        if (reserve > 0 && typeof this.startReload === 'function') {
          return this.startReload();
        }
        window.chronoAudio.playEmptyClick();
        // Asegurar que el modelo muestre puños aunque el arma esté vacía
        this.updateViewWeaponModel();
        return false;
      } else {
        this.punch();
        return true;
      }
    }

    punch() {
      if (this.isPunching) return;
      this.isPunching = true;
      this.punchProgress = 0;
      window.chronoAudio.playMelee();

      const lookDir = new THREE.Vector3();
      camera.getWorldDirection(lookDir);

      // Vector horizontal de la mirada del jugador (plano XZ)
      const lookH = new THREE.Vector2(lookDir.x, lookDir.z);
      if (lookH.lengthSq() > 0.0001) {
        lookH.normalize();
      } else {
        lookH.set(0, 1);
      }

      const pX = this.position.x;
      const pZ = this.position.z;

      let closestEnemy = null;
      let closestDist = Infinity;
      let closestIndex = -1;

      // Buscar el enemigo más cercano en rango frontal o cuerpo a cuerpo directo
      for (let i = enemies.length - 1; i >= 0; i--) {
        const en = enemies[i];
        const dx = en.position.x - pX;
        const dz = en.position.z - pZ;
        const horizDist = Math.hypot(dx, dz);

        // Rango de golpe cuerpo a cuerpo ampliado (hasta 3.0 metros)
        if (horizDist <= 3.0) {
          const toEnemyH = new THREE.Vector2(dx, dz);
          const lenSq = toEnemyH.lengthSq();
          let dotH = 1.0;
          if (lenSq > 0.0001) {
            toEnemyH.multiplyScalar(1 / Math.sqrt(lenSq));
            dotH = lookH.dot(toEnemyH);
          }

          // Si estamos cara a cara (< 1.5m), conecta en casi cualquier ángulo frontal (dot > 0.1)
          // Si estamos a distancia media, requiere estar en el cono frontal visual (dot > 0.42)
          const minDot = horizDist < 1.5 ? 0.10 : 0.42;

          if (dotH >= minDot) {
            if (horizDist < closestDist) {
              closestDist = horizDist;
              closestEnemy = en;
              closestIndex = i;
            }
          }
        }
      }

      if (closestEnemy) {
        // Micro-empuje controlado: solo 0.2m en XZ (NUNCA expulsa al enemigo fuera del rango de combo)
        closestEnemy.position.x += lookH.x * 0.2;
        closestEnemy.position.z += lookH.y * 0.2;
        resolveCircleAABBCollision(closestEnemy.position, closestEnemy.radius, 'x');
        resolveCircleAABBCollision(closestEnemy.position, closestEnemy.radius, 'z');

        // Aturdimiento / Stagger: interrumpe el disparo y telegrafiado enemigo para no recibir balazos cara a cara
        closestEnemy.telegraphTimer = 0;
        if (closestEnemy.laserLine) closestEnemy.laserLine.visible = false;
        closestEnemy.cooldownTimer = Math.max(closestEnemy.cooldownTimer, 0.7);

        // 55% de daño por golpe: derrota a un soldado estándar en 2 puñetazos fluidos
        if (closestEnemy.takeDamage(55, lookDir)) {
          enemies.splice(closestIndex, 1);
          checkVictory();
        }
      }
    }

    throwWeapon() {
      if (!this.weapon) return;

      const shootDir = new THREE.Vector3();
      camera.getWorldDirection(shootDir);

      const spawnPos = new THREE.Vector3();
      camera.getWorldPosition(spawnPos);
      spawnPos.addScaledVector(shootDir, 0.72);
      spawnPos.y -= 0.10;

      const thrown = new ThrownWeapon3D(spawnPos, shootDir, 24, this.weapon);
      thrownWeapons.push(thrown);

      window.chronoAudio.playThrow();
      this.weapon = null; // Queda desarmado (puños)
      this.updateViewWeaponModel();
      updateHUD();
    }

    checkWeaponPickup() {
      const needsWeapon = !this.weapon || this.weapon.ammo <= 0;
      if (!needsWeapon) return;

      for (let i = groundWeapons.length - 1; i >= 0; i--) {
        const gw = groundWeapons[i];
        if (gw.pickupDelay > 0) continue;
        const dist = this.position.distanceTo(gw.position);
        if (dist < 1.8) {
          const wBase = WEAPONS_BASE[gw.type] || {};
          this.weapon = {
            type: gw.type,
            name: gw.name,
            ammo: gw.ammo,
            maxAmmo: gw.maxAmmo,
            reserveAmmo: (gw.reserveAmmo !== undefined) ? gw.reserveAmmo : (wBase.reserveAmmo || 0),
            maxReserve: wBase.maxReserve || 120,
            reloadTime: wBase.reloadTime || 1.4
          };
          gw.destroy();
          groundWeapons.splice(i, 1);
          window.chronoAudio.playPickup();
          this.updateViewWeaponModel();
          updateHUD();
          break;
        }
      }
    }
  }

  // Vectores reusables para IA y Raycasts (Cero Garbage Collection para máxima fluidez)
  const _enemyRayStart = new THREE.Vector3();
  const _enemyRayTarget = new THREE.Vector3();
  const _tempRayDir = new THREE.Vector3();
  const _tempRay = new THREE.Ray();
  const _tempBoxHit = new THREE.Vector3();

  // ========================================================
  // 6. CARGADOR DE SOLDADOS 3D ANIMADOS (GLB + SKINNEDMESH CLONER) Y CLASE ENEMY 3D
  // ========================================================
  const enemyGLBCache = new Map();
  let enemyModelPreloadPromise = null;

  // Clonación segura de SkinnedMesh + Skeleton para Three.js r128 (evita que todos los enemigos compartan huesos)
  function cloneSkinnedGLTFScene(source) {
    const sourceLookup = new Map();
    const cloneLookup = new Map();
    const clone = source.clone(true);

    const parallelTraverse = (a, b) => {
      sourceLookup.set(b, a);
      cloneLookup.set(a, b);
      for (let i = 0; i < a.children.length; i++) {
        if (b.children[i]) parallelTraverse(a.children[i], b.children[i]);
      }
    };
    parallelTraverse(source, clone);

    clone.traverse((node) => {
      if (!node.isSkinnedMesh) return;
      const sourceMesh = sourceLookup.get(node);
      if (!sourceMesh || !sourceMesh.skeleton) return;
      const sourceBones = sourceMesh.skeleton.bones;
      const clonedBones = sourceBones.map((b) => cloneLookup.get(b) || b);
      node.bind(new THREE.Skeleton(clonedBones, sourceMesh.skeleton.boneInverses), sourceMesh.bindMatrix);
    });
    return clone;
  }

  function preloadEnemyGLBModels() {
    if (enemyModelPreloadPromise) return enemyModelPreloadPromise;
    if (typeof THREE.GLTFLoader === 'undefined') {
      enemyModelPreloadPromise = Promise.resolve();
      return enemyModelPreloadPromise;
    }

    const loader = new THREE.GLTFLoader();
    const specs = [
      { key: 'soldadoNegro', file: 'enemigos/soldadoNegro_animado.glb?v=20261215_16', targetH: 1.82 },
      { key: 'soldadoGris',  file: 'enemigos/soldadoGris_animado.glb?v=20261215_16',  targetH: 1.94 }
    ];

    const loadOne = (spec) => new Promise((resolve) => {
      const onLoaded = (gltf) => {
        const root = gltf.scene || (gltf.scenes && gltf.scenes[0]);
        if (root) {
          root.updateMatrixWorld(true);
          const box = new THREE.Box3().setFromObject(root);
          const size = new THREE.Vector3();
          box.getSize(size);
          const normScale = (size.y > 0.05) ? (spec.targetH / size.y) : 1.0;

          const clips = {};
          (gltf.animations || []).forEach((clip) => {
            const key = (clip.name || '').toLowerCase();
            if (key.includes('idle')) clips.idle = clip;
            else if (key.includes('walk') || key.includes('run')) clips.walk = clip;
            else if (key.includes('hit') || key.includes('react')) clips.hit = clip;
            else if (key.includes('reload')) clips.reload = clip;
            else if (key.includes('death') || key.includes('dying')) clips.death = clip;
          });

          enemyGLBCache.set(spec.key, {
            scene: root,
            clips,
            normScale,
            minY: box.min.y
          });

          // Actualizar en vivo cualquier enemigo ya generado antes de terminar la precarga
          for (let i = 0; i < enemies.length; i++) {
            if (enemies[i] && typeof enemies[i].applyRiggedSoldierModel === 'function') {
              enemies[i].applyRiggedSoldierModel();
            }
          }
        }
        resolve();
      };

      const onError = (err) => {
        console.warn(`No se pudo cargar ${spec.key}, usando respaldo:`, err);
        resolve();
      };

      // Usar el paquete Base64 si está disponible (funciona en file:/// y http:// sin errores CORS)
      if (window.CHRONO_ENEMY_GLB_BASE64 && window.CHRONO_ENEMY_GLB_BASE64[spec.key]) {
        try {
          const buf = decodeBase64ToArrayBuffer(window.CHRONO_ENEMY_GLB_BASE64[spec.key]);
          loader.parse(buf, '', onLoaded, onError);
          return;
        } catch (parseErr) {
          console.warn(`Error parseando bundle Base64 de ${spec.key}, intentando carga HTTP:`, parseErr);
        }
      }

      loader.load(spec.file, onLoaded, undefined, onError);
    });

    enemyModelPreloadPromise = Promise.all(specs.map(loadOne));
    return enemyModelPreloadPromise;
  }
  preloadEnemyGLBModels();

  let _sharedEnemyGeos = null;
  function getSharedEnemyGeos() {
    if (_sharedEnemyGeos) return _sharedEnemyGeos;
    const hpFillGeo = new THREE.PlaneGeometry(0.78, 0.065);
    hpFillGeo.translate(0.39, 0, 0); // Ancla izquierda para escalar suavemente de 100% a 0%
    _sharedEnemyGeos = {
      torsoGeo: new THREE.CylinderGeometry(0.32, 0.22, 0.75, 6),
      headGeo: new THREE.IcosahedronGeometry(0.24, 0),
      legGeo: new THREE.CylinderGeometry(0.12, 0.08, 0.8, 5),
      armGeo: new THREE.BoxGeometry(0.1, 0.1, 0.45),
      hpBgGeo: new THREE.PlaneGeometry(0.84, 0.105),
      hpBgMat: new THREE.MeshBasicMaterial({ color: 0x0b1220, transparent: true, opacity: 0.82, side: THREE.DoubleSide }),
      hpFillGeo
    };
    return _sharedEnemyGeos;
  }

  const _enemyGunWorldPos = new THREE.Vector3();
  const _enemyTmpBoneScale = new THREE.Vector3();

  class Enemy3D {
    constructor(x, z, weaponType = 'pistol', rotY = Math.PI, spawnY = 0, modelType = 'soldadoNegro', isBoss = false, bossName = '') {
      this.position = new THREE.Vector3(x, spawnY || 0, z);
      this.velY = 0;
      this.weaponType = weaponType;
      this.modelType = modelType || 'soldadoNegro';
      this.isBoss = !!isBoss;
      this.bossName = bossName || 'COMANDANTE CRONAL';
      this.bossVolleyCount = 0;
      this.rotY = rotY;
      this.moveAngle = rotY;
      // Dirección preferida de rodeo y detector de atasco para rodear pilares/bloques con fluidez
      this.flankSign = Math.random() < 0.5 ? 1 : -1;
      this.activeRamp = null;
      this.stuckCheckTimer = 0;
      this.lastStuckCheckPos = new THREE.Vector3(x, spawnY || 0, z);

      // Escalado por dificultad seleccionada + Sector infinito
      const isHeavy = this.modelType === 'soldadoGris';
      const diffSpeed = (currentDifficultyConfig && currentDifficultyConfig.enemySpeedMod) ? currentDifficultyConfig.enemySpeedMod : 1.0;
      const diffHp    = (currentDifficultyConfig && currentDifficultyConfig.enemyHpMod) ? currentDifficultyConfig.enemyHpMod : 1.0;
      const sectorSpeed = 1 + Math.max(0, currentSector - 1) * 0.12;
      const sectorHp    = 1 + Math.max(0, currentSector - 1) * 0.25;
      const totalMod = currentMapDifficultyMod * diffSpeed * sectorSpeed;

      this.speed = (this.isBoss ? 3.55 : (isHeavy ? 3.85 : 4.25)) * totalMod;
      this.radius = this.isBoss ? 0.72 : (isHeavy ? 0.58 : 0.52);

      // Salud en escala porcentual: 100 Negro, 120 Gris Heavy, 420 Jefe Comandante Cronal
      const baseHp = this.isBoss ? 420 : (isHeavy ? 120 : 100);
      this.hp = Math.round(baseHp * diffHp * sectorHp);
      this.maxHp = this.hp;
      this.hitFlashTimer = 0;

      // Combate, recarga, aturdimiento y animación de muerte
      this.state = 'idle';
      this.ammoInMag = this.isBoss ? 10 : 6;
      this.maxAmmoInMag = this.ammoInMag;
      this.isReloading = false;
      this.reloadTimer = 0;
      this.hitStaggerTimer = 0;
      this.isDying = false;
      this.deathTimer = 0;

      this.telegraphTimer = 0;
      const baseTelegraph = this.isBoss ? 0.52 : (this.weaponType === 'sniper' ? 0.65 : (this.weaponType === 'smg' ? 0.42 : (this.weaponType === 'rifle' ? 0.45 : 0.58)));
      this.telegraphDuration = baseTelegraph / totalMod;
      this.cooldownTimer = (this.isBoss ? 0.9 : 1.0) + Math.random() * 0.6;
      const baseCooldown = this.isBoss ? 0.78 : (this.weaponType === 'smg' ? 0.80 : (this.weaponType === 'rifle' ? 0.85 : (this.weaponType === 'sniper' ? 1.45 : 1.05)));
      this.cooldownDuration = baseCooldown / totalMod;

      // Contenedor raíz del enemigo
      this.mesh = new THREE.Group();
      this.mesh.position.copy(this.position);
      this.mesh.rotation.y = this.rotY;

      this.isRigged = false;
      this.mixer = null;
      this.actions = {};
      this.currentAnim = null;
      this.soldierMats = [];
      this.rightHandBone = null;
      this.heldGun = null;
      this.fallbackGroup = null;

      // Material de respaldo (cristal rojo) si el GLB aún está cargando
      const eGeos = getSharedEnemyGeos();
      this.crystalMat = new THREE.MeshStandardMaterial({
        color: 0x990518,
        emissive: 0xbb0a22,
        emissiveIntensity: 0.65,
        roughness: 0.15,
        metalness: 0.85,
        flatShading: true
      });

      // Intentar montar inmediatamente el Soldado Negro 3D animado; si aún precarga, crear respaldo temporal
      if (!this.applyRiggedSoldierModel()) {
        this.buildCrystalFallback(eGeos);
      }

      // Láser 3D telegrafiado
      const laserGeo = new THREE.BufferGeometry().setFromPoints([
        new THREE.Vector3(0, 0, 0),
        new THREE.Vector3(0, 0, 1)
      ]);
      this.laserMat = new THREE.LineBasicMaterial({
        color: 0xff2052,
        transparent: true,
        opacity: 0
      });
      this.laserLine = new THREE.Line(laserGeo, this.laserMat);
      this.laserLine.visible = false;
      scene.add(this.laserLine);

      // Barra 3D porcentual de salud sobre la cabeza (2 planos ligeros -> menos draw calls)
      this.healthPipsGroup = new THREE.Group();
      this.healthPipsGroup.position.set(0, this.isBoss ? 2.82 : (this.modelType === 'soldadoGris' ? 2.24 : 2.12), 0);
      if (this.isBoss) this.healthPipsGroup.scale.set(1.55, 1.35, 1);
      const hpBg = new THREE.Mesh(eGeos.hpBgGeo, eGeos.hpBgMat);
      this.hpFillMat = new THREE.MeshBasicMaterial({ color: this.isBoss ? 0xfacc15 : (isHeavy ? 0x38bdf8 : 0xff2a55), side: THREE.DoubleSide });
      this.hpFillMesh = new THREE.Mesh(eGeos.hpFillGeo, this.hpFillMat);
      this.hpFillMesh.position.set(-0.39, 0, 0.006);
      this.healthPipsGroup.add(hpBg, this.hpFillMesh);
      this.mesh.add(this.healthPipsGroup);

      scene.add(this.mesh);
    }

    buildCrystalFallback(eGeos) {
      this.fallbackGroup = new THREE.Group();
      const torso = new THREE.Mesh(eGeos.torsoGeo, this.crystalMat);
      torso.position.y = 1.15;
      torso.castShadow = !forceMobileMode;
      const head = new THREE.Mesh(eGeos.headGeo, this.crystalMat);
      head.position.y = 1.72;
      head.castShadow = !forceMobileMode;
      const legL = new THREE.Mesh(eGeos.legGeo, this.crystalMat);
      legL.position.set(-0.16, 0.4, 0);
      const legR = legL.clone();
      legR.position.x = 0.16;
      const arm = new THREE.Mesh(eGeos.armGeo, this.crystalMat);
      arm.position.set(0.35, 1.2, 0.25);
      const gun = createWeaponMesh3D(this.weaponType, false, 'crimson');
      gun.scale.setScalar(0.92);
      if (gun.userData.muzzleForwardSign !== 1) gun.rotation.y = Math.PI;
      gun.position.set(0.35, 1.2, 0.45);
      this.heldGun = gun;
      this.fallbackGroup.add(torso, head, legL, legR, arm, gun);
      this.mesh.add(this.fallbackGroup);
    }

    applyRiggedSoldierModel() {
      if (this.isRigged) return true;
      const entry = enemyGLBCache.get(this.modelType) || enemyGLBCache.get('soldadoNegro');
      if (!entry || !entry.scene) return false;

      if (this.fallbackGroup) {
        this.mesh.remove(this.fallbackGroup);
        this.fallbackGroup = null;
      }

      const cloned = cloneSkinnedGLTFScene(entry.scene);
      const bossScaleMult = this.isBoss ? 1.28 : 1.0;
      const finalScale = entry.normScale * bossScaleMult;
      cloned.scale.setScalar(finalScale);
      cloned.position.y = -entry.minY * finalScale;

      this.soldierMats = [];
      this.rightHandBone = null;

      const isNegro = (this.modelType === 'soldadoNegro');
      const isBossMat = this.isBoss;
      const cloneSoldierMat = (oldMat, isSkinned) => {
        let newMat;
        if (oldMat && oldMat.map) {
          newMat = oldMat.clone();
          if (isSkinned) newMat.skinning = true;
          if (newMat.isMeshStandardMaterial) {
            newMat.roughness = isBossMat ? 0.42 : (isNegro ? 0.65 : 0.72);
            newMat.metalness = isBossMat ? 0.36 : (isNegro ? 0.08 : 0.10);
            if (isBossMat) {
              newMat.color.setHex(0xffe0a3);
              newMat.emissive = new THREE.Color(0x6b2c08);
              newMat.emissiveIntensity = 0.28;
              newMat.userData.baseEmissiveHex = 0x6b2c08;
              newMat.userData.baseEmissiveIntensity = 0.28;
            } else {
              newMat.emissiveMap = newMat.map;
              newMat.emissive = new THREE.Color(0xffffff);
              const emInt = isNegro ? 0.30 : 0.10;
              newMat.emissiveIntensity = emInt;
              newMat.userData.baseEmissiveHex = 0xffffff;
              newMat.userData.baseEmissiveIntensity = emInt;
            }
          }
        } else if (oldMat && oldMat.isMaterial) {
          newMat = oldMat.clone();
          if (isSkinned) newMat.skinning = true;
          if (newMat.emissive) {
            newMat.userData.baseEmissiveHex = newMat.emissive.getHex();
            newMat.userData.baseEmissiveIntensity = newMat.emissiveIntensity || 0;
          }
        } else {
          newMat = forceMobileMode
            ? new THREE.MeshLambertMaterial({ color: 0x1a1d24, skinning: !!isSkinned })
            : new THREE.MeshStandardMaterial({
                color: 0x1a1d24,
                emissive: 0x050608,
                emissiveIntensity: 0.15,
                roughness: 0.78,
                metalness: 0.12,
                skinning: !!isSkinned
              });
          newMat.userData.baseEmissiveHex = 0x050608;
          newMat.userData.baseEmissiveIntensity = 0.15;
        }
        this.soldierMats.push(newMat);
        return newMat;
      };

      cloned.traverse((obj) => {
        if (obj.isBone && !this.rightHandBone && obj.name && obj.name.toLowerCase().endsWith('righthand')) {
          this.rightHandBone = obj;
        }
        if (obj.isMesh || obj.isSkinnedMesh) {
          obj.castShadow = !forceMobileMode;
          obj.receiveShadow = !forceMobileMode;
          obj.frustumCulled = false; // Evita que desaparezca al moverse los huesos fuera del bbox inicial
          if (Array.isArray(obj.material)) {
            obj.material = obj.material.map((m) => cloneSoldierMat(m, !!obj.isSkinnedMesh));
          } else {
            obj.material = cloneSoldierMat(obj.material, !!obj.isSkinnedMesh);
          }
        }
      });

      this.soldierRoot = cloned;
      this.mesh.add(cloned);

      // Configurar AnimationMixer con los 5 clips de Mixamo ANTES de montar el arma
      // para medir la orientación real del hueso de la mano derecha en la pose 'idle'
      this.mixer = new THREE.AnimationMixer(cloned);
      this.actions = {};
      for (const [k, clip] of Object.entries(entry.clips)) {
        if (clip) {
          this.actions[k] = this.mixer.clipAction(clip);
        }
      }

      this.isRigged = true;
      this.playAnim('idle', 0.01, false);
      // Evaluar el primer frame de 'idle' para calibrar exactamente el anclaje del arma en la mano
      this.mixer.update(0.016);
      this.mesh.updateMatrixWorld(true);

      // Pegar el arma del enemigo al hueso de la mano derecha calibrada exactamente a +Z (al frente) y +Y (arriba)
      const displayGunType = (this.weaponType === 'boss') ? 'plasma' : this.weaponType;
      const heldGun = createWeaponMesh3D(displayGunType, false, this.isBoss ? 'gold' : 'crimson');
      this.heldGun = heldGun;
      const isPlusZWeapon = (heldGun.userData && heldGun.userData.muzzleForwardSign === 1);

      if (this.rightHandBone) {
        const gunMount = new THREE.Group();
        gunMount.name = 'enemy_hand_gun_mount';
        this.rightHandBone.getWorldScale(_enemyTmpBoneScale);
        const worldBoneScale = Math.max(0.0005, _enemyTmpBoneScale.x);
        const boneScaleComp = 1.0 / worldBoneScale;
        gunMount.scale.setScalar(0.94 * boneScaleComp);

        // Calcular orientación exacta de mixamorig:RightHand en el espacio local del soldado (this.mesh)
        // Así funciona idéntico tanto en soldadoNegro como en soldadoGris sin importar el roll del esqueleto
        const meshWorldQuat = new THREE.Quaternion();
        const handWorldQuat = new THREE.Quaternion();
        this.mesh.getWorldQuaternion(meshWorldQuat);
        this.rightHandBone.getWorldQuaternion(handWorldQuat);
        const invHandInMeshQuat = meshWorldQuat.clone().invert().multiply(handWorldQuat).invert();

        // Armas 2D rígidas (pistol/shotgun) ya apuntan a +Z (rotY=0); armas 3D/GLB apuntan a -Z (rotY=PI)
        const targetInMeshQuat = new THREE.Quaternion().setFromEuler(
          new THREE.Euler(0, isPlusZWeapon ? 0 : Math.PI, 0, 'YXZ')
        );
        gunMount.quaternion.copy(invHandInMeshQuat).multiply(targetInMeshQuat);

        // Desplazar la empuñadura al centro real de la palma (en metros del soldado proyectados al hueso)
        const palmOffset = new THREE.Vector3(0.024, 0.020, 0.072);
        palmOffset.applyQuaternion(invHandInMeshQuat).multiplyScalar(boneScaleComp);
        gunMount.position.copy(palmOffset);

        // Compensar suavemente el offsetY negativo de modelos GLB diseñados para cámara FPS (rifle/smg/plasma)
        if (!isPlusZWeapon && WEAPON_GLB_CONFIG[displayGunType] && WEAPON_GLB_CONFIG[displayGunType].offsetY < -0.08) {
          heldGun.position.y += Math.abs(WEAPON_GLB_CONFIG[displayGunType].offsetY) * 0.25;
        }

        gunMount.add(heldGun);
        this.rightHandBone.add(gunMount);
      } else {
        heldGun.scale.setScalar(0.94);
        if (!isPlusZWeapon) heldGun.rotation.y = Math.PI;
        heldGun.position.set(0.32, 1.25, 0.48);
        this.mesh.add(heldGun);
      }
      return true;
    }

    playAnim(name, fadeSec = 0.16, loopOnce = false) {
      if (!this.mixer || !this.actions[name]) return;
      if (this.currentAnim === name && !loopOnce) return;
      const nextAct = this.actions[name];
      const prevAct = this.currentAnim ? this.actions[this.currentAnim] : null;
      nextAct.reset();
      nextAct.setLoop(loopOnce ? THREE.LoopOnce : THREE.LoopRepeat, loopOnce ? 1 : Infinity);
      nextAct.clampWhenFinished = loopOnce;
      if (prevAct && prevAct !== nextAct) {
        prevAct.fadeOut(fadeSec);
        nextAct.fadeIn(fadeSec).play();
      } else {
        nextAct.play();
      }
      this.currentAnim = name;
    }

    getGunMuzzleWorldPos(outVec) {
      if (this.rightHandBone) {
        this.rightHandBone.getWorldPosition(outVec);
        outVec.x += Math.sin(this.rotY) * 0.28;
        outVec.y += 0.06;
        outVec.z += Math.cos(this.rotY) * 0.28;
        return outVec;
      }
      return outVec.set(
        this.position.x + Math.cos(this.rotY) * 0.35 + Math.sin(this.rotY) * 0.66,
        this.position.y + 1.24,
        this.position.z - Math.sin(this.rotY) * 0.35 + Math.cos(this.rotY) * 0.66
      );
    }

    setHitFlash(active) {
      if (this.isRigged && this.soldierMats.length > 0) {
        for (let i = 0; i < this.soldierMats.length; i++) {
          const m = this.soldierMats[i];
          if (m.emissive) {
            const baseHex = (m.userData && m.userData.baseEmissiveHex !== undefined) ? m.userData.baseEmissiveHex : 0x050608;
            const baseInt = (m.userData && m.userData.baseEmissiveIntensity !== undefined) ? m.userData.baseEmissiveIntensity : 0.15;
            m.emissive.setHex(active ? 0xff3b3b : baseHex);
            m.emissiveIntensity = active ? 0.95 : baseInt;
          }
        }
      } else if (this.crystalMat) {
        this.crystalMat.color.setHex(active ? 0xffffff : 0x990518);
        this.crystalMat.emissive.setHex(active ? 0xffffff : 0xbb0a22);
      }
    }

    takeDamage(amount = 22, impactDir = null) {
      if (this.isDying) return false;
      const isCrit = (Math.random() < 0.22 || amount >= 55);
      const actualDmg = isCrit ? Math.round(amount * 1.5) : Math.round(amount);
      this.hp = Math.max(0, this.hp - actualDmg);
      this.hitFlashTimer = 0.18;
      this.setHitFlash(true);

      if (impactDir) {
        const knockback = Math.min(0.62, 0.14 + (actualDmg / 100) * 0.55);
        const nextX = this.position.x + impactDir.x * knockback;
        const nextZ = this.position.z + impactDir.z * knockback;
        this.position.x = nextX;
        resolveCircleAABBCollision(this.position, this.radius, 'x', this.position.y);
        this.position.z = nextZ;
        resolveCircleAABBCollision(this.position, this.radius, 'z', this.position.y);
        if (currentRoomBounds) {
          this.position.x = Math.max(currentRoomBounds.minX, Math.min(currentRoomBounds.maxX, this.position.x));
          this.position.z = Math.max(currentRoomBounds.minZ, Math.min(currentRoomBounds.maxZ, this.position.z));
        }
        for (let d = 0; d < 5; d++) {
          debrisParticles.push(new DebrisParticle3D(this.position.clone().add(new THREE.Vector3(0, 1.2, 0)), impactDir.clone().negate()));
        }
      }

      window.chronoAudio.playEnemyHurt();
      triggerHitmarker(actualDmg, this.position.clone().add(new THREE.Vector3(0, 1.4, 0)), isCrit, false);

      // Actualizar barra 3D porcentual de salud sobre el enemigo y barra superior de Jefe si aplica
      if (this.hpFillMesh && this.hpFillMat) {
        const pct = Math.max(0, Math.min(1, this.hp / Math.max(1, this.maxHp)));
        this.hpFillMesh.scale.x = Math.max(0.001, pct);
        this.hpFillMesh.visible = pct > 0;
        if (pct <= 0.28) this.hpFillMat.color.setHex(0xfef08a);
        else if (pct <= 0.58) this.hpFillMat.color.setHex(0xf59e0b);
      }
      if (this.isBoss) updateBossHUD();

      if (this.hp <= 0) {
        this.shatter(impactDir);
        return true;
      }

      // Animación de reacción al impacto (el Jefe es más resistente al aturdimiento)
      this.hitStaggerTimer = this.isBoss ? 0.18 : 0.45;
      this.telegraphTimer = 0;
      if (this.laserLine) this.laserLine.visible = false;
      if (this.isRigged && !this.isReloading) {
        this.playAnim('hit', 0.08, true);
      }
      return false;
    }

    shatter(impactDir) {
      window.chronoAudio.playCrystalShatter();

      // Recompensa inmediata en monedas por cada soldado abatido (+5 Negro / +8 Heavy / +120 Jefe Final!)
      const killReward = this.isBoss ? 120 : ((this.modelType === 'soldadoGris') ? 8 : 5);
      awardMatchCoins(killReward, this.isBoss ? 'JEFE' : (this.modelType === 'soldadoGris' ? 'HEAVY' : 'BAJA'));
      if (this.isBoss) updateBossHUD(true);

      // Soltar arma cargada al suelo en el mismo piso del soldado
      dropEnemyWeapon3D(this);

      if (this.isRigged && this.actions.death) {
        // Muerte animada real de Mixamo en cámara lenta con Bullet-Time
        this.isDying = true;
        this.deathTimer = 2.6;
        if (this.laserLine) this.laserLine.visible = false;
        if (this.healthPipsGroup) this.healthPipsGroup.visible = false;
        if (this.heldGun) this.heldGun.visible = false;
        this.setHitFlash(false);
        this.playAnim('death', 0.10, true);
        dyingEnemies.push(this);

        // Chispas de impacto sutiles al caer
        const origin = this.position.clone().add(new THREE.Vector3(0, 1.1, 0));
        for (let s = 0; s < 8; s++) {
          sparkParticles.push(new SparkParticle3D(origin, impactDir || new THREE.Vector3(0, 1, 0)));
        }
        return;
      }

      // Respaldo cristalino si el GLB no cargó
      const origin = this.position.clone().add(new THREE.Vector3(0, 1.1, 0));
      for (let s = 0; s < 24; s++) {
        crystalShards.push(new CrystalShard3D(origin, impactDir));
      }
      this.destroy();
    }

    updateDeath(dt, timeScale) {
      const scaledDt = dt * Math.max(0.05, timeScale);
      if (this.mixer) {
        this.mixer.update(scaledDt);
      }
      // Gravedad real también durante la animación de muerte (nunca queda flotando en bordes)
      const supY = getSupportHeightAt(this.position.x, this.position.z, this.radius, this.position.y, 0.22);
      if (this.position.y > supY + 0.04) {
        this.velY -= 20.0 * scaledDt;
        this.position.y = Math.max(supY, this.position.y + this.velY * scaledDt);
        if (this.position.y <= supY) this.velY = 0;
        if (this.mesh) this.mesh.position.y = this.position.y;
      }
      this.deathTimer -= scaledDt;
      if (this.deathTimer <= 0) {
        this.destroy();
        return true;
      }
      return false;
    }

    destroy() {
      if (this.laserLine) {
        scene.remove(this.laserLine);
        if (this.laserLine.geometry) this.laserLine.geometry.dispose();
        if (this.laserMat) this.laserMat.dispose();
        this.laserLine = null;
      }
      if (this.mixer) {
        this.mixer.stopAllAction();
        this.mixer = null;
      }
      if (this.soldierMats && this.soldierMats.length > 0) {
        this.soldierMats.forEach((m) => { if (m && m.dispose) m.dispose(); });
        this.soldierMats = [];
      }
      if (this.crystalMat) {
        this.crystalMat.dispose();
        this.crystalMat = null;
      }
      if (this.hpFillMat) {
        this.hpFillMat.dispose();
        this.hpFillMat = null;
      }
      if (this.mesh) {
        scene.remove(this.mesh);
        this.mesh = null;
      }
    }

    // Aplica gravedad real y soporte de rampas/pasarelas (evita que ningún enemigo quede flotando)
    applyVerticalPhysics(scaledDt) {
      const supportY = getSupportHeightAt(this.position.x, this.position.z, this.radius, this.position.y, 0.22);
      if (this.position.y > supportY + 0.08) {
        this.velY -= 20.0 * scaledDt;
        this.position.y += this.velY * scaledDt;
        if (this.position.y <= supportY) {
          this.position.y = supportY;
          this.velY = 0;
        }
      } else if (supportY <= this.position.y + 0.68) {
        this.position.y = supportY;
        this.velY = 0;
      }
    }

    // Comprueba si un paso en ángulo dado está libre de muros, cuñas de rampa, abismos y otros enemigos
    probeEnemyDirection(angle, lookDist, allowDrop = false) {
      const sinA = Math.sin(angle);
      const cosA = Math.cos(angle);
      const rCheck = this.radius + 0.08;
      let curY = this.position.y;
      let penalty = 0;

      for (let s = 1; s <= 2; s++) {
        const d = lookDist * (s * 0.5);
        const px = this.position.x + sinA * d;
        const pz = this.position.z + cosA * d;

        if (currentRoomBounds) {
          if (px < currentRoomBounds.minX + 0.1 || px > currentRoomBounds.maxX - 0.1 ||
              pz < currentRoomBounds.minZ + 0.1 || pz > currentRoomBounds.maxZ - 0.1) {
            return -999;
          }
        }

        // Bloques/muros sólidos a la altura actual del enemigo
        for (let i = 0; i < mapColliders.length; i++) {
          const box = mapColliders[i];
          if (box.max.y <= curY + 0.44 || box.min.y >= curY + 1.85) continue;
          if (px + rCheck > box.min.x && px - rCheck < box.max.x &&
              pz + rCheck > box.min.z && pz - rCheck < box.max.z) {
            return -999;
          }
        }

        // Cuña sólida y barandas de las rampas (solo transitables si ya estás a la altura de la superficie)
        for (let i = 0; i < walkableRamps.length; i++) {
          const r = walkableRamps[i];
          if (px + rCheck > r.minX && px - rCheck < r.maxX &&
              pz + rCheck > r.minZ && pz - rCheck < r.maxZ) {
            const cx = Math.max(r.minX, Math.min(r.maxX, px));
            const cz = Math.max(r.minZ, Math.min(r.maxZ, pz));
            const surfY = getRampSurfaceY(r, cx, cz);
            if (curY < surfY - 0.52) return -999;
          }
          if (r.railSide) {
            const rMinX = r.railSide < 0 ? (r.minX - 0.34) : r.maxX;
            const rMaxX = r.railSide < 0 ? r.minX : (r.maxX + 0.34);
            if (px + rCheck > rMinX && px - rCheck < rMaxX &&
                pz + rCheck > r.minZ && pz - rCheck < r.maxZ) {
              const cz = Math.max(r.minZ, Math.min(r.maxZ, pz));
              const surfY = getRampSurfaceY(r, (rMinX + rMaxX) * 0.5, cz);
              if (curY < surfY + 0.58 && curY + 1.85 > r.yStart) return -999;
            }
          }
        }

        // Comprobar continuidad de suelo / rampa (no caminar ciegamente al vacío del 2.º piso)
        const nextY = getSupportHeightAt(px, pz, this.radius, curY, 0.22);
        if (Math.abs(nextY - curY) > 0.72) {
          if (!allowDrop) return -999;
          penalty += 1.5;
        }
        curY = nextY;

        // Separación suave entre soldados para que flanqueen y no se amontonen
        for (let i = 0; i < enemies.length; i++) {
          const other = enemies[i];
          if (!other || other === this || other.isDying) continue;
          if (Math.abs(other.position.y - curY) > 1.5) continue;
          const odx = px - other.position.x;
          const odz = pz - other.position.z;
          const odSq = odx * odx + odz * odz;
          if (odSq < 1.55) {
            penalty += (1.55 - odSq) * 1.1;
          }
        }
      }
      return -penalty;
    }

    // Decide el punto objetivo táctico (usa rampas para subir/bajar de piso y rodea obstáculos)
    getNavigationTarget(pPos) {
      const playerFeetY = (player && player.feetY !== undefined) ? player.feetY : Math.max(0, pPos.y - PLAYER_HEIGHT);
      const enemyUpper = this.position.y > 1.5;
      const playerUpper = playerFeetY > 1.5;

      // Comprobar si ya estamos subiendo/bajando una rampa
      let currentRamp = null;
      for (let i = 0; i < walkableRamps.length; i++) {
        const r = walkableRamps[i];
        if (this.position.x >= r.minX - 0.15 && this.position.x <= r.maxX + 0.15 &&
            this.position.z >= r.minZ - 0.25 && this.position.z <= r.maxZ + 0.25 &&
            this.position.y > 0.25 && this.position.y < 3.0) {
          currentRamp = r;
          break;
        }
      }

      if (enemyUpper !== playerUpper && walkableRamps.length > 0) {
        // Elegir (y recordar) la mejor rampa para cambiar de nivel hacia el jugador
        if (!this.activeRamp || !walkableRamps.includes(this.activeRamp)) {
          let bestRamp = walkableRamps[0];
          let bestScore = Infinity;
          for (let i = 0; i < walkableRamps.length; i++) {
            const r = walkableRamps[i];
            const entryX = enemyUpper ? r.topX : r.bottomX;
            const entryZ = enemyUpper ? r.topZ : r.bottomZ;
            const exitX  = enemyUpper ? r.bottomX : r.topX;
            const exitZ  = enemyUpper ? r.bottomZ : r.topZ;
            const dToEntry = Math.hypot(entryX - this.position.x, entryZ - this.position.z);
            const dExitToPlayer = Math.hypot(pPos.x - exitX, pPos.z - exitZ);
            const score = dToEntry + dExitToPlayer * 0.55;
            if (score < bestScore) {
              bestScore = score;
              bestRamp = r;
            }
          }
          this.activeRamp = bestRamp;
        }

        const r = this.activeRamp;
        if (enemyUpper) {
          // Bajar del 2.º piso por la rampa elegida
          const inRampX = (this.position.x >= r.minX + 0.35 && this.position.x <= r.maxX - 0.35);
          const nearTop = Math.hypot(r.topX - this.position.x, r.topZ - this.position.z) < 1.35;
          if (currentRamp === r || (inRampX && nearTop)) {
            return { x: r.bottomX, z: r.bottomZ, forceMove: true };
          }
          // Si vamos de la galería Norte hacia la rampa Oeste o Este, pasar primero por la esquina de la pasarela
          if (this.position.z < -8.6 && r.topZ > -8.0) {
            const cornerX = r.topX;
            const cornerZ = -11.4;
            if (Math.abs(this.position.x - cornerX) > 1.8) {
              return { x: cornerX, z: cornerZ, forceMove: true };
            }
          }
          return { x: r.topX, z: r.topZ, forceMove: true };
        } else {
          // Subir del 1.er piso al 2.º piso por la rampa elegida
          const inRampX = (this.position.x >= r.minX + 0.35 && this.position.x <= r.maxX - 0.35);
          const nearBottom = Math.hypot(r.bottomX - this.position.x, r.bottomZ - this.position.z) < 1.4;
          if (currentRamp === r || (inRampX && nearBottom)) {
            return { x: r.topX, z: r.topZ, forceMove: true };
          }
          return { x: r.bottomX, z: r.bottomZ, forceMove: true };
        }
      }

      // Ya estamos en el mismo piso que el jugador: si aún estamos sobre la rampa, terminar de salir de ella
      if (currentRamp) {
        const destX = playerUpper ? currentRamp.topX : currentRamp.bottomX;
        const destZ = playerUpper ? currentRamp.topZ : currentRamp.bottomZ;
        return { x: destX, z: destZ, forceMove: true };
      }

      this.activeRamp = null;
      return { x: pPos.x, z: pPos.z, forceMove: false };
    }

    update(dt, timeScale) {
      const scaledDt = dt * timeScale;

      // Avanzar animaciones del esqueleto sincronizadas con el Bullet-Time
      if (this.mixer) {
        this.mixer.update(scaledDt);
      }

      // Gravedad real en todo momento (incluso al recibir daño, recargar o cruzar un borde)
      this.applyVerticalPhysics(scaledDt);

      // Destello tras impacto
      if (this.hitFlashTimer > 0) {
        this.hitFlashTimer -= scaledDt;
        if (this.hitFlashTimer <= 0) {
          this.setHitFlash(false);
        }
      }

      this.mesh.position.set(this.position.x, this.position.y, this.position.z);
      if (this.isTrainingDummy) return;
      if (!player) return;

      const pPos = player.position;
      const dx = pPos.x - this.position.x;
      const dz = pPos.z - this.position.z;
      const distToPlayer = Math.sqrt(dx * dx + dz * dz);

      // Comprobar línea de visión directa en 3D (respeta bloques y cuñas de rampa)
      _enemyRayStart.set(this.position.x, this.position.y + 1.45, this.position.z);
      _enemyRayTarget.set(pPos.x, pPos.y - 0.15, pPos.z);
      const hasLOS = checkLineOfSight3D(_enemyRayStart, _enemyRayTarget);

      // 1) Si está aturdido por un impacto
      if (this.hitStaggerTimer > 0) {
        this.hitStaggerTimer -= scaledDt;
        this.laserLine.visible = false;
        return;
      }

      // 2) Si está recargando su cargador (animación Reload de Mixamo)
      if (this.isReloading) {
        this.reloadTimer -= scaledDt;
        this.laserLine.visible = false;
        if (this.reloadTimer <= 0) {
          this.isReloading = false;
          this.ammoInMag = this.maxAmmoInMag;
          this.cooldownTimer = 0.35;
          this.playAnim('idle', 0.16, false);
        }
        return;
      }

      // 3) Navegación táctica inteligente: rampas entre pisos + rodeo fluido de bloques y pilares
      const nav = this.getNavigationTarget(pPos);
      const navDx = nav.x - this.position.x;
      const navDz = nav.z - this.position.z;
      const distToNav = Math.hypot(navDx, navDz);

      let isWalking = false;
      const desiredDist = nav.forceMove ? 0.45 : (hasLOS ? 5.2 : 1.5);
      if (distToNav > desiredDist) {
        const desiredAngle = Math.atan2(navDx, navDz);
        const s = this.flankSign;
        const offsets = [0, s * 0.44, -s * 0.44, s * 0.90, -s * 0.90, s * 1.38, -s * 1.38, s * 1.92, -s * 1.92, s * 2.45, -s * 2.45];
        const lookDist = nav.forceMove ? 1.15 : 1.45;

        let bestAngle = null;
        let bestScore = -999;
        for (let i = 0; i < offsets.length; i++) {
          const candAngle = desiredAngle + offsets[i];
          const clearScore = this.probeEnemyDirection(candAngle, lookDist, false);
          if (clearScore > -900) {
            // Preferir dirección hacia objetivo + ligera preferencia por el flanco activo para rodear sin zigzaguear
            const alignBonus = Math.cos(offsets[i]) * 1.5;
            const sideBias = (offsets[i] * s > 0) ? 0.12 : 0;
            const total = alignBonus + sideBias + clearScore;
            if (total > bestScore) {
              bestScore = total;
              bestAngle = candAngle;
            }
          }
        }

        if (bestAngle !== null) {
          // Suavizar el giro del rumbo para rodear esquinas sin sacudidas
          let moveDiff = bestAngle - this.moveAngle;
          while (moveDiff > Math.PI) moveDiff -= Math.PI * 2;
          while (moveDiff < -Math.PI) moveDiff += Math.PI * 2;
          this.moveAngle += moveDiff * Math.min(1, 10.0 * scaledDt + 0.12);

          const enemyMoveSpeed = this.speed * (hasLOS && !nav.forceMove ? 0.56 : 0.90);
          const prevX = this.position.x;
          const prevZ = this.position.z;
          this.position.x += Math.sin(this.moveAngle) * enemyMoveSpeed * scaledDt;
          resolveCircleAABBCollision(this.position, this.radius, 'x', this.position.y);
          this.position.z += Math.cos(this.moveAngle) * enemyMoveSpeed * scaledDt;
          resolveCircleAABBCollision(this.position, this.radius, 'z', this.position.y);

          if (currentRoomBounds) {
            this.position.x = Math.max(currentRoomBounds.minX, Math.min(currentRoomBounds.maxX, this.position.x));
            this.position.z = Math.max(currentRoomBounds.minZ, Math.min(currentRoomBounds.maxZ, this.position.z));
          }

          // Reaplicar gravedad / altura de rampa tras el paso
          this.applyVerticalPhysics(scaledDt);

          const moved = Math.hypot(this.position.x - prevX, this.position.z - prevZ);
          if (moved > 0.004 * Math.max(0.1, timeScale)) {
            isWalking = true;
          }

          // Detector de atasco: si lleva 0.5s avanzando muy poco, cambia de lado de rodeo
          this.stuckCheckTimer += scaledDt;
          if (this.stuckCheckTimer >= 0.50) {
            const prog = Math.hypot(this.position.x - this.lastStuckCheckPos.x, this.position.z - this.lastStuckCheckPos.z);
            if (prog < 0.28) {
              this.flankSign = -this.flankSign;
            }
            this.lastStuckCheckPos.copy(this.position);
            this.stuckCheckTimer = 0;
          }
        } else {
          // Completamente rodeado: invertir flanco en el siguiente frame
          this.flankSign = -this.flankSign;
        }
      }

      // Orientación natural: apuntar al jugador si lo ve, o mirar hacia donde camina al rodear cobertura/rampas
      const aimAngle = Math.atan2(dx, dz);
      const desiredFacing = (hasLOS || !isWalking) ? aimAngle : this.moveAngle;
      let angleDiff = desiredFacing - this.rotY;
      while (angleDiff > Math.PI) angleDiff -= Math.PI * 2;
      while (angleDiff < -Math.PI) angleDiff += Math.PI * 2;
      this.rotY += angleDiff * Math.min(1, 9.5 * scaledDt + 0.05);
      this.mesh.rotation.y = this.rotY;

      this.mesh.position.set(this.position.x, this.position.y, this.position.z);
      if (this.healthPipsGroup && camera) {
        this.healthPipsGroup.lookAt(camera.position);
      }
      if (this.isRigged) {
        this.playAnim(isWalking ? 'walk' : 'idle', 0.16, false);
      }

      // 4) Apuntado con láser telegrafiado y disparo real
      if (hasLOS) {
        if (this.cooldownTimer > 0) {
          this.cooldownTimer -= scaledDt;
          this.laserLine.visible = false;
        } else {
          this.state = 'aiming';
          this.telegraphTimer += scaledDt;
          const progress = Math.min(1.0, this.telegraphTimer / this.telegraphDuration);

          this.getGunMuzzleWorldPos(_enemyGunWorldPos);
          const positions = this.laserLine.geometry.attributes.position.array;
          positions[0] = _enemyGunWorldPos.x;
          positions[1] = _enemyGunWorldPos.y;
          positions[2] = _enemyGunWorldPos.z;
          positions[3] = pPos.x;
          positions[4] = pPos.y - 0.18;
          positions[5] = pPos.z;
          this.laserLine.geometry.attributes.position.needsUpdate = true;

          const blink = Math.sin(progress * Math.PI * 16) > 0 || progress > 0.8;
          this.laserMat.opacity = blink ? 0.95 : 0.35;
          this.laserLine.visible = true;

          if (this.telegraphTimer >= this.telegraphDuration) {
            this.shoot();
            this.telegraphTimer = 0;
            this.laserLine.visible = false;
            this.ammoInMag--;
            if (this.ammoInMag <= 0) {
              this.isReloading = true;
              this.reloadTimer = 2.4;
              if (this.isRigged) this.playAnim('reload', 0.16, true);
            } else {
              this.cooldownTimer = this.cooldownDuration;
            }
          }
        }
      } else {
        this.laserLine.visible = false;
        this.telegraphTimer = Math.max(0, this.telegraphTimer - scaledDt * 2);
        if (this.cooldownTimer > 0) this.cooldownTimer -= scaledDt;
      }
    }

    shoot() {
      if (!player) return;

      const playerTarget = player.position.clone().add(new THREE.Vector3(0, -0.18, 0));
      const gunTip = this.getGunMuzzleWorldPos(new THREE.Vector3());
      const shootDir = playerTarget.clone().sub(gunTip).normalize();

      if (this.weaponType === 'pistol') {
        shootDir.x += (Math.random() - 0.5) * 0.05;
        shootDir.z += (Math.random() - 0.5) * 0.05;
        shootDir.normalize();
        bullets.push(new Bullet3D(gunTip, shootDir, 28, true, 'pistol', 0xff2052));
        window.chronoAudio.playPistol();

      } else if (this.weaponType === 'shotgun') {
        for (let i = 0; i < 5; i++) {
          const spreadDir = shootDir.clone();
          spreadDir.x += (Math.random() - 0.5) * 0.14;
          spreadDir.y += (Math.random() - 0.5) * 0.1;
          spreadDir.z += (Math.random() - 0.5) * 0.14;
          spreadDir.normalize();
          bullets.push(new Bullet3D(gunTip, spreadDir, 26 + Math.random() * 4, true, 'shotgun', 0xff2052));
        }
        window.chronoAudio.playShotgun();

      } else if (this.weaponType === 'smg') {
        for (let r = 0; r < 4; r++) {
          setTimeout(() => {
            if (gameState !== 'playing' || !enemies.includes(this) || this.isDying) return;
            const rDir = shootDir.clone();
            rDir.x += (Math.random() - 0.5) * 0.09;
            rDir.y += (Math.random() - 0.5) * 0.05;
            rDir.z += (Math.random() - 0.5) * 0.09;
            rDir.normalize();
            bullets.push(new Bullet3D(gunTip, rDir, 36, true, 'smg', 0xff2052));
            window.chronoAudio.playRifle();
          }, r * 78);
        }

      } else if (this.weaponType === 'rifle') {
        for (let r = 0; r < 3; r++) {
          setTimeout(() => {
            if (gameState !== 'playing' || !enemies.includes(this)) return;
            const rDir = shootDir.clone();
            rDir.x += (Math.random() - 0.5) * 0.06;
            rDir.z += (Math.random() - 0.5) * 0.06;
            rDir.normalize();
            bullets.push(new Bullet3D(gunTip, rDir, 34, true, 'rifle', 0xff2052));
            window.chronoAudio.playRifle();
          }, r * 110);
        }

      } else if (this.weaponType === 'sniper') {
        bullets.push(new Bullet3D(gunTip, shootDir, 55, true, 'sniper', 0xff2052));
        window.chronoAudio.playSniper();

      } else if (this.weaponType === 'boss') {
        this.bossVolleyCount++;
        if (this.bossVolleyCount % 3 === 0) {
          // Orbe de plasma pesado dorado/magenta cada 3 ráfagas
          bullets.push(new Bullet3D(gunTip, shootDir, 24, true, 'plasma', 0xff0a85));
          window.chronoAudio.playPlasma();
        } else {
          // Ráfaga de 3 tiros en abanico dorado-carmesí
          const fanOffsets = [-0.07, 0, 0.07];
          for (let k = 0; k < fanOffsets.length; k++) {
            const bDir = shootDir.clone();
            const c = Math.cos(fanOffsets[k]), s = Math.sin(fanOffsets[k]);
            const nx = bDir.x * c - bDir.z * s;
            const nz = bDir.x * s + bDir.z * c;
            bDir.x = nx; bDir.z = nz;
            bDir.normalize();
            bullets.push(new Bullet3D(gunTip, bDir, 33, true, 'rifle', 0xfacc15));
          }
          window.chronoAudio.playRifle();
        }
      }
    }
  }

  // ========================================================
  // 7. CLASE BULLET 3D (PROYECTILES FLOTANTES CON ESTELA Y FANTASMAS CRONALES)
  // Geometrías y materiales compartidos (creados una sola vez por tipo/color, <=50 tris, 0 luces)
  // ========================================================
  const _bulletUpAxis = new THREE.Vector3(0, 1, 0);
  let _bulletSharedGeos = null;
  const _bulletSharedMats = new Map();

  function getBulletSharedGeos() {
    if (_bulletSharedGeos) return _bulletSharedGeos;

    // Helper: cuerpo de revolución a lo largo de +Y (dirección de avance de la bala)
    function latheBulletY(points, radialSegs) {
      const vecs = points.map(p => new THREE.Vector2(p[0], p[1]));
      return new THREE.LatheGeometry(vecs, radialSegs);
    }

    // 1. PISTOL: Bala corta con punta redondeada + estela corta (~49 triángulos en total)
    const pistolCore = latheBulletY([
      [0.044, -0.09],
      [0.046,  0.03],
      [0.032,  0.085],
      [0.000,  0.12]
    ], 6); // 18 tris

    const pistolHalo = latheBulletY([
      [0.062, -0.10],
      [0.064,  0.03],
      [0.000,  0.135]
    ], 5); // 10 tris

    const pistolTrail = latheBulletY([
      [0.000, -0.44],
      [0.048, -0.09]
    ], 5); // 5 tris

    const pistolGhost = latheBulletY([
      [0.038, -0.07],
      [0.040,  0.02],
      [0.000,  0.10]
    ], 4); // 8 tris por fantasma (x2 = 16 tris) -> 18 + 10 + 5 + 16 = 49 tris total

    // 2. RIFLE: Bala alargada con punta afilada + estela media (~49 triángulos en total)
    const rifleCore = latheBulletY([
      [0.034, -0.16],
      [0.036,  0.04],
      [0.000,  0.22]
    ], 6); // 18 tris

    const rifleHalo = latheBulletY([
      [0.050, -0.17],
      [0.052,  0.04],
      [0.000,  0.24]
    ], 5); // 10 tris

    const rifleTrail = latheBulletY([
      [0.000, -0.95],
      [0.040, -0.16]
    ], 5); // 5 tris

    const rifleGhost = latheBulletY([
      [0.030, -0.13],
      [0.032,  0.03],
      [0.000,  0.19]
    ], 4); // 8 tris por fantasma (x2 = 16 tris) -> 18 + 10 + 5 + 16 = 49 tris total

    // Geometrías compartidas para las demás balas (pendientes de rediseñar en el siguiente paso)
    const legacyPlasmaCore = new THREE.SphereGeometry(0.35 * 0.75, 8, 8);
    const legacyPlasmaHalo = new THREE.SphereGeometry(0.35 * 1.35, 8, 8);
    const legacyStdCore = new THREE.CylinderGeometry(0.16 * 0.75, 0.16 * 0.75, 0.42, 6);
    const legacyStdHalo = new THREE.CylinderGeometry(0.16 * 1.45, 0.16 * 1.45, 0.52, 6);
    const legacyShotgunCore = new THREE.CylinderGeometry(0.12 * 0.75, 0.12 * 0.75, 0.42, 6);
    const legacyShotgunHalo = new THREE.CylinderGeometry(0.12 * 1.45, 0.12 * 1.45, 0.52, 6);

    _bulletSharedGeos = {
      pistolCore,
      pistolHalo,
      pistolTrail,
      pistolGhost,
      rifleCore,
      rifleHalo,
      rifleTrail,
      rifleGhost,
      legacyPlasmaCore,
      legacyPlasmaHalo,
      legacyStdCore,
      legacyStdHalo,
      legacyShotgunCore,
      legacyShotgunHalo
    };
    return _bulletSharedGeos;
  }

  function getBulletSharedMat(hexColor, opacity = 1.0) {
    const opKey = Math.round(opacity * 100);
    const key = `${hexColor}_${opKey}`;
    if (_bulletSharedMats.has(key)) {
      return _bulletSharedMats.get(key);
    }
    const isTransparent = opKey < 100;
    const mat = new THREE.MeshBasicMaterial({
      color: hexColor,
      transparent: isTransparent,
      opacity: opacity,
      depthWrite: !isTransparent
    });
    _bulletSharedMats.set(key, mat);
    return mat;
  }

  class Bullet3D {
    constructor(pos, dir, speed, isEnemy, weaponType = 'pistol', hexColor = 0x00f0ff) {
      this.position = pos.clone();
      this.velocity = dir.clone().multiplyScalar(speed);
      this.speed = speed;
      this.isEnemy = isEnemy;
      this.weaponType = weaponType;
      this.hexColor = hexColor;
      this.radius = weaponType === 'plasma' ? 0.35 : (weaponType === 'shotgun' ? 0.12 : 0.16);
      this.lifeTime = weaponType === 'sniper' ? 1.8 : 2.5;
      this.damage = (weaponType === 'sniper' || weaponType === 'plasma') ? 2 : 1;
      this.hitEnemies = [];
      this.travelDist = 0;
      this.ghostMeshes = null;
      this.ghostBaseSpacing = 0.22;

      const geos = getBulletSharedGeos();
      const whiteMat = getBulletSharedMat(0xffffff, 1.0);

      // Malla 3D de la bala (sin luces por bala; comparte geometrías y materiales)
      this.mesh = new THREE.Group();

      if (!isEnemy && (weaponType === 'pistol' || weaponType === 'rifle')) {
        const isRifle = (weaponType === 'rifle');
        const coreGeo = isRifle ? geos.rifleCore : geos.pistolCore;
        const haloGeo = isRifle ? geos.rifleHalo : geos.pistolHalo;
        const trailGeo = isRifle ? geos.rifleTrail : geos.pistolTrail;
        const ghostGeo = isRifle ? geos.rifleGhost : geos.pistolGhost;

        // 1. Núcleo brillante blanco + recubrimiento energético del color de la skin/tema
        const coreMesh = new THREE.Mesh(coreGeo, whiteMat);
        const haloMesh = new THREE.Mesh(haloGeo, getBulletSharedMat(hexColor, 0.58));
        // 2. Estela detrás de la bala (corta en pistol, media en rifle)
        const trailMesh = new THREE.Mesh(trailGeo, getBulletSharedMat(hexColor, 0.32));
        this.mesh.add(coreMesh, haloMesh, trailMesh);

        // 3. Estela de "fantasmas" cronales (2 copias transparentes detrás, solo visuales)
        const ghost1 = new THREE.Mesh(ghostGeo, getBulletSharedMat(hexColor, 0.40));
        const ghost2 = new THREE.Mesh(ghostGeo, getBulletSharedMat(hexColor, 0.20));
        ghost1.scale.setScalar(0.92);
        ghost2.scale.setScalar(0.80);
        ghost1.position.set(0, -0.01, 0);
        ghost2.position.set(0, -0.02, 0);
        this.mesh.add(ghost1, ghost2);

        this.ghostMeshes = [ghost1, ghost2];
        this.ghostBaseSpacing = isRifle ? 0.34 : 0.22;
        this.mesh.quaternion.setFromUnitVectors(_bulletUpAxis, dir);

      } else if (weaponType === 'plasma') {
        const coreMesh = new THREE.Mesh(geos.legacyPlasmaCore, whiteMat);
        const haloMesh = new THREE.Mesh(geos.legacyPlasmaHalo, getBulletSharedMat(hexColor, 0.55));
        this.mesh.add(coreMesh, haloMesh);
      } else {
        const isShotgun = (weaponType === 'shotgun');
        const coreMesh = new THREE.Mesh(isShotgun ? geos.legacyShotgunCore : geos.legacyStdCore, whiteMat);
        const haloMesh = new THREE.Mesh(isShotgun ? geos.legacyShotgunHalo : geos.legacyStdHalo, getBulletSharedMat(hexColor, 0.50));
        this.mesh.add(coreMesh, haloMesh);
        this.mesh.quaternion.setFromUnitVectors(_bulletUpAxis, dir);
      }

      this.mesh.position.copy(this.position);
      this.light = null;

      scene.add(this.mesh);
    }

    update(dt, timeScale) {
      const scaledDt = dt * timeScale;
      this.lifeTime -= scaledDt;

      this.position.addScaledVector(this.velocity, scaledDt);
      this.travelDist += this.speed * scaledDt;
      this.mesh.position.copy(this.position);

      // Actualizar estela de fantasmas cronales (solo visuales, siempre detrás en -Y local = dirección contraria a velocity)
      if (this.ghostMeshes) {
        const slowFactor = Math.max(0, Math.min(1, 1.0 - timeScale));
        // En cámara lenta (4 %) se despliegan y ven claramente; a velocidad normal (100 %) se contraen
        const slowExpand = 0.28 + 0.72 * slowFactor;
        const showGhosts = this.travelDist > 0.05;
        for (let i = 0; i < this.ghostMeshes.length; i++) {
          const g = this.ghostMeshes[i];
          g.visible = showGhosts;
          if (showGhosts) {
            const desiredBack = this.ghostBaseSpacing * (i + 1) * slowExpand;
            const maxAllowedBack = this.travelDist * (i === 0 ? 0.45 : 0.85);
            g.position.y = -Math.min(desiredBack, maxAllowedBack);
          }
        }
      }

      // Colisión de bala contra muros 3D y cuñas sólidas bajo rampas
      let hitWallOrRamp = isPointInsideRampWedge(this.position);
      if (!hitWallOrRamp) {
        for (const box of mapColliders) {
          if (box.containsPoint(this.position)) {
            hitWallOrRamp = true;
            break;
          }
        }
      }
      if (hitWallOrRamp) {
        if (this.weaponType === 'plasma') {
          this.detonatePlasma();
        } else {
          for (let sp = 0; sp < 8; sp++) {
            sparkParticles.push(new SparkParticle3D(this.position, this.velocity.clone().negate().normalize()));
          }
        }
        this.destroy();
        return true;
      }

      // Comprobar si la bala sale fuera de los límites del mapa
      if (currentRoomBounds) {
        if (
          this.position.x < currentRoomBounds.minX - 0.8 ||
          this.position.x > currentRoomBounds.maxX + 0.8 ||
          this.position.z < currentRoomBounds.minZ - 0.8 ||
          this.position.z > currentRoomBounds.maxZ + 0.8
        ) {
          if (this.weaponType === 'plasma') {
            this.detonatePlasma();
          } else {
            for (let sp = 0; sp < 6; sp++) {
              sparkParticles.push(new SparkParticle3D(this.position, this.velocity.clone().negate().normalize()));
            }
          }
          this.destroy();
          return true;
        }
      }

      // Colisión contra entidades
      if (this.isEnemy) {
        // Bala enemiga contra Jugador (daño porcentual escalado por arma, dificultad y Sector)
        if (player && this.position.distanceTo(player.position) < (player.radius + this.radius + 0.4)) {
          const enemyDmgMap = { pistol: 18, smg: 12, rifle: 15, shotgun: 10, sniper: 45, plasma: 35 };
          const baseDmg = enemyDmgMap[this.weaponType] || 18;
          const diffDmg = (currentDifficultyConfig && currentDifficultyConfig.enemyDmgMod) ? currentDifficultyConfig.enemyDmgMod : 1.0;
          const sectorDmg = 1 + Math.max(0, currentSector - 1) * 0.12;
          player.takeDamage(Math.max(4, Math.round(baseDmg * diffDmg * sectorDmg)));
          this.destroy();
          return true;
        }
      } else {
        // Bala del jugador contra Enemigos (escala 100% realista por arma)
        const playerDmgMap = { pistol: 22, smg: 16, rifle: 24, shotgun: 16, sniper: 65, plasma: 55 };
        const shotDmg = playerDmgMap[this.weaponType] || 22;
        for (let i = enemies.length - 1; i >= 0; i--) {
          const en = enemies[i];
          const dist = this.position.distanceTo(en.position.clone().add(new THREE.Vector3(0, 1.1, 0)));
          if (dist < (en.radius + this.radius + 0.5)) {
            if (this.weaponType === 'plasma') {
              this.detonatePlasma();
              this.destroy();
              return true;
            } else if (this.weaponType === 'sniper') {
              if (!this.hitEnemies.includes(en)) {
                this.hitEnemies.push(en);
                if (en.takeDamage(shotDmg, this.velocity.clone().normalize())) {
                  enemies.splice(i, 1);
                  checkVictory();
                }
              }
            } else {
              if (en.takeDamage(shotDmg, this.velocity.clone().normalize())) {
                enemies.splice(i, 1);
                checkVictory();
              }
              this.destroy();
              return true;
            }
          }
        }
      }

      if (this.lifeTime <= 0) {
        this.destroy();
        return true;
      }
      return false;
    }

    detonatePlasma() {
      window.chronoAudio.playPlasma();
      triggerScreenRedFlash(0.35);

      for (let j = enemies.length - 1; j >= 0; j--) {
        const en = enemies[j];
        if (this.position.distanceTo(en.position.clone().add(new THREE.Vector3(0, 1.1, 0))) <= 4.2) {
          if (en.takeDamage(55, en.position.clone().sub(this.position).normalize())) {
            enemies.splice(j, 1);
            checkVictory();
          }
        }
      }
    }

    destroy() {
      if (this.light) scene.remove(this.light);
      if (this.mesh) scene.remove(this.mesh);
    }
  }

  // ========================================================
  // 8. CLASE THROWN WEAPON 3D (ARMA LANZADA GIRATORIA)
  // ========================================================
  class ThrownWeapon3D {
    constructor(pos, dir, speed, weaponData) {
      this.position = pos.clone();
      this.velocity = dir.clone().multiplyScalar(speed);
      this.weapon = weaponData;
      this.radius = 0.55;
      this.isLethal = true;

      this.mesh = new THREE.Group();
      const wType = this.weapon ? this.weapon.type : 'pistol';
      // Usar el mismo modelo rígido 3D en el aire para todas las armas (incluida la pistola)
      this.worldSprite = null;
      const model = createWeaponMesh3D(wType, false, currentGlobalTheme);
      model.scale.setScalar(wType === 'pistol' ? 1.25 : 1.2);
      if (wType === 'pistol') model.position.z = -0.12;
      this.mesh.add(model);
      this.mesh.rotation.set(0.15, 0.55, 0.22);
      this.mesh.position.copy(this.position);
      scene.add(this.mesh);
    }

    update(dt, timeScale) {
      const scaledDt = dt * timeScale;
      const prevPos = this.position.clone();
      // Gravedad sutil para que el arma lanzada dibuje un arco real y caiga dentro de la sala
      this.velocity.y -= 13.5 * scaledDt;
      this.position.addScaledVector(this.velocity, scaledDt);
      this.velocity.multiplyScalar(Math.pow(0.92, scaledDt * 60));

      if (this.worldSprite && this.worldSprite.material) {
        this.worldSprite.material.rotation += 13 * scaledDt;
      } else {
        this.mesh.rotation.x += 16 * scaledDt;
        this.mesh.rotation.y += 14 * scaledDt;
      }
      this.mesh.position.copy(this.position);

      const currentSpeed = this.velocity.length();
      if (currentSpeed < 6) this.isLethal = false;

      if (this.isLethal) {
        for (let i = enemies.length - 1; i >= 0; i--) {
          const en = enemies[i];
          const dist = this.position.distanceTo(en.position.clone().add(new THREE.Vector3(0, 1.1, 0)));
          if (dist < (en.radius + this.radius)) {
            if (en.takeDamage(100, this.velocity.clone().normalize())) {
              enemies.splice(i, 1);
              checkVictory();
            }
            this.position.copy(prevPos);
            this.settleOnFloor();
            return true;
          }
        }
      }

      if (isPointInsideRampWedge(this.position)) {
        this.position.copy(prevPos);
        this.settleOnFloor();
        return true;
      }

      for (const box of mapColliders) {
        if (box.containsPoint(this.position)) {
          this.position.copy(prevPos);
          this.settleOnFloor();
          return true;
        }
      }

      if (currentRoomBounds) {
        const margin = 0.65;
        if (
          this.position.x < currentRoomBounds.minX + margin ||
          this.position.x > currentRoomBounds.maxX - margin ||
          this.position.z < currentRoomBounds.minZ + margin ||
          this.position.z > currentRoomBounds.maxZ - margin
        ) {
          this.position.x = Math.max(currentRoomBounds.minX + margin, Math.min(currentRoomBounds.maxX - margin, prevPos.x));
          this.position.z = Math.max(currentRoomBounds.minZ + margin, Math.min(currentRoomBounds.maxZ - margin, prevPos.z));
          this.settleOnFloor();
          return true;
        }
      }

      if (this.position.y <= 0.35 || currentSpeed < 1.5) {
        this.settleOnFloor();
        return true;
      }
      return false;
    }

    settleOnFloor() {
      let sx = this.position.x;
      let sz = this.position.z;
      if (currentRoomBounds) {
        const margin = 0.65;
        sx = Math.max(currentRoomBounds.minX + margin, Math.min(currentRoomBounds.maxX - margin, sx));
        sz = Math.max(currentRoomBounds.minZ + margin, Math.min(currentRoomBounds.maxZ - margin, sz));
      }
      const floorY = getSupportHeightAt(sx, sz, 0.35, Math.max(0, this.position.y - 0.1));
      const gw = new GroundWeapon3D(
        sx,
        sz,
        this.weapon.type,
        this.weapon.name,
        this.weapon.ammo,
        this.weapon.maxAmmo,
        0.45,
        this.weapon.reserveAmmo,
        floorY
      );
      groundWeapons.push(gw);
      this.destroy();
    }

    destroy() {
      if (this.worldSprite && this.worldSprite.material) {
        this.worldSprite.material.dispose();
      }
      if (this.mesh) scene.remove(this.mesh);
    }
  }

  // ========================================================
  // 9. CLASE GROUND WEAPON 3D (ARMAS RECOGIBLES EN EL SUELO)
  // ========================================================
  class GroundWeapon3D {
    constructor(x, z, type, name, ammo, maxAmmo, pickupDelay = 0, reserveAmmo = undefined, baseY = 0) {
      this.baseY = baseY || 0;
      this.position = new THREE.Vector3(x, this.baseY + 0.50, z);
      this.type = type;
      this.name = name;
      this.ammo = ammo;
      this.maxAmmo = maxAmmo;
      this.reserveAmmo = reserveAmmo;
      this.pickupDelay = pickupDelay || 0;
      this.rotY = Math.random() * Math.PI * 2;
      this.bobTimer = Math.random() * Math.PI * 2;
      this.hopAnim = 0; // Para animación de salto al salir del cofre

      let hexColor = 0x00f0ff;
      if (type === 'shotgun') hexColor = 0xf59e0b;
      else if (type === 'smg') hexColor = 0x38bdf8;
      else if (type === 'rifle') hexColor = 0x10b981;
      else if (type === 'sniper') hexColor = 0xa855f7;
      else if (type === 'plasma') hexColor = 0xff0a85;

      this.mesh = new THREE.Group();
      // Mismo modelo rígido 3D que el enemigo y el resto de armas (rotación limpia centrada sobre el aro)
      this.worldSprite = null;
      const model = createWeaponMesh3D(type, false, currentGlobalTheme);
      model.scale.setScalar(type === 'pistol' ? 1.35 : 1.25);
      if (type === 'pistol') model.position.z = -0.12;
      else if (type === 'shotgun') model.position.z = -0.22;
      else if (type === 'smg') model.position.z = -0.08;
      model.rotation.z = 0.22;
      this.mesh.add(model);
      this.mesh.position.copy(this.position);

      // Halo sutil en el suelo para distinguir al instante cualquier arma caída
      const ringGeo = new THREE.RingGeometry(0.24, 0.31, 24);
      const ringMat = new THREE.MeshBasicMaterial({
        color: hexColor,
        transparent: true,
        opacity: 0.62,
        side: THREE.DoubleSide
      });
      this.floorRing = new THREE.Mesh(ringGeo, ringMat);
      this.floorRing.rotation.x = -Math.PI / 2;
      this.floorRing.position.set(x, this.baseY + 0.035, z);
      scene.add(this.floorRing);

      if (!isMobileDevice && groundWeapons.length < 3) {
        this.light = new THREE.PointLight(hexColor, 0.9, 2.5);
        this.light.position.set(x, this.baseY + 0.55, z);
        scene.add(this.light);
      } else {
        this.light = null;
      }

      scene.add(this.mesh);
    }

    update(dt) {
      if (this.pickupDelay > 0) {
        this.pickupDelay = Math.max(0, this.pickupDelay - dt);
      }
      if (this.hopAnim > 0) {
        this.hopAnim = Math.max(0, this.hopAnim - dt * 2.2);
        const arc = Math.sin(this.hopAnim * Math.PI) * 0.9;
        this.mesh.position.y = this.baseY + 0.50 + arc;
        if (this.worldSprite && this.worldSprite.material) {
          this.worldSprite.material.rotation += dt * 7.0;
        } else {
          this.mesh.rotation.y += dt * 8.0;
          this.mesh.rotation.x += dt * 4.0;
        }
      } else {
        this.bobTimer += dt * 3.2;
        this.rotY += dt * 1.6;
        if (this.worldSprite && this.worldSprite.material) {
          this.worldSprite.material.rotation = 0.14 + Math.sin(this.bobTimer * 0.8) * 0.10;
        } else {
          this.mesh.rotation.y = this.rotY;
          this.mesh.rotation.x = 0;
        }
        this.mesh.position.y = this.baseY + 0.50 + Math.sin(this.bobTimer) * 0.08;
      }
      if (this.floorRing) {
        const s = 0.94 + Math.sin(this.bobTimer * 1.2) * 0.08;
        this.floorRing.scale.set(s, s, 1);
      }
      if (this.light) this.light.position.y = this.mesh.position.y + 0.15;
      if (this.mesh && this.mesh.children[0]) {
        const model = this.mesh.children[0];
        if (model.userData && model.userData.updatePlasma) {
          model.userData.updatePlasma(dt, this.ammo, false, 0, 1);
        }
      }
    }

    destroy() {
      if (this.light) scene.remove(this.light);
      if (this.floorRing) {
        scene.remove(this.floorRing);
        this.floorRing.geometry.dispose();
        this.floorRing.material.dispose();
      }
      if (this.worldSprite && this.worldSprite.material) {
        this.worldSprite.material.dispose();
      }
      if (this.mesh) scene.remove(this.mesh);
    }
  }

  // ========================================================
  // 10. CLASE CYBER CHEST 3D (COFRES CRONOGRÁFICOS BLINDADOS 3D)
  // ========================================================
  let _sharedChestAssets = null;
  function getSharedChestAssets() {
    if (_sharedChestAssets) return _sharedChestAssets;

    const navyArmorMat = applyFortniteShader(createStylizedPBR(0x111a2e, 0x000000, 0, 0.36, 0.45), { edge: 0.72, grad: 0.20, rim: 0.24 });
    const darkObsidianMat = applyFortniteShader(createStylizedPBR(0x090d18, 0x000000, 0, 0.55, 0.30), { edge: 0.55, grad: 0.16, rim: 0.15 });
    const ivoryPlateMat = applyFortniteShader(createStylizedPBR(0xd9c7a0, 0x000000, 0, 0.32, 0.22), { edge: 0.78, grad: 0.22, rim: 0.26 });
    const chronoGoldMat = applyFortniteShader(createStylizedPBR(0xf59e0b, 0x92400e, 0.22, 0.24, 0.86), { edge: 0.82, grad: 0.14, rim: 0.28 });
    const copperTrimMat = applyFortniteShader(createStylizedPBR(0xd97706, 0x7c2d12, 0.16, 0.28, 0.80), { edge: 0.75, grad: 0.14, rim: 0.22 });
    const neonCyanMat = new THREE.MeshBasicMaterial({ color: 0x00f0ff });
    const neonGoldMat = new THREE.MeshBasicMaterial({ color: 0xffea00 });

    _sharedChestAssets = {
      navyArmorMat,
      darkObsidianMat,
      ivoryPlateMat,
      chronoGoldMat,
      copperTrimMat,
      neonCyanMat,
      neonGoldMat,
      // Geometrías reutilizables
      plinthGeo: new THREE.BoxGeometry(1.58, 0.12, 1.04),
      footGeo: new THREE.BoxGeometry(0.24, 0.16, 0.24),
      lowerHullGeo: new THREE.BoxGeometry(1.44, 0.52, 0.90),
      wallFBGeo: new THREE.BoxGeometry(1.44, 0.24, 0.10),
      wallLRGeo: new THREE.BoxGeometry(0.10, 0.24, 0.70),
      ivoryPanelFBGeo: new THREE.BoxGeometry(1.12, 0.40, 0.04),
      ivoryPanelSideGeo: new THREE.BoxGeometry(0.04, 0.38, 0.58),
      cornerPillarGeo: new THREE.BoxGeometry(0.14, 0.72, 0.14),
      pillarNeonGeo: new THREE.BoxGeometry(0.035, 0.54, 0.15),
      goldBeltGeo: new THREE.BoxGeometry(1.50, 0.08, 0.96),
      cyanBeltGeo: new THREE.BoxGeometry(1.48, 0.028, 0.94),
      handleBracketGeo: new THREE.BoxGeometry(0.06, 0.10, 0.08),
      handleBarGeo: new THREE.CylinderGeometry(0.022, 0.022, 0.34, 10),
      interiorTrayGeo: new THREE.BoxGeometry(1.18, 0.05, 0.64),
      interiorRailGeo: new THREE.BoxGeometry(1.06, 0.03, 0.04),
      coreCrystalGeo: new THREE.OctahedronGeometry(0.14, 0),
      // Geometrías de la Tapa Abovedada
      lidBaseGeo: new THREE.BoxGeometry(1.48, 0.12, 0.94),
      lidDomeMidGeo: new THREE.BoxGeometry(1.34, 0.12, 0.78),
      lidDomeTopGeo: new THREE.BoxGeometry(1.14, 0.08, 0.56),
      lidArchGeo: new THREE.BoxGeometry(0.12, 0.24, 0.96),
      lidSpineGeo: new THREE.BoxGeometry(0.88, 0.04, 0.10),
      hingeCylGeo: new THREE.CylinderGeometry(0.055, 0.055, 0.22, 12),
      // Geometrías de la Cerradura de Reloj Chrono
      lockHousingGeo: new THREE.CylinderGeometry(0.21, 0.23, 0.07, 16),
      lockDialGeo: new THREE.CylinderGeometry(0.15, 0.15, 0.08, 16),
      gearRingGeo: new THREE.TorusGeometry(0.16, 0.022, 8, 20),
      gearToothGeo: new THREE.BoxGeometry(0.045, 0.38, 0.04),
      gearHubGeo: new THREE.CylinderGeometry(0.04, 0.04, 0.10, 12),
      handHourGeo: new THREE.BoxGeometry(0.024, 0.10, 0.02),
      handMinGeo: new THREE.BoxGeometry(0.018, 0.14, 0.02),
      ringGeo: new THREE.RingGeometry(0.36, 0.44, 32),
      outerRingGeo: new THREE.RingGeometry(0.48, 0.51, 6)
    };
    return _sharedChestAssets;
  }

  class CyberChest3D {
    constructor(x, z, loot, baseY = 0) {
      this.position = new THREE.Vector3(x, baseY || 0, z);
      this.loot = loot || { type: 'rifle', name: 'RIFLE DE ASALTO', ammo: 24, maxAmmo: 24 };
      this.isOpened = false;
      this.openAnim = 0;
      this.holdProgress = 0;
      this.requiredHoldTime = 1.1;
      this.animTime = Math.random() * Math.PI * 2;

      const A = getSharedChestAssets();

      // Grupo raíz del Cofre 3D
      this.group = new THREE.Group();
      this.group.position.copy(this.position);

      // 1. ZÓCALO TÁCTICO Y PATAS DE ANCLAJE (BASE PLINTH)
      const plinth = new THREE.Mesh(A.plinthGeo, A.darkObsidianMat);
      plinth.position.y = 0.06;
      plinth.castShadow = !forceMobileMode;
      plinth.receiveShadow = !forceMobileMode;
      this.group.add(plinth);

      for (const sx of [-0.68, 0.68]) {
        for (const sz of [-0.42, 0.42]) {
          const foot = new THREE.Mesh(A.footGeo, A.copperTrimMat);
          foot.position.set(sx, 0.08, sz);
          this.group.add(foot);
        }
      }

      // 2. CASCO PRINCIPAL ACORAZADO CON CAVIDAD INTERIOR REAL
      const lowerHull = new THREE.Mesh(A.lowerHullGeo, A.navyArmorMat);
      lowerHull.position.y = 0.36;
      lowerHull.castShadow = !forceMobileMode;
      lowerHull.receiveShadow = !forceMobileMode;
      this.group.add(lowerHull);

      // Paredes del borde superior (crean el hueco interior al abrir la tapa)
      const wallF = new THREE.Mesh(A.wallFBGeo, A.navyArmorMat);
      wallF.position.set(0, 0.72, 0.40);
      const wallB = new THREE.Mesh(A.wallFBGeo, A.navyArmorMat);
      wallB.position.set(0, 0.72, -0.40);
      const wallL = new THREE.Mesh(A.wallLRGeo, A.navyArmorMat);
      wallL.position.set(-0.67, 0.72, 0);
      const wallR = new THREE.Mesh(A.wallLRGeo, A.navyArmorMat);
      wallR.position.set(0.67, 0.72, 0);
      this.group.add(wallF, wallB, wallL, wallR);

      // Paneles blindados en Marfil/Titanio (contraste Chrono Bullet)
      for (const sz of [-0.455, 0.455]) {
        const panelFB = new THREE.Mesh(A.ivoryPanelFBGeo, A.ivoryPlateMat);
        panelFB.position.set(0, 0.44, sz);
        this.group.add(panelFB);
      }
      for (const sx of [-0.725, 0.725]) {
        const panelSide = new THREE.Mesh(A.ivoryPanelSideGeo, A.ivoryPlateMat);
        panelSide.position.set(sx, 0.44, 0);
        this.group.add(panelSide);
      }

      // 4 Pilares esquineros blindados en Cobre/Oro con venas de neón turquesa
      for (const sx of [-0.69, 0.69]) {
        for (const sz of [-0.42, 0.42]) {
          const pillar = new THREE.Mesh(A.cornerPillarGeo, A.copperTrimMat);
          pillar.position.set(sx, 0.48, sz);
          const neonStrip = new THREE.Mesh(A.pillarNeonGeo, A.neonCyanMat);
          neonStrip.position.set(sx, 0.48, sz);
          this.group.add(pillar, neonStrip);
        }
      }

      // Cinturón perimetral dorado + línea de energía turquesa bajo la unión de la tapa
      const goldBelt = new THREE.Mesh(A.goldBeltGeo, A.chronoGoldMat);
      goldBelt.position.y = 0.78;
      const cyanBelt = new THREE.Mesh(A.cyanBeltGeo, A.neonCyanMat);
      cyanBelt.position.y = 0.73;
      this.group.add(goldBelt, cyanBelt);

      // Asas mecánicas laterales
      for (const sx of [-0.75, 0.75]) {
        const b1 = new THREE.Mesh(A.handleBracketGeo, A.copperTrimMat);
        b1.position.set(sx, 0.48, -0.14);
        const b2 = new THREE.Mesh(A.handleBracketGeo, A.copperTrimMat);
        b2.position.set(sx, 0.48, 0.14);
        const bar = new THREE.Mesh(A.handleBarGeo, A.chronoGoldMat);
        bar.rotation.x = Math.PI / 2;
        bar.position.set(sx + (sx > 0 ? 0.03 : -0.03), 0.48, 0);
        this.group.add(b1, b2, bar);
      }

      // 3. CÁMARA DE ENERGÍA INTERIOR (VISIBLE AL ABRIR EL COFRE)
      const tray = new THREE.Mesh(A.interiorTrayGeo, A.darkObsidianMat);
      tray.position.y = 0.63;
      const rail1 = new THREE.Mesh(A.interiorRailGeo, A.neonCyanMat);
      rail1.position.set(0, 0.66, -0.18);
      const rail2 = new THREE.Mesh(A.interiorRailGeo, A.neonCyanMat);
      rail2.position.set(0, 0.66, 0.18);
      this.group.add(tray, rail1, rail2);

      // Cristal de energía flotante en el interior del cofre
      this.interiorCrystal = new THREE.Mesh(A.coreCrystalGeo, A.neonGoldMat);
      this.interiorCrystal.position.set(0, 0.76, 0);
      this.group.add(this.interiorCrystal);

      // 4. TAPA ABOVEDADA ARTICULADA (VAULTED SCI-FI LID)
      this.lidGroup = new THREE.Group();
      this.lidGroup.position.set(0, 0.82, -0.46);

      const lidBase = new THREE.Mesh(A.lidBaseGeo, A.navyArmorMat);
      lidBase.position.set(0, 0.06, 0.46);
      lidBase.castShadow = !forceMobileMode;

      const lidDomeMid = new THREE.Mesh(A.lidDomeMidGeo, A.ivoryPlateMat);
      lidDomeMid.position.set(0, 0.16, 0.46);

      const lidDomeTop = new THREE.Mesh(A.lidDomeTopGeo, A.navyArmorMat);
      lidDomeTop.position.set(0, 0.24, 0.46);

      // Arcos de refuerzo dorados sobre la tapa abovedada
      for (const archX of [-0.46, 0.46]) {
        const arch = new THREE.Mesh(A.lidArchGeo, A.chronoGoldMat);
        arch.position.set(archX, 0.13, 0.46);
        this.lidGroup.add(arch);
      }

      // Cresta central emisiva turquesa en el lomo de la tapa
      const lidSpine = new THREE.Mesh(A.lidSpineGeo, A.neonCyanMat);
      lidSpine.position.set(0, 0.275, 0.46);

      // Bisagras cilíndricas traseras de cobre pesado
      for (const hx of [-0.46, 0.46]) {
        const hinge = new THREE.Mesh(A.hingeCylGeo, A.copperTrimMat);
        hinge.rotation.z = Math.PI / 2;
        hinge.position.set(hx, 0.02, 0.02);
        this.lidGroup.add(hinge);
      }

      this.lidGroup.add(lidBase, lidDomeMid, lidDomeTop, lidSpine);
      this.group.add(this.lidGroup);

      // 5. CERRADURA DE RELOJ CRONOGRÁFICO 3D (FRONTAL Y TRASERA)
      this.clockGears = [];
      this.clockHands = [];
      for (const sideZ of [1, -1]) {
        const lockGroup = new THREE.Group();
        lockGroup.position.set(0, 0.78, sideZ * 0.48);
        if (sideZ < 0) lockGroup.rotation.y = Math.PI;

        const housing = new THREE.Mesh(A.lockHousingGeo, A.copperTrimMat);
        housing.rotation.x = Math.PI / 2;

        const dial = new THREE.Mesh(A.lockDialGeo, A.neonCyanMat);
        dial.rotation.x = Math.PI / 2;

        // Engranaje rotatorio dorado de 8 dientes
        const gearRotor = new THREE.Group();
        gearRotor.position.z = 0.03;
        const gearRing = new THREE.Mesh(A.gearRingGeo, A.chronoGoldMat);
        gearRotor.add(gearRing);
        for (let t = 0; t < 4; t++) {
          const tooth = new THREE.Mesh(A.gearToothGeo, A.chronoGoldMat);
          tooth.rotation.z = (t * Math.PI) / 4;
          gearRotor.add(tooth);
        }
        this.clockGears.push(gearRotor);

        // Manecillas del reloj en oro brillante
        const handsGroup = new THREE.Group();
        handsGroup.position.z = 0.048;
        const hub = new THREE.Mesh(A.gearHubGeo, A.darkObsidianMat);
        hub.rotation.x = Math.PI / 2;
        const handH = new THREE.Mesh(A.handHourGeo, A.neonGoldMat);
        handH.position.set(0.025, 0.03, 0.02);
        handH.rotation.z = -0.6;
        const handM = new THREE.Mesh(A.handMinGeo, A.chronoGoldMat);
        handM.position.set(-0.02, 0.05, 0.02);
        handM.rotation.z = 0.4;
        handsGroup.add(hub, handH, handM);
        this.clockHands.push(handsGroup);

        lockGroup.add(housing, dial, gearRotor, handsGroup);
        this.group.add(lockGroup);
      }

      // 6. ANILLO HOLOGRÁFICO 3D DE PROGRESO RADIAL
      this.ringMat = new THREE.MeshBasicMaterial({
        color: 0x00f0ff,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0
      });
      this.ringMesh = new THREE.Mesh(A.ringGeo, this.ringMat);
      this.ringMesh.position.y = 1.65;

      this.outerRingMat = new THREE.MeshBasicMaterial({
        color: 0xfbbf24,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0
      });
      this.outerRingMesh = new THREE.Mesh(A.outerRingGeo, this.outerRingMat);
      this. ringMesh.add(this.outerRingMesh);
      this.group.add(this.ringMesh);

      if (!isMobileDevice) {
        this.light = new THREE.PointLight(0x00f0ff, 1.35, 5.2);
        this.light.position.set(0, 1.05, 0);
        this.group.add(this.light);
      } else {
        this.light = null;
      }

      scene.add(this.group);
    }

    update(dt) {
      this.animTime += dt;

      if (this.isOpened) {
        // Animación suave de apertura de la tapa abovedada y levitación del cristal interior
        if (this.openAnim < 1.0) {
          this.openAnim = Math.min(1.0, this.openAnim + dt * 4.2);
          const easeOut = 1 - Math.pow(1 - this.openAnim, 3);
          this.lidGroup.rotation.x = -easeOut * 1.95;
        }
        if (this.interiorCrystal) {
          this.interiorCrystal.rotation.y += dt * 3.5;
          this.interiorCrystal.rotation.x += dt * 1.8;
          this.interiorCrystal.position.y = 0.85 + Math.sin(this.animTime * 4.0) * 0.08;
        }
        return;
      }

      // Giro mecánico continuo del engranaje Chrono (acelera hasta 12x al cargar la apertura)
      const spinSpeed = 0.8 + this.holdProgress * 14.0;
      for (let i = 0; i < this.clockGears.length; i++) {
        this.clockGears[i].rotation.z += dt * spinSpeed;
      }
      for (let i = 0; i < this.clockHands.length; i++) {
        this.clockHands[i].rotation.z -= dt * (spinSpeed * 1.6);
      }

      if (!player) return;

      const isAimed = (this === aimedChestTarget);
      if (isAimed) {
        this.ringMesh.lookAt(camera.position);
        this.outerRingMesh.rotation.z -= dt * (1.8 + this.holdProgress * 8.0);

        const isHolding = keys.KeyE || isHoldingTouchChest;
        if (isHolding) {
          this.holdProgress = Math.min(1.0, this.holdProgress + dt / this.requiredHoldTime);
          window.chronoAudio.playChestCharging(this.holdProgress);

          this.ringMat.color.setHex(0xffea00);
          this.ringMat.opacity = 0.90;
          this.outerRingMat.opacity = 0.75;
          this.ringMesh.scale.setScalar(0.82 + this.holdProgress * 0.42);

          if (this.holdProgress >= 1.0) {
            this.open();
          }
        } else {
          this.holdProgress = Math.max(0, this.holdProgress - dt * 2.8);
          this.ringMat.color.setHex(0x00f0ff);
          this.ringMat.opacity = 0.50;
          this.outerRingMat.opacity = 0.35;
          this.ringMesh.scale.setScalar(0.82 + Math.sin(this.animTime * 4.0) * 0.04);
        }
      } else {
        this.holdProgress = Math.max(0, this.holdProgress - dt * 3.5);
        this.ringMat.opacity = 0;
        this.outerRingMat.opacity = 0;
      }
    }

    open() {
      if (this.isOpened) return;
      this.isOpened = true;
      window.chronoAudio.playChestUnlock();
      awardMatchCoins(12, 'COFRE');
      this.ringMat.opacity = 0;
      this.outerRingMat.opacity = 0;
      if (this.light) {
        this.light.color.setHex(0xffea00);
        this.light.intensity = 2.2;
      }

      // Ráfaga de chispas doradas al desbloquear la cerradura Chrono
      const burstOrigin = new THREE.Vector3(this.position.x, this.position.y + 0.9, this.position.z);
      for (let s = 0; s < 10; s++) {
        sparkParticles.push(new SparkParticle3D(burstOrigin, new THREE.Vector3(0, 1, 0)));
      }

      // ARMAS SORTEADAS EN LOS COFRES
      const chestLootPool = [
        { type: 'smg', name: 'SUBFUSIL VECTOR', ammo: 30, maxAmmo: 30, weight: 28 },
        { type: 'rifle', name: 'FUSIL DE ASALTO M4', ammo: 30, maxAmmo: 30, weight: 26 },
        { type: 'shotgun', name: 'ESCOPETA DE COMBATE', ammo: 6, maxAmmo: 6, weight: 24 },
        { type: 'sniper', name: 'FRANCOTIRADOR PESADO', ammo: 5, maxAmmo: 5, weight: 14 },
        { type: 'plasma', name: 'CAÑÓN DE PLASMA HEAVY', ammo: 5, maxAmmo: 5, weight: 10 }
      ];

      const totalWeight = chestLootPool.reduce((acc, it) => acc + it.weight, 0);
      let rand = Math.random() * totalWeight;
      let chosenLoot = chestLootPool[0];
      for (const item of chestLootPool) {
        if (rand < item.weight) {
          chosenLoot = item;
          break;
        }
        rand -= item.weight;
      }

      // Soltar arma recompensada que salta fuera del cofre con animación (en su mismo piso)
      const groundW = new GroundWeapon3D(
        this.position.x,
        this.position.z + 1.25,
        chosenLoot.type,
        chosenLoot.name,
        chosenLoot.ammo,
        chosenLoot.maxAmmo,
        0.2,
        undefined,
        this.position.y
      );
      groundW.hopAnim = 1.0;
      groundWeapons.push(groundW);

      if (player && (!player.weapon || player.weapon.ammo <= 0)) {
        player.weapon = { ...chosenLoot };
        player.updateViewWeaponModel();
        updateHUD();
        window.chronoAudio.playPickup();
      }
    }

    destroy() {
      if (this.group) scene.remove(this.group);
      if (this.ringMat) this.ringMat.dispose();
      if (this.outerRingMat) this.outerRingMat.dispose();
    }
  }

  // ========================================================
  // 11. CLASE CRYSTAL SHARD 3D (ESQUIRLAS DE CRISTAL ROJO - GEOMETRÍA COMPARTIDA)
  // ========================================================
  let _sharedShardGeo = null;
  let _sharedMuzzleStarGeo = null;
  let _sharedDebrisGeo = null;
  let _sharedDebrisMat = null;
  let _sharedSparkGeo = null;
  let _sharedSmokeGeo = null;

  class CrystalShard3D {
    constructor(origin, impactDir) {
      this.position = origin.clone();
      const speed = 4 + Math.random() * 9;

      this.velocity = new THREE.Vector3(
        (Math.random() - 0.5) * 2,
        Math.random() * 1.8 + 0.5,
        (Math.random() - 0.5) * 2
      ).normalize().multiplyScalar(speed);

      if (impactDir) {
        this.velocity.addScaledVector(impactDir, 3.5);
      }

      this.rotVel = new THREE.Vector3(
        (Math.random() - 0.5) * 18,
        (Math.random() - 0.5) * 18,
        (Math.random() - 0.5) * 18
      );

      this.lifeTime = 1.6 + Math.random() * 0.8;
      this.initialLife = this.lifeTime;

      if (!_sharedShardGeo) {
        _sharedShardGeo = new THREE.TetrahedronGeometry(1, 0);
      }
      const size = 0.08 + Math.random() * 0.14;
      const mat = new THREE.MeshLambertMaterial({
        color: 0xff2052,
        emissive: 0xff1535,
        emissiveIntensity: 0.55,
        transparent: true,
        opacity: 1.0
      });

      this.mesh = new THREE.Mesh(_sharedShardGeo, mat);
      this.mesh.scale.setScalar(size);
      this.mesh.position.copy(this.position);
      scene.add(this.mesh);
    }

    update(dt, timeScale) {
      const scaledDt = dt * timeScale;
      this.lifeTime -= scaledDt;

      this.velocity.y -= 9.8 * scaledDt;
      this.position.addScaledVector(this.velocity, scaledDt);

      if (this.position.y <= 0.05) {
        this.position.y = 0.05;
        this.velocity.y *= -0.4;
        this.velocity.x *= 0.7;
        this.velocity.z *= 0.7;
      }

      this.mesh.rotation.x += this.rotVel.x * scaledDt;
      this.mesh.rotation.y += this.rotVel.y * scaledDt;
      this.mesh.rotation.z += this.rotVel.z * scaledDt;
      this.mesh.position.copy(this.position);

      this.mesh.material.opacity = Math.max(0, this.lifeTime / this.initialLife);

      if (this.lifeTime <= 0) {
        this.destroy();
        return true;
      }
      return false;
    }

    destroy() {
      if (this.mesh) {
        scene.remove(this.mesh);
        if (this.mesh.material) this.mesh.material.dispose();
        this.mesh = null;
      }
    }
  }

  // ========================================================
  // 11.5 CLASES SPARK, SMOKE, MUZZLE FLASH Y DEBRIS VFX (SIN FUGAS VRAM)
  // ========================================================
  let sparkParticles = [];
  let smokeParticles = [];
  let muzzleFlashes = [];
  let debrisParticles = [];

  class MuzzleFlashStar3D {
    constructor(spawnPos, shootDir, colorHex = 0xffd700) {
      this.position = spawnPos.clone();
      this.lifeTime = 0.05;
      this.initialLife = 0.05;

      if (!_sharedMuzzleStarGeo) {
        _sharedMuzzleStarGeo = new THREE.OctahedronGeometry(1, 0);
      }
      const baseR = 0.14 + Math.random() * 0.05;
      const starMat = new THREE.MeshBasicMaterial({
        color: colorHex,
        transparent: true,
        opacity: 0.85
      });

      this.mesh = new THREE.Mesh(_sharedMuzzleStarGeo, starMat);
      this.mesh.position.copy(this.position);
      this.mesh.rotation.set(
        Math.random() * Math.PI,
        Math.random() * Math.PI,
        Math.random() * Math.PI
      );
      this.mesh.scale.set(baseR * 1.2, baseR * 1.2, baseR * 0.3);
      scene.add(this.mesh);
    }

    update(dt, timeScale) {
      this.lifeTime -= dt * 4.0;
      if (this.lifeTime <= 0) {
        this.destroy();
        return true;
      }
      this.mesh.scale.multiplyScalar(1.1);
      this.mesh.material.opacity = Math.max(0, this.lifeTime / this.initialLife) * 0.85;
      return false;
    }

    destroy() {
      if (this.mesh) {
        scene.remove(this.mesh);
        if (this.mesh.material) this.mesh.material.dispose();
        this.mesh = null;
      }
    }
  }

  class DebrisParticle3D {
    constructor(origin, normalDir) {
      this.position = origin.clone();
      const speed = 2.5 + Math.random() * 6.5;

      this.velocity = new THREE.Vector3(
        (Math.random() - 0.5) * 2,
        Math.random() * 2.5 + 0.8,
        (Math.random() - 0.5) * 2
      ).normalize().multiplyScalar(speed);

      if (normalDir) {
        this.velocity.addScaledVector(normalDir, 2.5);
      }

      this.rotSpeed = new THREE.Vector3(
        (Math.random() - 0.5) * 12,
        (Math.random() - 0.5) * 12,
        (Math.random() - 0.5) * 12
      );

      this.lifeTime = 0.4 + Math.random() * 0.35;
      this.initialLife = this.lifeTime;

      if (!_sharedDebrisGeo) {
        _sharedDebrisGeo = new THREE.DodecahedronGeometry(1, 0);
        _sharedDebrisMat = new THREE.MeshLambertMaterial({ color: 0x94a3b8 });
      }
      const size = 0.04 + Math.random() * 0.06;
      this.mesh = new THREE.Mesh(_sharedDebrisGeo, _sharedDebrisMat);
      this.mesh.scale.setScalar(size);
      this.mesh.position.copy(this.position);
      scene.add(this.mesh);
    }

    update(dt, timeScale) {
      const effDt = dt * timeScale;
      this.lifeTime -= effDt;
      if (this.lifeTime <= 0) {
        this.destroy();
        return true;
      }

      this.velocity.y -= 14 * effDt;
      this.position.addScaledVector(this.velocity, effDt);
      this.mesh.rotation.x += this.rotSpeed.x * effDt;
      this.mesh.rotation.y += this.rotSpeed.y * effDt;
      this.mesh.position.copy(this.position);

      if (this.position.y <= 0.02) {
        this.position.y = 0.02;
        this.velocity.y *= -0.3;
        this.velocity.x *= 0.6;
        this.velocity.z *= 0.6;
      }
      return false;
    }

    destroy() {
      if (this.mesh) {
        scene.remove(this.mesh);
        this.mesh = null;
      }
    }
  }

  class SparkParticle3D {
    constructor(origin, normalDir) {
      this.position = origin.clone();
      const speed = 3.5 + Math.random() * 8.5;

      this.velocity = new THREE.Vector3(
        (Math.random() - 0.5) * 2,
        Math.random() * 2.2 + 0.6,
        (Math.random() - 0.5) * 2
      ).normalize().multiplyScalar(speed);

      if (normalDir) {
        this.velocity.addScaledVector(normalDir, 3.8);
      }

      this.lifeTime = 0.35 + Math.random() * 0.3;
      this.initialLife = this.lifeTime;

      if (!_sharedSparkGeo) {
        _sharedSparkGeo = new THREE.SphereGeometry(1, 6, 6);
      }
      const size = 0.035 + Math.random() * 0.045;
      const mat = new THREE.MeshBasicMaterial({
        color: 0xffd700,
        transparent: true,
        opacity: 1.0
      });

      this.mesh = new THREE.Mesh(_sharedSparkGeo, mat);
      this.mesh.scale.setScalar(size);
      this.mesh.position.copy(this.position);
      scene.add(this.mesh);
    }

    update(dt, timeScale) {
      const scaledDt = dt * timeScale;
      this.lifeTime -= scaledDt;
      if (this.lifeTime <= 0) {
        this.destroy();
        return true;
      }

      this.velocity.y -= 12 * scaledDt;
      this.position.addScaledVector(this.velocity, scaledDt);
      this.mesh.position.copy(this.position);

      const ratio = Math.max(0, this.lifeTime / this.initialLife);
      this.mesh.material.opacity = ratio;
      return false;
    }

    destroy() {
      if (this.mesh) {
        scene.remove(this.mesh);
        if (this.mesh.material) this.mesh.material.dispose();
        this.mesh = null;
      }
    }
  }

  class SmokeParticle3D {
    constructor(origin, dir) {
      this.position = origin.clone();
      const right = new THREE.Vector3(1, 0, 0).applyQuaternion(camera.quaternion);
      this.position.addScaledVector(right, (Math.random() - 0.5) * 0.22);
      this.position.y += 0.12;

      this.velocity = right.clone().multiplyScalar((Math.random() - 0.5) * 0.6);
      this.velocity.y += 1.4 + Math.random() * 0.6;

      this.lifeTime = 0.14 + Math.random() * 0.08;
      this.initialLife = this.lifeTime;

      if (!_sharedSmokeGeo) {
        _sharedSmokeGeo = new THREE.SphereGeometry(1, 6, 6);
      }
      const size = 0.035 + Math.random() * 0.035;
      const mat = new THREE.MeshBasicMaterial({
        color: 0xcbd5e1,
        transparent: true,
        opacity: 0.18
      });

      this.mesh = new THREE.Mesh(_sharedSmokeGeo, mat);
      this.mesh.scale.setScalar(size);
      this.mesh.position.copy(this.position);
      scene.add(this.mesh);
    }

    update(dt, timeScale) {
      this.lifeTime -= dt * 3.5;
      if (this.lifeTime <= 0) {
        this.destroy();
        return true;
      }

      this.position.addScaledVector(this.velocity, dt);
      this.mesh.position.copy(this.position);

      const ratio = Math.max(0, this.lifeTime / this.initialLife);
      this.mesh.material.opacity = ratio * 0.18;
      return false;
    }

    destroy() {
      if (this.mesh) {
        scene.remove(this.mesh);
        if (this.mesh.material) this.mesh.material.dispose();
        this.mesh = null;
      }
    }
  }

  // ========================================================
  // 12. FÍSICA Y COLISIONES EN ESPACIO 3D
  // ========================================================

  function getRampSurfaceY(r, x, z) {
    const coord = (r.axis === 'z') ? z : x;
    const denom = r.endVal - r.startVal;
    const t = Math.abs(denom) > 1e-5 ? Math.max(0, Math.min(1, (coord - r.startVal) / denom)) : 0;
    return r.yStart + t * (r.yEnd - r.yStart);
  }

  function isPointInsideRampWedge(p) {
    for (let i = 0; i < walkableRamps.length; i++) {
      const r = walkableRamps[i];
      if (p.x >= r.minX && p.x <= r.maxX && p.z >= r.minZ && p.z <= r.maxZ) {
        const surfY = getRampSurfaceY(r, p.x, p.z);
        if (p.y >= r.yStart - 0.05 && p.y <= surfY + 0.04) return true;
      }
      if (r.railSide) {
        const rMinX = r.railSide < 0 ? (r.minX - 0.34) : r.maxX;
        const rMaxX = r.railSide < 0 ? r.minX : (r.maxX + 0.34);
        if (p.x >= rMinX && p.x <= rMaxX && p.z >= r.minZ && p.z <= r.maxZ) {
          const surfY = getRampSurfaceY(r, (rMinX + rMaxX) * 0.5, p.z);
          if (p.y >= r.yStart - 0.05 && p.y <= surfY + 0.90) return true;
        }
      }
    }
    return false;
  }

  function resolveCircleAABBCollision(pos, radius, axis, feetY = null) {
    const useVertical = (feetY !== null && feetY !== undefined);
    const entFeetY = useVertical ? feetY : (pos.y || 0);

    for (const box of mapColliders) {
      if (useVertical) {
        // Permite caminar SOBRE bloques/plataformas y BAJO pasarelas del 2.º piso
        if (box.max.y <= feetY + 0.44 || box.min.y >= feetY + PLAYER_HEIGHT) continue;
      } else {
        // Para entidades en suelo (enemigos), ignorar losas elevadas por encima de su cabeza
        if (box.min.y >= (pos.y || 0) + 1.9 || box.max.y <= (pos.y || 0) + 0.35) continue;
      }
      if (
        pos.x + radius > box.min.x &&
        pos.x - radius < box.max.x &&
        pos.z + radius > box.min.z &&
        pos.z - radius < box.max.z
      ) {
        if (axis === 'x') {
          const midX = (box.min.x + box.max.x) * 0.5;
          if (pos.x < midX) {
            pos.x = box.min.x - radius;
          } else {
            pos.x = box.max.x + radius;
          }
        } else if (axis === 'z') {
          const midZ = (box.min.z + box.max.z) * 0.5;
          if (pos.z < midZ) {
            pos.z = box.min.z - radius;
          } else {
            pos.z = box.max.z + radius;
          }
        }
      }
    }

    // Colisión sólida contra la cuña inferior, espalda, laterales y barandas de las rampas (imposible traspasarlas por debajo)
    for (let i = 0; i < walkableRamps.length; i++) {
      const r = walkableRamps[i];
      if (
        pos.x + radius > r.minX &&
        pos.x - radius < r.maxX &&
        pos.z + radius > r.minZ &&
        pos.z - radius < r.maxZ
      ) {
        const clampedX = Math.max(r.minX, Math.min(r.maxX, pos.x));
        const clampedZ = Math.max(r.minZ, Math.min(r.maxZ, pos.z));
        const surfY = getRampSurfaceY(r, clampedX, clampedZ);
        if (entFeetY < surfY - 0.52) {
          if (axis === 'x') {
            const midX = (r.minX + r.maxX) * 0.5;
            pos.x = (pos.x < midX) ? (r.minX - radius) : (r.maxX + radius);
          } else if (axis === 'z') {
            const midZ = (r.minZ + r.maxZ) * 0.5;
            pos.z = (pos.z < midZ) ? (r.minZ - radius) : (r.maxZ + radius);
          }
        }
      }
      if (r.railSide) {
        const railMinX = r.railSide < 0 ? (r.minX - 0.34) : r.maxX;
        const railMaxX = r.railSide < 0 ? r.minX : (r.maxX + 0.34);
        if (
          pos.x + radius > railMinX &&
          pos.x - radius < railMaxX &&
          pos.z + radius > r.minZ &&
          pos.z - radius < r.maxZ
        ) {
          const clampedZ = Math.max(r.minZ, Math.min(r.maxZ, pos.z));
          const surfY = getRampSurfaceY(r, (railMinX + railMaxX) * 0.5, clampedZ);
          if (entFeetY < surfY + 0.58 && entFeetY + PLAYER_HEIGHT > r.yStart) {
            if (axis === 'x') {
              const midX = (railMinX + railMaxX) * 0.5;
              pos.x = (pos.x < midX) ? (railMinX - radius) : (railMaxX + radius);
            } else if (axis === 'z') {
              const midZ = (r.minZ + r.maxZ) * 0.5;
              pos.z = (pos.z < midZ) ? (r.minZ - radius) : (r.maxZ + radius);
            }
          }
        }
      }
    }
  }

  function getSupportHeightAt(x, z, radius, currentFeetY, boxFootFactor = 0.65) {
    let supportY = 0;
    for (let i = 0; i < walkableRamps.length; i++) {
      const r = walkableRamps[i];
      const padX = (r.axis === 'z') ? 0.04 : 0.22;
      const padZ = (r.axis === 'z') ? 0.22 : 0.04;
      if (x >= r.minX - padX && x <= r.maxX + padX && z >= r.minZ - padZ && z <= r.maxZ + padZ) {
        const ry = getRampSurfaceY(r, x, z);
        if (ry <= currentFeetY + 0.62 && ry > supportY) {
          supportY = ry;
        }
      }
    }
    const rBox = radius * boxFootFactor;
    for (let i = 0; i < mapColliders.length; i++) {
      const box = mapColliders[i];
      if (
        x + rBox > box.min.x && x - rBox < box.max.x &&
        z + rBox > box.min.z && z - rBox < box.max.z &&
        box.max.y <= currentFeetY + 0.52 &&
        box.max.y > supportY
      ) {
        supportY = box.max.y;
      }
    }
    return supportY;
  }

  const _losSamplePt = new THREE.Vector3();
  function checkLineOfSight3D(startPos, endPos) {
    _tempRayDir.subVectors(endPos, startPos);
    const maxDistSq = _tempRayDir.lengthSq();
    if (maxDistSq < 0.0001) return true;
    const maxDist = Math.sqrt(maxDistSq);
    _tempRayDir.multiplyScalar(1 / maxDist);

    _tempRay.origin.copy(startPos);
    _tempRay.direction.copy(_tempRayDir);

    const testDistLimit = Math.max(0, maxDist - 0.2);
    const testDistLimitSq = testDistLimit * testDistLimit;

    for (let i = 0; i < mapColliders.length; i++) {
      const hit = _tempRay.intersectBox(mapColliders[i], _tempBoxHit);
      if (hit && startPos.distanceToSquared(_tempBoxHit) < testDistLimitSq) {
        return false; // muro bloquea la visión
      }
    }

    // Comprobar si la línea de visión cruza la cuña sólida debajo de alguna rampa
    for (let i = 0; i < walkableRamps.length; i++) {
      const r = walkableRamps[i];
      if (!r.boundsBox) continue;
      const hit = _tempRay.intersectBox(r.boundsBox, _tempBoxHit);
      if (hit && startPos.distanceToSquared(_tempBoxHit) < testDistLimitSq) {
        const dEnter = startPos.distanceTo(_tempBoxHit);
        const maxProbe = Math.min(testDistLimit, dEnter + 8.5);
        for (let step = 0.25; dEnter + step < maxProbe; step += 0.65) {
          _losSamplePt.copy(startPos).addScaledVector(_tempRayDir, dEnter + step);
          if (isPointInsideRampWedge(_losSamplePt)) {
            return false;
          }
        }
      }
    }
    return true;
  }

  function dropEnemyWeapon3D(enemy) {
    let dropType = (enemy.weaponType === 'boss') ? 'plasma' : enemy.weaponType;
    let name = 'PISTOLA TÁCTICA 9MM';
    let ammo = 15;
    let maxAmmo = 15;
    if (dropType === 'shotgun') {
      name = 'ESCOPETA DE COMBATE';
      ammo = 6;
      maxAmmo = 6;
    } else if (dropType === 'smg') {
      name = 'SUBFUSIL VECTOR';
      ammo = 30;
      maxAmmo = 30;
    } else if (dropType === 'rifle') {
      name = 'FUSIL DE ASALTO M4';
      ammo = 30;
      maxAmmo = 30;
    } else if (dropType === 'sniper') {
      name = 'FRANCOTIRADOR PESADO';
      ammo = 5;
      maxAmmo = 5;
    } else if (dropType === 'plasma') {
      name = 'CAÑÓN DE PLASMA HEAVY';
      ammo = 5;
      maxAmmo = 5;
    }

    groundWeapons.push(new GroundWeapon3D(
      enemy.position.x,
      enemy.position.z,
      dropType,
      name,
      ammo,
      maxAmmo,
      0.15,
      undefined,
      enemy.position.y || 0
    ));
  }

  function triggerMuzzleLight(hexColor) {
    muzzleLight.color.setHex(hexColor);
    muzzleLight.intensity = 2.5;
    setTimeout(() => { muzzleLight.intensity = 0; }, 65);
  }

  function triggerScreenRedFlash(intensity = 0.5) {
    const wrapper = document.getElementById('canvas-wrapper');
    if (!wrapper) return;
    wrapper.style.boxShadow = `inset 0 0 60px rgba(255, 32, 82, ${intensity})`;
    setTimeout(() => { wrapper.style.boxShadow = ''; }, 160);
  }

  function triggerScreenGreenFlash(intensity = 0.65) {
    const wrapper = document.getElementById('canvas-wrapper');
    if (!wrapper) return;
    wrapper.style.boxShadow = `inset 0 0 75px rgba(16, 185, 129, ${intensity})`;
    setTimeout(() => { wrapper.style.boxShadow = ''; }, 220);
  }

  // ========================================================
  // 12.5 GENERADORES DE TEXTURAS PROCEDURALES HD (OPTIMIZADAS)
  // ========================================================
  let cachedFloorTexture = null;
  let cachedWallTexture = null;
  let cachedBrushedMetalTex = null;
  let cachedBrushedMetalBump = null;
  let cachedCarbonFiberTex = null;
  let cachedCarbonFiberBump = null;
  let cachedTacticalGripTex = null;
  let cachedTacticalGripBump = null;
  let cachedWoodGrainTex = null;
  let cachedHeatStainTex = null;
  let cachedScarGradTex = null;

  function getScarGradientTexture() {
    if (cachedScarGradTex) return cachedScarGradTex;
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 512;
    const ctx = c.getContext('2d');
    const grad = ctx.createLinearGradient(0, 0, 0, 512);
    grad.addColorStop(0.0, '#e5be82');
    grad.addColorStop(0.12, '#cf9a58');
    grad.addColorStop(0.70, '#b88242');
    grad.addColorStop(0.92, '#96632c');
    grad.addColorStop(1.0, '#754b1e');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 512, 512);

    ctx.strokeStyle = '#fae1b3';
    ctx.lineWidth = 8;
    ctx.strokeRect(4, 4, 504, 504);

    ctx.fillStyle = 'rgba(255, 255, 255, 0.08)';
    for (let y = 30; y < 480; y += 45) {
      ctx.fillRect(0, y, 512, 3);
    }
    ctx.fillStyle = 'rgba(0, 0, 0, 0.08)';
    for (let y = 45; y < 490; y += 45) {
      ctx.fillRect(0, y, 512, 2);
    }

    cachedScarGradTex = new THREE.CanvasTexture(c);
    cachedScarGradTex.generateMipmaps = true;
    return cachedScarGradTex;
  }

  let cachedSmgGradTex = null;
  function getSmgGradientTexture() {
    if (cachedSmgGradTex) return cachedSmgGradTex;
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 512;
    const ctx = c.getContext('2d');
    const grad = ctx.createLinearGradient(0, 0, 0, 512);
    grad.addColorStop(0.0, '#6884a8');  // Borde superior iluminado (Edge Highlight cobalto claro)
    grad.addColorStop(0.18, '#465b77'); // Azul pizarra titanio militar
    grad.addColorStop(0.65, '#324257'); // Cuerpo medio cobalto oscuro
    grad.addColorStop(0.88, '#1e2836'); // Sombra de contacto
    grad.addColorStop(1.0, '#121822');  // Cavidad inferior profunda
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 512, 512);

    ctx.strokeStyle = '#7c98bf';
    ctx.lineWidth = 10;
    ctx.strokeRect(5, 5, 502, 502);

    // Franjas de acento cálidas estilizadas (Cobre / Naranja mecánico)
    ctx.fillStyle = 'rgba(217, 119, 6, 0.22)';
    ctx.fillRect(0, 110, 512, 14);
    ctx.fillRect(0, 360, 512, 10);

    ctx.fillStyle = 'rgba(255, 255, 255, 0.09)';
    for (let y = 30; y < 480; y += 42) {
      ctx.fillRect(0, y, 512, 3);
    }
    ctx.fillStyle = 'rgba(0, 0, 0, 0.12)';
    for (let y = 46; y < 490; y += 42) {
      ctx.fillRect(0, y, 512, 2);
    }

    cachedSmgGradTex = new THREE.CanvasTexture(c);
    cachedSmgGradTex.generateMipmaps = true;
    return cachedSmgGradTex;
  }

  let cachedSniperGradTex = null;
  function getSniperGradientTexture() {
    if (cachedSniperGradTex) return cachedSniperGradTex;
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 512;
    const ctx = c.getContext('2d');
    const grad = ctx.createLinearGradient(0, 0, 0, 512);
    grad.addColorStop(0.0, '#4a6080');  // Borde superior iluminado (Edge Highlight cobalto)
    grad.addColorStop(0.18, '#2d3d54'); // Azul pizarra militar táctico
    grad.addColorStop(0.68, '#1e293b'); // Cuerpo medio azul noche carbón
    grad.addColorStop(0.90, '#131924'); // Sombra de contacto
    grad.addColorStop(1.0, '#0a0d14');  // Cavidad inferior profunda
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 512, 512);

    ctx.strokeStyle = '#64748b';
    ctx.lineWidth = 8;
    ctx.strokeRect(4, 4, 504, 504);

    ctx.fillStyle = 'rgba(255, 255, 255, 0.07)';
    for (let y = 30; y < 480; y += 42) {
      ctx.fillRect(0, y, 512, 3);
    }
    ctx.fillStyle = 'rgba(0, 0, 0, 0.10)';
    for (let y = 46; y < 490; y += 42) {
      ctx.fillRect(0, y, 512, 2);
    }

    cachedSniperGradTex = new THREE.CanvasTexture(c);
    cachedSniperGradTex.generateMipmaps = true;
    return cachedSniperGradTex;
  }

  function getBrushedMetalTextures() {
    if (cachedBrushedMetalTex) return { map: cachedBrushedMetalTex, bump: cachedBrushedMetalBump };
    
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 512;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#94a3b8';
    ctx.fillRect(0, 0, 512, 512);

    for (let i = 0; i < 18000; i++) {
      const y = Math.random() * 512;
      const x = Math.random() * 512;
      const len = 30 + Math.random() * 90;
      const val = Math.random() * 0.18 - 0.09;
      ctx.fillStyle = val > 0 ? `rgba(255, 255, 255, ${val})` : `rgba(0, 0, 0, ${Math.abs(val)})`;
      ctx.fillRect(x, y, len, 1.2);
    }
    
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.35)';
    ctx.lineWidth = 4;
    ctx.strokeRect(2, 2, 508, 508);

    cachedBrushedMetalTex = new THREE.CanvasTexture(c);
    cachedBrushedMetalTex.wrapS = THREE.RepeatWrapping;
    cachedBrushedMetalTex.wrapT = THREE.RepeatWrapping;
    cachedBrushedMetalTex.repeat.set(2, 2);

    const cb = document.createElement('canvas');
    cb.width = 512;
    cb.height = 512;
    const ctxB = cb.getContext('2d');
    ctxB.fillStyle = '#808080';
    ctxB.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 12000; i++) {
      const y = Math.random() * 512;
      const x = Math.random() * 512;
      const len = 20 + Math.random() * 60;
      const b = Math.random() > 0.5 ? '#a0a0a0' : '#606060';
      ctxB.fillStyle = b;
      ctxB.fillRect(x, y, len, 1);
    }
    cachedBrushedMetalBump = new THREE.CanvasTexture(cb);
    cachedBrushedMetalBump.wrapS = THREE.RepeatWrapping;
    cachedBrushedMetalBump.wrapT = THREE.RepeatWrapping;
    cachedBrushedMetalBump.repeat.set(2, 2);

    return { map: cachedBrushedMetalTex, bump: cachedBrushedMetalBump };
  }

  function getCarbonFiberTextures() {
    if (cachedCarbonFiberTex) return { map: cachedCarbonFiberTex, bump: cachedCarbonFiberBump };

    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 256;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#111827';
    ctx.fillRect(0, 0, 256, 256);

    const tileSize = 16;
    for (let y = 0; y < 256; y += tileSize) {
      for (let x = 0; x < 256; x += tileSize) {
        const isAlt = ((x + y) / tileSize) % 2 === 0;
        const grad = isAlt
          ? ctx.createLinearGradient(x, y, x + tileSize, y + tileSize)
          : ctx.createLinearGradient(x + tileSize, y, x, y + tileSize);

        if (isAlt) {
          grad.addColorStop(0, '#1f2937');
          grad.addColorStop(0.5, '#4b5563');
          grad.addColorStop(1, '#111827');
        } else {
          grad.addColorStop(0, '#0f172a');
          grad.addColorStop(0.5, '#334155');
          grad.addColorStop(1, '#020617');
        }
        ctx.fillStyle = grad;
        ctx.fillRect(x, y, tileSize, tileSize);

        ctx.strokeStyle = 'rgba(0,0,0,0.4)';
        ctx.lineWidth = 1;
        ctx.strokeRect(x, y, tileSize, tileSize);
      }
    }

    cachedCarbonFiberTex = new THREE.CanvasTexture(c);
    cachedCarbonFiberTex.wrapS = THREE.RepeatWrapping;
    cachedCarbonFiberTex.wrapT = THREE.RepeatWrapping;
    cachedCarbonFiberTex.repeat.set(4, 4);

    const cb = document.createElement('canvas');
    cb.width = 256;
    cb.height = 256;
    const ctxB = cb.getContext('2d');
    ctxB.fillStyle = '#808080';
    ctxB.fillRect(0, 0, 256, 256);
    for (let y = 0; y < 256; y += tileSize) {
      for (let x = 0; x < 256; x += tileSize) {
        const isAlt = ((x + y) / tileSize) % 2 === 0;
        ctxB.fillStyle = isAlt ? '#b0b0b0' : '#505050';
        ctxB.fillRect(x + 1, y + 1, tileSize - 2, tileSize - 2);
      }
    }
    cachedCarbonFiberBump = new THREE.CanvasTexture(cb);
    cachedCarbonFiberBump.wrapS = THREE.RepeatWrapping;
    cachedCarbonFiberBump.wrapT = THREE.RepeatWrapping;
    cachedCarbonFiberBump.repeat.set(4, 4);

    return { map: cachedCarbonFiberTex, bump: cachedCarbonFiberBump };
  }

  function getTacticalGripTextures() {
    if (cachedTacticalGripTex) return { map: cachedTacticalGripTex, bump: cachedTacticalGripBump };

    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 256;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#18181b';
    ctx.fillRect(0, 0, 256, 256);

    ctx.fillStyle = '#27272a';
    for (let y = 4; y < 256; y += 8) {
      for (let x = 4; x < 256; x += 8) {
        ctx.beginPath();
        ctx.arc(x, y, 2, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    cachedTacticalGripTex = new THREE.CanvasTexture(c);
    cachedTacticalGripTex.wrapS = THREE.RepeatWrapping;
    cachedTacticalGripTex.wrapT = THREE.RepeatWrapping;
    cachedTacticalGripTex.repeat.set(3, 3);

    const cb = document.createElement('canvas');
    cb.width = 256;
    cb.height = 256;
    const ctxB = cb.getContext('2d');
    ctxB.fillStyle = '#808080';
    ctxB.fillRect(0, 0, 256, 256);
    ctxB.fillStyle = '#ffffff';
    for (let y = 4; y < 256; y += 8) {
      for (let x = 4; x < 256; x += 8) {
        ctxB.beginPath();
        ctxB.arc(x, y, 2.5, 0, Math.PI * 2);
        ctxB.fill();
      }
    }
    cachedTacticalGripBump = new THREE.CanvasTexture(cb);
    cachedTacticalGripBump.wrapS = THREE.RepeatWrapping;
    cachedTacticalGripBump.wrapT = THREE.RepeatWrapping;
    cachedTacticalGripBump.repeat.set(3, 3);

    return { map: cachedTacticalGripTex, bump: cachedTacticalGripBump };
  }

  function getWoodGrainTexture() {
    if (cachedWoodGrainTex) return cachedWoodGrainTex;

    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 512;
    const ctx = c.getContext('2d');

    const grad = ctx.createLinearGradient(0, 0, 0, 512);
    grad.addColorStop(0, '#3e1d0f');
    grad.addColorStop(0.5, '#5c2c17');
    grad.addColorStop(1, '#2a1208');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 512, 512);

    ctx.strokeStyle = 'rgba(20, 8, 3, 0.45)';
    ctx.lineWidth = 3;
    for (let y = -100; y < 650; y += 14) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.bezierCurveTo(150, y + 25, 350, y - 25, 512, y + 10);
      ctx.stroke();
    }

    ctx.strokeStyle = 'rgba(120, 60, 30, 0.25)';
    ctx.lineWidth = 1.5;
    for (let y = -80; y < 650; y += 9) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.bezierCurveTo(180, y - 15, 320, y + 20, 512, y - 5);
      ctx.stroke();
    }

    cachedWoodGrainTex = new THREE.CanvasTexture(c);
    cachedWoodGrainTex.wrapS = THREE.RepeatWrapping;
    cachedWoodGrainTex.wrapT = THREE.RepeatWrapping;
    return cachedWoodGrainTex;
  }

  function getHeatStainTexture() {
    if (cachedHeatStainTex) return cachedHeatStainTex;

    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 64;
    const ctx = c.getContext('2d');

    const grad = ctx.createLinearGradient(0, 0, 256, 0);
    grad.addColorStop(0, '#1e293b');
    grad.addColorStop(0.4, '#d97706');
    grad.addColorStop(0.65, '#c084fc');
    grad.addColorStop(0.85, '#0284c7');
    grad.addColorStop(1.0, '#0f172a');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 256, 64);

    cachedHeatStainTex = new THREE.CanvasTexture(c);
    return cachedHeatStainTex;
  }

  function getFloorTexture() {
    if (cachedFloorTexture) return cachedFloorTexture;
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 256;
    const ctx = c.getContext('2d');

    // Fondo blanco cerámico
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(0, 0, 256, 256);

    // Paneles con biseles sutiles
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.22)';
    ctx.lineWidth = 2;
    ctx.strokeRect(1, 1, 254, 254);

    // Cuadrícula interior suave
    ctx.strokeStyle = 'rgba(203, 213, 225, 0.35)';
    ctx.lineWidth = 1;
    for (let p = 64; p < 256; p += 64) {
      ctx.beginPath();
      ctx.moveTo(p, 0); ctx.lineTo(p, 256);
      ctx.moveTo(0, p); ctx.lineTo(256, p);
      ctx.stroke();
    }

    // Micro remaches tácticos en las esquinas
    ctx.fillStyle = 'rgba(100, 116, 139, 0.4)';
    const dots = [8, 248];
    for (const dx of dots) {
      for (const dy of dots) {
        ctx.beginPath();
        ctx.arc(dx, dy, 2.5, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    cachedFloorTexture = new THREE.CanvasTexture(c);
    cachedFloorTexture.wrapS = THREE.RepeatWrapping;
    cachedFloorTexture.wrapT = THREE.RepeatWrapping;
    return cachedFloorTexture;
  }

  function getWallTexture() {
    if (cachedWallTexture) return cachedWallTexture;
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 256;
    const ctx = c.getContext('2d');

    // Fondo blanco puro
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, 256, 256);

    // Paneles modulares arquitectónicos
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(8, 8, 240, 240);

    ctx.strokeStyle = 'rgba(148, 163, 184, 0.3)';
    ctx.lineWidth = 2;
    ctx.strokeRect(8, 8, 240, 240);

    // Ranuras de ventilación / datos sutiles
    ctx.fillStyle = 'rgba(203, 213, 225, 0.6)';
    for (let r = 0; r < 4; r++) {
      ctx.fillRect(28, 48 + r * 42, 200, 4);
    }

    cachedWallTexture = new THREE.CanvasTexture(c);
    cachedWallTexture.wrapS = THREE.RepeatWrapping;
    cachedWallTexture.wrapT = THREE.RepeatWrapping;
    return cachedWallTexture;
  }

  let cachedArenaGreyTex = null;
  const cachedArenaAccentTextures = new Map();
  function getArenaArchitecturalTextures(paletteKey = 'crimson') {
    const makeGridTex = (baseHex, lineRgba, shadeHex) => {
      const c = document.createElement('canvas');
      c.width = 256;
      c.height = 256;
      const ctx = c.getContext('2d');
      ctx.fillStyle = baseHex;
      ctx.fillRect(0, 0, 256, 256);
      ctx.fillStyle = shadeHex;
      ctx.fillRect(0, 0, 128, 128);
      ctx.fillRect(128, 128, 128, 128);
      ctx.strokeStyle = lineRgba;
      ctx.lineWidth = 3;
      ctx.strokeRect(1.5, 1.5, 253, 253);
      ctx.beginPath();
      ctx.moveTo(128, 0); ctx.lineTo(128, 256);
      ctx.moveTo(0, 128); ctx.lineTo(256, 128);
      ctx.stroke();
      const tex = new THREE.CanvasTexture(c);
      tex.wrapS = THREE.RepeatWrapping;
      tex.wrapT = THREE.RepeatWrapping;
      return tex;
    };
    if (!cachedArenaGreyTex) {
      cachedArenaGreyTex = makeGridTex('#d2dae3', 'rgba(71, 85, 105, 0.38)', 'rgba(148, 163, 184, 0.16)');
    }
    if (!cachedArenaAccentTextures.has(paletteKey)) {
      const specs = {
        crimson:      ['#961d1d', 'rgba(42, 6, 6, 0.42)',    'rgba(255, 90, 90, 0.05)'],
        cobalt:       ['#1d4e89', 'rgba(10, 24, 52, 0.45)',  'rgba(125, 211, 252, 0.06)'],
        amber:        ['#b45309', 'rgba(60, 24, 4, 0.44)',   'rgba(253, 224, 71, 0.06)'],
        obsidian:     ['#1e293b', 'rgba(2, 6, 23, 0.56)',    'rgba(56, 189, 248, 0.07)'],
        emerald:      ['#047857', 'rgba(4, 47, 36, 0.46)',   'rgba(110, 231, 183, 0.06)'],
        violet:       ['#6d28d9', 'rgba(38, 12, 74, 0.46)',  'rgba(216, 180, 254, 0.06)'],
        crimson_gold: ['#7f1d1d', 'rgba(45, 10, 10, 0.48)',  'rgba(251, 191, 36, 0.08)'],
        boss_gold:    ['#18181b', 'rgba(234, 179, 8, 0.35)', 'rgba(250, 204, 21, 0.06)']
      };
      const sp = specs[paletteKey] || specs.crimson;
      cachedArenaAccentTextures.set(paletteKey, makeGridTex(sp[0], sp[1], sp[2]));
    }
    return { red: cachedArenaAccentTextures.get(paletteKey), grey: cachedArenaGreyTex };
  }

  // Estado de sala actual, Sector infinito (Sector 1, 2, 3...) y puerta blindada de salida
  let currentRoomIndex = 0;
  let currentSector = 1;
  let roomExitDoor = null;
  let isTransitioningRoom = false;
  let roomBannerTimeout = null;

  function disposeRoomExitDoor() {
    if (!roomExitDoor) return;
    if (roomExitDoor.group) {
      scene.remove(roomExitDoor.group);
      roomExitDoor.group.traverse((obj) => {
        if (obj.geometry) obj.geometry.dispose();
        if (obj.material) {
          if (Array.isArray(obj.material)) obj.material.forEach(m => m && m.dispose());
          else obj.material.dispose();
        }
      });
    }
    roomExitDoor = null;
  }

  function buildRoomExitDoor(zWall, isFinalRoom) {
    disposeRoomExitDoor();
    const g = new THREE.Group();
    const doorX = 0;
    const doorZ = zWall + 0.22; // -16.78 en sala de 34m (visible de frente bajo la galería Norte)
    g.position.set(doorX, 0, doorZ);

    const frameMat = new THREE.MeshStandardMaterial({ color: 0x161d2a, roughness: 0.45, metalness: 0.45 });
    const leafMat  = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.50, metalness: 0.40 });
    const stripeMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.42, metalness: 0.50 });
    const ledMat   = new THREE.MeshBasicMaterial({ color: 0xff2052 }); // Rojo = BLOQUEADA
    const beamMat  = new THREE.MeshBasicMaterial({ color: 0xff2052, transparent: true, opacity: 0.88 });
    const portalMat = new THREE.MeshBasicMaterial({
      color: isFinalRoom ? 0xfacc15 : 0x10b981,
      transparent: true,
      opacity: 0.0
    });

    // Marco blindado (jambas laterales y dintel superior)
    const jambL = new THREE.Mesh(new THREE.BoxGeometry(0.42, 2.78, 0.65), frameMat);
    jambL.position.set(-1.72, 1.39, 0);
    const jambR = new THREE.Mesh(new THREE.BoxGeometry(0.42, 2.78, 0.65), frameMat);
    jambR.position.set(1.72, 1.39, 0);
    const header = new THREE.Mesh(new THREE.BoxGeometry(3.86, 0.34, 0.72), frameMat);
    header.position.set(0, 2.66, 0.04);

    // Barra LED de estado sobre la puerta + 2 balizas en jambas + tira guía en el piso
    const statusLed = new THREE.Mesh(new THREE.BoxGeometry(2.85, 0.13, 0.14), ledMat);
    statusLed.position.set(0, 2.66, 0.38);
    const beaconL = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.65, 0.14), ledMat);
    beaconL.position.set(-1.72, 1.35, 0.32);
    const beaconR = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.65, 0.14), ledMat);
    beaconR.position.set(1.72, 1.35, 0.32);
    const floorGuide = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 1.6), ledMat.clone());
    floorGuide.material.transparent = true;
    floorGuide.material.opacity = 0.22;
    floorGuide.rotation.x = -Math.PI / 2;
    floorGuide.position.set(0, 0.025, 1.05);

    // Portal interior luminoso (solo brilla al desbloquearse la puerta)
    const portalPlane = new THREE.Mesh(new THREE.PlaneGeometry(3.02, 2.52), portalMat);
    portalPlane.position.set(0, 1.26, -0.10);

    // 2 hojas blindadas corredizas
    const leftLeaf = new THREE.Group();
    const lPanel = new THREE.Mesh(new THREE.BoxGeometry(1.50, 2.52, 0.24), leafMat);
    const lRib = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.32, 0.28), stripeMat);
    lRib.position.y = 0.05;
    leftLeaf.add(lPanel, lRib);
    leftLeaf.position.set(-0.76, 1.26, 0.06);

    const rightLeaf = new THREE.Group();
    const rPanel = new THREE.Mesh(new THREE.BoxGeometry(1.50, 2.52, 0.24), leafMat);
    const rRib = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.32, 0.28), stripeMat);
    rRib.position.y = 0.05;
    rightLeaf.add(rPanel, rRib);
    rightLeaf.position.set(0.76, 1.26, 0.06);

    // Haz láser rojo bloqueador en el cierre mientras queden enemigos vivos
    const lockBeam = new THREE.Mesh(new THREE.BoxGeometry(2.96, 0.08, 0.10), beamMat);
    lockBeam.position.set(0, 1.28, 0.24);

    g.add(jambL, jambR, header, statusLed, beaconL, beaconR, floorGuide, portalPlane, leftLeaf, rightLeaf, lockBeam);
    scene.add(g);

    roomExitDoor = {
      group: g,
      x: doorX,
      z: doorZ,
      isFinalRoom: !!isFinalRoom,
      isOpen: false,
      openProgress: 0,
      leftLeaf,
      rightLeaf,
      ledMat,
      floorGuideMat: floorGuide.material,
      lockBeam,
      portalMat
    };
  }

  function showRoomBanner(title, subtitle = '', tone = 'info', durationMs = 2800) {
    const el = document.getElementById('room-banner');
    const titleEl = document.getElementById('room-banner-title');
    const subEl = document.getElementById('room-banner-sub');
    if (!el || !titleEl) return;
    titleEl.textContent = title;
    if (subEl) subEl.textContent = subtitle || '';
    el.className = `room-banner visible tone-${tone}`;
    if (roomBannerTimeout) clearTimeout(roomBannerTimeout);
    roomBannerTimeout = setTimeout(() => {
      el.classList.remove('visible');
    }, durationMs);
  }

  function unlockRoomExitDoor() {
    if (!roomExitDoor || roomExitDoor.isOpen) return;
    roomExitDoor.isOpen = true;
    const openColor = roomExitDoor.isFinalRoom ? 0xfacc15 : 0x10b981;
    roomExitDoor.ledMat.color.setHex(openColor);
    roomExitDoor.floorGuideMat.color.setHex(openColor);
    roomExitDoor.floorGuideMat.opacity = 0.42;
    roomExitDoor.lockBeam.visible = false;

    if (window.chronoAudio && typeof window.chronoAudio.playChestOpen === 'function') {
      window.chronoAudio.playChestOpen();
    } else if (window.chronoAudio && typeof window.chronoAudio.playHeal === 'function') {
      window.chronoAudio.playHeal();
    }

    const rCfg = CAMPAIGN_ROOMS[currentRoomIndex] || CAMPAIGN_ROOMS[0];
    const clearBonus = rCfg.clearReward || 25;
    const diffMult = (currentDifficultyConfig && currentDifficultyConfig.coinMult) ? currentDifficultyConfig.coinMult : 1.0;
    const sectorMult = 1 + Math.max(0, currentSector - 1) * 0.50;
    const shownBonus = Math.max(1, Math.round(clearBonus * diffMult * sectorMult));
    awardMatchCoins(clearBonus, `SALA ${currentRoomIndex + 1}`);

    const total = CAMPAIGN_ROOMS.length;
    if (roomExitDoor.isFinalRoom) {
      showRoomBanner(`¡SECTOR ${currentSector} DESPEJADO! (+${shownBonus} 🪙)`, 'CRUZA LA PUERTA DORADA AL NORTE PARA COMPLETAR EL SECTOR', 'victory', 4200);
    } else {
      const nextNum = currentRoomIndex + 2;
      const nextName = CAMPAIGN_ROOMS[currentRoomIndex + 1].name;
      showRoomBanner(`PUERTA DESBLOQUEADA (+${shownBonus} 🪙)`, `CRUZA AL NORTE PARA SALA ${nextNum}/${total} · ${nextName}`, 'open', 3800);
    }
    updateHUD(true);
  }

  function updateRoomExitDoor(dt) {
    const promptEl = document.getElementById('door-status-prompt');
    if (!roomExitDoor || !player || gameState !== 'playing') {
      if (promptEl) promptEl.classList.add('hidden');
      return;
    }

    // Animar apertura suave de las hojas corredizas con tiempo real (incluso si el jugador se detiene)
    if (roomExitDoor.isOpen) {
      if (roomExitDoor.openProgress < 1) {
        roomExitDoor.openProgress = Math.min(1, roomExitDoor.openProgress + dt * 1.25);
        const ease = 1 - Math.pow(1 - roomExitDoor.openProgress, 3);
        roomExitDoor.leftLeaf.position.x = -0.76 - ease * 1.48;
        roomExitDoor.rightLeaf.position.x = 0.76 + ease * 1.48;
      }
      const pulse = 0.48 + Math.sin(performance.now() * 0.006) * 0.14;
      roomExitDoor.portalMat.opacity = roomExitDoor.openProgress * pulse;
    } else {
      const pulse = 0.62 + Math.sin(performance.now() * 0.008) * 0.25;
      roomExitDoor.lockBeam.material.opacity = pulse;
    }

    const nearDoorX = Math.abs(player.position.x - roomExitDoor.x);
    const distFromDoorZ = player.position.z - roomExitDoor.z;
    const isNearDoor = (nearDoorX < 2.5 && distFromDoorZ < 3.4 && player.feetY < 1.8);

    if (promptEl) {
      if (isNearDoor && !roomExitDoor.isOpen) {
        const rem = enemies.length;
        promptEl.textContent = `🔒 PUERTA BLOQUEADA · ELIMINA A TODOS LOS ENEMIGOS (${rem} ${rem === 1 ? 'RESTANTE' : 'RESTANTES'})`;
        promptEl.className = 'door-status-prompt locked';
      } else if (isNearDoor && roomExitDoor.isOpen) {
        promptEl.textContent = roomExitDoor.isFinalRoom
          ? '✦ EXTRACCIÓN ABIERTA · AVANZA PARA GANAR'
          : `✦ PUERTA ABIERTA · CRUZA PARA SALA ${currentRoomIndex + 2}/${CAMPAIGN_ROOMS.length}`;
        promptEl.className = 'door-status-prompt open';
      } else {
        promptEl.classList.add('hidden');
      }
    }

    // Cruzar la puerta abierta -> siguiente sala o Victoria Final
    if (
      roomExitDoor.isOpen &&
      roomExitDoor.openProgress > 0.35 &&
      !isTransitioningRoom &&
      nearDoorX < 1.65 &&
      distFromDoorZ <= 1.55 &&
      player.feetY < 1.6
    ) {
      advanceThroughExitDoor();
    }
  }

  function advanceThroughExitDoor() {
    if (isTransitioningRoom) return;
    isTransitioningRoom = true;
    const promptEl = document.getElementById('door-status-prompt');
    if (promptEl) promptEl.classList.add('hidden');

    if (currentRoomIndex >= CAMPAIGN_ROOMS.length - 1) {
      isTransitioningRoom = false;
      triggerCampaignVictory();
      return;
    }

    const veil = document.getElementById('room-transition-veil');
    if (veil) veil.classList.add('active');
    setTimeout(() => {
      loadRoom(currentRoomIndex + 1, true);
      isTransitioningRoom = false;
      if (veil) {
        setTimeout(() => veil.classList.remove('active'), 160);
      }
    }, 180);
  }

  // ========================================================
  // 13. ARENAS ARQUITECTÓNICAS DE 2 NIVELES (4 SALAS DISTINTAS CON RAMPAS)
  // ========================================================
  function buildMapEnvironment(stageData) {
    for (const mesh of envMeshes) {
      scene.remove(mesh);
      if (mesh.geometry && (!mesh.geometry.userData || !mesh.geometry.userData.isSharedGLBAsset)) {
        mesh.geometry.dispose();
      }
      if (mesh.material) {
        const disposeM = (m) => { if (m && (!m.userData || !m.userData.isSharedGLBAsset)) m.dispose(); };
        if (Array.isArray(mesh.material)) mesh.material.forEach(disposeM); else disposeM(mesh.material);
      }
    }
    envMeshes = [];
    mapColliders = [];
    walkableRamps = [];

    const { w, d } = stageData.roomSize;
    const hw = w / 2;
    const hd = d / 2;
    const UPPER_Y = 3.2;
    const layout = stageData.layout || 'room1';
    const palette = stageData.palette || 'crimson';
    const accentHex = stageData.accentHex || 0x961d1d;

    currentRoomBounds = {
      minX: -hw + PLAYER_RADIUS + 0.35,
      maxX: hw - PLAYER_RADIUS - 0.35,
      minZ: -hd + PLAYER_RADIUS + 0.35,
      maxZ: hd - PLAYER_RADIUS - 0.35
    };

    // Cielo diurno luminoso y luz solar diagonal con sombras arquitectónicas nítidas
    scene.background = new THREE.Color(stageData.skyHex || 0xc5dcf2);
    scene.fog = new THREE.FogExp2(stageData.fogHex || 0xd2e3f4, 0.0085);
    ambientLight.color.setHex(0xffffff);
    ambientLight.intensity = 0.28;
    if (typeof hemiLight !== 'undefined' && hemiLight) {
      hemiLight.color.setHex(0xdbeafe);
      hemiLight.groundColor.setHex(0x6b7788);
      hemiLight.intensity = 0.50;
    }
    dirLight.color.setHex(0xfff5e4);
    dirLight.intensity = 1.25;
    dirLight.position.set(16, 28, 14);
    if (dirLight.shadow && dirLight.shadow.camera) {
      dirLight.shadow.camera.left = -22;
      dirLight.shadow.camera.right = 22;
      dirLight.shadow.camera.top = 22;
      dirLight.shadow.camera.bottom = -22;
      dirLight.shadow.camera.updateProjectionMatrix();
    }

    const texSet = getArenaArchitecturalTextures(palette);
    const makeMat = (baseTex, repX, repY, roughness = 0.72, metalness = 0.05) => {
      const t = baseTex.clone();
      t.repeat.set(Math.max(1, repX), Math.max(1, repY));
      t.needsUpdate = true;
      return forceMobileMode
        ? new THREE.MeshLambertMaterial({ map: t })
        : new THREE.MeshStandardMaterial({ map: t, roughness, metalness });
    };

    const redSolidMat = forceMobileMode
      ? new THREE.MeshLambertMaterial({ color: accentHex })
      : new THREE.MeshStandardMaterial({ color: accentHex, roughness: 0.72, metalness: 0.06 });
    const graphiteMat = forceMobileMode
      ? new THREE.MeshLambertMaterial({ color: 0x252d3a })
      : new THREE.MeshStandardMaterial({ color: 0x252d3a, roughness: 0.56, metalness: 0.28 });
    const slateMidMat = forceMobileMode
      ? new THREE.MeshLambertMaterial({ color: 0x475569 })
      : new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.62, metalness: 0.18 });
    const lightPanelMat = new THREE.MeshBasicMaterial({ color: 0xe6faff });
    const amberEdgeMat = new THREE.MeshBasicMaterial({ color: 0xf59e0b });
    const cyanAccentMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });

    // Helper para añadir bloques con textura ajustada a su tamaño real y colisión 3D opcional
    function addBlock(cx, cy, cz, bw, bh, bd, kind, addCollider = true, castShadow = true) {
      let mat;
      if (kind === 'red') mat = makeMat(texSet.red, Math.round(Math.max(bw, bd) / 2.2), Math.round(bh / 2.2), 0.72, 0.05);
      else if (kind === 'grey') mat = makeMat(texSet.grey, Math.round(Math.max(bw, bd) / 2.4), Math.round(bh / 2.4), 0.78, 0.04);
      else if (kind === 'graphite') mat = graphiteMat;
      else if (kind === 'slate') mat = slateMidMat;
      else if (kind === 'light') mat = lightPanelMat;
      else if (kind === 'amber') mat = amberEdgeMat;
      else if (kind === 'cyan') mat = cyanAccentMat;
      else mat = redSolidMat;

      const mesh = new THREE.Mesh(new THREE.BoxGeometry(bw, bh, bd), mat);
      mesh.position.set(cx, cy, cz);
      mesh.castShadow = castShadow && !forceMobileMode;
      mesh.receiveShadow = !forceMobileMode;
      scene.add(mesh);
      envMeshes.push(mesh);

      if (addCollider) {
        mapColliders.push(new THREE.Box3(
          new THREE.Vector3(cx - bw * 0.5, cy - bh * 0.5, cz - bd * 0.5),
          new THREE.Vector3(cx + bw * 0.5, cy + bh * 0.5, cz + bd * 0.5)
        ));
      }
      return mesh;
    }

    // Helper para construir una rampa arquitectónica transitable (superficie gris + cuña sólida + murete guía)
    function addRamp(minX, maxX, zLow, zHigh, yLow, yHigh, railSide = 0) {
      const rw = maxX - minX;
      const cx = (minX + maxX) * 0.5;
      const dz = zHigh - zLow;
      const dy = yHigh - yLow;
      const slopeLen = Math.hypot(dz, dy);
      const minZ = Math.min(zLow, zHigh);
      const maxZ = Math.max(zLow, zHigh);

      const dirSign = (zHigh < zLow) ? -1 : 1;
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

      const topMat = makeMat(texSet.grey, Math.round(rw / 1.8), Math.round(slopeLen / 1.8), 0.76, 0.04);
      const topSlab = new THREE.Mesh(new THREE.BoxGeometry(rw, 0.24, slopeLen + 0.12), topMat);
      topSlab.position.set(cx, (yLow + yHigh) * 0.5 - 0.10, (zLow + zHigh) * 0.5);
      const pitchAngle = Math.atan2(dy, Math.abs(dz)) * (zHigh < zLow ? 1 : -1);
      topSlab.rotation.x = pitchAngle;
      topSlab.castShadow = !forceMobileMode;
      topSlab.receiveShadow = !forceMobileMode;
      scene.add(topSlab);
      envMeshes.push(topSlab);

      const shape = new THREE.Shape();
      shape.moveTo(0, 0);
      shape.lineTo(Math.abs(dz), 0);
      shape.lineTo(Math.abs(dz), dy - 0.08);
      shape.closePath();
      const wedgeGeo = new THREE.ExtrudeGeometry(shape, { depth: rw - 0.06, bevelEnabled: false });
      const wedgeMesh = new THREE.Mesh(wedgeGeo, redSolidMat);
      if (zHigh < zLow) {
        wedgeMesh.rotation.y = Math.PI / 2;
        wedgeMesh.position.set(minX + 0.03, yLow, zLow);
      } else {
        wedgeMesh.rotation.y = -Math.PI / 2;
        wedgeMesh.position.set(maxX - 0.03, yLow, zLow);
      }
      wedgeMesh.castShadow = !forceMobileMode;
      wedgeMesh.receiveShadow = !forceMobileMode;
      scene.add(wedgeMesh);
      envMeshes.push(wedgeMesh);

      if (railSide !== 0) {
        const railX = railSide < 0 ? (minX - 0.16) : (maxX + 0.16);
        const rail = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.95, slopeLen), redSolidMat);
        rail.position.set(railX, (yLow + yHigh) * 0.5 + 0.34, (zLow + zHigh) * 0.5);
        rail.rotation.x = pitchAngle;
        rail.castShadow = !forceMobileMode;
        rail.receiveShadow = !forceMobileMode;
        scene.add(rail);
        envMeshes.push(rail);
      }
    }

    // 1. PISO PRINCIPAL CUADRICULADO GRIS CLARO
    const floorMat = makeMat(texSet.grey, Math.round(w / 2.6), Math.round(d / 2.6), 0.78, 0.04);
    const floorMesh = new THREE.Mesh(new THREE.PlaneGeometry(w, d), floorMat);
    floorMesh.rotation.x = -Math.PI / 2;
    floorMesh.receiveShadow = !forceMobileMode;
    scene.add(floorMesh);
    envMeshes.push(floorMesh);

    // 2. MUROS PERIMETRALES EN 3 FRANJAS (zócalo de color + franja gris media + cornisa superior)
    const wallSpecs = [
      { cx: 0, cz: -hd - 0.4, bw: w + 1.6, bd: 0.8 },
      { cx: 0, cz:  hd + 0.4, bw: w + 1.6, bd: 0.8 },
      { cx: -hw - 0.4, cz: 0, bw: 0.8, bd: d + 1.6 },
      { cx:  hw + 0.4, cz: 0, bw: 0.8, bd: d + 1.6 }
    ];
    for (const ws of wallSpecs) {
      addBlock(ws.cx, 1.15, ws.cz, ws.bw, 2.3, ws.bd, 'red', false, false);
      addBlock(ws.cx, 4.45, ws.cz, ws.bw, 4.3, ws.bd, 'grey', false, false);
      addBlock(ws.cx, 7.50, ws.cz, ws.bw, 1.8, ws.bd, 'red', false, false);
    }

    // 3. MARCO DE TRAGALUZ EN VOLADIZO ARRIBA (deja entrar el cielo luminoso al centro)
    addBlock(0, 7.75, -hd + 2.2, w, 1.3, 4.4, 'red', false, true);
    addBlock(0, 7.75,  hd - 2.2, w, 1.3, 4.4, 'red', false, true);
    addBlock(-hw + 2.2, 7.75, 0, 4.4, 1.3, d - 8.8, 'red', false, true);
    addBlock( hw - 2.2, 7.75, 0, 4.4, 1.3, d - 8.8, 'red', false, true);
    addBlock(0, 7.12, -hd + 4.4, w - 8.8, 0.16, 0.24, 'graphite', false, false);
    addBlock(0, 7.12,  hd - 4.4, w - 8.8, 0.16, 0.24, 'graphite', false, false);
    addBlock(-hw + 4.4, 7.12, 0, 0.24, 0.16, d - 8.8, 'graphite', false, false);
    addBlock( hw - 4.4, 7.12, 0, 0.24, 0.16, d - 8.8, 'graphite', false, false);

    // 4. ARQUITECTURA INTERNA ESPECÍFICA POR SALA
    if (layout === 'room2') {
      // --- SALA 2: PASARELA COBALTO (Puente central elevado + 2 rampas gemelas laterales) ---
      addBlock(0, UPPER_Y - 0.20, -13.4, 33.2, 0.40, 6.8, 'grey', true, true);
      addBlock(0, UPPER_Y - 0.18, -9.96, 33.2, 0.42, 0.18, 'graphite', false, false);
      addBlock(0, UPPER_Y + 0.02, -10.02, 24.0, 0.05, 0.12, 'cyan', false, false);

      // Puente central elevado (cruza el medio de la sala)
      addBlock(0, UPPER_Y - 0.20, -3.2, 6.4, 0.40, 13.6, 'grey', true, true);
      addBlock(-3.24, UPPER_Y - 0.18, -3.2, 0.18, 0.42, 13.6, 'graphite', false, false);
      addBlock( 3.24, UPPER_Y - 0.18, -3.2, 0.18, 0.42, 13.6, 'graphite', false, false);

      // Alas laterales conectando las 2 rampas gemelas a la galería norte y al puente central
      addBlock(-8.7, UPPER_Y - 0.20, -6.6, 4.2, 0.40, 6.8, 'grey', true, true);
      addBlock( 8.7, UPPER_Y - 0.20, -6.6, 4.2, 0.40, 6.8, 'grey', true, true);
      addBlock(-4.9, UPPER_Y - 0.20, -5.0, 3.6, 0.40, 3.6, 'grey', true, true);
      addBlock( 4.9, UPPER_Y - 0.20, -5.0, 3.6, 0.40, 3.6, 'grey', true, true);

      // Dos rampas frontales gemelas
      addRamp(-10.4, -7.0, 4.8, -3.2, 0, UPPER_Y, -1);
      addRamp(  7.0, 10.4, 4.8, -3.2, 0, UPPER_Y,  1);

      // Columnas de soporte + coberturas tácticas planta baja y 2.º piso
      const cols2 = [[-3.0, 3.2], [3.0, 3.2], [-3.0, -9.6], [3.0, -9.6], [-10.4, -9.6], [10.4, -9.6]];
      for (const [cx, cz] of cols2) {
        addBlock(cx, 1.40, cz, 0.65, 2.80, 0.65, 'graphite', true, true);
        addBlock(cx, 0.14, cz, 0.82, 0.28, 0.82, 'red', false, false);
      }
      addBlock(0, 0.72, 6.8, 2.8, 1.44, 1.6, 'red', true, true);
      addBlock(-13.2, 1.85, -3.8, 2.0, 3.70, 2.0, 'red', true, true);
      addBlock( 13.2, 1.85, -3.8, 2.0, 3.70, 2.0, 'red', true, true);
      addBlock(-5.0, 0.68, -6.2, 2.2, 1.36, 1.5, 'red', true, true);
      addBlock( 5.0, 0.68, -6.2, 2.2, 1.36, 1.5, 'red', true, true);
      addBlock(0, UPPER_Y + 0.65, 2.2, 2.6, 1.30, 1.1, 'red', true, true);
      addBlock(-4.8, UPPER_Y + 0.65, -12.4, 2.2, 1.30, 1.2, 'red', true, true);
      addBlock( 4.8, UPPER_Y + 0.65, -12.4, 2.2, 1.30, 1.2, 'red', true, true);

    } else if (layout === 'room3') {
      // --- SALA 3: CÁMARA ÁMBAR (Isla-búnker central elevada + 3 rampas en pinza) ---
      addBlock(0, UPPER_Y - 0.20, -13.6, 33.2, 0.40, 6.4, 'grey', true, true);
      addBlock(0, UPPER_Y - 0.18, -10.36, 33.2, 0.42, 0.18, 'graphite', false, false);
      addBlock(0, UPPER_Y + 0.02, -10.42, 26.0, 0.05, 0.12, 'amber', false, false);

      // Isla central elevada (búnker de mando) + 2 puentes hacia la galería norte
      addBlock(0, UPPER_Y - 0.20, -1.8, 13.6, 0.40, 7.6, 'grey', true, true);
      addBlock(0, UPPER_Y - 0.18,  2.04, 13.6, 0.42, 0.18, 'graphite', false, false);
      addBlock(-5.2, UPPER_Y - 0.20, -8.0, 3.2, 0.40, 4.8, 'grey', true, true);
      addBlock( 5.2, UPPER_Y - 0.20, -8.0, 3.2, 0.40, 4.8, 'grey', true, true);

      // 3 rampas de asalto (central-sur a la isla + 2 laterales a galería norte)
      addRamp(-2.0,  2.0,  9.6,   2.0, 0, UPPER_Y,  0);
      addRamp(-15.6, -12.0, -2.4, -10.4, 0, UPPER_Y,  1);
      addRamp( 12.0,  15.6, -2.4, -10.4, 0, UPPER_Y, -1);

      const cols3 = [[-6.2, 1.6], [6.2, 1.6], [-6.2, -5.2], [6.2, -5.2], [-10.0, -10.4], [10.0, -10.4]];
      for (const [cx, cz] of cols3) {
        addBlock(cx, 1.40, cz, 0.70, 2.80, 0.70, 'graphite', true, true);
        addBlock(cx, 0.14, cz, 0.88, 0.28, 0.88, 'red', false, false);
      }
      addBlock(-7.6, 0.72, 7.2, 2.6, 1.44, 1.6, 'red', true, true);
      addBlock( 7.6, 0.72, 7.2, 2.6, 1.44, 1.6, 'red', true, true);
      addBlock(-10.8, 1.65, -4.6, 1.9, 3.30, 1.9, 'red', true, true);
      addBlock( 10.8, 1.65, -4.6, 1.9, 3.30, 1.9, 'red', true, true);
      addBlock(-4.8, UPPER_Y + 0.65, 0.6, 2.2, 1.30, 1.1, 'red', true, true);
      addBlock( 4.8, UPPER_Y + 0.65, 0.6, 2.2, 1.30, 1.1, 'red', true, true);
      addBlock( 0.0, UPPER_Y + 0.65, -12.6, 3.0, 1.30, 1.2, 'red', true, true);

    } else if (layout === 'room4') {
      // --- SALA 4: NÚCLEO OBSIDIANA (Coliseo Final en U + 3 rampas de asalto) ---
      addBlock(0, UPPER_Y - 0.20, -13.0, 33.2, 0.40, 7.6, 'grey', true, true);
      addBlock(0, UPPER_Y - 0.18, -9.16, 33.2, 0.42, 0.18, 'graphite', false, false);
      addBlock(0, UPPER_Y + 0.02, -9.22, 28.0, 0.05, 0.12, 'cyan', false, false);

      addBlock(-14.1, UPPER_Y - 0.20, -4.6, 5.0, 0.40, 9.2, 'grey', true, true);
      addBlock(-11.56, UPPER_Y - 0.18, -4.6, 0.18, 0.42, 9.2, 'graphite', false, false);
      addBlock( 14.1, UPPER_Y - 0.20, -4.6, 5.0, 0.40, 9.2, 'grey', true, true);
      addBlock( 11.56, UPPER_Y - 0.18, -4.6, 0.18, 0.42, 9.2, 'graphite', false, false);

      // 3 rampas de asalto (centro-izquierda + alas oeste y este)
      addRamp(-5.4,  -2.2, -1.2, -9.2, 0, UPPER_Y, -1);
      addRamp(-15.8, -12.0, 8.0,  0.0, 0, UPPER_Y,  1);
      addRamp( 12.0,  15.8, 8.0,  0.0, 0, UPPER_Y, -1);

      const cols4 = [[-11.8, -9.4], [11.8, -9.4], [-11.8, -0.4], [11.8, -0.4], [2.4, -9.4], [-7.2, -9.4]];
      for (const [cx, cz] of cols4) {
        addBlock(cx, 1.40, cz, 0.68, 2.80, 0.68, 'graphite', true, true);
        addBlock(cx, 0.14, cz, 0.84, 0.28, 0.84, 'cyan', false, false);
      }
      addBlock( 3.2, 0.76, -0.8, 2.2, 1.52, 2.2, 'red', true, true);
      addBlock( 7.0, 2.10, -4.6, 2.0, 4.20, 2.0, 'red', true, true);
      addBlock(-8.0, 2.10, -4.6, 2.0, 4.20, 2.0, 'red', true, true);
      addBlock(-5.6, 0.72,  6.2, 2.6, 1.44, 1.6, 'red', true, true);
      addBlock( 5.6, 0.72,  6.2, 2.6, 1.44, 1.6, 'red', true, true);
      addBlock( 0.0, UPPER_Y + 0.65, -10.2, 2.6, 1.30, 1.1, 'red', true, true);
      addBlock(-13.8, UPPER_Y + 0.65, -8.8, 1.8, 1.30, 1.4, 'red', true, true);
      addBlock( 13.8, UPPER_Y + 0.65, -8.8, 1.8, 1.30, 1.4, 'red', true, true);

    } else if (layout === 'room5') {
      // --- SALA 5: BASTIÓN ESMERALDA (Torres gemelas elevadas + 3 rampas en zigzag) ---
      addBlock(0, UPPER_Y - 0.20, -13.2, 33.2, 0.40, 7.2, 'grey', true, true);
      addBlock(0, UPPER_Y - 0.18, -9.56, 33.2, 0.42, 0.18, 'graphite', false, false);
      addBlock(0, UPPER_Y + 0.02, -9.62, 26.0, 0.05, 0.12, 'cyan', false, false);

      // Dos torres gemelas elevadas conectadas a la Galería Norte
      addBlock(-7.4, UPPER_Y - 0.20, -4.6, 6.2, 0.40, 10.0, 'grey', true, true);
      addBlock( 7.4, UPPER_Y - 0.20, -4.6, 6.2, 0.40, 10.0, 'grey', true, true);
      addBlock(-14.1, UPPER_Y - 0.20, -4.8, 5.0, 0.40, 9.6, 'grey', true, true);

      // 3 rampas en zigzag hacia las torres y flanco oeste
      addRamp(-9.0,  -5.8,  8.4,  0.4, 0, UPPER_Y, -1);
      addRamp( 5.8,   9.0,  8.4,  0.4, 0, UPPER_Y,  1);
      addRamp(-15.6, -12.2, 8.0,  0.0, 0, UPPER_Y,  1);

      const cols5 = [[-4.8, 0.0], [4.8, 0.0], [-4.8, -9.2], [4.8, -9.2], [-11.8, -9.2], [11.8, -9.2]];
      for (const [cx, cz] of cols5) {
        addBlock(cx, 1.40, cz, 0.68, 2.80, 0.68, 'graphite', true, true);
        addBlock(cx, 0.14, cz, 0.86, 0.28, 0.86, 'red', false, false);
      }
      addBlock( 0.0, 0.72,  6.2, 3.0, 1.44, 1.6, 'red', true, true);
      addBlock( 0.0, 1.95, -2.6, 2.2, 3.90, 2.2, 'red', true, true);
      addBlock(-12.2, 0.72, -3.0, 2.0, 1.44, 2.0, 'red', true, true);
      addBlock( 12.6, 1.85, -3.0, 2.2, 3.70, 2.2, 'red', true, true);
      addBlock(-7.4, UPPER_Y + 0.65, -0.6, 2.4, 1.30, 1.1, 'red', true, true);
      addBlock( 7.4, UPPER_Y + 0.65, -0.6, 2.4, 1.30, 1.1, 'red', true, true);
      addBlock( 0.0, UPPER_Y + 0.65, -11.4, 2.8, 1.30, 1.2, 'red', true, true);

    } else if (layout === 'room6') {
      // --- SALA 6: NEXUS VIOLETA (Anillo cuadrado elevado completo + puente sur + 3 rampas) ---
      addBlock(0, UPPER_Y - 0.20, -13.2, 33.2, 0.40, 7.2, 'grey', true, true);
      addBlock(0, UPPER_Y - 0.18, -9.56, 33.2, 0.42, 0.18, 'graphite', false, false);
      addBlock(-14.1, UPPER_Y - 0.20, -2.8, 5.0, 0.40, 13.6, 'grey', true, true);
      addBlock( 14.1, UPPER_Y - 0.20, -2.8, 5.0, 0.40, 13.6, 'grey', true, true);
      // Puente Sur elevado cerrando el anillo sobre el foso central
      addBlock(0, UPPER_Y - 0.20, 2.2, 23.4, 0.40, 3.6, 'grey', true, true);
      addBlock(0, UPPER_Y - 0.18, 4.04, 23.4, 0.42, 0.18, 'graphite', false, false);
      addBlock(0, UPPER_Y + 0.02, 3.98, 22.0, 0.05, 0.12, 'cyan', false, false);

      // 3 rampas (central sur al puente + 2 laterales al anillo)
      addRamp(-1.8,   1.8, 11.4,  4.0, 0, UPPER_Y,  0);
      addRamp(-15.8, -12.0, 11.4, 4.0, 0, UPPER_Y,  1);
      addRamp( 12.0,  15.8, 11.4, 4.0, 0, UPPER_Y, -1);

      const cols6 = [[-11.8, -9.2], [11.8, -9.2], [-11.8, 3.6], [11.8, 3.6], [-4.5, 3.6], [4.5, 3.6]];
      for (const [cx, cz] of cols6) {
        addBlock(cx, 1.40, cz, 0.68, 2.80, 0.68, 'graphite', true, true);
        addBlock(cx, 0.14, cz, 0.84, 0.28, 0.84, 'red', false, false);
      }
      // Coberturas en el foso central
      addBlock( 0.0, 0.72, -3.4, 2.6, 1.44, 2.6, 'red', true, true);
      addBlock(-6.8, 0.72, -4.6, 2.0, 1.44, 2.0, 'red', true, true);
      addBlock( 6.8, 0.72, -4.6, 2.0, 1.44, 2.0, 'red', true, true);
      addBlock(-4.8, UPPER_Y + 0.65, -11.4, 2.2, 1.30, 1.2, 'red', true, true);
      addBlock( 4.8, UPPER_Y + 0.65, -11.4, 2.2, 1.30, 1.2, 'red', true, true);

    } else if (layout === 'room7') {
      // --- SALA 7: FORJA TITÁN (Trinchera doble de asalto con 3 rampas paralelas frontales) ---
      addBlock(0, UPPER_Y - 0.20, -12.6, 33.2, 0.40, 8.4, 'grey', true, true);
      addBlock(0, UPPER_Y - 0.18, -8.36, 33.2, 0.42, 0.18, 'graphite', false, false);
      addBlock(0, UPPER_Y + 0.02, -8.42, 30.0, 0.05, 0.14, 'amber', false, false);

      // 3 rampas paralelas de asalto directo al bastión Norte
      addRamp(-11.8, -8.4, -0.4, -8.4, 0, UPPER_Y, -1);
      addRamp( -1.8,  1.8, -0.4, -8.4, 0, UPPER_Y,  0);
      addRamp(  8.4, 11.8, -0.4, -8.4, 0, UPPER_Y,  1);

      const cols7 = [[-13.4, -8.6], [-5.2, -8.6], [5.2, -8.6], [13.4, -8.6]];
      for (const [cx, cz] of cols7) {
        addBlock(cx, 1.40, cz, 0.74, 2.80, 0.74, 'graphite', true, true);
        addBlock(cx, 0.14, cz, 0.92, 0.28, 0.92, 'amber', false, false);
      }
      // Coberturas escalonadas de trinchera en planta baja
      addBlock(-6.0, 0.72, 7.6, 3.0, 1.44, 1.5, 'red', true, true);
      addBlock( 6.0, 0.72, 7.6, 3.0, 1.44, 1.5, 'red', true, true);
      addBlock( 0.0, 0.72, 4.6, 2.8, 1.44, 1.6, 'red', true, true);
      addBlock(-5.4, 1.95, 1.2, 2.0, 3.90, 2.0, 'red', true, true);
      addBlock( 5.4, 1.95, 1.2, 2.0, 3.90, 2.0, 'red', true, true);
      // Búnkeres arriba
      addBlock(-5.6, UPPER_Y + 0.65, -10.2, 2.6, 1.30, 1.2, 'red', true, true);
      addBlock( 5.6, UPPER_Y + 0.65, -10.2, 2.6, 1.30, 1.2, 'red', true, true);
      addBlock( 0.0, UPPER_Y + 0.65, -13.4, 3.2, 1.30, 1.2, 'red', true, true);

    } else if (layout === 'room8') {
      // --- SALA 8: TRONO DEL COMANDANTE CRONAL (Santuario del Jefe Final con acentos dorados) ---
      addBlock(0, UPPER_Y - 0.20, -12.8, 33.2, 0.40, 8.0, 'grey', true, true);
      addBlock(0, UPPER_Y - 0.18, -8.76, 33.2, 0.42, 0.18, 'graphite', false, false);
      addBlock(0, UPPER_Y + 0.03, -8.82, 31.0, 0.06, 0.16, 'amber', false, false);

      addBlock(-14.1, UPPER_Y - 0.20, -4.2, 5.0, 0.40, 9.2, 'grey', true, true);
      addBlock( 14.1, UPPER_Y - 0.20, -4.2, 5.0, 0.40, 9.2, 'grey', true, true);
      addBlock(-11.56, UPPER_Y - 0.18, -4.2, 0.18, 0.42, 9.2, 'amber', false, false);
      addBlock( 11.56, UPPER_Y - 0.18, -4.2, 0.18, 0.42, 9.2, 'amber', false, false);

      // 3 rampas imperiales simétricas (central + alas oeste/este)
      addRamp( -2.0,  2.0, -0.8, -8.8, 0, UPPER_Y,  0);
      addRamp(-15.8, -12.0, 8.4,  0.4, 0, UPPER_Y,  1);
      addRamp( 12.0,  15.8, 8.4,  0.4, 0, UPPER_Y, -1);

      // Pilares obsidiana-dorados del santuario + coberturas simétricas
      const cols8 = [[-11.8, -9.0], [11.8, -9.0], [-11.8, 0.0], [11.8, 0.0], [-4.8, -9.0], [4.8, -9.0]];
      for (const [cx, cz] of cols8) {
        addBlock(cx, 1.40, cz, 0.72, 2.80, 0.72, 'graphite', true, true);
        addBlock(cx, 0.14, cz, 0.92, 0.28, 0.92, 'amber', false, false);
      }
      addBlock(-6.6, 2.15, -3.2, 2.2, 4.30, 2.2, 'red', true, true);
      addBlock( 6.6, 2.15, -3.2, 2.2, 4.30, 2.2, 'red', true, true);
      addBlock(-6.6, 0.10, -3.2, 2.38, 0.20, 2.38, 'amber', false, false);
      addBlock( 6.6, 0.10, -3.2, 2.38, 0.20, 2.38, 'amber', false, false);
      addBlock(-5.2, 0.74,  6.2, 2.8, 1.48, 1.6, 'red', true, true);
      addBlock( 5.2, 0.74,  6.2, 2.8, 1.48, 1.6, 'red', true, true);
      addBlock(-5.6, UPPER_Y + 0.65, -10.8, 2.2, 1.30, 1.2, 'red', true, true);
      addBlock( 5.6, UPPER_Y + 0.65, -10.8, 2.2, 1.30, 1.2, 'red', true, true);

    } else {
      // --- SALA 1: PATIO CARMESÍ (Arena original de 2 niveles intacta) ---
      addBlock(0, UPPER_Y - 0.20, -13.0, 33.2, 0.40, 7.6, 'grey', true, true);
      addBlock(0, UPPER_Y - 0.18, -9.16, 33.2, 0.42, 0.18, 'graphite', false, false);
      addBlock(-5.6, UPPER_Y + 0.02, -9.22, 13.0, 0.05, 0.12, 'amber', false, false);
      addBlock(11.0, UPPER_Y + 0.02, -9.22, 9.6, 0.05, 0.12, 'amber', false, false);

      addBlock(-14.1, UPPER_Y - 0.20, -5.6, 5.0, 0.40, 7.2, 'grey', true, true);
      addBlock(-11.56, UPPER_Y - 0.18, -5.6, 0.18, 0.42, 7.2, 'graphite', false, false);

      addBlock(14.1, UPPER_Y - 0.20, -2.6, 5.0, 0.40, 13.2, 'grey', true, true);
      addBlock(11.56, UPPER_Y - 0.18, -2.6, 0.18, 0.42, 13.2, 'graphite', false, false);

      addRamp(2.6, 5.8, -1.2, -9.2, 0, UPPER_Y, 1);
      addRamp(-15.8, -12.0, 6.0, -2.0, 0, UPPER_Y, 1);
      addRamp(12.0, 15.8, 11.6, 4.0, 0, UPPER_Y, -1);

      addBlock(-2.1, 0.72, -1.0, 2.0, 1.44, 2.0, 'red', true, true);
      addBlock(-2.1, 0.06, -1.0, 2.12, 0.12, 2.12, 'graphite', false, false);

      addBlock(-5.6, 2.05, -5.2, 2.0, 4.10, 2.0, 'red', true, true);
      addBlock(-5.6, 0.08, -5.2, 2.16, 0.16, 2.16, 'graphite', false, false);

      addBlock(8.6, 1.95, 2.0, 2.0, 3.90, 2.0, 'red', true, true);
      addBlock(8.6, 0.08, 2.0, 2.16, 0.16, 2.16, 'graphite', false, false);

      addBlock(-6.8, 0.68, 5.6, 2.4, 1.36, 1.6, 'red', true, true);
      addBlock(6.4, 0.68, 6.8, 2.5, 1.36, 1.6, 'red', true, true);

      const colCoords = [
        [-11.8, -9.4], [-1.4, -9.4], [7.2, -9.4], [11.8, -9.4],
        [-11.8, -2.4], [11.8, 3.6]
      ];
      for (const [cx, cz] of colCoords) {
        addBlock(cx, 1.40, cz, 0.65, 2.80, 0.65, 'graphite', true, true);
        addBlock(cx, 0.14, cz, 0.82, 0.28, 0.82, 'red', false, false);
      }

      addBlock(-4.4, UPPER_Y + 0.65, -11.4, 2.2, 1.30, 1.2, 'red', true, true);
      addBlock(5.2, UPPER_Y + 0.65, -11.4, 2.2, 1.30, 1.2, 'red', true, true);
      addBlock(-14.0, UPPER_Y + 0.65, -11.0, 1.5, 1.30, 1.5, 'red', true, true);
    }

    // 5. PUERTA BLINDADA DE SALIDA EN EL CENTRO DE LA PARED NORTE (BLOQUEADA HASTA ELIMINAR A TODOS)
    buildRoomExitDoor(-hd, currentRoomIndex >= CAMPAIGN_ROOMS.length - 1);

    // 6. NICHO ARQUITECTÓNICO DECORATIVO EN EL 2.º PISO + FRANJAS LUMINOSAS LATERALES
    addBlock(9.4, UPPER_Y + 1.55, -16.65, 2.6, 3.10, 0.6, 'graphite', false, false);
    addBlock(9.4, UPPER_Y + 1.50, -16.78, 2.0, 2.70, 0.3, 'slate', false, false);
    addBlock(9.4, UPPER_Y + 2.82, -16.48, 1.6, 0.08, 0.28, 'light', false, false);
    addBlock(-16.55, 2.32, 0, 0.08, 0.08, 16.0, 'cyan', false, false);
    addBlock( 16.55, 2.32, 0, 0.08, 0.08, 16.0, 'cyan', false, false);
  }
  // ========================================================
  // 14. CARGA DE MAPAS Y GESTIÓN DE PANTALLAS
  // ========================================================

  const screenLogin = document.getElementById('screen-login');
  const screenInstructions = document.getElementById('screen-instructions');
  const screenMainMenu = document.getElementById('screen-main-menu');
  const screenShop = document.getElementById('screen-shop');
  const screenGame = document.getElementById('screen-game');

  const modalDeath = document.getElementById('modal-death');
  const modalVictory = document.getElementById('modal-victory');

  let currentDifficultyConfig = Object.assign({}, DIFFICULTY_PRESETS.normal);
  let hadEnemiesInMatch = false;

  function setSelectedDifficulty(diffId, persist = true) {
    const preset = DIFFICULTY_PRESETS[diffId] || DIFFICULTY_PRESETS.normal;
    currentDifficultyConfig = Object.assign({}, preset);
    if (persist) {
      try { localStorage.setItem('chrono_difficulty', preset.id); } catch (_) {}
    }
    const btns = document.querySelectorAll('#menu-difficulty-selector .diff-pill-btn');
    btns.forEach((b) => {
      const isAct = b.getAttribute('data-diff') === preset.id;
      b.classList.toggle('active', isAct);
      b.setAttribute('aria-pressed', isAct ? 'true' : 'false');
    });
    const infoEl = document.getElementById('menu-difficulty-info');
    if (infoEl) {
      infoEl.textContent = `Botiquines: ${preset.medkits} · Daño enemigo: ${Math.round(preset.enemyDmgMod * 100)}% · Monedas ×${preset.coinMult.toFixed(2).replace(/\.00$/, '.0')}`;
    }
  }

  function updateBossHUD(forceHide = false) {
    const barWrap = document.getElementById('boss-hud-bar');
    if (!barWrap) return;
    if (forceHide) {
      barWrap.classList.add('hidden');
      return;
    }
    const boss = enemies.find((e) => e && e.isBoss && !e.isDying && e.hp > 0);
    if (!boss) {
      barWrap.classList.add('hidden');
      return;
    }
    barWrap.classList.remove('hidden');
    const pct = Math.max(0, Math.min(100, Math.round((boss.hp / Math.max(1, boss.maxHp)) * 100)));
    const nameEl = document.getElementById('boss-hud-name');
    const pctEl  = document.getElementById('boss-hud-pct');
    const fillEl = document.getElementById('boss-hud-fill');
    if (nameEl) nameEl.textContent = currentSector > 1 ? `${boss.bossName} · SECTOR ${currentSector}` : boss.bossName;
    if (pctEl) pctEl.textContent = `${pct}%`;
    if (fillEl) fillEl.style.width = `${pct}%`;
  }

  const hudAmmoText = document.getElementById('hud-ammo-text');
  const hudWeaponName = document.getElementById('hud-weapon-name');
  const hudAmmoPips = document.getElementById('hud-ammo-pips');
  const hudMatchTimer = document.getElementById('hud-match-timer');
  const hudLivesChip = document.getElementById('hud-lives-chip');
  const hudLivesNum = document.getElementById('hud-lives-num');
  const hudHpBarFill = document.getElementById('hud-hp-bar-fill');
  const hudHpBarTrail = document.getElementById('hud-hp-bar-trail');
  const hudMedkitCount = document.getElementById('hud-medkit-count');
  const hudChestPrompt = document.getElementById('chest-interact-prompt');
  const hudChestProgressFill = document.getElementById('chest-progress-fill');
  let lastHudMatchSec = -1;
  function showScreen(screenElement) {
    [screenLogin, screenInstructions, screenMainMenu, screenShop, screenGame].forEach(s => {
      if (s) s.classList.remove('active');
    });
    if (screenElement) screenElement.classList.add('active');

    updateCoinDisplays();

    if (screenElement === screenGame) {
      window.chronoAudio.startDrone();
    } else {
      window.chronoAudio.stopDrone();
      if (document.exitPointerLock) {
        document.exitPointerLock();
      }
    }
  }

  function loadBaseStage() {
    currentSector = 1;
    loadRoom(0, false);
  }

  function loadRoom(roomIndex = 0, carryPlayer = false, isNewSector = false) {
    if (!weaponModelsReady && weaponModelsPreloadPromise) {
      weaponModelsPreloadPromise.then(() => loadRoom(roomIndex, carryPlayer, isNewSector));
      return;
    }
    const clampedIdx = Math.max(0, Math.min(CAMPAIGN_ROOMS.length - 1, roomIndex));
    currentRoomIndex = clampedIdx;
    const roomCfg = CAMPAIGN_ROOMS[clampedIdx];
    currentMapTheme = roomCfg.palette || 'crimson';
    currentMapDifficultyMod = roomCfg.difficultyMod || 1.0;

    // Preservar equipamiento, botiquines y vida (+15% entre salas o 100% +1 botiquín al entrar a un nuevo Sector)
    const carriedState = (carryPlayer && player) ? {
      hp: isNewSector ? (player.maxHp || 100) : Math.min(player.maxHp || 100, (player.hp || 100) + 15),
      maxHp: player.maxHp || 100,
      medkits: isNewSector ? Math.min(5, player.medkits + 1) : player.medkits,
      weapon: player.weapon ? { ...player.weapon } : null
    } : null;

    const wrapper = document.getElementById('canvas-wrapper');
    if (wrapper) {
      wrapper.className = '';
    }

    if (player) {
      player.destroy();
      player = null;
    }

    for (const b of bullets) b.destroy();
    for (const tw of thrownWeapons) tw.destroy();
    for (const gw of groundWeapons) gw.destroy();
    for (const ch of chests) ch.destroy();
    for (const en of enemies) en.destroy();
    for (const de of dyingEnemies) de.destroy();
    for (const cs of crystalShards) cs.destroy();
    for (const es of ejectedShells) es.destroy();
    for (const sp of sparkParticles) sp.destroy();
    for (const sm of smokeParticles) sm.destroy();
    for (const mf of muzzleFlashes) mf.destroy();
    for (const db of debrisParticles) db.destroy();

    bullets = [];
    thrownWeapons = [];
    groundWeapons = [];
    chests = [];
    enemies = [];
    dyingEnemies = [];
    crystalShards = [];
    ejectedShells = [];
    sparkParticles = [];
    smokeParticles = [];
    muzzleFlashes = [];
    debrisParticles = [];
    isTransitioningRoom = false;

    if (window.chronoWeapon2D && typeof window.chronoWeapon2D.reset === 'function') {
      window.chronoWeapon2D.reset();
    }
    if (window.CHRONO_2D_WEAPONS && window.CHRONO_2D_WEAPONS.enabled) {
      Object.keys(WORLD_2D_WEAPONS).forEach(getWorld2DWeaponTexture);
    }

    buildMapEnvironment(roomCfg);

    const defaultHp = (currentDifficultyConfig && currentDifficultyConfig.hp) ? currentDifficultyConfig.hp : 100;
    const defaultMedkits = (currentDifficultyConfig && currentDifficultyConfig.medkits !== undefined) ? currentDifficultyConfig.medkits : 2;
    const playerHp = carriedState ? carriedState.hp : defaultHp;
    const playerMedkits = carriedState ? carriedState.medkits : defaultMedkits;

    let chosenStartWeapon = carriedState && carriedState.weapon
      ? carriedState.weapon
      : Object.assign({}, BASE_STAGE.startWeapon);

    if (!carriedState && equippedStartWeapon && equippedStartWeapon !== 'default' && WEAPONS_BASE[equippedStartWeapon]) {
      const wBase = WEAPONS_BASE[equippedStartWeapon];
      chosenStartWeapon = {
        type: wBase.type,
        name: wBase.name,
        ammo: wBase.maxAmmo,
        maxAmmo: wBase.maxAmmo,
        reserveAmmo: wBase.reserveAmmo,
        maxReserve: wBase.maxReserve,
        reloadTime: wBase.reloadTime
      };
    }
    if (!carriedState && (location.hostname === 'localhost' || location.hostname === '127.0.0.1')) {
      const devW = new URLSearchParams(location.search).get('devWeapon');
      if (devW && WEAPONS_BASE[devW]) {
        const wBase = WEAPONS_BASE[devW];
        chosenStartWeapon = {
          type: wBase.type, name: wBase.name,
          ammo: wBase.maxAmmo, maxAmmo: wBase.maxAmmo,
          reserveAmmo: wBase.reserveAmmo, maxReserve: wBase.maxReserve,
          reloadTime: wBase.reloadTime
        };
      }
    }

    player = new FPSPlayer(
      roomCfg.playerSpawn.x,
      roomCfg.playerSpawn.z,
      roomCfg.playerSpawn.rotY,
      chosenStartWeapon,
      carriedState ? carriedState.maxHp : defaultHp,
      playerMedkits
    );
    player.hp = playerHp;

    // Generar escuadrón táctico de la sala actual (incluyendo Jefe Final en Sala 8)
    function spawnRoomSquad() {
      (roomCfg.enemies || []).forEach(c => {
        const soldier = new Enemy3D(c.x, c.z, c.weapon || 'pistol', 0, c.y, c.model || 'soldadoNegro', !!c.isBoss, c.bossName || '');
        soldier.isTrainingDummy = false;
        enemies.push(soldier);
      });
    }
    spawnRoomSquad();
    loadBaseStage._spawnPracticeTargets = spawnRoomSquad;
    updateBossHUD();

    // Generar cofres tácticos de la sala actual
    (roomCfg.chests || []).forEach(ch => {
      chests.push(new CyberChest3D(ch.x, ch.z, null, ch.y || 0));
    });

    // En Sala 1, si equipó otra arma en tienda, dejar la Pistola Táctica al lado
    if (clampedIdx === 0 && chosenStartWeapon && chosenStartWeapon.type !== 'pistol') {
      groundWeapons.push(new GroundWeapon3D(-2.2, 8.8, 'pistol', 'PISTOLA TÁCTICA 9MM', 15, 15, 0, undefined, 0));
    }

    hadEnemiesInMatch = enemies.length > 0;
    if (!carryPlayer && clampedIdx === 0) {
      matchElapsedSec = 0;
      matchCoinsEarned = 0;
    }
    aimedChestTarget = null;
    updateCoinDisplays();

    modalDeath.classList.remove('active');
    modalVictory.classList.remove('active');
    if (typeof hidePauseMenu === 'function') hidePauseMenu(false);
    const doorPrompt = document.getElementById('door-status-prompt');
    if (doorPrompt) doorPrompt.classList.add('hidden');
    updateHUD(true);

    gameState = 'playing';
    timeScale = TIME_SCALE_STOPPED;
    targetTimeScale = TIME_SCALE_STOPPED;

    showScreen(screenGame);
    onWindowResize();
    requestAnimationFrame(onWindowResize);

    const sectorTag = currentSector > 1 ? `SECTOR ${currentSector} · ` : '';
    showRoomBanner(
      `${sectorTag}SALA ${roomCfg.id} / ${CAMPAIGN_ROOMS.length} · ${roomCfg.name}`,
      roomCfg.isBossRoom
        ? `☠ DERROTA AL COMANDANTE CRONAL Y SU ESCOLTA (${enemies.length} OBJETIVOS)`
        : `ELIMINA A LOS ${enemies.length} ENEMIGOS PARA ABRIR LA PUERTA NORTE`,
      roomCfg.isBossRoom ? 'victory' : 'info',
      roomCfg.isBossRoom ? 4000 : 3000
    );

    if (pointerLockPrompt && !isPointerLocked && !isTouchActive) {
      pointerLockPrompt.classList.remove('hidden');
    }
  }

  function triggerPlayerDeath() {
    if (gameState !== 'playing') return;
    gameState = 'dead';
    window.chronoAudio.playPlayerDeath();
    modalDeath.classList.add('active');
    if (document.exitPointerLock) document.exitPointerLock();
  }

  function triggerCampaignVictory() {
    if (gameState !== 'playing') return;
    gameState = 'won';
    updateBossHUD(true);
    window.chronoAudio.playVictory();

    // Bono final escalado por Dificultad y Sector infinito
    const baseFinal = (currentDifficultyConfig && currentDifficultyConfig.finalBonus) ? currentDifficultyConfig.finalBonus : 100;
    awardMatchCoins(baseFinal, `SECTOR ${currentSector}`);
    setTimeout(() => {
      window.chronoAudio.playCoin();
    }, 350);

    const victoryTitle = document.getElementById('victory-modal-title');
    const victoryDesc  = document.getElementById('victory-modal-desc');
    const victoryTag   = document.getElementById('victory-modal-tag');
    if (victoryTag)   victoryTag.textContent = `SECTOR ${currentSector} ASEGURADO · ${currentDifficultyConfig.name}`;
    if (victoryTitle) victoryTitle.textContent = `¡SECTOR ${currentSector} COMPLETADO!`;
    if (victoryDesc)  victoryDesc.textContent = `Has despejado las ${CAMPAIGN_ROOMS.length} salas y derrotado al Comandante Cronal. ¿Listo para el siguiente Sector?`;

    const nextSec = currentSector + 1;
    const nextMult = (1 + (nextSec - 1) * 0.50).toFixed(1);
    const btnNextSector = document.getElementById('btn-next-sector');
    if (btnNextSector) {
      btnNextSector.textContent = `⚡ CONTINUAR A SECTOR ${nextSec} (×${nextMult} 🪙)`;
    }

    const victoryCoinsEarned = document.getElementById('victory-coins-earned');
    const victoryTotalCoins = document.getElementById('victory-total-coins');
    if (victoryCoinsEarned) victoryCoinsEarned.textContent = matchCoinsEarned;
    if (victoryTotalCoins) victoryTotalCoins.textContent = playerCoins;

    modalVictory.classList.add('active');
    if (document.exitPointerLock) document.exitPointerLock();
  }

  // Cuando muere el último enemigo de la sala actual, se desbloquea y abre la puerta blindada Norte
  function checkVictory() {
    updateHUD(true);
    if (hadEnemiesInMatch && enemies.length === 0 && gameState === 'playing') {
      unlockRoomExitDoor();
    }
  }

  let lastHudHp = -1;
  let lastHudMaxHp = -1;
  let lastHudWeaponType = null;
  let lastHudAmmo = -1;
  let lastHudReserve = -1;
  let lastHudIsStopped = null;
  let lastHudMedkits = -1;
  let lastHudAimKey = '';
  let lastHudSkinKey = '';
  let lastHudRoomKey = '';
  let lastHudReloading = null;

  // Referencias HUD cacheadas una sola vez (evita 9x getElementById + innerHTML 60 veces/seg)
  const hudMedkitText = document.getElementById('hud-medkit-text');
  const hudMedkitChip = document.getElementById('hud-medkit-chip');
  const btnTouchMedkitCount = document.getElementById('btn-touch-medkit-count');
  const btnTouchMedkit = document.getElementById('btn-touch-medkit');
  const hudAimText = document.getElementById('hud-aim-text');
  const hudAimChip = document.getElementById('hud-aim-chip');
  const hudSkinChip = document.getElementById('hud-skin-chip');
  const hudSkinIcon = document.getElementById('hud-skin-icon');
  const hudSkinText = document.getElementById('hud-skin-text');
  const hudRoomLabel = document.getElementById('hud-room-label');
  const hudEnemiesLeft = document.getElementById('hud-enemies-left');
  const btnHudReload = document.getElementById('btn-hud-reload');
  const btnHudReloadText = document.getElementById('btn-hud-reload-text');

  const HEART_SVG = '<svg viewBox="0 0 24 22" fill="currentColor"><path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z"/></svg>';

  function updateHUD(force = false) {
    if (!player) return;
    if (force) {
      lastHudHp = -1;
      lastHudMaxHp = -1;
      lastHudWeaponType = null;
      lastHudAmmo = -1;
      lastHudReserve = -1;
      lastHudIsStopped = null;
      lastHudMedkits = -1;
      lastHudAimKey = '';
      lastHudSkinKey = '';
      lastHudRoomKey = '';
      lastHudReloading = null;
      lastHudMatchSec = -1;
    }

    // 1. Vida del jugador en porcentaje (0% - 100%) con barra táctica animada y estela de daño
    if (hudLivesChip && (player.hp !== lastHudHp || player.maxHp !== lastHudMaxHp)) {
      lastHudHp = player.hp;
      lastHudMaxHp = player.maxHp;
      const hpPct = Math.max(0, Math.min(100, Math.round((player.hp / Math.max(1, player.maxHp)) * 100)));
      const stateClass = hpPct <= 25 ? 'hp-low' : (hpPct <= 55 ? 'hp-mid' : 'hp-high');
      if (hudLivesNum) {
        hudLivesNum.textContent = `${hpPct}%`;
        hudLivesNum.className = `fps-vitals-val ${stateClass}`;
      }
      if (hudHpBarFill) {
        hudHpBarFill.style.width = `${hpPct}%`;
        hudHpBarFill.className = `fps-hp-bar-fill ${stateClass}`;
      }
      if (hudHpBarTrail) {
        hudHpBarTrail.style.width = `${hpPct}%`;
      }
      hudLivesChip.classList.toggle('low-hp', hpPct <= 25);
    }

    // 2. Botiquines en la Mochila (+2 [Q] y contador dinámico en botón móvil)
    if (player.medkits !== lastHudMedkits) {
      lastHudMedkits = player.medkits;
      if (hudMedkitCount) {
        hudMedkitCount.textContent = `+${player.medkits}`;
      }
      if (hudMedkitChip) {
        hudMedkitChip.classList.toggle('empty', player.medkits <= 0);
      }
      if (btnTouchMedkitCount) {
        btnTouchMedkitCount.textContent = player.medkits;
      }
      if (btnTouchMedkit) {
        btnTouchMedkit.classList.toggle('empty', player.medkits <= 0);
      }
    }

    // 3. Arma, munición y botón de recarga [F] en esquina inferior derecha
    const currentWeaponType = player.weapon ? player.weapon.type : 'none';
    const currentAmmo = player.weapon ? player.weapon.ammo : 0;
    const currentReserve = (player.weapon && player.weapon.reserveAmmo !== undefined) ? player.weapon.reserveAmmo : -1;
    const isReloadingNow = !!player.isReloading;
    if (currentWeaponType !== lastHudWeaponType || currentAmmo !== lastHudAmmo || currentReserve !== lastHudReserve || isReloadingNow !== lastHudReloading) {
      lastHudWeaponType = currentWeaponType;
      lastHudAmmo = currentAmmo;
      lastHudReserve = currentReserve;
      lastHudReloading = isReloadingNow;
      if (player.weapon) {
        const wName = player.weapon.name;
        const ammo = player.weapon.ammo;
        const maxAmmo = player.weapon.maxAmmo || 6;
        let pipColorClass = '';
        if (player.weapon.type === 'rifle') pipColorClass = 'pip-rifle';
        else if (player.weapon.type === 'sniper') pipColorClass = 'pip-sniper';
        else if (player.weapon.type === 'plasma') pipColorClass = 'pip-plasma';
        else if (player.weapon.type === 'shotgun') pipColorClass = 'pip-shotgun';

        if (hudWeaponName) {
          hudWeaponName.textContent = wName;
          hudWeaponName.className = 'fps-weapon-name';
        }
        if (hudAmmoPips) {
          const displaySlots = Math.min(maxAmmo, 18);
          const filledSlots = Math.round((ammo / Math.max(1, maxAmmo)) * displaySlots);
          let pips = '';
          for (let i = 0; i < displaySlots; i++) {
            pips += `<span class="hud-pip ${pipColorClass} ${i < filledSlots ? 'active' : 'spent'}"></span>`;
          }
          hudAmmoPips.innerHTML = pips;
        }
        if (hudAmmoText) {
          const reserveTag = currentReserve >= 0 ? `<span class="fps-ammo-res">(${currentReserve})</span>` : '';
          hudAmmoText.innerHTML = `<strong>${ammo} / ${maxAmmo}</strong> ${reserveTag}`;
        }
        if (btnHudReload) {
          const canReload = !isReloadingNow && ammo < maxAmmo && currentReserve > 0;
          const isLowAmmo = ammo <= Math.ceil(maxAmmo * 0.35) && currentReserve > 0;
          btnHudReload.classList.remove('hidden');
          btnHudReload.classList.toggle('reloading', isReloadingNow);
          btnHudReload.classList.toggle('needs-reload', !isReloadingNow && isLowAmmo);
          btnHudReload.classList.toggle('ready-full', !isReloadingNow && !canReload);
          if (btnHudReloadText) {
            btnHudReloadText.textContent = isReloadingNow ? 'RECARGANDO...' : 'RECARGAR';
          }
        }
      } else {
        if (hudWeaponName) {
          hudWeaponName.textContent = 'PUÑOS // DESARMADO';
          hudWeaponName.className = 'fps-weapon-name unequipped';
        }
        if (hudAmmoPips) hudAmmoPips.innerHTML = '';
        if (hudAmmoText) hudAmmoText.innerHTML = '<strong>MELEE</strong>';
        if (btnHudReload) btnHudReload.classList.add('hidden');
      }
    }

    // 4. Reloj limpio de partida + Indicador de Sala y Enemigos Restantes
    const secInt = Math.floor(matchElapsedSec);
    if (hudMatchTimer && secInt !== lastHudMatchSec) {
      lastHudMatchSec = secInt;
      const mm = String(Math.floor(secInt / 60)).padStart(2, '0');
      const ss = String(secInt % 60).padStart(2, '0');
      hudMatchTimer.textContent = `${mm}:${ss}`;
    }

    const roomKey = `${currentSector}_${currentRoomIndex}_${enemies.length}_${roomExitDoor && roomExitDoor.isOpen ? 1 : 0}`;
    if (roomKey !== lastHudRoomKey) {
      lastHudRoomKey = roomKey;
      const rCfg = CAMPAIGN_ROOMS[currentRoomIndex] || CAMPAIGN_ROOMS[0];
      if (hudRoomLabel) {
        hudRoomLabel.textContent = currentSector > 1
          ? `S${currentSector} · SALA ${rCfg.id}/${CAMPAIGN_ROOMS.length}`
          : `SALA ${rCfg.id} / ${CAMPAIGN_ROOMS.length}`;
      }
      if (hudEnemiesLeft) {
        if (enemies.length === 0) {
          hudEnemiesLeft.textContent = (currentRoomIndex >= CAMPAIGN_ROOMS.length - 1) ? 'EXTRACCIÓN ABIERTA' : 'PUERTA ABIERTA';
          hudEnemiesLeft.className = 'fps-room-status open';
        } else {
          hudEnemiesLeft.textContent = `ENEMIGOS: ${enemies.length}`;
          hudEnemiesLeft.className = 'fps-room-status locked';
        }
      }
    }

    // 5. Estado discreto de Bullet-Time (2.0s suelo / +3.5s aéreo / 30s recarga)
    if (hudAimText && hudAimChip && player) {
      let aimKey = '';
      if (player.isBulletTime) {
        aimKey = (player.isAerialBulletTime ? 'air_' : 'bt_') + player.aimTimer.toFixed(1);
      } else if (player.aimCooldown > 0) {
        aimKey = 'cd_' + Math.ceil(player.aimCooldown);
      } else if (player.isAiming) {
        aimKey = 'aim_only';
      } else {
        aimKey = 'ready';
      }

      if (aimKey !== lastHudAimKey) {
        lastHudAimKey = aimKey;
        if (player.isBulletTime) {
          const tag = player.isAerialBulletTime ? 'AÉREO' : 'BULLET-TIME';
          hudAimText.textContent = `${tag} ${player.aimTimer.toFixed(1)}s`;
          hudAimChip.className = player.isAerialBulletTime ? 'fps-bt-pill bt-active bt-aerial' : 'fps-bt-pill bt-active';
        } else if (player.aimCooldown > 0) {
          hudAimText.textContent = `BULLET-TIME RECARGA ${Math.ceil(player.aimCooldown)}s`;
          hudAimChip.className = 'fps-bt-pill bt-cooldown';
        } else if (player.isAiming) {
          hudAimText.textContent = 'MIRA ACTIVA';
          hudAimChip.className = 'fps-bt-pill bt-aim-only';
        } else {
          hudAimText.textContent = 'BULLET-TIME LISTO';
          hudAimChip.className = 'fps-bt-pill bt-ready';
        }
      }
    }

    // 6. Skin activa bajo el reloj (estilo referencia)
    if (hudSkinText && activeSkin !== lastHudSkinKey) {
      lastHudSkinKey = activeSkin;
      const skinObj = SKINS_DATA[activeSkin] || SKINS_DATA.skin_default;
      hudSkinText.textContent = skinObj.name.split('(')[0].trim();
      if (hudSkinChip) {
        hudSkinChip.className = `fps-skin-sub skin-chip-${activeSkin}`;
      }
    }
  }

  // ========================================================
  // 15. CONFIGURACIÓN DE LISTENERS, POINTER LOCK Y MÓVILES
  // ========================================================

  // Menús y Botones de Flujo
  document.getElementById('btn-goto-menu').addEventListener('click', () => {
    try { localStorage.setItem('chrono_intro_seen', 'true'); } catch (e) {}
    window.chronoAudio.init();
    showScreen(screenMainMenu);
    gameState = 'menu';
  });

  // ========================================================
  // SESIÓN DE USUARIO (Invitado, Google, Cuenta Chrono y nube)
  // El progreso de invitado vive en las claves chrono_* del localStorage de este
  // dispositivo. Las cuentas (Google / Chrono) guardan en Firestore users/{uid}
  // sin pisar el progreso local de invitado (Opción A).
  // ========================================================
  const loginErrorMsg = document.getElementById('login-error-msg');

  function showLoginError(msg) {
    if (!loginErrorMsg) return;
    if (!msg) {
      loginErrorMsg.textContent = '';
      loginErrorMsg.classList.add('hidden');
    } else {
      loginErrorMsg.textContent = msg;
      loginErrorMsg.classList.remove('hidden');
    }
  }

  function getSession() {
    try { return localStorage.getItem('chrono_session'); } catch (e) { return null; }
  }

  function getSessionName() {
    try { return localStorage.getItem('chrono_session_name') || ''; } catch (e) { return ''; }
  }

  function getSessionUid() {
    try { return localStorage.getItem('chrono_session_uid') || ''; } catch (e) { return ''; }
  }

  function setSession(type, displayName, uid) {
    try {
      localStorage.setItem('chrono_session', type);
      if (displayName) {
        localStorage.setItem('chrono_session_name', displayName);
      } else {
        localStorage.removeItem('chrono_session_name');
      }
      if (uid) {
        localStorage.setItem('chrono_session_uid', uid);
      } else {
        localStorage.removeItem('chrono_session_uid');
      }
    } catch (e) {}
    updateSessionLabel();
  }

  function clearSession() {
    try {
      localStorage.removeItem('chrono_session');
      localStorage.removeItem('chrono_session_name');
      localStorage.removeItem('chrono_session_uid');
    } catch (e) {}
  }

  function updateSessionLabel() {
    const label = document.getElementById('menu-session-label');
    const chip = document.getElementById('menu-session-chip');
    const icon = chip ? chip.querySelector('.session-icon') : null;
    const type = getSession();
    const name = getSessionName();

    if (type === 'google') {
      if (icon) icon.textContent = 'G';
      if (label) label.textContent = name ? `GOOGLE · ${name}` : 'GOOGLE';
    } else if (type === 'chrono') {
      if (icon) icon.textContent = '⏱';
      if (label) label.textContent = name ? `CHRONO · ${name}` : 'CHRONO';
    } else {
      if (icon) icon.textContent = '👤';
      if (label) label.textContent = 'INVITADO';
    }
  }

  function hasSeenIntroNow() {
    try { return localStorage.getItem('chrono_intro_seen') === 'true'; } catch (e) { return false; }
  }

  const loginMainOptions = document.getElementById('login-main-options');
  const chronoAccountPanel = document.getElementById('chrono-account-panel');
  const chronoChoiceView = document.getElementById('chrono-choice-view');
  const chronoFormView = document.getElementById('chrono-form-view');
  const chronoFormTitle = document.getElementById('chrono-form-title');
  const chronoUsernameInput = document.getElementById('chrono-username');
  const chronoPasswordInput = document.getElementById('chrono-password');
  const chronoConfirmField = document.getElementById('chrono-confirm-field');
  const chronoPasswordConfirmInput = document.getElementById('chrono-password-confirm');
  const btnChronoGotoLogin = document.getElementById('btn-chrono-goto-login');
  const btnChronoGotoRegister = document.getElementById('btn-chrono-goto-register');
  const btnChronoBack = document.getElementById('btn-chrono-back');
  const btnChronoBackChoice = document.getElementById('btn-chrono-back-choice');
  const btnChronoSubmit = document.getElementById('btn-chrono-submit');

  let currentChronoFormMode = 'login'; // 'login' | 'register'

  function resetPasswordFieldsAndEyes() {
    if (chronoPasswordInput) {
      chronoPasswordInput.value = '';
      chronoPasswordInput.type = 'password';
    }
    if (chronoPasswordConfirmInput) {
      chronoPasswordConfirmInput.value = '';
      chronoPasswordConfirmInput.type = 'password';
    }
    document.querySelectorAll('.chrono-eye-btn').forEach(btn => {
      const closedIcon = btn.querySelector('.eye-closed');
      const openIcon = btn.querySelector('.eye-open');
      if (closedIcon) closedIcon.classList.remove('hidden');
      if (openIcon) openIcon.classList.add('hidden');
    });
  }

  function showChronoSubpanel(open) {
    showLoginError('');
    if (loginMainOptions) loginMainOptions.classList.toggle('hidden', !!open);
    if (chronoAccountPanel) chronoAccountPanel.classList.toggle('hidden', !open);
    if (chronoChoiceView) chronoChoiceView.classList.remove('hidden');
    if (chronoFormView) chronoFormView.classList.add('hidden');
    resetPasswordFieldsAndEyes();
  }

  function openChronoForm(mode) {
    currentChronoFormMode = (mode === 'register') ? 'register' : 'login';
    showLoginError('');
    resetPasswordFieldsAndEyes();
    if (chronoChoiceView) chronoChoiceView.classList.add('hidden');
    if (chronoFormView) chronoFormView.classList.remove('hidden');

    if (currentChronoFormMode === 'register') {
      if (chronoFormTitle) chronoFormTitle.textContent = '✦ CREAR CUENTA CHRONO';
      if (chronoConfirmField) chronoConfirmField.classList.remove('hidden');
      if (btnChronoSubmit) btnChronoSubmit.innerHTML = '✦ CREAR CUENTA';
    } else {
      if (chronoFormTitle) chronoFormTitle.textContent = '▶ INICIAR SESIÓN';
      if (chronoConfirmField) chronoConfirmField.classList.add('hidden');
      if (btnChronoSubmit) btnChronoSubmit.innerHTML = '▶ ENTRAR';
    }

    if (chronoUsernameInput) {
      setTimeout(() => { try { chronoUsernameInput.focus(); } catch (e) {} }, 40);
    }
  }

  // Ojito para mostrar / ocultar contraseña
  document.querySelectorAll('.chrono-eye-btn').forEach(btn => {
    btn.addEventListener('click', (e) => {
      e.preventDefault();
      const targetId = btn.getAttribute('data-target');
      const inputEl = targetId ? document.getElementById(targetId) : null;
      if (!inputEl) return;
      const isHiddenNow = inputEl.type === 'password';
      inputEl.type = isHiddenNow ? 'text' : 'password';
      const closedIcon = btn.querySelector('.eye-closed');
      const openIcon = btn.querySelector('.eye-open');
      if (closedIcon) closedIcon.classList.toggle('hidden', isHiddenNow);
      if (openIcon) openIcon.classList.toggle('hidden', !isHiddenNow);
    });
  });

  // Tras iniciar sesión: instrucciones la primera vez, menú las demás
  function enterAfterLogin() {
    showLoginError('');
    showChronoSubpanel(false);
    window.chronoAudio.init();
    updateSessionLabel();
    updateCoinDisplays();
    if (hasSeenIntroNow()) {
      showScreen(screenMainMenu);
      gameState = 'menu';
    } else {
      showScreen(screenInstructions);
      gameState = 'instructions';
    }
  }

  const btnLoginGoogle = document.getElementById('btn-login-google');
  if (btnLoginGoogle) {
    const originalGoogleHtml = btnLoginGoogle.innerHTML;
    btnLoginGoogle.addEventListener('click', async () => {
      showLoginError('');
      if (!window.chronoAuth) {
        showLoginError('El módulo de Firebase no se cargó correctamente.');
        return;
      }
      btnLoginGoogle.disabled = true;
      btnLoginGoogle.innerHTML = '<span class="btn-icon">G</span> CONECTANDO...';
      try {
        const guestSnapshot = readGuestEconomyFromLocal();
        const res = await window.chronoAuth.loginWithGoogle();
        const cloudEconomy = await window.chronoAuth.loadOrInitCloudProfile(res.uid, guestSnapshot, {
          provider: 'google',
          displayName: res.displayName
        });
        setSession('google', res.displayName, res.uid);
        applyEconomyObject(cloudEconomy);
        enterAfterLogin();
      } catch (err) {
        showLoginError(err && err.message ? err.message : 'No se pudo iniciar sesión con Google.');
      } finally {
        btnLoginGoogle.disabled = false;
        btnLoginGoogle.innerHTML = originalGoogleHtml;
      }
    });
  }

  const btnLoginChrono = document.getElementById('btn-login-chrono');
  if (btnLoginChrono) {
    btnLoginChrono.addEventListener('click', () => {
      showChronoSubpanel(true);
    });
  }

  if (btnChronoGotoLogin) {
    btnChronoGotoLogin.addEventListener('click', () => {
      openChronoForm('login');
    });
  }

  if (btnChronoGotoRegister) {
    btnChronoGotoRegister.addEventListener('click', () => {
      openChronoForm('register');
    });
  }

  if (btnChronoBack) {
    btnChronoBack.addEventListener('click', () => {
      showChronoSubpanel(false);
    });
  }

  if (btnChronoBackChoice) {
    btnChronoBackChoice.addEventListener('click', () => {
      showLoginError('');
      resetPasswordFieldsAndEyes();
      if (chronoFormView) chronoFormView.classList.add('hidden');
      if (chronoChoiceView) chronoChoiceView.classList.remove('hidden');
    });
  }

  async function handleChronoAuthAction() {
    const mode = currentChronoFormMode;
    showLoginError('');
    if (!window.chronoAuth) {
      showLoginError('El módulo de Firebase no se cargó correctamente.');
      return;
    }
    const username = chronoUsernameInput ? chronoUsernameInput.value : '';
    const password = chronoPasswordInput ? chronoPasswordInput.value : '';
    const confirmPass = chronoPasswordConfirmInput ? chronoPasswordConfirmInput.value : '';

    if (mode === 'register') {
      if (!confirmPass) {
        showLoginError('Repite tu contraseña en el campo VERIFICAR CONTRASEÑA.');
        return;
      }
      if (password !== confirmPass) {
        showLoginError('Las contraseñas no coinciden. Verifica que ambas sean iguales.');
        return;
      }
    }

    const origSubmitHtml = btnChronoSubmit ? btnChronoSubmit.innerHTML : '';
    if (btnChronoSubmit) {
      btnChronoSubmit.disabled = true;
      btnChronoSubmit.innerHTML = mode === 'register' ? 'CREANDO CUENTA...' : 'VERIFICANDO...';
    }

    try {
      const guestSnapshot = readGuestEconomyFromLocal();
      const res = mode === 'register'
        ? await window.chronoAuth.registerWithChrono(username, password)
        : await window.chronoAuth.loginWithChrono(username, password);
      const cloudEconomy = await window.chronoAuth.loadOrInitCloudProfile(res.uid, guestSnapshot, {
        provider: 'chrono',
        displayName: res.displayName
      });
      setSession('chrono', res.displayName, res.uid);
      applyEconomyObject(cloudEconomy);
      enterAfterLogin();
    } catch (err) {
      showLoginError(err && err.message ? err.message : 'Error al procesar Cuenta Chrono.');
    } finally {
      if (btnChronoSubmit) {
        btnChronoSubmit.disabled = false;
        btnChronoSubmit.innerHTML = origSubmitHtml;
      }
    }
  }

  if (btnChronoSubmit) {
    btnChronoSubmit.addEventListener('click', () => handleChronoAuthAction());
  }
  if (chronoPasswordInput) {
    chronoPasswordInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && currentChronoFormMode === 'login') {
        e.preventDefault();
        handleChronoAuthAction();
      }
    });
  }
  if (chronoPasswordConfirmInput) {
    chronoPasswordConfirmInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && currentChronoFormMode === 'register') {
        e.preventDefault();
        handleChronoAuthAction();
      }
    });
  }

  const btnLoginGuest = document.getElementById('btn-login-guest');
  if (btnLoginGuest) {
    btnLoginGuest.addEventListener('click', () => {
      setSession('guest', '', '');
      applyEconomyObject(readGuestEconomyFromLocal());
      enterAfterLogin();
    });
  }

  const btnLogout = document.getElementById('btn-logout');
  if (btnLogout) {
    btnLogout.addEventListener('click', async () => {
      clearSession();
      // Al salir de la cuenta, restauramos en memoria los datos locales de invitado del dispositivo
      applyEconomyObject(readGuestEconomyFromLocal());
      showChronoSubpanel(false);
      showLoginError('');
      showScreen(screenLogin);
      gameState = 'login';
      if (window.chronoAuth && typeof window.chronoAuth.logout === 'function') {
        try { await window.chronoAuth.logout(); } catch (e) {}
      }
    });
  }

  document.getElementById('btn-start-game').addEventListener('click', () => {
    window.chronoAudio.init();
    if (!weaponModelsReady && weaponModelsPreloadPromise) {
      weaponModelsPreloadPromise.then(() => {
        loadBaseStage();
      });
      return;
    }
    loadBaseStage();
  });

  document.getElementById('btn-view-instructions').addEventListener('click', () => {
    window.chronoAudio.init();
    showScreen(screenInstructions);
    gameState = 'instructions';
  });

  // Botones de acceso a la Tienda
  const btnOpenShop = document.getElementById('btn-open-shop');
  if (btnOpenShop) {
    btnOpenShop.addEventListener('click', () => {
      window.chronoAudio.init();
      previousMenuState = 'menu';
      showScreen(screenShop);
      gameState = 'shop';
      renderShop('tactical');
    });
  }

  const btnBackFromShop = document.getElementById('btn-back-from-shop');
  if (btnBackFromShop) {
    btnBackFromShop.addEventListener('click', () => {
      window.chronoAudio.init();
      showScreen(screenMainMenu);
      gameState = 'menu';
    });
  }

  // Pestañas de la Tienda
  document.querySelectorAll('.shop-tab-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      window.chronoAudio.init();
      const tab = btn.getAttribute('data-tab');
      renderShop(tab);
    });
  });

  // Renderizador de miniaturas 3D para las tarjetas de armas de la Tienda
  const weaponShopPreviewCache = new Map();
  window.addEventListener('chrono2d-toggle', () => {
    weaponShopPreviewCache.delete('pistol');
    weaponShopPreviewCache.delete('shotgun');
    weaponShopPreviewCache.delete('smg');
  });
  function buildWeaponShopPreviews(types) {
    const missing = types.filter(t => !weaponShopPreviewCache.has(t));
    if (missing.length === 0) return;
    let pvRenderer = null;
    try {
      const W = 380, H = 200;
      pvRenderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, preserveDrawingBuffer: true });
      pvRenderer.setSize(W, H, false);
      pvRenderer.setPixelRatio(1);
      pvRenderer.setClearColor(0x000000, 0);

      const pvScene = new THREE.Scene();
      if (typeof scene !== 'undefined' && scene && scene.environment) {
        pvScene.environment = scene.environment;
      }
      pvScene.add(new THREE.AmbientLight(0xffffff, 1.35));
      const keyLight = new THREE.DirectionalLight(0xfff1d6, 1.6);
      keyLight.position.set(2.5, 3.2, 4.0);
      pvScene.add(keyLight);
      const rimLight = new THREE.DirectionalLight(0x38bdf8, 1.15);
      rimLight.position.set(-3.0, 1.5, -2.5);
      pvScene.add(rimLight);

      const pvCam = new THREE.PerspectiveCamera(32, W / H, 0.05, 50);

      missing.forEach(wType => {
        const pivot = new THREE.Group();
        const mesh = createWeaponMesh3D(wType, false, 'cyan');
        // Vista lateral 3/4 elegante
        mesh.rotation.set(0.08, Math.PI * 0.62, 0.03);
        pivot.add(mesh);
        pivot.updateMatrixWorld(true);

        const box = new THREE.Box3().setFromObject(pivot);
        const center = new THREE.Vector3();
        const size = new THREE.Vector3();
        box.getCenter(center);
        box.getSize(size);
        mesh.position.sub(center);

        const vFov = THREE.MathUtils.degToRad(pvCam.fov);
        const hFov = 2 * Math.atan(Math.tan(vFov / 2) * pvCam.aspect);
        const distH = (Math.max(size.y, 0.1) * 0.64) / Math.tan(vFov / 2);
        const distW = (Math.max(size.x, 0.1) * 0.64) / Math.tan(hFov / 2);
        const dist = Math.max(distH, distW) + size.z * 0.55;

        pvCam.position.set(0, 0.02, dist);
        pvCam.lookAt(0, 0, 0);

        pvScene.add(pivot);
        pvRenderer.render(pvScene, pvCam);
        weaponShopPreviewCache.set(wType, pvRenderer.domElement.toDataURL('image/png'));
        pvScene.remove(pivot);
      });
    } catch (e) {
      console.warn('No se pudo renderizar miniatura 3D de tienda:', e);
    } finally {
      if (pvRenderer) {
        try { pvRenderer.dispose(); pvRenderer.forceContextLoss(); } catch (err) {}
      }
    }
  }

  // Renderizador Dinámico de la Tienda
  let currentShopTab = 'tactical';
  function renderShop(tab = 'tactical') {
    currentShopTab = tab;
    const shopGrid = document.getElementById('shop-items-grid');
    if (!shopGrid) return;
    shopGrid.innerHTML = '';
    shopGrid.classList.toggle('is-tactical', tab === 'tactical');
    updateCoinDisplays();

    // Actualizar botones de pestaña
    document.querySelectorAll('.shop-tab-btn').forEach(btn => {
      if (btn.getAttribute('data-tab') === tab) {
        btn.classList.add('active');
      } else {
        btn.classList.remove('active');
      }
    });

    if (tab === 'tactical') {
      // 1. Botiquín Táctico de Emergencia para Modo Difícil / Ultra Difícil
      const card = document.createElement('div');
      card.className = 'shop-card';
      card.innerHTML = `
        <span class="shop-card-badge badge-tactical">MODO DIFÍCIL</span>
        <div class="shop-card-icon-box">🎒</div>
        <h3 class="shop-card-title">Botiquín de Emergencia</h3>
        <p class="shop-card-desc">
          Suministro médico especial para los modos <strong>DIFÍCIL</strong> y <strong>ULTRA DIFÍCIL</strong> (donde normalmente los botiquines están bloqueados a 0).
          <br><br>
          <em>Te otorga +1 Botiquín en la mochila al desplegarte en esas dificultades.</em>
          <br><br>
          <strong style="color: #34d399;">📦 En tu reserva: ${hardMedkitsReserve} botiquín(es)</strong>
        </p>
        <div class="shop-card-footer">
          <div class="shop-card-price">🪙 60</div>
          <button class="shop-action-btn btn-buy" id="btn-buy-hard-medkit">COMPRAR (+1)</button>
        </div>
      `;

      const buyBtn = card.querySelector('#btn-buy-hard-medkit');
      buyBtn.addEventListener('click', () => {
        if (spendCoins(60)) {
          hardMedkitsReserve++;
          saveEconomyState();
          window.chronoAudio.playBuy();
          renderShop('tactical');
        } else {
          window.chronoAudio.playEmptyClick();
          buyBtn.textContent = '¡FALTAN MONEDAS!';
          setTimeout(() => { if (buyBtn) buyBtn.textContent = 'COMPRAR (+1)'; }, 1000);
        }
      });
      shopGrid.appendChild(card);

    } else if (tab === 'arsenal') {
      // 2. Arsenal de Armas Iniciales
      // Opción: "Por Defecto del Mapa"
      const defCard = document.createElement('div');
      const isDefEquipped = (equippedStartWeapon === 'default');
      defCard.className = `shop-card ${isDefEquipped ? 'equipped' : ''}`;
      defCard.innerHTML = `
        <span class="shop-card-badge ${isDefEquipped ? 'badge-equipped' : 'badge-weapon'}">${isDefEquipped ? 'ACTIVO' : 'DEFECTO'}</span>
        <div class="shop-card-icon-box">🎲</div>
        <h3 class="shop-card-title">Arma por Defecto del Mapa</h3>
        <p class="shop-card-desc">Despliega con el arma estándar asignada a cada nivel (o desarmado si el mapa lo especifica).</p>
        <div class="shop-card-footer">
          <div class="shop-card-price" style="color:#6ee7b7;">GRATIS</div>
          <button class="shop-action-btn ${isDefEquipped ? 'btn-equipped' : 'btn-equip'}">${isDefEquipped ? 'EQUIPADO ✓' : 'EQUIPAR'}</button>
        </div>
      `;
      const defBtn = defCard.querySelector('button');
      if (!isDefEquipped) {
        defBtn.addEventListener('click', () => {
          equippedStartWeapon = 'default';
          saveEconomyState();
          window.chronoAudio.playEquip();
          renderShop('arsenal');
        });
      }
      shopGrid.appendChild(defCard);

      const weaponList = Object.values(WEAPONS_SHOP_DATA);
      buildWeaponShopPreviews(weaponList.map(w => w.weaponType));

      weaponList.forEach(w => {
        const isOwned = unlockedWeapons.includes(w.weaponType);
        const isEquipped = (equippedStartWeapon === w.weaponType);
        const previewUrl = weaponShopPreviewCache.get(w.weaponType);
        const visualHtml = previewUrl
          ? `<div class="shop-weapon-preview"><img class="shop-weapon-img" src="${previewUrl}" alt="${w.name}"></div>`
          : `<div class="shop-card-icon-box">${w.icon}</div>`;
        const priceHtml = isOwned
          ? (w.price === 0 ? '<span style="color:#6ee7b7;">GRATIS · PROPIO</span>' : `🪙 ${w.price} <span style="font-size:0.75em;color:#34d399;">(PROPIO)</span>`)
          : `🪙 ${w.price}`;

        const card = document.createElement('div');
        card.className = `shop-card ${isEquipped ? 'equipped' : (isOwned ? 'owned-card' : '')}`;
        card.innerHTML = `
          <span class="shop-card-badge ${isEquipped ? 'badge-equipped' : w.badgeClass}">${isEquipped ? 'EQUIPADO' : (isOwned ? 'DESBLOQUEADO' : w.badge)}</span>
          ${visualHtml}
          <h3 class="shop-card-title">${w.name}</h3>
          <p class="shop-card-desc">${w.desc}</p>
          <div class="shop-card-footer">
            <div class="shop-card-price">${priceHtml}</div>
            <button class="shop-action-btn ${isEquipped ? 'btn-equipped' : (isOwned ? 'btn-equip' : 'btn-buy')}">
              ${isEquipped ? 'EQUIPADO ✓' : (isOwned ? 'EQUIPAR' : 'COMPRAR')}
            </button>
          </div>
        `;

        const actionBtn = card.querySelector('.shop-action-btn');
        actionBtn.addEventListener('click', () => {
          if (isEquipped) return;
          if (isOwned) {
            equippedStartWeapon = w.weaponType;
            saveEconomyState();
            window.chronoAudio.playEquip();
            renderShop('arsenal');
          } else {
            if (spendCoins(w.price)) {
              unlockedWeapons.push(w.weaponType);
              equippedStartWeapon = w.weaponType;
              saveEconomyState();
              window.chronoAudio.playBuy();
              renderShop('arsenal');
            } else {
              window.chronoAudio.playEmptyClick();
              actionBtn.textContent = '¡FALTAN MONEDAS!';
              setTimeout(() => { if (actionBtn) actionBtn.textContent = 'COMPRAR'; }, 1000);
            }
          }
        });

        shopGrid.appendChild(card);
      });

    } else if (tab === 'skins') {
      // 3. Skins de Personalización
      Object.values(SKINS_DATA).forEach(s => {
        const isOwned = unlockedSkins.includes(s.id);
        const isEquipped = (activeSkin === s.id);

        const card = document.createElement('div');
        card.className = `shop-card ${isEquipped ? 'equipped' : (isOwned ? 'owned-card' : '')}`;
        card.innerHTML = `
          <span class="shop-card-badge ${isEquipped ? 'badge-equipped' : s.badgeClass}">${isEquipped ? 'EQUIPADA' : (isOwned ? 'EN PROPIEDAD' : s.badge)}</span>
          <div class="shop-card-icon-box">${s.icon}</div>
          <h3 class="shop-card-title">${s.name}</h3>
          <p class="shop-card-desc">${s.desc}</p>
          <div class="shop-card-footer">
            <div class="shop-card-price">${isOwned ? '<span style="color:#34d399;">PROPIA</span>' : `🪙 ${s.price}`}</div>
            <button class="shop-action-btn ${isEquipped ? 'btn-equipped' : (isOwned ? 'btn-equip' : 'btn-buy')}">
              ${isEquipped ? 'EQUIPADA ✓' : (isOwned ? 'EQUIPAR' : 'COMPRAR')}
            </button>
          </div>
        `;

        const actionBtn = card.querySelector('.shop-action-btn');
        actionBtn.addEventListener('click', () => {
          if (isEquipped) return;
          if (isOwned) {
            activeSkin = s.id;
            saveEconomyState();
            window.chronoAudio.playEquip();
            if (player && player.viewWeaponGroup) player.updateViewWeaponModel();
            renderShop('skins');
          } else {
            if (spendCoins(s.price)) {
              unlockedSkins.push(s.id);
              activeSkin = s.id;
              saveEconomyState();
              window.chronoAudio.playBuy();
              if (player && player.viewWeaponGroup) player.updateViewWeaponModel();
              renderShop('skins');
            } else {
              window.chronoAudio.playEmptyClick();
              actionBtn.textContent = '¡FALTAN MONEDAS!';
              setTimeout(() => { if (actionBtn) actionBtn.textContent = 'COMPRAR'; }, 1000);
            }
          }
        });

        shopGrid.appendChild(card);
      });
    }
  }

  document.querySelectorAll('.palette-btn').forEach(btn => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      const colorKey = btn.getAttribute('data-color');
      applyGlobalTheme(colorKey);
      window.chronoAudio.init();
      window.chronoAudio.playPickup();
    });
  });

  const btnViewVideo = document.getElementById('btn-view-video');
  if (btnViewVideo) {
    btnViewVideo.addEventListener('click', () => {
      showScreen(screenInstructions);
      const videoBox = document.getElementById('tutorial-video-box');
      if (videoBox) {
        setTimeout(() => {
          videoBox.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }, 120);
      }
    });
  }

  // Soporte Dinámico para Video Tutorial (YouTube o Archivo Local)
  window.setTutorialVideo = function(url) {
    if (!url) return;
    const placeholder = document.getElementById('video-placeholder-inner');
    const iframe = document.getElementById('tutorial-video-iframe');
    const videoPlayer = document.getElementById('tutorial-video-player');

    try {
      localStorage.setItem('chrono_tutorial_video', url);
    } catch(e) {}

    const ytMatch = url.match(/(?:youtu\.be\/|youtube\.com\/(?:embed\/|v\/|watch\?v=|watch\?.+&v=))([\w-]{11})/);
    if (ytMatch && ytMatch[1]) {
      const videoId = ytMatch[1];
      if (iframe) {
        iframe.src = `https://www.youtube.com/embed/${videoId}?autoplay=1&rel=0`;
        iframe.classList.remove('hidden');
      }
      if (videoPlayer) videoPlayer.classList.add('hidden');
      if (placeholder) placeholder.classList.add('hidden');
    } else {
      if (videoPlayer) {
        videoPlayer.src = url;
        videoPlayer.classList.remove('hidden');
        videoPlayer.load();
      }
      if (iframe) iframe.classList.add('hidden');
      if (placeholder) placeholder.classList.add('hidden');
    }
  };

  try {
    const savedVideo = localStorage.getItem('chrono_tutorial_video');
    if (savedVideo) {
      window.setTutorialVideo(savedVideo);
    }
  } catch(e) {}

  // ========================================================
  // MENÚ DE PAUSA POR ESC + SUB-PANEL DE AJUSTES (CON PANTALLA COMPLETA)
  // ========================================================
  const pauseOverlay = document.getElementById('pause-menu-overlay');
  const pauseMainView = document.getElementById('pause-main-view');
  const pauseSettingsView = document.getElementById('pause-settings-view');
  const btnPauseResume = document.getElementById('btn-pause-resume');
  const btnPauseSettings = document.getElementById('btn-pause-settings');
  const btnPauseSettingsBack = document.getElementById('btn-pause-settings-back');
  const btnPauseBloom = document.getElementById('btn-pause-bloom');
  const btnPauseWeapon2d = document.getElementById('btn-pause-weapon-2d');
  const btnPauseMobileMode = document.getElementById('btn-pause-mobile-mode');
  const btnMobilePause = document.getElementById('btn-mobile-pause');
  const pauseFsLabel = document.getElementById('pause-fs-label');
  const pauseBloomLabel = document.getElementById('pause-bloom-label');
  const pauseWeapon2dLabel = document.getElementById('pause-weapon2d-label');
  const pauseMobileLabel = document.getElementById('pause-mobile-label');

  function syncPauseSettingsLabels() {
    const isFs = !!(document.fullscreenElement || document.webkitFullscreenElement);
    if (pauseFsLabel) pauseFsLabel.textContent = isFs ? 'SALIR DE PANTALLA COMPLETA' : 'PANTALLA COMPLETA';
    if (pauseBloomLabel) pauseBloomLabel.textContent = 'BLOOM POST-FX: ' + (bloomEnabled ? 'ON' : 'OFF');
    if (pauseWeapon2dLabel) {
      const is2d = !!(window.CHRONO_2D_WEAPONS && window.CHRONO_2D_WEAPONS.enabled);
      pauseWeapon2dLabel.textContent = 'PISTOLA: ' + (is2d ? '2D' : '3D');
    }
    if (pauseMobileLabel) pauseMobileLabel.textContent = 'MODO GRÁFICO: ' + (forceMobileMode ? 'MÓVIL' : 'PC');
  }

  function openPauseMenu() {
    if (gameState !== 'playing') return;
    gameState = 'paused';
    for (const k in keys) keys[k] = false;
    isHoldingTouchChest = false;
    if (player && player.isAiming) player.stopAiming();
    resetJoystick();
    if (pointerLockPrompt) pointerLockPrompt.classList.add('hidden');
    if (pauseMainView) pauseMainView.classList.remove('hidden');
    if (pauseSettingsView) pauseSettingsView.classList.add('hidden');
    syncPauseSettingsLabels();
    if (pauseOverlay) pauseOverlay.classList.remove('hidden');
    if (document.pointerLockElement && document.exitPointerLock) {
      try { document.exitPointerLock(); } catch (e) {}
    }
  }

  function hidePauseMenu(resumePlay = true) {
    if (pauseOverlay) pauseOverlay.classList.add('hidden');
    if (pauseMainView) pauseMainView.classList.remove('hidden');
    if (pauseSettingsView) pauseSettingsView.classList.add('hidden');
    if (resumePlay && gameState === 'paused') {
      gameState = 'playing';
      lastTimestamp = performance.now();
      if (!isTouchActive) {
        requestPointerLock();
      }
    }
  }

  if (btnPauseResume) {
    btnPauseResume.addEventListener('click', () => {
      window.chronoAudio.init();
      hidePauseMenu(true);
    });
  }
  if (btnPauseSettings) {
    btnPauseSettings.addEventListener('click', () => {
      window.chronoAudio.init();
      syncPauseSettingsLabels();
      if (pauseMainView) pauseMainView.classList.add('hidden');
      if (pauseSettingsView) pauseSettingsView.classList.remove('hidden');
    });
  }
  if (btnPauseSettingsBack) {
    btnPauseSettingsBack.addEventListener('click', () => {
      window.chronoAudio.init();
      if (pauseSettingsView) pauseSettingsView.classList.add('hidden');
      if (pauseMainView) pauseMainView.classList.remove('hidden');
    });
  }
  if (btnPauseBloom) {
    btnPauseBloom.addEventListener('click', () => {
      setBloomEnabled(!bloomEnabled);
      syncPauseSettingsLabels();
    });
  }
  if (btnPauseWeapon2d) {
    btnPauseWeapon2d.addEventListener('click', () => {
      if (window.chronoWeapon2D && typeof window.chronoWeapon2D.setEnabled === 'function') {
        window.chronoWeapon2D.setEnabled(!(window.CHRONO_2D_WEAPONS && window.CHRONO_2D_WEAPONS.enabled));
      }
      syncPauseSettingsLabels();
    });
  }
  if (btnPauseMobileMode) {
    btnPauseMobileMode.addEventListener('click', () => {
      applyMobilePerformanceMode(!forceMobileMode);
      syncPauseSettingsLabels();
    });
  }
  if (btnMobilePause) {
    btnMobilePause.addEventListener('touchstart', (e) => {
      e.preventDefault(); e.stopPropagation();
      window.chronoAudio.init();
      openPauseMenu();
    }, { passive: false });
    btnMobilePause.addEventListener('click', (e) => {
      e.preventDefault(); e.stopPropagation();
      window.chronoAudio.init();
      openPauseMenu();
    });
  }
  if (pauseOverlay) {
    pauseOverlay.addEventListener('click', (e) => {
      if (e.target === pauseOverlay) {
        window.chronoAudio.init();
        hidePauseMenu(true);
      }
    });
  }

  document.getElementById('btn-exit-to-menu').addEventListener('click', () => {
    hidePauseMenu(false);
    showScreen(screenMainMenu);
    gameState = 'menu';
  });

  document.getElementById('btn-retry-death').addEventListener('click', () => {
    modalDeath.classList.remove('active');
    // Al morir, reintentar desde el inicio de la sala actual con 100% de vida
    loadRoom(currentRoomIndex, false);
  });

  // Selector de Dificultad en Menú Principal (Fácil / Normal / Difícil / Extremo)
  (function initDifficultySelector() {
    let savedDiff = 'normal';
    try { savedDiff = localStorage.getItem('chrono_difficulty') || 'normal'; } catch (_) {}
    setSelectedDifficulty(savedDiff, false);
    document.querySelectorAll('#menu-difficulty-selector .diff-pill-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        window.chronoAudio.init();
        const id = btn.getAttribute('data-diff');
        setSelectedDifficulty(id, true);
      });
    });
  })();

  const btnNextSector = document.getElementById('btn-next-sector');
  if (btnNextSector) {
    btnNextSector.addEventListener('click', () => {
      window.chronoAudio.init();
      modalVictory.classList.remove('active');
      currentSector++;
      loadRoom(0, true, true);
    });
  }

  const btnShopWin = document.getElementById('btn-shop-win');
  if (btnShopWin) {
    btnShopWin.addEventListener('click', () => {
      window.chronoAudio.init();
      modalVictory.classList.remove('active');
      previousMenuState = 'menu';
      showScreen(screenShop);
      gameState = 'shop';
      renderShop('tactical');
    });
  }
  const btnGotoMenuDeath = document.getElementById('btn-goto-menu-death');
  if (btnGotoMenuDeath) {
    btnGotoMenuDeath.addEventListener('click', () => {
      window.chronoAudio.init();
      modalDeath.classList.remove('active');
      showScreen(screenMainMenu);
      gameState = 'menu';
    });
  }

  const btnGotoMenuWin = document.getElementById('btn-goto-menu-win');
  if (btnGotoMenuWin) {
    btnGotoMenuWin.addEventListener('click', () => {
      window.chronoAudio.init();
      modalVictory.classList.remove('active');
      showScreen(screenMainMenu);
      gameState = 'menu';
    });
  }

  // Reintentar rápido / desde Menú de Pausa
  document.getElementById('btn-quick-restart').addEventListener('click', () => {
    window.chronoAudio.init();
    if (gameState === 'playing' || gameState === 'paused' || gameState === 'dead' || gameState === 'won') {
      hidePauseMenu(false);
      loadBaseStage();
    }
  });

  // Pointer Lock API (Control de Cámara FPS con Ratón)
  function requestPointerLock() {
    if (isTouchActive || gameState !== 'playing') return;
    try {
      const p = canvas.requestPointerLock();
      if (p && typeof p.catch === 'function') p.catch(() => {});
    } catch (e) {}
  }

  if (pointerLockPrompt) {
    pointerLockPrompt.addEventListener('click', () => {
      window.chronoAudio.init();
      requestPointerLock();
    });
  }

  canvas.addEventListener('click', () => {
    window.chronoAudio.init();
    if (!isPointerLocked && !isTouchActive && gameState === 'playing') {
      requestPointerLock();
    }
  });

  document.addEventListener('pointerlockchange', () => {
    const wasLocked = isPointerLocked;
    isPointerLocked = (document.pointerLockElement === canvas);
    if (isPointerLocked) {
      if (pointerLockPrompt) pointerLockPrompt.classList.add('hidden');
      if (gameState === 'paused') hidePauseMenu(false);
    } else if (wasLocked && gameState === 'playing' && !isTouchActive) {
      // Al presionar ESC el navegador libera Pointer Lock -> abrir Menú de Pausa automáticamente
      openPauseMenu();
    }
  });

  // Movimiento del Ratón para apuntar en 3D
  document.addEventListener('mousemove', (e) => {
    if (!isPointerLocked || gameState !== 'playing' || !player) return;

    const sensitivity = 0.0022;
    player.yaw -= e.movementX * sensitivity;
    player.pitch -= e.movementY * sensitivity;

    // Inercia y balanceo del arma en primera persona
    player.addSway(e.movementX, e.movementY);

    // Limitar ángulo de inclinación vertical (pitch) a ~80 grados
    const maxPitch = 1.4;
    player.pitch = Math.max(-maxPitch, Math.min(maxPitch, player.pitch));
  });

  // Clic Izquierdo (Disparar) y Clic Derecho (Apuntar ADS & Bullet-Time)
  window.addEventListener('mousedown', (e) => {
    window.chronoAudio.init();
    if (gameState !== 'playing' || !player) return;

    const target = e.target;
    if (target.tagName === 'BUTTON' || target.closest('button')) return;

    if (e.button === 2) {
      // Clic Derecho: Apuntar con Mira 3D (ADS) y ralentizar tiempo
      e.preventDefault();
      player.startAiming();
    } else if (e.button === 0) {
      if (isPointerLocked) {
        player.shoot();
      }
    }
  });

  window.addEventListener('mouseup', (e) => {
    if (gameState !== 'playing' || !player) return;
    if (e.button === 2) {
      player.stopAiming();
    }
  });

  // Prevenir menú contextual para el clic derecho
  window.addEventListener('contextmenu', (e) => {
    if (gameState === 'playing') e.preventDefault();
  });

  // Teclado
  window.addEventListener('keydown', (e) => {
    const tag = (e.target && e.target.tagName) ? e.target.tagName.toUpperCase() : '';
    if (tag === 'INPUT' || tag === 'TEXTAREA') return;

    window.chronoAudio.init();

    if (e.code === 'Escape') {
      if (gameState === 'playing') {
        e.preventDefault();
        openPauseMenu();
      } else if (gameState === 'paused') {
        e.preventDefault();
        if (pauseSettingsView && !pauseSettingsView.classList.contains('hidden')) {
          pauseSettingsView.classList.add('hidden');
          if (pauseMainView) pauseMainView.classList.remove('hidden');
        } else {
          hidePauseMenu(true);
        }
      }
      return;
    }

    if (e.code in keys) {
      keys[e.code] = true;
    }

    // F (principal en PC) o R = Recargar arma
    if ((e.code === 'KeyF' || e.code === 'KeyR') && !e.repeat) {
      if (gameState === 'playing' && player) {
        e.preventDefault();
        player.startReload();
      } else if (e.code === 'KeyR' && (gameState === 'dead' || gameState === 'won')) {
        loadRoom(gameState === 'dead' ? currentRoomIndex : 0, false);
      }
    }

    if (e.code === 'KeyQ') {
      e.preventDefault();
      if (gameState === 'playing' && player) {
        player.useMedkit();
      }
    }

    // Espacio = Saltar (FPS estándar)
    if (e.code === 'Space') {
      e.preventDefault();
      if (gameState === 'playing' && player) {
        player.jump();
      }
    }

    // E inteligente: si apuntas a un cofre cercano lo abre (mantener); si no, lanza el arma (G también lanza)
    if (e.code === 'KeyE' && !e.repeat) {
      if (gameState === 'playing' && player && !aimedChestTarget) {
        player.throwWeapon();
      }
    }
    if (e.code === 'KeyG' && !e.repeat) {
      if (gameState === 'playing' && player) {
        player.throwWeapon();
      }
    }

    if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') {
      e.preventDefault();
      if (gameState === 'playing' && player) {
        player.startAiming();
      }
    }
  });

  window.addEventListener('keyup', (e) => {
    if (e.code in keys) {
      keys[e.code] = false;
    }

    if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') {
      if (gameState === 'playing' && player) {
        player.stopAiming();
      }
    }
  });

  // Controles Táctiles para Móviles (btnTouchMedkit ya cacheado arriba en HUD)
  const btnTouchChest = document.getElementById('btn-touch-chest');
  const btnTouchPunch = document.getElementById('btn-touch-punch');
  const btnTouchThrow = document.getElementById('btn-touch-throw');
  const btnTouchShoot = document.getElementById('btn-touch-shoot');
  const btnTouchJump = document.getElementById('btn-touch-jump');
  const btnTouchReload = document.getElementById('btn-touch-reload');
  const joystickZone = document.getElementById('joystick-zone');
  const joystickBase = document.getElementById('joystick-base');
  const joystickKnob = document.getElementById('joystick-knob');

  if (btnTouchJump) {
    btnTouchJump.addEventListener('touchstart', (e) => {
      e.preventDefault(); e.stopPropagation();
      window.chronoAudio.init();
      if (gameState !== 'playing' || !player) return;
      player.jump();
      btnTouchJump.classList.add('active-touch');
    }, { passive: false });
    btnTouchJump.addEventListener('touchend', (e) => {
      e.preventDefault(); e.stopPropagation();
      btnTouchJump.classList.remove('active-touch');
    }, { passive: false });
    btnTouchJump.addEventListener('touchcancel', () => {
      btnTouchJump.classList.remove('active-touch');
    });
    btnTouchJump.addEventListener('click', (e) => {
      e.preventDefault(); e.stopPropagation();
      window.chronoAudio.init();
      if (gameState !== 'playing' || !player) return;
      player.jump();
    });
  }

  if (btnHudReload) {
    btnHudReload.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      window.chronoAudio.init();
      if (gameState !== 'playing' || !player) return;
      player.startReload();
    });
  }

  if (btnTouchReload) {
    btnTouchReload.addEventListener('touchstart', (e) => {
      e.preventDefault(); e.stopPropagation();
      window.chronoAudio.init();
      if (gameState !== 'playing' || !player) return;
      player.startReload();
      btnTouchReload.classList.add('active-touch');
    }, { passive: false });
    btnTouchReload.addEventListener('touchend', (e) => {
      e.preventDefault(); e.stopPropagation();
      btnTouchReload.classList.remove('active-touch');
    }, { passive: false });
    btnTouchReload.addEventListener('touchcancel', () => {
      btnTouchReload.classList.remove('active-touch');
    });
    btnTouchReload.addEventListener('click', (e) => {
      e.preventDefault(); e.stopPropagation();
      window.chronoAudio.init();
      if (gameState !== 'playing' || !player) return;
      player.startReload();
    });
  }

  if (btnTouchMedkit) {
    btnTouchMedkit.addEventListener('touchstart', (e) => {
      e.preventDefault(); e.stopPropagation();
      window.chronoAudio.init();
      if (gameState !== 'playing' || !player) return;
      player.useMedkit();
      btnTouchMedkit.classList.add('active-touch');
    }, { passive: false });

    btnTouchMedkit.addEventListener('touchend', (e) => {
      e.preventDefault(); e.stopPropagation();
      btnTouchMedkit.classList.remove('active-touch');
    }, { passive: false });

    btnTouchMedkit.addEventListener('touchcancel', () => {
      btnTouchMedkit.classList.remove('active-touch');
    });

    btnTouchMedkit.addEventListener('click', (e) => {
      e.preventDefault(); e.stopPropagation();
      window.chronoAudio.init();
      if (gameState !== 'playing' || !player) return;
      player.useMedkit();
    });
  }

  if (btnTouchChest) {
    btnTouchChest.addEventListener('touchstart', (e) => {
      e.preventDefault(); e.stopPropagation();
      window.chronoAudio.init();
      isHoldingTouchChest = true;
      btnTouchChest.classList.add('active-touch');
    }, { passive: false });

    btnTouchChest.addEventListener('touchend', (e) => {
      e.preventDefault(); e.stopPropagation();
      isHoldingTouchChest = false;
      btnTouchChest.classList.remove('active-touch');
    }, { passive: false });

    btnTouchChest.addEventListener('touchcancel', () => {
      isHoldingTouchChest = false;
      btnTouchChest.classList.remove('active-touch');
    });
  }

  if (btnTouchPunch) {
    btnTouchPunch.addEventListener('touchstart', (e) => {
      e.preventDefault(); e.stopPropagation();
      window.chronoAudio.init();
      if (gameState !== 'playing' || !player) return;
      player.punch();
      btnTouchPunch.classList.add('active-touch');
    }, { passive: false });

    btnTouchPunch.addEventListener('touchend', (e) => {
      e.preventDefault(); e.stopPropagation();
      btnTouchPunch.classList.remove('active-touch');
    }, { passive: false });
  }

  if (btnTouchThrow) {
    btnTouchThrow.addEventListener('touchstart', (e) => {
      e.preventDefault(); e.stopPropagation();
      window.chronoAudio.init();
      if (gameState !== 'playing' || !player) return;
      player.throwWeapon();
      btnTouchThrow.classList.add('active-touch');
    }, { passive: false });

    btnTouchThrow.addEventListener('touchend', (e) => {
      e.preventDefault(); e.stopPropagation();
      btnTouchThrow.classList.remove('active-touch');
    }, { passive: false });
  }

  if (btnTouchShoot) {
    btnTouchShoot.addEventListener('touchstart', (e) => {
      e.preventDefault(); e.stopPropagation();
      window.chronoAudio.init();
      if (gameState !== 'playing' || !player) return;
      player.shoot();
      btnTouchShoot.classList.add('active-touch');
    }, { passive: false });

    btnTouchShoot.addEventListener('touchend', (e) => {
      e.preventDefault(); e.stopPropagation();
      btnTouchShoot.classList.remove('active-touch');
    }, { passive: false });

    btnTouchShoot.addEventListener('touchcancel', () => {
      btnTouchShoot.classList.remove('active-touch');
    });

    btnTouchShoot.addEventListener('click', (e) => {
      e.preventDefault(); e.stopPropagation();
      window.chronoAudio.init();
      if (gameState !== 'playing' || !player) return;
      player.shoot();
    });
  }

  // Botón Apuntar: toque para activar/desactivar la mira (más cómodo en celular que mantener pulsado)
  const btnTouchAim = document.getElementById('btn-touch-aim');
  if (btnTouchAim) {
    const toggleAim = () => {
      window.chronoAudio.init();
      if (gameState !== 'playing' || !player) return;
      if (player.isAiming) player.stopAiming(); else player.startAiming();
      btnTouchAim.classList.toggle('aiming-on', player.isAiming);
    };
    btnTouchAim.addEventListener('touchstart', (e) => {
      e.preventDefault(); e.stopPropagation();
      toggleAim();
    }, { passive: false });
    btnTouchAim.addEventListener('touchend', (e) => { e.preventDefault(); e.stopPropagation(); }, { passive: false });
    btnTouchAim.addEventListener('click', (e) => { e.preventDefault(); e.stopPropagation(); });
    // Sincroniza el estado visual si la mira se apaga por otra vía (muerte, reinicio)
    setInterval(() => {
      btnTouchAim.classList.toggle('aiming-on', !!(player && gameState === 'playing' && player.isAiming));
    }, 200);
  }

  function updateJoystickVisual(dx, dy) {
    if (joystickKnob) {
      joystickKnob.style.transform = `translate(-50%, -50%) translate(${dx}px, ${dy}px)`;
    }
  }

  function resetJoystick() {
    joystick.active = false;
    joystick.touchId = null;
    joystick.dirX = 0;
    joystick.dirY = 0;
    if (joystickBase) joystickBase.classList.remove('active');
    updateJoystickVisual(0, 0);
  }

  window.addEventListener('touchstart', (e) => {
    isTouchActive = true;
    document.body.classList.add('is-touch');
    window.chronoAudio.init();

    if (pointerLockPrompt) pointerLockPrompt.classList.add('hidden');
    if (gameState !== 'playing' || !player) return;

    const screenWidth = window.innerWidth;
    for (let i = 0; i < e.changedTouches.length; i++) {
      const touch = e.changedTouches[i];

      // Mitad izquierda: Joystick virtual de movimiento
      if (touch.clientX < screenWidth * 0.5 && !joystick.active) {
        joystick.active = true;
        joystick.touchId = touch.identifier;
        joystick.startX = touch.clientX;
        joystick.startY = touch.clientY;
        joystick.dirX = 0;
        joystick.dirY = 0;

        if (joystickZone && joystickBase) {
          const zoneRect = joystickZone.getBoundingClientRect();
          joystickBase.style.left = `${touch.clientX - zoneRect.left}px`;
          joystickBase.style.top = `${touch.clientY - zoneRect.top}px`;
          joystickBase.style.bottom = 'auto';
          joystickBase.classList.add('active');
        }
        updateJoystickVisual(0, 0);
      }
      // Mitad derecha: Arrastrar para girar cámara (solo mirar, NO dispara al tocar)
      else if (touch.clientX >= screenWidth * 0.5 && lookTouchId === null) {
        const target = touch.target;
        const isActionBtn = target && (target.closest('.mobile-action-btn') || target.closest('button'));
        if (!isActionBtn) {
          lookTouchId = touch.identifier;
          lookLastX = touch.clientX;
          lookLastY = touch.clientY;
          // SOLO gira la cámara — el disparo es EXCLUSIVO del botón 🎯 DISPARAR
        }
      }
    }
  }, { passive: false });

  window.addEventListener('touchmove', (e) => {
    if (gameState !== 'playing' || !player) return;

    for (let i = 0; i < e.changedTouches.length; i++) {
      const touch = e.changedTouches[i];

      if (joystick.active && touch.identifier === joystick.touchId) {
        let dx = touch.clientX - joystick.startX;
        let dy = touch.clientY - joystick.startY;
        const dist = Math.hypot(dx, dy);
        const maxR = joystick.maxRadius;
        if (dist > maxR) {
          dx = (dx / dist) * maxR;
          dy = (dy / dist) * maxR;
        }
        joystick.dirX = dx / maxR;
        joystick.dirY = dy / maxR;
        updateJoystickVisual(dx, dy);
      }
      else if (touch.identifier === lookTouchId) {
        const deltaX = touch.clientX - lookLastX;
        const deltaY = touch.clientY - lookLastY;
        lookLastX = touch.clientX;
        lookLastY = touch.clientY;

        const touchSens = 0.005;
        player.yaw -= deltaX * touchSens;
        player.pitch -= deltaY * touchSens;
        player.pitch = Math.max(-1.4, Math.min(1.4, player.pitch));

        // Inercia y balanceo del arma en celular al girar cámara
        player.addSway(deltaX * 2.8, deltaY * 2.8);
      }
    }
  }, { passive: false });

  window.addEventListener('touchend', (e) => {
    for (let i = 0; i < e.changedTouches.length; i++) {
      const id = e.changedTouches[i].identifier;
      if (id === joystick.touchId) resetJoystick();
      if (id === lookTouchId) lookTouchId = null;
    }
  });

  window.addEventListener('touchcancel', (e) => {
    for (let i = 0; i < e.changedTouches.length; i++) {
      const id = e.changedTouches[i].identifier;
      if (id === joystick.touchId) resetJoystick();
      if (id === lookTouchId) lookTouchId = null;
    }
  });

  // Pantalla Completa
  const btnFullscreenHud = document.getElementById('btn-fullscreen-hud');
  const btnFullscreenMenu = document.getElementById('btn-fullscreen-menu');
  const btnFullscreenOrient = document.getElementById('btn-fullscreen-orient');
  const orientationWarning = document.getElementById('orientation-warning');
  const btnDismissOrient = document.getElementById('btn-dismiss-orient');

  function toggleFullscreen() {
    window.chronoAudio.init();
    const doc = document.documentElement;
    const isFs = document.fullscreenElement || document.webkitFullscreenElement;
    if (!isFs) {
      if (doc.requestFullscreen) doc.requestFullscreen().catch(err => console.warn(err));
      else if (doc.webkitRequestFullscreen) doc.webkitRequestFullscreen();
    } else {
      if (document.exitFullscreen) document.exitFullscreen().catch(err => console.warn(err));
      else if (document.webkitExitFullscreen) document.webkitExitFullscreen();
    }
  }

  if (btnFullscreenHud) btnFullscreenHud.addEventListener('click', toggleFullscreen);
  document.addEventListener('fullscreenchange', () => {
    syncPauseSettingsLabels();
    onWindowResize();
    requestAnimationFrame(onWindowResize);
  });
  document.addEventListener('webkitfullscreenchange', () => {
    syncPauseSettingsLabels();
    onWindowResize();
  });
  if (btnFullscreenMenu) btnFullscreenMenu.addEventListener('click', toggleFullscreen);
  if (btnFullscreenOrient) {
    btnFullscreenOrient.addEventListener('click', () => {
      toggleFullscreen();
      if (orientationWarning) orientationWarning.style.display = 'none';
    });
  }
  if (btnDismissOrient) {
    btnDismissOrient.addEventListener('click', () => {
      if (orientationWarning) orientationWarning.style.display = 'none';
    });
  }

  // Comprobar si ya vio las instrucciones la primera vez
  const hasSeenIntro = (function () {
    try { return localStorage.getItem('chrono_intro_seen') === 'true'; } catch (e) { return false; }
  })();

  applyGlobalTheme(currentGlobalTheme);

  const bootSessionType = getSession();
  const bootSessionUid = getSessionUid();
  if ((bootSessionType === 'google' || bootSessionType === 'chrono') && bootSessionUid && window.chronoAuth) {
    const cachedCloud = window.chronoAuth.readCloudCache(bootSessionUid);
    if (cachedCloud) {
      applyEconomyObject(cachedCloud);
    }
    window.chronoAuth.onAuthChange(async (user) => {
      const currentType = getSession();
      if (!user || (currentType !== 'google' && currentType !== 'chrono')) return;
      const freshCloud = await window.chronoAuth.loadOrInitCloudProfile(user.uid, readGuestEconomyFromLocal(), {
        provider: currentType,
        displayName: getSessionName()
      });
      if (getSession() === currentType) {
        applyEconomyObject(freshCloud);
      }
    });
  }

  if (!bootSessionType) {
    // Sin sesión: primero elegir cómo entrar (Google / Cuenta Chrono / Invitado)
    showScreen(screenLogin);
    gameState = 'login';
  } else if (hasSeenIntro) {
    updateSessionLabel();
    showScreen(screenMainMenu);
    gameState = 'menu';
  } else {
    updateSessionLabel();
    showScreen(screenInstructions);
    gameState = 'instructions';
  }

  // ========================================================
  // 16. BUCLE PRINCIPAL DE JUEGO (GAME LOOP)
  // ========================================================

  const _chestCamDir = new THREE.Vector3();
  const _chestToTarget = new THREE.Vector3();
  function updateAimedChestTarget() {
    aimedChestTarget = null;
    if (gameState === 'playing' && player && chests.length > 0) {
      camera.getWorldDirection(_chestCamDir);
      let bestScore = -1;
      for (let i = 0; i < chests.length; i++) {
        const ch = chests[i];
        if (ch.isOpened) continue;
        if (Math.abs(ch.position.y - player.feetY) > 1.7) continue;
        _chestToTarget.set(
          ch.position.x - player.position.x,
          (ch.position.y + 0.65) - player.position.y,
          ch.position.z - player.position.z
        );
        const dist = _chestToTarget.length();
        if (dist > 3.8 || dist < 0.05) continue;
        _chestToTarget.multiplyScalar(1 / dist);
        const dot = _chestCamDir.dot(_chestToTarget);
        // Solo aparece si el jugador está mirando directamente hacia el cofre de cerca
        if (dot >= 0.85 && dot > bestScore) {
          bestScore = dot;
          aimedChestTarget = ch;
        }
      }
    }
    if (btnTouchChest) {
      btnTouchChest.classList.toggle('chest-hidden', !aimedChestTarget);
      if (!aimedChestTarget) {
        isHoldingTouchChest = false;
        btnTouchChest.classList.remove('active-touch');
      }
    }
    if (hudChestPrompt) {
      const showDesktopPrompt = !!(aimedChestTarget && !isTouchActive);
      hudChestPrompt.classList.toggle('hidden', !showDesktopPrompt);
      if (hudChestProgressFill) {
        hudChestProgressFill.style.width = aimedChestTarget ? `${Math.round(aimedChestTarget.holdProgress * 100)}%` : '0%';
      }
    }
  }

  let perfFrameCount = 0;
  let perfTimeAccum = 0;

  function gameLoop(timestamp) {
    if (document.hidden) {
      lastTimestamp = timestamp;
      requestAnimationFrame(gameLoop);
      return;
    }
    if (!lastTimestamp) lastTimestamp = timestamp;
    const dt = Math.min((timestamp - lastTimestamp) / 1000, 0.1);
    lastTimestamp = timestamp;

    if (gameState === 'playing') {
      matchElapsedSec += dt;

      // Detección de movimiento (incluye saltos/caídas en el aire)
      const isKeyboardMoving = keys.KeyW || keys.KeyA || keys.KeyS || keys.KeyD ||
                               keys.ArrowUp || keys.ArrowLeft || keys.ArrowDown || keys.ArrowRight;
      const isJoystickMoving = joystick.active && Math.hypot(joystick.dirX, joystick.dirY) > 0.08;
      const isAirborne = !!(player && !player.isGrounded);
      const isMoving = isKeyboardMoving || isJoystickMoving || isAirborne;

      // Detección contextual de cofre cercano en la mira (controla botón móvil + aviso PC)
      updateAimedChestTarget();

      // Actualizar cofres y comprobar interacción activa
      let isInteractingChest = false;
      for (const ch of chests) {
        ch.update(dt);
        if (ch === aimedChestTarget && !ch.isOpened && (keys.KeyE || isHoldingTouchChest)) {
          isInteractingChest = true;
        }
      }

      // CORRECCIÓN CRÍTICA: solo player.isBulletTime ralentiza al apuntar (al llegar a 0s vuelve a velocidad normal)
      if (player && player.isBulletTime) {
        targetTimeScale = 0.025;
      } else if (isMoving || isInteractingChest) {
        targetTimeScale = TIME_SCALE_ACTIVE;
      } else {
        targetTimeScale = TIME_SCALE_STOPPED;
      }

      timeScale += (targetTimeScale - timeScale) * TIME_LERP_SPEED;

      // Modulación del drone de dilatación temporal
      window.chronoAudio.updateDrone(timeScale);

      // Actualizar Jugador (su respuesta de movimiento y cámara es fluida)
      player.update(dt, isMoving);

      // Actualizar puerta blindada de salida (bloqueada con enemigos vivos, desliza abierta al limpiar sala)
      updateRoomExitDoor(dt);

      // Actualizar Enemigos según timeScale
      for (let i = enemies.length - 1; i >= 0; i--) {
        enemies[i].update(dt, timeScale);
      }
      // Actualizar animaciones de muerte de soldados abatidos (sincronizadas con Bullet-Time)
      for (let i = dyingEnemies.length - 1; i >= 0; i--) {
        if (dyingEnemies[i].updateDeath(dt, timeScale)) {
          dyingEnemies.splice(i, 1);
        }
      }

      // Actualizar Balas en vuelo
      for (let i = bullets.length - 1; i >= 0; i--) {
        if (bullets[i].update(dt, timeScale)) {
          bullets.splice(i, 1);
        }
      }

      // Actualizar Armas lanzadas
      for (let i = thrownWeapons.length - 1; i >= 0; i--) {
        if (thrownWeapons[i].update(dt, timeScale)) {
          thrownWeapons.splice(i, 1);
        }
      }

      // Actualizar Casquillos 3D eyectados
      for (let i = ejectedShells.length - 1; i >= 0; i--) {
        if (ejectedShells[i].update(dt, timeScale)) {
          ejectedShells.splice(i, 1);
        }
      }

      // Actualizar Armas recogibles en el suelo
      for (let i = 0; i < groundWeapons.length; i++) {
        groundWeapons[i].update(dt);
      }

      // Actualizar Esquirlas de cristal
      for (let i = crystalShards.length - 1; i >= 0; i--) {
        if (crystalShards[i].update(dt, timeScale)) {
          crystalShards.splice(i, 1);
        }
      }

      // Actualizar Partículas VFX (Chispas, Humo, Fogonazos Estrella y Debris)
      for (let i = sparkParticles.length - 1; i >= 0; i--) {
        if (sparkParticles[i].update(dt, timeScale)) sparkParticles.splice(i, 1);
      }
      for (let i = smokeParticles.length - 1; i >= 0; i--) {
        if (smokeParticles[i].update(dt, timeScale)) smokeParticles.splice(i, 1);
      }
      for (let i = muzzleFlashes.length - 1; i >= 0; i--) {
        if (muzzleFlashes[i].update(dt, timeScale)) muzzleFlashes.splice(i, 1);
      }
      for (let i = debrisParticles.length - 1; i >= 0; i--) {
        if (debrisParticles[i].update(dt, timeScale)) debrisParticles.splice(i, 1);
      }

      updateHUD();

      // Reaparición automática de maniquíes de práctica en el escenario base
      if (!hadEnemiesInMatch && enemies.length === 0 && !loadBaseStage._respawnPending && loadBaseStage._spawnPracticeTargets) {
        loadBaseStage._respawnPending = true;
        setTimeout(() => {
          loadBaseStage._respawnPending = false;
          if (gameState === 'playing' && !hadEnemiesInMatch && enemies.length === 0) {
            loadBaseStage._spawnPracticeTargets();
          }
        }, 1600);
      }
    }

    // Renderizar escena 3D cuando la pantalla de juego está activa (también congelada detrás de Pausa)
    if (gameState === 'playing' || gameState === 'paused' || gameState === 'dead' || gameState === 'won') {
      const renderDt = (gameState === 'paused') ? 0 : dt;
      if (window.chronoWeapon2D) {
        window.chronoWeapon2D.updateAndRender(renderDt, timeScale, player, gameState, canvas);
      }
      if (bloomEnabled && composer) {
        composer.render();
      } else {
        renderer.render(scene, camera);
      }
      renderDynamicCrosshair(renderDt);

      // Resolución dinámica universal: monitoriza los FPS en PC y móvil; si detecta tirones, baja la carga al vuelo
      perfFrameCount++;
      perfTimeAccum += dt;
      if (perfFrameCount >= 45) {
        const avgMs = (perfTimeAccum / perfFrameCount) * 1000;
        const minRatio = 0.75;
        const maxRatio = forceMobileMode ? 1.0 : MAX_PIXEL_RATIO;
        let newRatio = currentPixelRatio;
        if (avgMs > 21 && currentPixelRatio > minRatio) {
          newRatio = Math.max(minRatio, currentPixelRatio - 0.10);
        } else if (avgMs < 13.5 && currentPixelRatio < maxRatio) {
          newRatio = Math.min(maxRatio, currentPixelRatio + 0.05);
        }
        if (Math.abs(newRatio - currentPixelRatio) > 0.001) {
          currentPixelRatio = newRatio;
          renderer.setPixelRatio(currentPixelRatio);
          onWindowResize();
        }
        perfFrameCount = 0;
        perfTimeAccum = 0;
      }

      // Actualizar Panel de Depuración (FPS, Draw Calls, Triángulos) si está visible
      updateDebugPerfPanel(dt);
    } else if (window.chronoWeapon2D) {
      window.chronoWeapon2D.updateAndRender(dt, timeScale, player, gameState, canvas);
    }

    requestAnimationFrame(gameLoop);
  }

  // ========================================================
  // PANEL DE DEPURACIÓN Y MONITOREO DE RENDIMIENTO
  // ========================================================
  let isDebugPanelOpen = false;
  let debugFpsCounter = 0;
  let debugFpsAccum = 0;
  let currentFpsDisplay = 60;

  const btnDebugHud = document.getElementById('btn-debug-hud');
  const debugPerfPanel = document.getElementById('debug-perf-panel');
  const debugFpsElem = document.getElementById('debug-fps');
  const debugDrawCallsElem = document.getElementById('debug-draw-calls');
  const debugTrianglesElem = document.getElementById('debug-triangles');
  const debugPixelRatioElem = document.getElementById('debug-pixel-ratio');
  const debugMobileModeElem = document.getElementById('debug-mobile-mode');
  const btnToggleMobileMode = document.getElementById('btn-toggle-mobile-mode');
  const btnToggleBloom = document.getElementById('btn-toggle-bloom');

  function setBloomEnabled(flag) {
    bloomEnabled = !!flag && !forceMobileMode;
    if (bloomEnabled) {
      ensureBloomComposer();
      onWindowResize();
    }
    if (btnToggleBloom) {
      btnToggleBloom.textContent = 'Bloom Post-FX: ' + (bloomEnabled ? 'ON' : 'OFF (Rápido)');
    }
  }
  if (btnToggleBloom) {
    btnToggleBloom.addEventListener('click', () => {
      setBloomEnabled(!bloomEnabled);
    });
  }

  function toggleDebugPanel() {
    isDebugPanelOpen = !isDebugPanelOpen;
    if (debugPerfPanel) {
      debugPerfPanel.classList.toggle('hidden', !isDebugPanelOpen);
    }
  }

  if (btnDebugHud) {
    btnDebugHud.addEventListener('click', toggleDebugPanel);
  }

  // Tecla de acceso rápido F3 para depuración
  window.addEventListener('keydown', (e) => {
    if (e.key === 'F3') {
      e.preventDefault();
      toggleDebugPanel();
    }
  });

  // Alternador de modo móvil / PC para pruebas y banco de benchmarking
  function applyMobilePerformanceMode(active) {
    forceMobileMode = active;
    if (active) setBloomEnabled(false);
    currentPixelRatio = Math.min(currentPixelRatio, active ? 1.0 : MAX_PIXEL_RATIO);
    renderer.setPixelRatio(currentPixelRatio);
    renderer.shadowMap.enabled = !active;
    if (dirLight) dirLight.castShadow = !active;

    // Limpiar caché de materiales para que las armas se regeneren con el material adecuado
    materialCache.clear();

    // Recrear arma del jugador si está activa
    if (player && player.updateViewWeaponModel) {
      player.updateViewWeaponModel();
    }

    // Actualizar armas en el suelo
    for (let gw of groundWeapons) {
      if (gw.rebuildMesh) gw.rebuildMesh();
    }

    if (debugMobileModeElem) {
      debugMobileModeElem.textContent = active ? 'ON (Móvil Ultra)' : 'OFF (PC PBR)';
      debugMobileModeElem.className = 'debug-val ' + (active ? 'green' : 'yellow');
    }
  }

  if (btnToggleMobileMode) {
    btnToggleMobileMode.addEventListener('click', () => {
      applyMobilePerformanceMode(!forceMobileMode);
    });
  }

  function updateDebugPerfPanel(dt) {
    debugFpsCounter++;
    debugFpsAccum += dt;

    if (debugFpsAccum >= 0.25) {
      currentFpsDisplay = Math.round(debugFpsCounter / debugFpsAccum);
      debugFpsCounter = 0;
      debugFpsAccum = 0;

      if (isDebugPanelOpen && renderer && renderer.info) {
        if (debugFpsElem) {
          debugFpsElem.textContent = currentFpsDisplay;
          debugFpsElem.className = 'debug-val ' + (currentFpsDisplay >= 50 ? 'green' : (currentFpsDisplay >= 30 ? 'yellow' : 'red'));
        }
        if (debugDrawCallsElem) {
          debugDrawCallsElem.textContent = renderer.info.render.calls;
        }
        if (debugTrianglesElem) {
          debugTrianglesElem.textContent = renderer.info.render.triangles.toLocaleString();
        }
        if (debugPixelRatioElem) {
          debugPixelRatioElem.textContent = (renderer.getPixelRatio ? renderer.getPixelRatio() : currentPixelRatio).toFixed(2);
        }
        if (debugMobileModeElem) {
          debugMobileModeElem.textContent = forceMobileMode ? 'ON (Móvil Ultra)' : 'OFF (PC PBR)';
          debugMobileModeElem.className = 'debug-val ' + (forceMobileMode ? 'green' : 'yellow');
        }
      }
    }
  }

  // Ajuste de resolución dinámica para mantener proporción
  function onWindowResize() {
    const rect = canvas.getBoundingClientRect();
    if (rect.width > 0 && rect.height > 0) {
      camera.aspect = rect.width / rect.height;
      camera.updateProjectionMatrix();
      renderer.setSize(rect.width, rect.height, false);
      crosshairSizeDirty = true;
      if (composer && bloomEnabled) {
        composer.setSize(rect.width, rect.height);
        if (bloomPass) {
          bloomPass.setSize(Math.max(256, Math.round(rect.width * 0.5)), Math.max(160, Math.round(rect.height * 0.5)));
        }
      }
    }
  }
  window.addEventListener('resize', onWindowResize);
  setTimeout(onWindowResize, 100);

  // Iniciar animación
  requestAnimationFrame(gameLoop);

})();
