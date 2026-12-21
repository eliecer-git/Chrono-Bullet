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
  // 2. DIFICULTAD PROGRESIVA Y 8 SALAS CONECTADAS + JEFE FINAL + SECTORES INFINITOS
  // ========================================================
  const PROGRESSIVE_DIFFICULTY_BASE = {
    hp: 100,
    shield: 100,
    medkits: 2,
    finalBonus: 45
  };

  function getProgressiveDifficultyConfig(roomIndex = 0) {
    const r = Math.max(0, roomIndex | 0);
    return {
      id: 'progressive',
      name: `SALA ${r + 1}`,
      hp: PROGRESSIVE_DIFFICULTY_BASE.hp,
      shield: PROGRESSIVE_DIFFICULTY_BASE.shield,
      medkits: PROGRESSIVE_DIFFICULTY_BASE.medkits,
      enemySpeedMod: 1.0, // La velocidad/cadencia ya escala por sala con roomCfg.difficultyMod y por sector
      enemyHpMod: +(1.0 + r * 0.08).toFixed(2),
      enemyDmgMod: +(1.0 + r * 0.07).toFixed(2),
      coinMult: +(1.0 + r * 0.05).toFixed(2),
      finalBonus: PROGRESSIVE_DIFFICULTY_BASE.finalBonus
    };
  }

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
      clearReward: 8,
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
      clearReward: 12,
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
      clearReward: 15,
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
      clearReward: 20,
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
      clearReward: 24,
      playerSpawn: { x: 0, y: 0, z: 12.6, rotY: 0 },
      roomSize: { w: 34, d: 34, h: 8.6 },
      chests: [
        { x:  0.0, z:   2.6, y: 0   },
        { x: -9.6, z: -13.2, y: 3.2 }
      ],
      enemies: [
        { x: -3.4,  z:  2.4,  y: 0,   model: 'soldadoNegro', weapon: 'smg'     },
        { x:  3.4,  z:  2.4,  y: 0,   model: 'soldadoGris',  weapon: 'shotgun' },
        { x:  0.0,  z: -7.8,  y: 0,   model: 'soldadoGris',  weapon: 'rifle'   },
        { x: -7.4,  z: -4.2,  y: 3.2, model: 'soldadoNegro', weapon: 'rifle'   },
        { x:  7.4,  z: -4.2,  y: 3.2, model: 'soldadoGris',  weapon: 'sniper'  },
        { x:  0.0,  z: -13.4, y: 3.2, model: 'soldadoNegro', weapon: 'smg'     }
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
      clearReward: 28,
      playerSpawn: { x: 0, y: 0, z: 13.0, rotY: 0 },
      roomSize: { w: 34, d: 34, h: 8.6 },
      chests: [
        { x: -8.4, z:  8.2, y: 0   },
        { x:  0.0, z:  2.4, y: 3.2 }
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
      clearReward: 34,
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
      clearReward: 50,
      isBossRoom: true,
      playerSpawn: { x: 0, y: 0, z: 13.0, rotY: 0 },
      roomSize: { w: 34, d: 34, h: 8.6 },
      chests: [
        { x: -10.5, z: 7.2, y: 0 },
        { x:  10.5, z: 7.2, y: 0 }
      ],
      enemies: [
        { x:  0.0,  z: -11.2, y: 3.2, model: 'soldadoGris',  weapon: 'boss',    isBoss: true, bossName: 'COMANDANTE CRONAL' },
        { x: -9.2,  z:  -1.2, y: 0,   model: 'soldadoNegro', weapon: 'rifle'   },
        { x:  9.2,  z:  -1.2, y: 0,   model: 'soldadoGris',  weapon: 'shotgun' },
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

  function triggerHitmarker(dmgAmount = 1, worldPos = null, isCrit = false, isShield = false, hitZone = 'body') {
    hitmarkerTimer = 0.28;
    isCritHitmarker = isCrit;
    addFloatingDamageText(dmgAmount, worldPos, isCrit, isShield, hitZone);
  }

  function addFloatingDamageText(dmgAmount, worldPos = null, isCrit = false, isShield = false, hitZone = 'body') {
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

    scrX += (Math.random() - 0.5) * 24;
    scrY += (Math.random() - 0.5) * 12;

    let color = '#ffffff';
    let labelText = `-${dmgAmount}`;
    let scale = 1.1;

    if (isCrit || hitZone === 'head') {
      color = '#ffd700';
      labelText = `-${dmgAmount} CABEZA!`;
      scale = 1.48;
    } else if (hitZone === 'plasma_direct') {
      color = '#38f2ff';
      labelText = `-${dmgAmount} PLASMA!`;
      scale = 1.52;
    } else if (hitZone === 'plasma_splash') {
      color = '#7dd3fc';
      labelText = `-${dmgAmount}`;
      scale = 1.22;
    } else if (isShield) {
      color = '#38bdf8';
      scale = 1.25;
    } else if (hitZone === 'legs') {
      color = '#cbd5e1';
      scale = 0.96;
    } else {
      color = '#ffffff';
      scale = 1.15;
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
  let lastCrosshairTargeting = false;

  // ========================================================
  // SISTEMA UNIFICADO DE MIRAS ÓPTICAS ADS PARA LAS 6 ARMAS 3D
  // ========================================================
  const WEAPON_OPTIC_DOM = {
    init: false,
    overlay: null,
    stage: null,
    units: {},
    reticles: {},
    shotgunSpread: null,
    plasmaBars: null,
    activeOptic: null,
    visible: false,
    lastTarget: '',
    lastBt: '',
    lastPlasmaLevel: -1,
    lastOpacityStr: '',
    lastStageTf: '',
    lastRetTf: '',
    lastShotgunScale: ''
  };
  const VALID_3D_OPTICS = { pistol: true, smg: true, rifle: true, shotgun: true, sniper: true, plasma: true };

  function ensureWeaponOpticDOM() {
    if (WEAPON_OPTIC_DOM.init) return;
    WEAPON_OPTIC_DOM.init = true;
    WEAPON_OPTIC_DOM.overlay = document.getElementById('weapon-optic-overlay');
    WEAPON_OPTIC_DOM.stage = document.getElementById('optic-stage');
    if (WEAPON_OPTIC_DOM.overlay) {
      const unitEls = WEAPON_OPTIC_DOM.overlay.querySelectorAll('.optic-unit[data-optic]');
      unitEls.forEach((el) => {
        const key = el.getAttribute('data-optic');
        if (!key) return;
        WEAPON_OPTIC_DOM.units[key] = el;
        WEAPON_OPTIC_DOM.reticles[key] = el.querySelector('.optic-reticle');
      });
      WEAPON_OPTIC_DOM.shotgunSpread = document.getElementById('optic-shotgun-spread');
      WEAPON_OPTIC_DOM.plasmaBars = Array.from(WEAPON_OPTIC_DOM.overlay.querySelectorAll('.plasma-charge-seg'));
    }
  }

  function hideWeaponOpticOverlay() {
    ensureWeaponOpticDOM();
    if (!WEAPON_OPTIC_DOM.overlay) return;
    if (WEAPON_OPTIC_DOM.visible || !WEAPON_OPTIC_DOM.overlay.classList.contains('hidden')) {
      WEAPON_OPTIC_DOM.overlay.classList.add('hidden');
      WEAPON_OPTIC_DOM.overlay.style.opacity = '0';
      WEAPON_OPTIC_DOM.visible = false;
    }
  }

  function updateWeaponOpticOverlay(playerRef, wKey, wantAds, using2D) {
    ensureWeaponOpticDOM();
    const ov = WEAPON_OPTIC_DOM.overlay;
    if (!ov) return false;

    const hasOptic = !!(VALID_3D_OPTICS[wKey] && !using2D && gameState === 'playing');
    const rawBlend = (playerRef && typeof playerRef.adsBlend === 'number') ? playerRef.adsBlend : 0;

    // La óptica aparece suavemente al llevar el arma al ojo (0.48 -> 0.84) y oculta el modelo 3D al encajar (>= 0.66)
    const tLin = hasOptic ? Math.max(0, Math.min(1, (rawBlend - 0.48) / 0.36)) : 0;
    const opticAlpha = tLin * tLin * (3 - 2 * tLin);
    const isOpticLocked = !!(wantAds && hasOptic && rawBlend >= 0.66);

    if (opticAlpha > 0.008) {
      if (!WEAPON_OPTIC_DOM.visible) {
        ov.classList.remove('hidden');
        WEAPON_OPTIC_DOM.visible = true;
      }
      if (WEAPON_OPTIC_DOM.activeOptic !== wKey) {
        if (WEAPON_OPTIC_DOM.activeOptic && WEAPON_OPTIC_DOM.units[WEAPON_OPTIC_DOM.activeOptic]) {
          WEAPON_OPTIC_DOM.units[WEAPON_OPTIC_DOM.activeOptic].classList.remove('active');
        }
        if (WEAPON_OPTIC_DOM.units[wKey]) {
          WEAPON_OPTIC_DOM.units[wKey].classList.add('active');
        }
        ov.setAttribute('data-optic', wKey);
        WEAPON_OPTIC_DOM.activeOptic = wKey;
        WEAPON_OPTIC_DOM.lastPlasmaLevel = -1;
      }

      const opStr = opticAlpha.toFixed(3);
      if (WEAPON_OPTIC_DOM.lastOpacityStr !== opStr) {
        ov.style.opacity = opStr;
        WEAPON_OPTIC_DOM.lastOpacityStr = opStr;
      }

      // Estado de objetivo enemigo (cian -> carmesí) y pulso Bullet-Time
      const targetFlag = lastCrosshairTargeting ? '1' : '0';
      if (WEAPON_OPTIC_DOM.lastTarget !== targetFlag) {
        ov.setAttribute('data-targeting', targetFlag);
        WEAPON_OPTIC_DOM.lastTarget = targetFlag;
      }
      const btFlag = (playerRef && playerRef.isBulletTime) ? '1' : '0';
      if (WEAPON_OPTIC_DOM.lastBt !== btFlag) {
        ov.setAttribute('data-bt', btFlag);
        WEAPON_OPTIC_DOM.lastBt = btFlag;
      }

      // Paralaje óptico real (carcasa vs retícula colimada) + zoom suave al encajar + retroceso al disparar
      const swayX = (playerRef && playerRef.swayX) ? playerRef.swayX : 0;
      const swayY = (playerRef && playerRef.swayY) ? playerRef.swayY : 0;
      const recZ = (playerRef && playerRef.recoilZ) ? playerRef.recoilZ : 0;
      const recRot = (playerRef && playerRef.recoilRot) ? playerRef.recoilRot : 0;
      const enterScale = 1.18 - 0.18 * opticAlpha;
      const kickScale = 1 + recZ * 0.16;
      const stageX = swayX * 250;
      const stageY = swayY * 210 - recRot * 36;
      if (WEAPON_OPTIC_DOM.stage) {
        const stTf = `translate3d(${stageX.toFixed(1)}px, ${stageY.toFixed(1)}px, 0) scale(${(enterScale * kickScale).toFixed(3)})`;
        if (WEAPON_OPTIC_DOM.lastStageTf !== stTf) {
          WEAPON_OPTIC_DOM.stage.style.transform = stTf;
          WEAPON_OPTIC_DOM.lastStageTf = stTf;
        }
      }

      const retEl = WEAPON_OPTIC_DOM.reticles[wKey];
      if (retEl) {
        const retParX = -swayX * 115;
        const retParY = -swayY * 95 + recRot * 10;
        const rTf = `translate(${retParX.toFixed(1)}px, ${retParY.toFixed(1)}px)`;
        if (WEAPON_OPTIC_DOM.lastRetTf !== rTf) {
          retEl.style.transform = rTf;
          WEAPON_OPTIC_DOM.lastRetTf = rTf;
        }
      }

      // Dispersión temporal dinámica en Escopeta (los 4 arcos cian respiran con el retroceso)
      if (wKey === 'shotgun' && WEAPON_OPTIC_DOM.shotgunSpread) {
        const spreadScale = 1 + Math.min(0.20, crosshairSpread * 0.0055 + recZ * 0.28);
        const sTf = `scale(${spreadScale.toFixed(2)})`;
        if (WEAPON_OPTIC_DOM.lastShotgunScale !== sTf) {
          WEAPON_OPTIC_DOM.shotgunSpread.style.transform = sTf;
          WEAPON_OPTIC_DOM.lastShotgunScale = sTf;
        }
      }

      // Barras magnéticas en vivo en el Cañón de Plasma (5 niveles sincronizados con las balas restantes)
      if (wKey === 'plasma' && WEAPON_OPTIC_DOM.plasmaBars && playerRef && playerRef.weapon) {
        const maxA = Math.max(1, playerRef.weapon.maxAmmo || 5);
        const curA = Math.max(0, playerRef.weapon.ammo || 0);
        const litLevels = Math.ceil((curA / maxA) * 5);
        if (litLevels !== WEAPON_OPTIC_DOM.lastPlasmaLevel) {
          WEAPON_OPTIC_DOM.lastPlasmaLevel = litLevels;
          for (let i = 0; i < WEAPON_OPTIC_DOM.plasmaBars.length; i++) {
            const seg = WEAPON_OPTIC_DOM.plasmaBars[i];
            const lvl = parseInt(seg.getAttribute('data-level'), 10) || 1;
            seg.classList.toggle('depleted', lvl > litLevels);
          }
        }
      }
    } else {
      hideWeaponOpticOverlay();
    }

    return isOpticLocked;
  }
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

    const wType = (player && player.weapon && (player.weapon.type === 'knife' || player.weapon.type === 'medkit' || player.weapon.ammo > 0)) ? player.weapon.type : 'fist';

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
    lastCrosshairTargeting = isTargeting;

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

    // A) PUNTO CENTRAL DE ALTA PRECISIÓN ("DOT") EN CADERA (se desvanece limpiamente al entrar en la óptica ADS)
    const using2DWeapon = !!(window.chronoWeapon2D && player && typeof window.chronoWeapon2D.shouldUse2D === 'function' && window.chronoWeapon2D.shouldUse2D(player));
    const weaponAds2D = (using2DWeapon && (wType === 'pistol' || wType === 'shotgun' || wType === 'smg' || wType === 'rifle' || wType === 'sniper') && typeof window.chronoWeapon2D.getAdsBlend === 'function')
      ? window.chronoWeapon2D.getAdsBlend()
      : 0;
    const weaponAds3D = (!using2DWeapon && player && typeof player.adsBlend === 'number') ? player.adsBlend : 0;
    const activeAdsBlend = Math.max(weaponAds2D, weaponAds3D);

    const has3DOptic = (!using2DWeapon && wType !== 'fist' && wType !== 'knife' && wType !== 'medkit');
    const hideCenterDot = using2DWeapon
      ? weaponAds2D
      : (has3DOptic ? Math.max(0, (weaponAds3D - 0.34) / 0.34) : 0);
    const dotAlpha = Math.max(0, 1 - hideCenterDot * 1.45);
    if (dotAlpha > 0.02) {
      ctx.save();
      ctx.globalAlpha = dotAlpha;
      const dotR = 2.0 * pulseFactor;
      drawStrokedCircle(centerX, centerY, dotR);
      ctx.restore();
    }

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
      // 1. PISTOLA TÁCTICA 9MM: Cruz limpia de 4 líneas (se desvanece suavemente al apuntar por la mira)
      const hipAlpha = Math.max(0, 1 - activeAdsBlend * 1.50);
      if (hipAlpha > 0.02) {
        const gap = ((7 + S) * (1 - activeAdsBlend * 0.35)) * pulseFactor;
        const len = 9 * (1 - activeAdsBlend * 0.30);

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
      // 2. ESCOPETA DE COMBATE: Círculo mediano segmentado en 4 arcos + 4 esquineros (se cierra y desvanece al apuntar)
      const hipAlpha = Math.max(0, 1 - activeAdsBlend * 1.50);
      if (hipAlpha > 0.02) {
        const R = ((22 + S * 0.75) * (1 - activeAdsBlend * 0.38)) * pulseFactor;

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
      // 3. SUBFUSIL / RIFLE / PLASMA: Cruz compacta + 4 Flechas direccionales exteriores (se desvanece limpiamente en ADS)
      const hipAlpha = Math.max(0, 1 - activeAdsBlend * 1.55);
      if (hipAlpha > 0.02) {
        const adsTight = 1 - activeAdsBlend * 0.35;
        const gap = ((6 + S * 0.45) * adsTight) * pulseFactor;
        const len = 7 * (1 - activeAdsBlend * 0.30);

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
      // 4. FRANCOTIRADOR PESADO: Mira telescópica circular con escala Mil-Dot (se desvanece en ADS para dejar solo el lente óptico)
      const hipAlpha = Math.max(0, 1 - activeAdsBlend * 1.65);
      if (hipAlpha > 0.02) {
        const R = ((28 + S * 0.9) * (1 - activeAdsBlend * 0.35)) * pulseFactor;

        ctx.save();
        ctx.globalAlpha = hipAlpha;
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
        ctx.restore();
      }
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
  // Inicializar niebla desde el arranque para que el pre-calentamiento GPU compile todos los shaders con USE_FOG activo
  scene.fog = new THREE.FogExp2(0xd2e3f4, 0.0045);
  const camera = new THREE.PerspectiveCamera(75, 1000 / 650, 0.1, 500);

  let isMobileDevice = /Android|iPhone|iPad|iPod|Windows Phone/i.test(navigator.userAgent) || ('ontouchstart' in window);
  // Permitir forzar modo móvil para pruebas en PC
  let forceMobileMode = isMobileDevice;

  // Resolución interna rápida: 1.0 máx para 60 FPS sólidos en PC/laptop (escala dinámicamente hasta 0.65 si baja de 52 FPS)
  const MAX_PIXEL_RATIO = Math.min(window.devicePixelRatio || 1, 1.0);
  let currentPixelRatio = MAX_PIXEL_RATIO;
  const renderer = new THREE.WebGLRenderer({
    canvas: canvas,
    alpha: false,
    antialias: !forceMobileMode,
    powerPreference: 'high-performance',
    precision: forceMobileMode ? 'mediump' : 'highp'
  });
  const _initW = Math.max(320, window.innerWidth || 1000);
  const _initH = Math.max(240, window.innerHeight || 650);
  renderer.setSize(_initW, _initH, false);
  renderer.setPixelRatio(currentPixelRatio);
  camera.aspect = _initW / _initH;
  camera.updateProjectionMatrix();
  // Sombras estáticas horneadas 1 vez por sala (autoUpdate=false ahorra ~40% de GPU por frame manteniendo sombras nítidas)
  renderer.shadowMap.enabled = !forceMobileMode;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.shadowMap.autoUpdate = false;
  if (!forceMobileMode) {
    // Renderer en espacio Linear: usar NoToneMapping evita desplazamiento de tono/saturación de ACES sobre colores originales
    renderer.toneMapping = THREE.NoToneMapping;
    renderer.toneMappingExposure = 1.0;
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
  envGrad.addColorStop(0, '#e8e8e8');    // Estudio neutro superior (sin tinte azul)
  envGrad.addColorStop(0.3, '#b8b8b8');  // Medio tono neutro
  envGrad.addColorStop(0.5, '#6e6e6e');  // Horizonte gris neutro
  envGrad.addColorStop(1, '#222222');    // Suelo oscuro neutro para contraste metálico
  envCtx.fillStyle = envGrad;
  envCtx.fillRect(0, 0, 512, 512);
  
  const envTex = new THREE.CanvasTexture(envCanvas);
  envTex.mapping = THREE.EquirectangularReflectionMapping;
  const envRenderTarget = pmremGenerator.fromEquirectangular(envTex);
  scene.environment = envRenderTarget.texture; // Aplica los reflejos globales a todos los materiales Standard
  envTex.dispose();
  pmremGenerator.dispose();

  // Luces neutras balanceadas para preservar el color real de armas y personajes
  const ambientLight = new THREE.AmbientLight(0xffffff, 0.42);
  scene.add(ambientLight);

  const hemiLight = new THREE.HemisphereLight(0xffffff, 0x666666, 0.38);
  hemiLight.position.set(0, 20, 0);
  scene.add(hemiLight);

  const dirLight = new THREE.DirectionalLight(0xffffff, 1.05);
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

  // ÚNICA luz puntual constante en cámara (estudio FPS + fogonazo al disparar)
  // Mantener NUM_POINT_LIGHTS=1 fijo elimina 100% los tirones por recompilación de shaders WebGL y reduce 6x el costo por píxel
  const viewmodelKeyLight = new THREE.PointLight(0xffffff, 0.62, 2.2);
  viewmodelKeyLight.position.set(0.36, 0.28, -0.22);
  cameraPitchObject.add(viewmodelKeyLight);
  const muzzleLight = viewmodelKeyLight;
  const viewmodelRimLight = null;
  let muzzleLightFlashTimer = 0;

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
  // 4.1 SISTEMA DE RAREZAS DE ARMAS (COMÚN · RARO · ÉPICO · LEGENDARIO), ECONOMÍA Y SKINS
  // ========================================================
  const WEAPON_RARITIES = {
    common: {
      id: 'common',
      name: 'COMÚN',
      color: '#9ca3af',
      hex: 0x9ca3af,
      damageMult: 1.00,
      reloadMult: 1.00,
      fireRateMult: 1.00,
      magMult: 1.00,
      beamHeight: 0,
      beamOpacity: 0
    },
    rare: {
      id: 'rare',
      name: 'RARO',
      color: '#3b82f6',
      hex: 0x3b82f6,
      damageMult: 1.22,
      reloadMult: 0.90,
      fireRateMult: 0.94,
      magMult: 1.15,
      beamHeight: 1.35,
      beamOpacity: 0.16
    },
    epic: {
      id: 'epic',
      name: 'ÉPICO',
      color: '#a855f7',
      hex: 0xa855f7,
      damageMult: 1.48,
      reloadMult: 0.80,
      fireRateMult: 0.88,
      magMult: 1.30,
      beamHeight: 1.95,
      beamOpacity: 0.24
    },
    legendary: {
      id: 'legendary',
      name: 'LEGENDARIO',
      color: '#f59e0b',
      hex: 0xf59e0b,
      damageMult: 1.80,
      reloadMult: 0.68,
      fireRateMult: 0.82,
      magMult: 1.50,
      beamHeight: 2.65,
      beamOpacity: 0.34
    }
  };

  const WEAPON_DAMAGE_TABLE = {
    pistol: {
      common:    { head: 20,  body: 12,  legs: 8  },
      rare:      { head: 26,  body: 16,  legs: 11 },
      epic:      { head: 32,  body: 20,  legs: 14 },
      legendary: { head: 40,  body: 25,  legs: 18 }
    },
    smg: {
      common:    { head: 14,  body: 9,   legs: 6  },
      rare:      { head: 18,  body: 12,  legs: 8  },
      epic:      { head: 22,  body: 15,  legs: 10 },
      legendary: { head: 28,  body: 19,  legs: 13 }
    },
    rifle: {
      common:    { head: 32,  body: 20,  legs: 14 },
      rare:      { head: 40,  body: 25,  legs: 18 },
      epic:      { head: 48,  body: 30,  legs: 21 },
      legendary: { head: 56,  body: 35,  legs: 25 }
    },
    shotgun: {
      common:    { head: 75,  body: 50,  legs: 35 },
      rare:      { head: 90,  body: 60,  legs: 42 },
      epic:      { head: 105, body: 70,  legs: 50 },
      legendary: { head: 120, body: 80,  legs: 56 }
    },
    sniper: {
      common:    { head: 110, body: 75,  legs: 50 },
      rare:      { head: 135, body: 90,  legs: 60 },
      epic:      { head: 160, body: 105, legs: 70 },
      legendary: { head: 190, body: 125, legs: 85 }
    },
    plasma: {
      common:    { head: 85,  body: 55,  legs: 20 },
      rare:      { head: 105, body: 70,  legs: 26 },
      epic:      { head: 130, body: 88,  legs: 34 },
      legendary: { head: 165, body: 115, legs: 45 }
    }
  };

  // Tabla explosiva específica del Cañón de Plasma: impacto directo + daño en área con caída por distancia
  const PLASMA_EXPLOSION_TABLE = {
    common:    { direct: 85,  splashMax: 55,  splashMin: 20, radius: 3.6 },
    rare:      { direct: 105, splashMax: 70,  splashMin: 26, radius: 4.2 },
    epic:      { direct: 130, splashMax: 88,  splashMin: 34, radius: 4.8 },
    legendary: { direct: 165, splashMax: 115, splashMin: 45, radius: 5.5 }
  };

  function getWeaponZoneDamage(weaponType, rarityId = 'common', hitZone = 'body', pelletIdx = -1, pelletCount = 1) {
    const byWeapon = WEAPON_DAMAGE_TABLE[weaponType] || WEAPON_DAMAGE_TABLE.pistol;
    const byRarity = byWeapon[rarityId] || byWeapon.common;
    const totalDmg = (byRarity && byRarity[hitZone] !== undefined) ? byRarity[hitZone] : (byRarity ? byRarity.body : 12);
    if (pelletCount > 1 && pelletIdx >= 0) {
      // Repartir el daño exacto entre perdigones sin perder ni 1 HP por redondeo
      const base = Math.floor(totalDmg / pelletCount);
      const rem = totalDmg % pelletCount;
      return base + (pelletIdx < rem ? 1 : 0);
    }
    return totalDmg;
  }

  function getRarityDef(rarityId) {
    return WEAPON_RARITIES[rarityId] || WEAPON_RARITIES.common;
  }

  function rollWeaponRarity(source = 'enemy', roomIdx = currentRoomIndex, sector = currentSector) {
    const progress = Math.min(1, ((Math.max(0, roomIdx || 0) + Math.max(0, (sector || 1) - 1) * 5) / 10));
    let wCommon, wRare, wEpic, wLeg;
    if (source === 'legendary_chest') {
      wCommon = 0;
      wRare = 0;
      wEpic = Math.max(18, Math.round(35 - progress * 17));
      wLeg = Math.round(65 + progress * 17);
    } else if (source === 'boss') {
      wCommon = 0;
      wRare = 0;
      wEpic = 40;
      wLeg = 60;
    } else if (source === 'chest') {
      wCommon = Math.max(0, Math.round(22 - progress * 22));
      wRare = Math.round(48 - progress * 18);
      wEpic = Math.round(22 + progress * 23);
      wLeg = Math.round(8 + progress * 17);
    } else {
      // Drop de enemigos: empieza mayormente Común/Raro y escala hacia Épico/Legendario al progresar
      wCommon = Math.max(16, Math.round(62 - progress * 44));
      wRare = Math.round(28 + progress * 6);
      wEpic = Math.round(8 + progress * 24);
      wLeg = Math.round(2 + progress * 14);
    }
    const total = wCommon + wRare + wEpic + wLeg;
    let r = Math.random() * total;
    if (r < wCommon) return 'common';
    r -= wCommon;
    if (r < wRare) return 'rare';
    r -= wRare;
    if (r < wEpic) return 'epic';
    return 'legendary';
  }

  function createWeaponInstance(weaponType, rarityId = 'common', overrides = null) {
    const wBase = WEAPONS_BASE[weaponType] || WEAPONS_BASE.pistol;
    const rDef = getRarityDef(rarityId);
    const scaledMaxAmmo = Math.max(wBase.maxAmmo, Math.round(wBase.maxAmmo * rDef.magMult));
    const scaledReserve = Math.max(wBase.reserveAmmo, Math.round(wBase.reserveAmmo * rDef.magMult));
    const scaledMaxReserve = Math.max(wBase.maxReserve, Math.round(wBase.maxReserve * rDef.magMult));
    const scaledReload = +(wBase.reloadTime * rDef.reloadMult).toFixed(2);
    const scaledFireRate = +(wBase.fireRate * rDef.fireRateMult).toFixed(3);
    const inst = {
      kind: 'gun',
      type: wBase.type,
      name: wBase.name,
      rarity: rDef.id,
      rarityName: rDef.name,
      rarityColor: rDef.color,
      rarityHex: rDef.hex,
      damageMult: rDef.damageMult,
      ammo: scaledMaxAmmo,
      maxAmmo: scaledMaxAmmo,
      reserveAmmo: scaledReserve,
      maxReserve: scaledMaxReserve,
      reloadTime: scaledReload,
      fireRate: scaledFireRate
    };
    if (overrides && typeof overrides === 'object') {
      if (overrides.ammo !== undefined) inst.ammo = Math.max(0, Math.min(inst.maxAmmo, overrides.ammo));
      if (overrides.reserveAmmo !== undefined) inst.reserveAmmo = Math.max(0, overrides.reserveAmmo);
    }
    return inst;
  }

  const WEAPONS_BASE = {
    pistol:  { type: 'pistol',  name: 'PISTOLA TÁCTICA 9MM',   ammo: 15, maxAmmo: 15, reserveAmmo: 60,  maxReserve: 120, rarity: 'common', rarityName: 'COMÚN', rarityColor: '#9ca3af', rarityHex: 0x9ca3af, reloadTime: 1.2, fireRate: 0.22 },
    shotgun: { type: 'shotgun', name: 'ESCOPETA DE COMBATE',   ammo: 6,  maxAmmo: 6,  reserveAmmo: 24,  maxReserve: 48,  rarity: 'common', rarityName: 'COMÚN', rarityColor: '#9ca3af', rarityHex: 0x9ca3af, reloadTime: 1.8, fireRate: 0.58 },
    smg:     { type: 'smg',     name: 'SUBFUSIL VECTOR',       ammo: 30, maxAmmo: 30, reserveAmmo: 120, maxReserve: 240, rarity: 'common', rarityName: 'COMÚN', rarityColor: '#9ca3af', rarityHex: 0x9ca3af, reloadTime: 1.4, fireRate: 0.095 },
    rifle:   { type: 'rifle',   name: 'FUSIL DE ASALTO M4',    ammo: 30, maxAmmo: 30, reserveAmmo: 120, maxReserve: 240, rarity: 'common', rarityName: 'COMÚN', rarityColor: '#9ca3af', rarityHex: 0x9ca3af, reloadTime: 1.6, fireRate: 0.135 },
    sniper:  { type: 'sniper',  name: 'FRANCOTIRADOR PESADO',  ammo: 5,  maxAmmo: 5,  reserveAmmo: 15,  maxReserve: 30,  rarity: 'common', rarityName: 'COMÚN', rarityColor: '#9ca3af', rarityHex: 0x9ca3af, reloadTime: 2.2, fireRate: 0.85 },
    plasma:  { type: 'plasma',  name: 'CAÑÓN DE PLASMA HEAVY', ammo: 5,  maxAmmo: 5,  reserveAmmo: 15,  maxReserve: 30,  rarity: 'common', rarityName: 'COMÚN', rarityColor: '#9ca3af', rarityHex: 0x9ca3af, reloadTime: 2.2, fireRate: 0.62 }
  };

  const HOTBAR_SLOT_COUNT = 5;
  const KNIFE_ITEM_BASE = {
    kind: 'knife',
    type: 'knife',
    name: 'CUCHILLO TÁCTICO',
    fireRate: 0.34,
    damage: 75,
    range: 3.25
  };
  const MEDKIT_ITEM_BASE = {
    kind: 'medkit',
    type: 'medkit',
    name: 'BOTIQUÍN TÁCTICO',
    fireRate: 0.35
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
      price: 1800,
      icon: '👑',
      badge: 'LEGENDARIA',
      badgeClass: 'badge-skin',
      neonHex: 0xffd700,
      steelColor: 0xd4af37,
      chromeColor: 0xfff3a0,
      // Skins 3D exclusivas (carga bajo demanda, fuera del bundle)
      modelUrls: {
        pistol: 'modelos/skins/pistola_gold.glb?v=20261218_p4',
        smg: 'modelos/skins/subfusil_gold.glb?v=20261218_v3',
        rifle: 'modelos/skins/fusil_gold.glb?v=20261218_r1',
        shotgun: 'modelos/skins/escopeta_gold.glb?v=20261218_s8',
        sniper: 'modelos/skins/francotirador_gold.glb?v=20261218_f6',
        plasma: 'modelos/skins/canon_plasma_gold.glb?v=20261218_c3'
      }
    },
    skin_vortex: {
      id: 'skin_vortex',
      name: 'Vortex Void (Obsidiana)',
      type: 'skin',
      desc: 'Materia cósmica de agujero negro con conductos de energía violeta estelar.',
      price: 850,
      icon: '🌌',
      badge: 'ÉPICA',
      badgeClass: 'badge-skin',
      neonHex: 0xc084fc,
      steelColor: 0x07050d,
      chromeColor: 0x2e1065,
      // Skins 3D exclusivas (carga bajo demanda, fuera del bundle)
      modelUrls: {
        pistol: 'modelos/skins/pistola_vortex.glb?v=20261218_p4',
        smg: 'modelos/skins/subfusil_vortex.glb?v=20261218_v3',
        rifle: 'modelos/skins/fusil_vortex.glb?v=20261218_r1',
        shotgun: 'modelos/skins/escopeta_vortex.glb?v=20261218_s8',
        sniper: 'modelos/skins/francotirador_vortex.glb?v=20261218_f6',
        plasma: 'modelos/skins/canon_plasma_vortex.glb?v=20261218_c3'
      }
    },
    skin_matrix: {
      id: 'skin_matrix',
      name: 'Matrix Hacker (Verde Neón)',
      type: 'skin',
      desc: 'Armazón táctico militar con circuitos verdes de terminal cyberpunk.',
      price: 600,
      icon: '💻',
      badge: 'TÁCTICA',
      badgeClass: 'badge-skin',
      neonHex: 0x22c55e,
      steelColor: 0x0f172a,
      chromeColor: 0x334155,
      // Skins 3D exclusivas (carga bajo demanda, fuera del bundle)
      modelUrls: {
        pistol: 'modelos/skins/pistola_matrix.glb?v=20261218_p4',
        smg: 'modelos/skins/subfusil_matrix.glb?v=20261218_v3',
        rifle: 'modelos/skins/fusil_matrix.glb?v=20261218_r1',
        shotgun: 'modelos/skins/escopeta_matrix.glb?v=20261218_s8',
        sniper: 'modelos/skins/francotirador_matrix.glb?v=20261218_f6',
        plasma: 'modelos/skins/canon_plasma_matrix.glb?v=20261218_c3'
      }
    },
    skin_inferno: {
      id: 'skin_inferno',
      name: 'Inferno Crimson (Magma)',
      type: 'skin',
      desc: 'Acabado de roca volcánica ardiente con destellos de fuego puro.',
      price: 950,
      icon: '🔥',
      badge: 'ÉPICA',
      badgeClass: 'badge-skin',
      neonHex: 0xff2b2b,
      steelColor: 0x220c0c,
      chromeColor: 0x7f1d1d,
      // Skins 3D exclusivas (carga bajo demanda, fuera del bundle)
      modelUrls: {
        pistol: 'modelos/skins/pistola_inferno.glb?v=20261218_p4',
        smg: 'modelos/skins/subfusil_inferno.glb?v=20261218_v3',
        rifle: 'modelos/skins/fusil_inferno.glb?v=20261218_r1',
        shotgun: 'modelos/skins/escopeta_inferno.glb?v=20261218_s8',
        sniper: 'modelos/skins/francotirador_inferno.glb?v=20261218_f6',
        plasma: 'modelos/skins/canon_plasma_inferno.glb?v=20261218_c3'
      }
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
      badgeClass: 'badge-weapon',
      stats: { accuracy: 86, damage: 52, fireRate: 64, stability: 90 }
    },
    shotgun: {
      id: 'shotgun',
      name: 'Escopeta de Combate (6 Balas)',
      type: 'arsenal',
      weaponType: 'shotgun',
      desc: 'Despliega con escopeta de perdigones de dispersión masiva cargada con 6 balas.',
      price: 450,
      icon: '💥',
      badge: 'PESADA',
      badgeClass: 'badge-weapon',
      stats: { accuracy: 46, damage: 94, fireRate: 38, stability: 54 }
    },
    smg: {
      id: 'smg',
      name: 'Subfusil Automático SMG (30 Balas)',
      type: 'arsenal',
      weaponType: 'smg',
      desc: 'Subametralladora compacta de alta cadencia de fuego, ráfagas continuas y gran supresión.',
      price: 650,
      icon: '⚡',
      badge: 'RÁPIDA',
      badgeClass: 'badge-weapon',
      stats: { accuracy: 68, damage: 58, fireRate: 96, stability: 72 }
    },
    rifle: {
      id: 'rifle',
      name: 'Fusil de Asalto M4 (30 Balas)',
      type: 'arsenal',
      weaponType: 'rifle',
      desc: 'Despliega con rifle automático de 30 cartuchos y disparo continuo.',
      price: 950,
      icon: '⚡',
      badge: 'AUTOMÁTICA',
      badgeClass: 'badge-weapon',
      stats: { accuracy: 82, damage: 76, fireRate: 84, stability: 78 }
    },
    sniper: {
      id: 'sniper',
      name: 'Rifle Francotirador (5 Balas)',
      type: 'arsenal',
      weaponType: 'sniper',
      desc: 'Despliega con rifle cinético de largo alcance que atraviesa múltiples objetivos.',
      price: 1500,
      icon: '🎯',
      badge: 'PRECISIÓN',
      badgeClass: 'badge-weapon',
      stats: { accuracy: 99, damage: 98, fireRate: 28, stability: 66 }
    },
    plasma: {
      id: 'plasma',
      name: 'Cañón de Plasma (5 Balas)',
      type: 'arsenal',
      weaponType: 'plasma',
      desc: 'Despliega con el cañón pesado de esferas de energía y daño explosivo.',
      price: 2600,
      icon: '🔮',
      badge: 'SUPER ARMA',
      badgeClass: 'badge-weapon',
      stats: { accuracy: 84, damage: 100, fireRate: 44, stability: 62 }
    }
  };

  // ========================================================
  // BÓVEDA LOCAL PROTEGIDA CONTRA EDICIÓN MANUAL (MODO INVITADO)
  // ========================================================
  const GUEST_VAULT_KEY = 'chrono_guest_vault_v1';
  const GUEST_SHADOW_KEY = 'chrono_guest_shadow_v1';
  const GUEST_DID_KEY = 'chrono_guest_did';
  const LEGACY_GUEST_KEYS = [
    'chrono_coins',
    'chrono_unlocked_weapons',
    'chrono_start_weapon',
    'chrono_unlocked_skins',
    'chrono_active_skin',
    'chrono_hard_medkits'
  ];
  const _vaultSecret = [67, 104, 114, 48, 110, 48, 95, 66, 117, 108, 108, 51, 116, 35, 86, 51, 95, 57, 52, 55, 49]
    .map(c => String.fromCharCode(c)).join('');
  let _guestVaultRev = 0;

  function _getOrCreateGuestDeviceId() {
    try {
      let did = localStorage.getItem(GUEST_DID_KEY);
      if (did && /^[a-f0-9]{16,40}$/i.test(did)) return did;
      const rnd = (typeof crypto !== 'undefined' && crypto.getRandomValues)
        ? Array.from(crypto.getRandomValues(new Uint8Array(12)), b => b.toString(16).padStart(2, '0')).join('')
        : (Date.now().toString(16) + Math.floor(Math.random() * 1e12).toString(16)).slice(0, 24);
      localStorage.setItem(GUEST_DID_KEY, rnd);
      return rnd;
    } catch (e) {
      return 'fallback_device_01';
    }
  }

  function _computeVaultSig(canonicalStr, did) {
    const input = `${_vaultSecret}|${did}|${canonicalStr}|CB_INT_V1`;
    let h1 = 0x811c9dc5 >>> 0;
    let h2 = 0x9e3779b9 >>> 0;
    for (let i = 0; i < input.length; i++) {
      const ch = input.charCodeAt(i);
      h1 ^= ch;
      h1 = Math.imul(h1, 0x01000193) >>> 0;
      h2 = Math.imul((h2 ^ (ch + ((i * 131) & 0xff))) >>> 0, 0x85ebca6b) >>> 0;
      h2 = ((h2 << 13) | (h2 >>> 19)) >>> 0;
    }
    h1 ^= (h1 >>> 16);
    h1 = Math.imul(h1, 0x85ebca6b) >>> 0;
    h2 ^= (h2 >>> 13);
    h2 = Math.imul(h2, 0xc2b2ae35) >>> 0;
    return h1.toString(16).padStart(8, '0') + h2.toString(16).padStart(8, '0');
  }

  function _xorCodec(str, key) {
    let out = '';
    for (let i = 0; i < str.length; i++) {
      const k = key.charCodeAt(i % key.length) ^ ((i * 29 + 17) & 0xff);
      out += String.fromCharCode(str.charCodeAt(i) ^ (k & 0x7f));
    }
    return out;
  }

  function _sanitizeEconomyState(raw) {
    const validWeapons = new Set(Object.keys(WEAPONS_BASE));
    const coins = Math.max(0, Math.min(999999, parseInt(raw && raw.coins, 10) || 0));
    const weapons = [];
    if (raw && Array.isArray(raw.unlockedWeapons)) {
      raw.unlockedWeapons.forEach(w => {
        if (typeof w === 'string' && validWeapons.has(w) && !weapons.includes(w)) weapons.push(w);
      });
    }
    if (!weapons.includes('pistol')) weapons.unshift('pistol');

    let startW = (raw && typeof raw.equippedStartWeapon === 'string') ? raw.equippedStartWeapon : 'default';
    if (startW !== 'default' && !weapons.includes(startW)) startW = 'default';

    const skins = [];
    if (raw && Array.isArray(raw.unlockedSkins)) {
      raw.unlockedSkins.forEach(s => {
        if (typeof s === 'string' && SKINS_DATA[s] && !skins.includes(s)) skins.push(s);
      });
    }
    if (!skins.includes('skin_default')) skins.unshift('skin_default');

    let skin = (raw && typeof raw.activeSkin === 'string' && skins.includes(raw.activeSkin)) ? raw.activeSkin : 'skin_default';
    const medkits = Math.max(0, Math.min(50, parseInt(raw && raw.hardMedkitsReserve, 10) || 0));

    // Mapa independiente de skins por arma (retrocompatible: si un guardado antiguo no tenía mapa, hereda activeSkin)
    const weaponSkinsMap = {};
    const rawMap = (raw && raw.weaponSkins && typeof raw.weaponSkins === 'object') ? raw.weaponSkins : null;
    Object.keys(WEAPONS_BASE).forEach(wt => {
      const candidate = rawMap ? rawMap[wt] : skin;
      const sObj = (typeof candidate === 'string') ? SKINS_DATA[candidate] : null;
      const validForWeapon = sObj && skins.includes(candidate) && (!sObj.weaponOnly || sObj.weaponOnly === wt);
      weaponSkinsMap[wt] = validForWeapon ? candidate : 'skin_default';
    });

    return {
      coins,
      unlockedWeapons: weapons,
      equippedStartWeapon: startW,
      unlockedSkins: skins,
      activeSkin: skin,
      weaponSkins: weaponSkinsMap,
      hardMedkitsReserve: medkits
    };
  }

  function _tryDecodeSignedVault(rawStr, did) {
    if (!rawStr) return null;
    try {
      const env = JSON.parse(rawStr);
      if (!env || typeof env.d !== 'string' || typeof env.g !== 'string') return null;
      const decoded = _xorCodec(atob(env.d), `${_vaultSecret}:${did}`);
      const expectedSig = _computeVaultSig(decoded, did);
      if (env.g !== expectedSig) return null;
      const obj = JSON.parse(decoded);
      if (!obj || obj.v !== 1) return null;
      const rev = parseInt(obj.rev, 10) || 0;
      const state = _sanitizeEconomyState({
        coins: obj.c,
        unlockedWeapons: obj.w,
        equippedStartWeapon: obj.eq,
        unlockedSkins: obj.s,
        activeSkin: obj.sk,
        weaponSkins: obj.ws || null,
        hardMedkitsReserve: obj.m
      });
      return { state, rev };
    } catch (e) {
      return null;
    }
  }

  function _purgeLegacyPlaintextKeys() {
    try {
      LEGACY_GUEST_KEYS.forEach(k => localStorage.removeItem(k));
    } catch (e) {}
  }

  function writeGuestEconomyToLocal(state) {
    try {
      const clean = _sanitizeEconomyState(state);
      const did = _getOrCreateGuestDeviceId();
      _guestVaultRev = Math.max(_guestVaultRev + 1, 1);
      const canonical = JSON.stringify({
        v: 1,
        c: clean.coins,
        w: clean.unlockedWeapons,
        eq: clean.equippedStartWeapon,
        s: clean.unlockedSkins,
        sk: clean.activeSkin,
        ws: clean.weaponSkins,
        m: clean.hardMedkitsReserve,
        rev: _guestVaultRev
      });
      const payload = JSON.stringify({
        d: btoa(_xorCodec(canonical, `${_vaultSecret}:${did}`)),
        g: _computeVaultSig(canonical, did)
      });
      localStorage.setItem(GUEST_VAULT_KEY, payload);
      localStorage.setItem(GUEST_SHADOW_KEY, payload);
      _purgeLegacyPlaintextKeys();
    } catch (e) {}
  }

  function readGuestEconomyFromLocal() {
    const defaultClean = _sanitizeEconomyState({});
    try {
      const did = _getOrCreateGuestDeviceId();
      const rawMain = localStorage.getItem(GUEST_VAULT_KEY);
      const rawShadow = localStorage.getItem(GUEST_SHADOW_KEY);

      const mainDec = _tryDecodeSignedVault(rawMain, did);
      const shadowDec = _tryDecodeSignedVault(rawShadow, did);

      if (mainDec && shadowDec) {
        const best = (shadowDec.rev > mainDec.rev) ? shadowDec : mainDec;
        _guestVaultRev = best.rev;
        if (shadowDec.rev !== mainDec.rev) writeGuestEconomyToLocal(best.state);
        _purgeLegacyPlaintextKeys();
        return best.state;
      }
      if (mainDec) {
        _guestVaultRev = mainDec.rev;
        writeGuestEconomyToLocal(mainDec.state);
        return mainDec.state;
      }
      if (shadowDec) {
        console.warn('[Chrono Security] Bóveda principal alterada manualmente; restaurando copia verificada.');
        _guestVaultRev = shadowDec.rev;
        writeGuestEconomyToLocal(shadowDec.state);
        return shadowDec.state;
      }

      // Si existía bóveda/sombra pero ambas fueron manipuladas o corruptas -> restablecer de forma segura
      if (rawMain || rawShadow) {
        console.warn('[Chrono Security] Firma de guardado local inválida (posible edición en DevTools); perfil invitado restaurado.');
        writeGuestEconomyToLocal(defaultClean);
        return defaultClean;
      }

      // Migración única y transparente para jugadores invitados con claves heredadas legítimas
      const hasLegacy = LEGACY_GUEST_KEYS.some(k => localStorage.getItem(k) !== null);
      if (hasLegacy) {
        let legacyCoins = parseInt(localStorage.getItem('chrono_coins'), 10) || 0;
        let legacyW = ['pistol'];
        try { const pw = JSON.parse(localStorage.getItem('chrono_unlocked_weapons')); if (Array.isArray(pw)) legacyW = pw; } catch (e) {}
        let legacyS = ['skin_default'];
        try { const ps = JSON.parse(localStorage.getItem('chrono_unlocked_skins')); if (Array.isArray(ps)) legacyS = ps; } catch (e) {}
        const migrated = _sanitizeEconomyState({
          coins: Math.min(25000, Math.max(0, legacyCoins)),
          unlockedWeapons: legacyW,
          equippedStartWeapon: localStorage.getItem('chrono_start_weapon') || 'default',
          unlockedSkins: legacyS,
          activeSkin: localStorage.getItem('chrono_active_skin') || 'skin_default',
          hardMedkitsReserve: parseInt(localStorage.getItem('chrono_hard_medkits'), 10) || 0
        });
        writeGuestEconomyToLocal(migrated);
        return migrated;
      }
    } catch (e) {}
    return defaultClean;
  }

  // Defensa activa si alguien intenta editar localStorage desde otra pestaña en modo Invitado
  window.addEventListener('storage', (ev) => {
    if (!ev || !ev.key) return;
    if (ev.key === GUEST_VAULT_KEY || ev.key === GUEST_SHADOW_KEY || LEGACY_GUEST_KEYS.includes(ev.key)) {
      let sessType = null;
      try { sessType = localStorage.getItem('chrono_session'); } catch (e) {}
      if (sessType !== 'google' && sessType !== 'chrono') {
        const did = _getOrCreateGuestDeviceId();
        const check = _tryDecodeSignedVault(localStorage.getItem(GUEST_VAULT_KEY), did);
        if (!check) {
          console.warn('[Chrono Security] Manipulación externa detectada en localStorage; resellando estado legítimo.');
          writeGuestEconomyToLocal(getCurrentEconomyObject());
        }
      }
    }
  });

  const initialGuestEconomy = readGuestEconomyFromLocal();
  let playerCoins = initialGuestEconomy.coins;
  let unlockedWeapons = initialGuestEconomy.unlockedWeapons;
  let equippedStartWeapon = initialGuestEconomy.equippedStartWeapon;
  let unlockedSkins = initialGuestEconomy.unlockedSkins;
  let activeSkin = initialGuestEconomy.activeSkin;
  let weaponSkins = Object.assign({}, initialGuestEconomy.weaponSkins);
  let hardMedkitsReserve = initialGuestEconomy.hardMedkitsReserve;

  function getWeaponSkin(weaponType) {
    if (weaponType === 'knife' || weaponType === 'medkit') {
      return 'skin_default';
    }
    if (!weaponType || weaponType === 'fist') {
      const refW = (equippedStartWeapon && equippedStartWeapon !== 'default') ? equippedStartWeapon : 'pistol';
      return weaponSkins[refW] || activeSkin || 'skin_default';
    }
    const sid = weaponSkins[weaponType];
    return (sid && SKINS_DATA[sid]) ? sid : 'skin_default';
  }

  function setWeaponSkin(weaponType, skinId) {
    if (!weaponType || !WEAPONS_BASE[weaponType] || !SKINS_DATA[skinId]) return;
    weaponSkins[weaponType] = skinId;
    activeSkin = skinId;
    const customUrl = getCustomSkinModelUrl(weaponType, skinId);
    if (customUrl) loadCustomSkinGLB(weaponType, skinId, customUrl);
  }

  function setAllWeaponSkins(skinId) {
    const sObj = SKINS_DATA[skinId];
    if (!sObj || sObj.weaponOnly) return;
    Object.keys(WEAPONS_BASE).forEach(wt => {
      weaponSkins[wt] = skinId;
      const customUrl = getCustomSkinModelUrl(wt, skinId);
      if (customUrl) loadCustomSkinGLB(wt, skinId, customUrl);
    });
    activeSkin = skinId;
  }

  function getCurrentEconomyObject() {
    return {
      coins: playerCoins,
      unlockedWeapons: unlockedWeapons.slice(),
      equippedStartWeapon: equippedStartWeapon,
      unlockedSkins: unlockedSkins.slice(),
      activeSkin: activeSkin,
      weaponSkins: Object.assign({}, weaponSkins),
      hardMedkitsReserve: hardMedkitsReserve
    };
  }

  function applyEconomyObject(state) {
    if (!state) return;
    const clean = _sanitizeEconomyState(state);
    playerCoins = clean.coins;
    unlockedWeapons = clean.unlockedWeapons;
    equippedStartWeapon = clean.equippedStartWeapon;
    unlockedSkins = clean.unlockedSkins;
    activeSkin = clean.activeSkin;
    weaponSkins = Object.assign({}, clean.weaponSkins);
    hardMedkitsReserve = clean.hardMedkitsReserve;
    Object.keys(WEAPONS_BASE).forEach(wt => {
      const customUrl = getCustomSkinModelUrl(wt, weaponSkins[wt]);
      if (customUrl) loadCustomSkinGLB(wt, weaponSkins[wt], customUrl);
    });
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
    const formatted = Math.max(0, Math.floor(playerCoins)).toLocaleString('en-US');
    const menuCoins = document.getElementById('menu-coin-count');
    const shopCoins = document.getElementById('shop-coin-count');
    const hudCoins = document.getElementById('hud-coin-count');
    const szCoins = document.getElementById('sz-coin-count');
    if (menuCoins) menuCoins.textContent = formatted;
    if (shopCoins) shopCoins.textContent = formatted;
    if (hudCoins) hudCoins.textContent = formatted;
    if (szCoins) szCoins.textContent = formatted;
  }

  function addCoins(amount) {
    playerCoins += amount;
    saveEconomyState();
  }

  function awardMatchCoins(amount, label = '') {
    if (!amount || amount <= 0) return;
    const diffMult = (currentDifficultyConfig && currentDifficultyConfig.coinMult) ? currentDifficultyConfig.coinMult : 1.0;
    const sectorMult = 1 + Math.max(0, currentSector - 1) * 0.25;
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
  // --- BATTLE ROYALE (isla abierta, map-battle-royale.js) ---
  let brActive = false;      // true mientras se juega en la isla
  let brMap = null;          // datos de la isla (heightAt, spawns, zonas...)
  let brState = null;        // tormenta, contadores y HUD de la partida BR
  let brSavedLights = null;  // luces de las salas para restaurarlas al salir de la isla
  let currentMapTheme = 'lab';
  let currentRoomBounds = null; // Límites infranqueables de la sala { minX, maxX, minZ, maxZ }
  let currentMapDifficultyMod = 1.0; // Multiplicador de agresividad enemiga por mapa (1.0 = normal, >1 = más difícil)
  let matchElapsedSec = 0; // Reloj limpio de partida (mm:ss)
  let aimedChestTarget = null; // Cofre cercano al que el jugador apunta directamente
  let aimedGroundWeapon = null; // Arma en el suelo lista para recoger con [E] (o toque en móvil)
  const MAX_MEDKITS = 4;
  const AMMO_POOL_CAPS = {
    pistol: 180,
    smg: 300,
    rifle: 300,
    shotgun: 60,
    sniper: 40,
    plasma: 30
  };
  const MOBILE_SHOOT_ICON_URL = 'imagenes/ui_mobile/btn_shoot.png?v=20261215_9';
  const MOBILE_HEAL_ICON_URL = 'imagenes/ui_mobile/btn_heal.png?v=20261220_1';
  // Precarga silenciosa del botón móvil CURAR para que el cambio sea instantáneo
  try { const _preHealImg = new Image(); _preHealImg.src = MOBILE_HEAL_ICON_URL; } catch (_) {}

  // Teclado y Controles
  const keys = {
    KeyW: false, KeyA: false, KeyS: false, KeyD: false,
    ArrowUp: false, ArrowLeft: false, ArrowDown: false, ArrowRight: false,
    Space: false, KeyE: false, KeyQ: false, ShiftLeft: false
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
  let isMouseFireHeld = false;
  let isTouchFireHeld = false;

  // ========================================================
  // SHADER ESTILIZADO "FORTNITE" (GLSL inyectado en el PBR de Three.js)
  // Equivalente web de lo que Epic hace con Substance Painter + materiales de Unreal:
  //  1) Edge Highlight: los biseles (chaflanes) se pintan más claros y pulidos -> delinea la forma sin contornos negros.
  //  2) Gradiente vertical: caras que miran arriba más claras, las de abajo más oscuras (peso visual / AO falso).
  //  3) Rim light: borde de luz tenue que separa el arma de fondos oscuros.
  // El detector de bisel usa la normal local: en piezas extruidas el eje Z local es el de extrusión,
  // así que una cara de bisel mezcla Z con XY. Las caras planas y las tapas no se ven afectadas.
  // ========================================================
  function fortniteShaderCacheKey() {
    const sm = (this && this.userData && this.userData.fnSkinMode) ? this.userData.fnSkinMode : 0;
    return sm ? `fn-stylized-v2-skin-${sm}` : 'fn-stylized-v2';
  }
  function fortniteShaderPatch(shader) {
    const skinMode = (this.userData && this.userData.fnSkinMode) ? this.userData.fnSkinMode : 0;
    shader.uniforms.uFnEdge = { value: this.userData.fnEdge || 0.0 };
    shader.uniforms.uFnGrad = { value: this.userData.fnGrad || 0.16 };
    shader.uniforms.uFnRim = { value: this.userData.fnRim || 0.14 };
    shader.uniforms.uFnSkinMode = { value: skinMode };

    shader.vertexShader = 'varying vec3 vFnObjN;\n' + shader.vertexShader.replace(
      '#include <beginnormal_vertex>',
      '#include <beginnormal_vertex>\n  vFnObjN = objectNormal;'
    );

    const skinZoneCode = skinMode > 0 ? `
  {
    // Re-texturizado PBR inteligente por zonas (separa cuerpo oscuro, filos dorados y líneas de energía sin teñido plano)
    vec3 baseC = diffuseColor.rgb;
    float luma = dot(baseC, vec3(0.299, 0.587, 0.114));
    float isCyan = smoothstep(0.06, 0.22, max(baseC.b, baseC.g) - baseC.r) * smoothstep(0.16, 0.42, luma);
    float isGold = smoothstep(0.05, 0.20, baseC.r - baseC.b) * smoothstep(0.16, 0.42, luma) * (1.0 - isCyan);
    float isLight = smoothstep(0.32, 0.68, luma) * (1.0 - isCyan) * (1.0 - isGold);
    float detail = clamp(0.45 + luma * 1.15, 0.28, 1.35);

    if (uFnSkinMode > 0.5 && uFnSkinMode < 1.5) {
      // 1: GOLD LEGEND — Negro obsidiana en empuñadura + oro 24k pulido en chasis y filos + energía ámbar
      vec3 darkSteel = vec3(0.08, 0.075, 0.07) * (0.65 + luma * 1.4);
      vec3 goldBody  = vec3(0.95, 0.72, 0.20) * detail;
      vec3 goldTrim  = vec3(1.00, 0.86, 0.38) * clamp(0.75 + luma * 0.7, 0.7, 1.3);
      vec3 col = mix(darkSteel, goldBody, clamp(isLight + smoothstep(0.18, 0.45, luma) * 0.65, 0.0, 1.0));
      col = mix(col, goldTrim, isGold);
      col = mix(col, vec3(1.0, 0.88, 0.35), isCyan);
      diffuseColor.rgb = col;
    } else if (uFnSkinMode >= 1.5 && uFnSkinMode < 2.5) {
      // 2: VORTEX VOID — Obsidiana espacial oscura + biseles amatista/cromo + conductos violeta cósmico
      vec3 obsBody   = mix(vec3(0.05, 0.035, 0.10), vec3(0.19, 0.11, 0.34), smoothstep(0.08, 0.65, luma));
      vec3 ameTrim   = vec3(0.74, 0.50, 1.00) * detail;
      vec3 col = mix(obsBody, ameTrim, clamp(isGold * 0.9 + isLight * 0.35, 0.0, 1.0));
      col = mix(col, vec3(0.84, 0.42, 1.00), isCyan);
      diffuseColor.rgb = col;
    } else if (uFnSkinMode >= 2.5 && uFnSkinMode < 3.5) {
      // 3: MATRIX HACKER — Carbono negro táctico + titanio cepillado + circuitos verde neón
      vec3 carbBody  = mix(vec3(0.04, 0.06, 0.055), vec3(0.15, 0.22, 0.19), smoothstep(0.08, 0.68, luma));
      vec3 tiTrim    = vec3(0.36, 0.64, 0.50) * detail;
      vec3 col = mix(carbBody, tiTrim, clamp(isGold * 0.85 + isLight * 0.32, 0.0, 1.0));
      col = mix(col, vec3(0.18, 1.00, 0.48), isCyan);
      diffuseColor.rgb = col;
    } else if (uFnSkinMode >= 3.5) {
      // 4: INFERNO CRIMSON — Obsidiana volcánica carbón + bronce carmesí en filos + venas de magma brillante
      vec3 volcBody  = mix(vec3(0.06, 0.035, 0.035), vec3(0.20, 0.085, 0.075), smoothstep(0.08, 0.68, luma));
      vec3 crimTrim  = vec3(0.96, 0.34, 0.14) * detail;
      vec3 col = mix(volcBody, crimTrim, clamp(isGold * 0.92 + isLight * 0.30, 0.0, 1.0));
      col = mix(col, vec3(1.00, 0.36, 0.08), isCyan);
      diffuseColor.rgb = col;
    }
  }` : '';

    const skinEmissiveCode = skinMode > 0 ? `
  {
    float fnRim = pow(1.0 - clamp(dot(normal, normalize(vViewPosition)), 0.0, 1.0), 2.8);
    vec3 rimCol = diffuseColor.rgb;
    vec3 conduitGlow = vec3(0.0);
    float cLuma = dot(diffuseColor.rgb, vec3(0.299, 0.587, 0.114));
    float cSat = max(diffuseColor.r, max(diffuseColor.g, diffuseColor.b)) - min(diffuseColor.r, min(diffuseColor.g, diffuseColor.b));
    float glowMask = smoothstep(0.28, 0.62, cSat) * smoothstep(0.28, 0.62, cLuma);
    if (uFnSkinMode > 0.5 && uFnSkinMode < 1.5) {
      rimCol = vec3(1.0, 0.82, 0.28);
      conduitGlow = vec3(1.0, 0.78, 0.22) * glowMask * 0.36;
    } else if (uFnSkinMode >= 1.5 && uFnSkinMode < 2.5) {
      rimCol = vec3(0.75, 0.38, 1.0);
      conduitGlow = vec3(0.72, 0.28, 1.0) * glowMask * 0.62;
    } else if (uFnSkinMode >= 2.5 && uFnSkinMode < 3.5) {
      rimCol = vec3(0.14, 0.96, 0.45);
      conduitGlow = vec3(0.12, 0.98, 0.44) * glowMask * 0.60;
    } else if (uFnSkinMode >= 3.5) {
      rimCol = vec3(1.0, 0.28, 0.10);
      conduitGlow = vec3(1.0, 0.26, 0.06) * glowMask * 0.65;
    }
    totalEmissiveRadiance += rimCol * fnRim * (uFnRim + 0.24) + conduitGlow;
  }` : `
  {
    float fnRim = pow(1.0 - clamp(dot(normal, normalize(vViewPosition)), 0.0, 1.0), 3.0);
    totalEmissiveRadiance += diffuseColor.rgb * fnRim * uFnRim;
  }`;

    shader.fragmentShader =
      'uniform float uFnEdge;\nuniform float uFnGrad;\nuniform float uFnRim;\nuniform float uFnSkinMode;\nvarying vec3 vFnObjN;\n' +
      shader.fragmentShader
        .replace('#include <map_fragment>', '#include <map_fragment>' + skinZoneCode)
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
        .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>' + skinEmissiveCode);
  }
  function applyFortniteShader(material, opts = {}) {
    if (forceMobileMode || !material || (!material.isMeshStandardMaterial && !material.isMeshPhysicalMaterial)) {
      return material;
    }
    material.userData.fnStylized = true;
    material.userData.fnEdge = opts.edge !== undefined ? opts.edge : 0.0;
    material.userData.fnGrad = opts.grad !== undefined ? opts.grad : 0.18;
    material.userData.fnRim = opts.rim !== undefined ? opts.rim : 0.10;
    if (opts.skinMode !== undefined) {
      material.userData.fnSkinMode = opts.skinMode;
    }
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
      offsetX: -0.006,
      offsetY: -0.205,
      offsetZ: -0.015
    },
    rifle: {
      url: 'modelos/fusil.glb',
      targetLength: 0.85,
      rotX: 0,
      rotY: -Math.PI / 2,
      rotZ: 0,
      offsetX: 0.022,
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
    },
    knife: {
      url: 'modelos/cuchillo.glb',
      targetLength: 0.34,
      rotX: 0.06,
      rotY: -Math.PI / 2,
      rotZ: 0.06,
      offsetX: 0.014,
      offsetY: -0.066,
      offsetZ: -0.055
    },
    medkit: {
      url: 'modelos/botiquin.glb',
      targetLength: 0.24,
      rotX: 0.04,
      rotY: -0.22,
      rotZ: 0.0,
      offsetX: 0.0,
      offsetY: -0.02,
      offsetZ: -0.04
    }
  };

  const weaponGLBCache = new Map();
  const ammoPackCache = new Map();
  let ammoPackLoadPromise = null;

  const AMMO_BOX_NODE_BY_WEAPON = {
    pistol: 'Caja_Pistola',
    smg: 'Caja_Vector',
    rifle: 'Caja_Fusil',
    shotgun: 'Caja_Escopeta',
    sniper: 'Caja_Francotirador',
    plasma: 'Caja_Plasma'
  };
  const BULLET_NODE_BY_WEAPON = {
    pistol: 'Bala_Pistola',
    smg: 'Bala_Vector',
    rifle: 'Bala_Fusil',
    shotgun: 'Bala_Escopeta',
    sniper: 'Bala_Francotirador',
    plasma: 'Bala_Plasma'
  };

  function preloadAmmoPackGLB() {
    if (ammoPackLoadPromise) return ammoPackLoadPromise;
    if (typeof THREE.GLTFLoader === 'undefined') {
      ammoPackLoadPromise = Promise.resolve(false);
      return ammoPackLoadPromise;
    }
    const loader = getSharedGLBLoader();
    ammoPackLoadPromise = new Promise((resolve) => {
      const onSuccess = (gltf) => {
        try {
          const root = gltf.scene || (gltf.scenes && gltf.scenes[0]);
          if (!root) { resolve(false); return; }
          root.updateMatrixWorld(true);
          root.children.forEach((node) => {
            if (!node || !node.name) return;
            node.traverse((ch) => {
              if (!ch.isMesh) return;
              if (ch.geometry) {
                ch.geometry.userData = ch.geometry.userData || {};
                ch.geometry.userData.isSharedGLBAsset = true;
              }
              const mats = Array.isArray(ch.material) ? ch.material : [ch.material];
              mats.forEach((m) => {
                if (!m) return;
                m.userData = m.userData || {};
                m.userData.isSharedGLBAsset = true;
                if (m.envMapIntensity !== undefined) m.envMapIntensity = 0.72;
                m.needsUpdate = true;
              });
            });
            ammoPackCache.set(node.name, node);
          });
          resolve(ammoPackCache.size > 0);
        } catch (err) {
          console.warn('Error preparando cajas_municion.glb:', err);
          resolve(false);
        }
      };
      const onErr = (err) => {
        console.warn('No se pudo cargar cajas_municion.glb:', err);
        resolve(false);
      };
      if (window.CHRONO_GLB_BASE64 && window.CHRONO_GLB_BASE64.ammo_pack) {
        decodeBase64Fast(window.CHRONO_GLB_BASE64.ammo_pack)
          .then((buf) => loader.parse(buf, '', onSuccess, onErr))
          .catch(onErr);
      } else {
        loader.load('modelos/cajas_municion.glb', onSuccess, undefined, onErr);
      }
    });
    return ammoPackLoadPromise;
  }

  function createAmmoBoxMesh3D(weaponType) {
    const nodeName = AMMO_BOX_NODE_BY_WEAPON[weaponType] || 'Caja_Pistola';
    const src = ammoPackCache.get(nodeName);
    if (!src) return null;
    const clone = src.clone(true);
    clone.position.set(0, 0, 0);
    clone.rotation.set(0, 0, 0);
    clone.scale.setScalar(1.68);
    return clone;
  }

  function createBulletModel3D(weaponType) {
    const nodeName = BULLET_NODE_BY_WEAPON[weaponType];
    if (!nodeName) return null;
    const src = ammoPackCache.get(nodeName);
    if (!src) return null;
    const clone = src.clone(true);
    clone.position.set(0, 0, 0);
    clone.rotation.set(0, 0, 0);
    const scaleByType = {
      pistol: 0.72,
      smg: 0.68,
      rifle: 0.78,
      shotgun: 0.56,
      sniper: 0.92
    };
    clone.scale.setScalar(scaleByType[weaponType] || 0.72);
    return clone;
  }
  const customSkinGLBCache = new Map();
  const customSkinGLBLoading = new Map();
  const weaponGLBSkinMatCache = new Map();
  let weaponModelsReady = false;
  let weaponModelsPreloadPromise = null;

  function getCustomSkinModelUrl(weaponType, skinId) {
    if (!weaponType || !skinId || skinId === 'skin_default') return null;
    const sMeta = SKINS_DATA[skinId];
    if (!sMeta) return null;
    if (sMeta.modelUrls && sMeta.modelUrls[weaponType]) return sMeta.modelUrls[weaponType];
    if (sMeta.modelUrl && (!sMeta.weaponOnly || sMeta.weaponOnly === weaponType)) return sMeta.modelUrl;
    return null;
  }

  // Inyecta bajo demanda el script .b64.js equivalente solo cuando se abre como file:// (evita CORS sin engordar el bundle)
  function loadCustomSkinBase64Script(url, cacheKey) {
    return new Promise((resolve) => {
      if (window.CHRONO_SKIN_GLB_BASE64 && window.CHRONO_SKIN_GLB_BASE64[cacheKey]) {
        resolve(window.CHRONO_SKIN_GLB_BASE64[cacheKey]);
        return;
      }
      const b64Url = url.replace(/\.glb(\?.*)?$/i, '.b64.js$1');
      if (b64Url === url) {
        resolve(null);
        return;
      }
      const script = document.createElement('script');
      script.src = b64Url;
      script.async = true;
      script.onload = () => {
        resolve((window.CHRONO_SKIN_GLB_BASE64 && window.CHRONO_SKIN_GLB_BASE64[cacheKey]) || null);
      };
      script.onerror = () => resolve(null);
      document.head.appendChild(script);
    });
  }

  // Cargador bajo demanda (lazy-load) para skins 3D exclusivas con su propio archivo .glb
  function loadCustomSkinGLB(weaponType, skinId, url) {
    const cacheKey = `${weaponType}__${skinId}`;
    if (customSkinGLBCache.has(cacheKey)) return Promise.resolve(true);
    if (customSkinGLBLoading.has(cacheKey)) return customSkinGLBLoading.get(cacheKey);
    if (typeof THREE.GLTFLoader === 'undefined') return Promise.resolve(false);
    const cfg = WEAPON_GLB_CONFIG[weaponType];
    if (!cfg) return Promise.resolve(false);

    const loader = getSharedGLBLoader();
    const p = new Promise((resolve) => {
      const onSuccess = (gltf) => {
        customSkinGLBLoading.delete(cacheKey);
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

          // Leer KHR_materials_emissive_strength del JSON glTF (Three.js r128 no aplica esta extensión de 2022)
          const emissiveStrengthByName = new Map();
          const gltfMats = gltf.parser && gltf.parser.json && Array.isArray(gltf.parser.json.materials)
            ? gltf.parser.json.materials
            : null;
          if (gltfMats) {
            for (let mi = 0; mi < gltfMats.length; mi++) {
              const md = gltfMats[mi];
              const str = md && md.extensions && md.extensions.KHR_materials_emissive_strength && md.extensions.KHR_materials_emissive_strength.emissiveStrength;
              if (md && md.name && typeof str === 'number' && str > 1) {
                emissiveStrengthByName.set(md.name, Math.min(3.0, str));
              }
            }
          }

          const parts = [];
          const preparedMats = new Set();
          const fxAnchors = [];
          sceneRoot.traverse((child) => {
            // Claude: anclas de efectos (empties fx_<tipo>_<sitio>) para fuego / rayos / datos / brillo
            if (!child.isMesh && child.name && /^fx_/i.test(child.name)) {
              child.updateMatrixWorld(true);
              const fxM = new THREE.Matrix4().multiplyMatrices(invRoot, child.matrixWorld);
              const fxPos = new THREE.Vector3().setFromMatrixPosition(fxM);
              const fxType = (child.name.split('_')[1] || '').toLowerCase();
              fxAnchors.push({ type: fxType, name: child.name, pos: fxPos });
              return;
            }
            if (!child.isMesh || !child.geometry) return;
            child.updateMatrixWorld(true);
            const localMatrix = new THREE.Matrix4().multiplyMatrices(invRoot, child.matrixWorld);
            child.geometry.userData = child.geometry.userData || {};
            child.geometry.userData.isSharedGLBAsset = true;
            const baseMat = Array.isArray(child.material) ? child.material[0] : child.material;
            if (baseMat && !preparedMats.has(baseMat)) {
              preparedMats.add(baseMat);
              baseMat.userData = baseMat.userData || {};
              baseMat.userData.isSharedGLBAsset = true;
              const maxAniso = (renderer && renderer.capabilities) ? Math.min(2, renderer.capabilities.getMaxAnisotropy()) : 1;
              if (baseMat.map) {
                baseMat.map.encoding = THREE.LinearEncoding;
                baseMat.map.anisotropy = maxAniso;
                baseMat.map.needsUpdate = true;
              }
              if (baseMat.emissiveMap) {
                baseMat.emissiveMap.encoding = THREE.LinearEncoding;
                baseMat.emissiveMap.anisotropy = maxAniso;
                baseMat.emissiveMap.needsUpdate = true;
              }
              if (baseMat.name && emissiveStrengthByName.has(baseMat.name)) {
                baseMat.emissiveIntensity = emissiveStrengthByName.get(baseMat.name);
              }
              if (baseMat.envMapIntensity !== undefined) baseMat.envMapIntensity = 0.68;
              applyFortniteShader(baseMat, { edge: 0.10, grad: 0.06, rim: 0.08, skinMode: 0 });
              baseMat.needsUpdate = true;
            }
            const mobileMat = new THREE.MeshLambertMaterial({
              color: (baseMat && baseMat.color) ? baseMat.color.clone() : new THREE.Color(0xffffff),
              map: (baseMat && baseMat.map) ? baseMat.map : null,
              emissive: (baseMat && baseMat.emissive) ? baseMat.emissive.clone() : new THREE.Color(0x000000),
              emissiveMap: (baseMat && baseMat.emissiveMap) ? baseMat.emissiveMap : null
            });
            mobileMat.userData = { isSharedGLBAsset: true };

            const partNameLower = ((child.name || '') + ' ' + (baseMat && baseMat.name ? baseMat.name : '')).toLowerCase();
            const isMicroDetail = (
              partNameLower.includes('reloj_aguja') ||
              partNameLower.includes('reloj_cristal') ||
              partNameLower.includes('reloj_esfera') ||
              partNameLower.includes('reloj_centro') ||
              partNameLower.includes('reloj_engranaje') ||
              partNameLower.includes('reloj_bisel') ||
              partNameLower.includes('reloj_anillo') ||
              partNameLower.includes('reloj_luz')
            );

            // Claude: agujas del reloj animadas (reloj_aguja_h_/m_/s_) -> no se fusionan
            const handMatch = (child.name || '').toLowerCase().match(/reloj_aguja_([hms])_/);
            parts.push({
              clockHand: handMatch ? handMatch[1] : null,
              name: child.name || cacheKey,
              geometry: child.geometry,
              baseMat,
              mobileMat,
              localMatrix,
              isMicroDetail
            });
          });

          // Fusión estática por material (reduce ~15 draw calls -> ~5 draw calls por escopeta skin sin alterar el modelo)
          const mergedParts = [];
          const matBuckets = new Map();
          for (let pi = 0; pi < parts.length; pi++) {
            const part = parts[pi];
            if (part.clockHand) { mergedParts.push(part); continue; }
            const g = part.geometry;
            const hasNorm = !!(g && g.attributes && g.attributes.normal);
            const hasUv = !!(g && g.attributes && g.attributes.uv);
            let bucketList = matBuckets.get(part.baseMat);
            if (!bucketList) {
              bucketList = [];
              matBuckets.set(part.baseMat, bucketList);
            }
            let bucket = bucketList.find(b => b.hasNorm === hasNorm && b.hasUv === hasUv && b.isMicroDetail === part.isMicroDetail);
            if (!bucket) {
              bucket = { baseMat: part.baseMat, mobileMat: part.mobileMat, hasNorm, hasUv, isMicroDetail: part.isMicroDetail, items: [] };
              bucketList.push(bucket);
            }
            bucket.items.push(part);
          }
          const identityMat4 = new THREE.Matrix4();
          matBuckets.forEach((bucketList) => {
            for (const bucket of bucketList) {
              if (bucket.items.length === 1) {
                mergedParts.push(bucket.items[0]);
              } else {
                const geoms = [];
                for (const it of bucket.items) {
                  const gc = it.geometry.clone();
                  gc.applyMatrix4(it.localMatrix);
                  if (!gc.attributes.normal && bucket.hasNorm) gc.computeVertexNormals();
                  geoms.push(gc);
                }
                const combined = mergeBufferGeometriesCustom(geoms);
                for (const gc of geoms) {
                  if (gc !== combined && gc.dispose) gc.dispose();
                }
                if (combined) {
                  combined.userData = { isSharedGLBAsset: true };
                  mergedParts.push({
                    name: bucket.items[0].name,
                    geometry: combined,
                    baseMat: bucket.baseMat,
                    mobileMat: bucket.mobileMat,
                    localMatrix: identityMat4,
                    isMicroDetail: bucket.isMicroDetail
                  });
                } else {
                  for (const it of bucket.items) mergedParts.push(it);
                }
              }
            }
          });

          if (mergedParts.length > 0) {
            customSkinGLBCache.set(cacheKey, { cfg, uniformScale, parts: mergedParts, fxAnchors, skinId });
            if (typeof weaponShopPreviewCache !== 'undefined') weaponShopPreviewCache.clear();
            if (typeof player !== 'undefined' && player && player.viewWeaponGroup && player.weapon && player.weapon.type === weaponType && getWeaponSkin(weaponType) === skinId) {
              player.updateViewWeaponModel();
            }
            if (typeof gameState !== 'undefined' && gameState === 'shop' && typeof currentShopTab !== 'undefined' && typeof renderShop === 'function') {
              renderShop(currentShopTab);
            }
            resolve(true);
            return;
          }
          resolve(false);
        } catch (e) {
          console.warn(`Error cargando skin 3D ${url}:`, e);
          resolve(false);
        }
      };

      const failFinal = (err) => {
        customSkinGLBLoading.delete(cacheKey);
        console.warn(`No se pudo cargar skin 3D ${url}:`, err);
        resolve(false);
      };

      const parseFromBase64 = (b64) => {
        if (!b64) {
          failFinal('Sin respaldo Base64 disponible');
          return;
        }
        decodeBase64Fast(b64)
          .then((buf) => {
            try {
              loader.parse(buf, '', onSuccess, failFinal);
            } catch (err) {
              failFinal(err);
            }
          })
          .catch(failFinal);
      };

      // En file:// el GLTFLoader sufre bloqueo CORS sobre .glb sueltos -> cargar .b64.js bajo demanda
      const isFileProto = (typeof location !== 'undefined' && location.protocol === 'file:');
      if (isFileProto) {
        loadCustomSkinBase64Script(url, cacheKey).then((b64) => {
          if (b64) {
            parseFromBase64(b64);
          } else {
            loader.load(url, onSuccess, undefined, failFinal);
          }
        });
        return;
      }

      if (window.CHRONO_SKIN_GLB_BASE64 && window.CHRONO_SKIN_GLB_BASE64[cacheKey]) {
        parseFromBase64(window.CHRONO_SKIN_GLB_BASE64[cacheKey]);
        return;
      }

      // En http:// / https:// cargamos el .glb binario directamente (con respaldo automático .b64.js si fallara)
      loader.load(url, onSuccess, undefined, (err) => {
        loadCustomSkinBase64Script(url, cacheKey).then((b64) => {
          if (b64) {
            parseFromBase64(b64);
          } else {
            failFinal(err);
          }
        });
      });
    });

    customSkinGLBLoading.set(cacheKey, p);
    return p;
  }

  function decodeBase64ToArrayBuffer(b64) {
    const binStr = atob(b64);
    const len = binStr.length;
    const bytes = new Uint8Array(len);
    for (let i = 0; i < len; i++) {
      bytes[i] = binStr.charCodeAt(i);
    }
    return bytes.buffer;
  }

  // Decodificación Base64 nativa en C++ fuera del hilo principal (evita congelar 1-2s al arrancar)
  function decodeBase64Fast(b64) {
    if (typeof Uint8Array !== 'undefined' && typeof Uint8Array.fromBase64 === 'function') {
      try {
        return Promise.resolve(Uint8Array.fromBase64(b64).buffer);
      } catch (_) {}
    }
    if (typeof fetch === 'function') {
      return fetch('data:application/octet-stream;base64,' + b64)
        .then((r) => r.arrayBuffer())
        .catch(() => decodeBase64ToArrayBuffer(b64));
    }
    return Promise.resolve(decodeBase64ToArrayBuffer(b64));
  }

  let sharedGLBLoader = null;
  function getSharedGLBLoader() {
    if (sharedGLBLoader) return sharedGLBLoader;
    sharedGLBLoader = new THREE.GLTFLoader();
    if (typeof THREE.DRACOLoader !== 'undefined') {
      const dracoLoader = new THREE.DRACOLoader();
      dracoLoader.setDecoderPath('https://cdn.jsdelivr.net/npm/three@0.128.0/examples/js/libs/draco/');
      sharedGLBLoader.setDRACOLoader(dracoLoader);
    }
    return sharedGLBLoader;
  }

  const weaponGLBLoadPromises = new Map();
  function loadSingleWeaponGLB(weaponType) {
    if (weaponGLBCache.has(weaponType)) return Promise.resolve(true);
    if (weaponGLBLoadPromises.has(weaponType)) return weaponGLBLoadPromises.get(weaponType);
    const cfg = WEAPON_GLB_CONFIG[weaponType];
    if (!cfg || typeof THREE.GLTFLoader === 'undefined') return Promise.resolve(false);

    const gltfLoader = getSharedGLBLoader();
    const p = new Promise((resolve) => {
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
                baseMat.map.encoding = THREE.LinearEncoding;
                if (renderer && renderer.capabilities) {
                  baseMat.map.anisotropy = Math.min(2, renderer.capabilities.getMaxAnisotropy());
                }
                baseMat.map.needsUpdate = true;
              }
              baseMat.normalMap = null;
              if (baseMat.roughness !== undefined) baseMat.roughness = Math.max(baseMat.roughness, 0.38);
              if (baseMat.metalness !== undefined) baseMat.metalness = Math.min(baseMat.metalness, 0.35);
              if (baseMat.envMapIntensity !== undefined) baseMat.envMapIntensity = 0.55;
              applyFortniteShader(baseMat, { edge: 0.18, grad: 0.08, rim: 0.10 });
              baseMat.needsUpdate = true;
            }

            const mobileMat = new THREE.MeshLambertMaterial({
              color: (baseMat && baseMat.color) ? baseMat.color.clone() : new THREE.Color(0xffffff),
              emissive: (baseMat && baseMat.emissive) ? baseMat.emissive.clone() : new THREE.Color(0x000000),
              emissiveIntensity: (baseMat && baseMat.emissiveIntensity !== undefined) ? baseMat.emissiveIntensity : 1.0,
              map: (baseMat && baseMat.map) ? baseMat.map : null
            });
            mobileMat.userData = { isSharedGLBAsset: true };

            const partNameLower = ((child.name || '') + ' ' + (baseMat && baseMat.name ? baseMat.name : '')).toLowerCase();
            const isMicroDetail = (
              partNameLower.includes('reloj_aguja') ||
              partNameLower.includes('reloj_cristal') ||
              partNameLower.includes('reloj_esfera') ||
              partNameLower.includes('reloj_centro') ||
              partNameLower.includes('reloj_engranaje') ||
              partNameLower.includes('reloj_luz')
            );

            parts.push({
              name: child.name || weaponType,
              geometry: child.geometry,
              baseMat: baseMat,
              mobileMat: mobileMat,
              localMatrix: localMatrix,
              isMicroDetail: isMicroDetail
            });
          });

          // Fusión estática por material al precargar: baja ~25 draw calls -> ~6 draw calls por arma sin cambiar píxeles ni offsets
          const mergedParts = [];
          const matBuckets = new Map();
          for (let pi = 0; pi < parts.length; pi++) {
            const part = parts[pi];
            const g = part.geometry;
            const hasNorm = !!(g && g.attributes && g.attributes.normal);
            const hasUv = !!(g && g.attributes && g.attributes.uv);
            let bucketList = matBuckets.get(part.baseMat);
            if (!bucketList) {
              bucketList = [];
              matBuckets.set(part.baseMat, bucketList);
            }
            let bucket = bucketList.find(b => b.hasNorm === hasNorm && b.hasUv === hasUv && b.isMicroDetail === part.isMicroDetail);
            if (!bucket) {
              bucket = { baseMat: part.baseMat, mobileMat: part.mobileMat, hasNorm, hasUv, isMicroDetail: part.isMicroDetail, items: [] };
              bucketList.push(bucket);
            }
            bucket.items.push(part);
          }
          const identityMat4 = new THREE.Matrix4();
          matBuckets.forEach((bucketList) => {
            for (const bucket of bucketList) {
              if (bucket.items.length === 1) {
                mergedParts.push(bucket.items[0]);
              } else {
                const geoms = [];
                for (const it of bucket.items) {
                  const gc = it.geometry.clone();
                  gc.applyMatrix4(it.localMatrix);
                  if (!gc.attributes.normal && bucket.hasNorm) gc.computeVertexNormals();
                  geoms.push(gc);
                }
                const combined = mergeBufferGeometriesCustom(geoms);
                for (const gc of geoms) {
                  if (gc !== combined && gc.dispose) gc.dispose();
                }
                if (combined) {
                  combined.userData = { isSharedGLBAsset: true };
                  mergedParts.push({
                    name: bucket.items[0].name,
                    geometry: combined,
                    baseMat: bucket.baseMat,
                    mobileMat: bucket.mobileMat,
                    localMatrix: identityMat4,
                    isMicroDetail: bucket.isMicroDetail
                  });
                } else {
                  for (const it of bucket.items) mergedParts.push(it);
                }
              }
            }
          });

          if (mergedParts.length > 0) {
            weaponGLBCache.set(weaponType, {
              cfg: cfg,
              uniformScale: uniformScale,
              parts: mergedParts
            });
            if (typeof weaponShopPreviewCache !== 'undefined') weaponShopPreviewCache.clear();
            if (typeof player !== 'undefined' && player && player.weapon && player.weapon.type === weaponType && typeof player.updateViewWeaponModel === 'function') {
              player.updateViewWeaponModel();
            }
            if (typeof gameState !== 'undefined' && gameState === 'shop' && typeof currentShopTab !== 'undefined' && typeof renderShop === 'function') {
              renderShop(currentShopTab);
            }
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

      if (window.CHRONO_GLB_BASE64 && window.CHRONO_GLB_BASE64[weaponType]) {
        decodeBase64Fast(window.CHRONO_GLB_BASE64[weaponType])
          .then((arrayBuffer) => {
            try {
              gltfLoader.parse(arrayBuffer, '', onGltfSuccess, onGltfError);
            } catch (err) {
              onGltfError(err);
            }
          })
          .catch(onGltfError);
      } else {
        gltfLoader.load(cfg.url, onGltfSuccess, undefined, onGltfError);
      }
    });

    weaponGLBLoadPromises.set(weaponType, p);
    return p;
  }

  let gpuShadersWarmedUp = false;
  let gpuWarmupScheduled = false;
  function scheduleBackgroundGPUWarmup() {
    if (gpuShadersWarmedUp || gpuWarmupScheduled) return;
    if (typeof gameState !== 'undefined' && gameState === 'playing') return;
    if (!weaponModelsReady || !chronoHandsAsset || !enemyGLBCache.has('soldadoNegro') || !enemyGLBCache.has('soldadoGris')) return;
    gpuWarmupScheduled = true;

    const runWarmup = () => {
      gpuWarmupScheduled = false;
      if (gpuShadersWarmedUp || (typeof gameState !== 'undefined' && gameState === 'playing')) return;
      gpuShadersWarmedUp = true;
      try {
        const warmGroup = new THREE.Group();
        warmGroup.position.set(0, PLAYER_HEIGHT, -3.5);
        const tempDisposables = [];

        // 1. Arena Lambert CON textura + SIN textura + sombras (compila shaders de todos los muros, rampas y bloques)
        const tinyGeo = new THREE.BoxGeometry(0.15, 0.15, 0.15);
        tempDisposables.push(tinyGeo);
        const arenaTex = getArenaArchitecturalTextures('crimson');
        const mapLamMat = new THREE.MeshLambertMaterial({ map: arenaTex.grey });
        const flatLamMat = new THREE.MeshLambertMaterial({ color: 0x334155 });
        const basicMat = new THREE.MeshBasicMaterial({ color: 0x00f0ff, transparent: true, opacity: 0.6, side: THREE.DoubleSide });
        const lineMat = new THREE.LineBasicMaterial({ color: 0xff2052 });
        tempDisposables.push(mapLamMat, flatLamMat, basicMat, lineMat);

        const m1 = new THREE.Mesh(tinyGeo, mapLamMat);
        m1.castShadow = !forceMobileMode;
        m1.receiveShadow = !forceMobileMode;
        const m2 = new THREE.Mesh(tinyGeo, flatLamMat);
        m2.castShadow = !forceMobileMode;
        m2.receiveShadow = !forceMobileMode;
        const m3 = new THREE.Mesh(tinyGeo, basicMat);
        const lineGeo = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, 0.1, 0)]);
        tempDisposables.push(lineGeo);
        const l1 = new THREE.Line(lineGeo, lineMat);
        warmGroup.add(m1, m2, m3, l1);

        // 2. Materiales PBR del Cofre (CyberChest3D: fortniteShaderPatch sin map + receiveShadow)
        const chestAssets = getSharedChestAssets();
        if (chestAssets) {
          const ch1 = new THREE.Mesh(tinyGeo, chestAssets.navyArmorMat);
          ch1.castShadow = !forceMobileMode;
          ch1.receiveShadow = !forceMobileMode;
          const ch2 = new THREE.Mesh(tinyGeo, chestAssets.chronoGoldMat);
          warmGroup.add(ch1, ch2);
        }

        // 3. Armas iniciales en modo vista 1ª persona (PBR) y mundo/enemigo (Lambert) + Manos Chrono 40 huesos
        const warmKeys = [];
        if (weaponGLBCache.has('pistol')) warmKeys.push('pistol');
        if (equippedStartWeapon && equippedStartWeapon !== 'default' && weaponGLBCache.has(equippedStartWeapon) && !warmKeys.includes(equippedStartWeapon)) {
          warmKeys.push(equippedStartWeapon);
        }
        for (const wk of warmKeys) {
          const wFull = new THREE.Group();
          instantiateCachedGLBWeapon(wk, wFull, getWeaponSkin(wk), true);
          warmGroup.add(wFull);
          const wWorld = new THREE.Group();
          instantiateCachedGLBWeapon(wk, wWorld, 'skin_default', false);
          warmGroup.add(wWorld);
        }
        if (warmKeys.length > 0) {
          const hWrap = new THREE.Group();
          addChronoHandsToWeapon(hWrap, warmKeys[0]);
          warmGroup.add(hWrap);
        }

        // 4. Ambos soldados riggeados 41 huesos (compila Lambert Skinning y sube ambas texturas a VRAM)
        for (const sKey of ['soldadoNegro', 'soldadoGris']) {
          const sEntry = enemyGLBCache.get(sKey);
          if (!sEntry || !sEntry.scene) continue;
          const sClone = cloneSkinnedGLTFScene(sEntry.scene);
          sClone.scale.setScalar(0.1);
          sClone.traverse((o) => {
            if (o.isSkinnedMesh) {
              const oldM = Array.isArray(o.material) ? o.material[0] : o.material;
              const lam = new THREE.MeshLambertMaterial({
                map: oldM && oldM.map ? oldM.map : null,
                emissive: new THREE.Color(0xffffff),
                emissiveMap: oldM && oldM.map ? oldM.map : null,
                emissiveIntensity: 0.08,
                skinning: true
              });
              o.material = lam;
              tempDisposables.push(lam);
            }
          });
          warmGroup.add(sClone);
        }

        // Pre-inicializar geometrías compartidas de enemigos
        getSharedEnemyGeos();

        scene.add(warmGroup);
        renderer.compile(scene, camera);
        if (renderer.shadowMap.enabled) renderer.shadowMap.needsUpdate = true;
        renderer.render(scene, camera);
        scene.remove(warmGroup);

        for (const d of tempDisposables) {
          if (d && d.dispose) d.dispose();
        }
      } catch (_) {}
    };

    // Ejecutar el pre-calentamiento GPU apenas cargan los esenciales en el menú
    setTimeout(runWarmup, 20);
  }

  let deferredWeaponBgQueue = [];
  let deferredWeaponBgStarted = false;
  function startDeferredWeaponPreload() {
    if (deferredWeaponBgStarted || deferredWeaponBgQueue.length === 0) return;
    deferredWeaponBgStarted = true;
    let delayMs = 2600;
    deferredWeaponBgQueue.forEach((wKey) => {
      setTimeout(() => {
        if (!weaponGLBCache.has(wKey)) loadSingleWeaponGLB(wKey);
      }, delayMs);
      delayMs += 900;
    });
  }

  function preloadWeaponGLBModels() {
    if (weaponModelsPreloadPromise) return weaponModelsPreloadPromise;

    const btnStartGame = document.getElementById('btn-start-game');
    const origStartHtml = btnStartGame ? btnStartGame.innerHTML : '';

    if (typeof THREE.GLTFLoader === 'undefined') {
      console.warn('GLTFLoader no disponible; usando modelos procedurales de respaldo.');
      weaponModelsReady = true;
      weaponModelsPreloadPromise = Promise.resolve();
      return weaponModelsPreloadPromise;
    }

    // Carga prioritaria: pistola + cuchillo + botiquín para arrancar Sala 1 al instante
    const essential = ['pistol', 'knife', 'medkit'];
    if (equippedStartWeapon && equippedStartWeapon !== 'default' && WEAPON_GLB_CONFIG[equippedStartWeapon] && !essential.includes(equippedStartWeapon)) {
      essential.unshift(equippedStartWeapon);
    }
    if (location.hostname === 'localhost' || location.hostname === '127.0.0.1') {
      const devW = new URLSearchParams(location.search).get('devWeapon');
      if (devW && WEAPON_GLB_CONFIG[devW] && !essential.includes(devW)) {
        essential.unshift(devW);
      }
    }

    // Orden escalonado para las armas restantes en segundo plano (el Cañón de Plasma 2K va al final)
    const bgOrder = ['smg', 'rifle', 'shotgun', 'sniper', 'plasma'].filter((k) => WEAPON_GLB_CONFIG[k] && !essential.includes(k));

    if (btnStartGame) {
      btnStartGame.disabled = true;
      btnStartGame.innerHTML = '<span class="btn-icon">⏳</span> PREPARANDO...';
    }

    const preloadTasks = essential.map(loadSingleWeaponGLB);
    preloadTasks.push(preloadAmmoPackGLB());
    // Si el arma inicial (o devWeapon) tiene equipada una skin 3D exclusiva (.glb), precargarla junto al arranque
    essential.forEach((wt) => {
      const eqSkin = getWeaponSkin(wt);
      const skinUrl = getCustomSkinModelUrl(wt, eqSkin);
      if (skinUrl) preloadTasks.push(loadCustomSkinGLB(wt, eqSkin, skinUrl));
    });

    weaponModelsPreloadPromise = Promise.allSettled(preloadTasks).then(() => {
      weaponModelsReady = true;
      if (btnStartGame) {
        btnStartGame.disabled = false;
        btnStartGame.innerHTML = origStartHtml;
      }
      if (typeof player !== 'undefined' && player && typeof player.updateViewWeaponModel === 'function') {
        player.updateViewWeaponModel();
      }
      scheduleBackgroundGPUWarmup();
      // Guardar las demás armas para cargarlas silenciosamente después de entrar a jugar (cero colisión con el clic en JUGAR)
      deferredWeaponBgQueue = bgOrder.slice();
      // Si alguna otra arma tiene equipada una skin 3D exclusiva (ej. escopeta recogida de cofre/enemigo), precargarla en segundo plano
      bgOrder.forEach((wt, idx) => {
        const eqSkin = getWeaponSkin(wt);
        const skinUrl = getCustomSkinModelUrl(wt, eqSkin);
        if (skinUrl) {
          setTimeout(() => loadCustomSkinGLB(wt, eqSkin, skinUrl), 1400 + idx * 500);
        }
      });
    });

    return weaponModelsPreloadPromise;
  }

  function applySkinTintToClonedMaterial(mat, skinId) {
    if (!mat) return mat;
    // Preservar esfera, cristal y manecillas del reloj cronal 3D para que nunca se quemen ni pierdan nitidez con las skins
    const mName = (mat.name || '').toLowerCase();
    if (
      mName.includes('reloj_esfera') ||
      mName.includes('reloj_cristal') ||
      mName.includes('reloj_aguja') ||
      mName.includes('reloj_bisel') ||
      mName.includes('reloj_anillo') ||
      mName.includes('chronowatch_dial') ||
      mName.includes('watch_dial') ||
      mName.includes('watch_glass')
    ) {
      return mat;
    }

    const skinModeMap = {
      skin_gold: 1,
      skin_vortex: 2,
      skin_matrix: 3,
      skin_inferno: 4
    };
    const mode = skinModeMap[skinId] || 0;

    // En PC usamos el shader PBR inteligente por zonas (cuerpo oscuro + filos metálicos + energía emisiva, CERO teñido plano feo)
    if (!forceMobileMode && mode > 0) {
      if (mat.color) mat.color.setHex(0xffffff);
      if (mat.emissive) {
        mat.emissive.setHex(0x000000);
        mat.emissiveIntensity = 1.0;
      }
      if (mode === 1) {
        if (mat.metalness !== undefined) mat.metalness = 0.72;
        if (mat.roughness !== undefined) mat.roughness = 0.24;
      } else {
        if (mat.metalness !== undefined) mat.metalness = 0.44;
        if (mat.roughness !== undefined) mat.roughness = 0.28;
      }
      applyFortniteShader(mat, { edge: 0.46, grad: 0.16, rim: 0.30, skinMode: mode });
      mat.needsUpdate = true;
      return mat;
    }

    // Respaldo liviano para modo móvil (tinte controlado sin lavar el detalle)
    if (skinId === 'skin_gold') {
      if (mat.color) mat.color.setHex(0xf6c945);
      if (mat.metalness !== undefined) mat.metalness = 0.75;
      if (mat.roughness !== undefined) mat.roughness = 0.26;
    } else if (skinId === 'skin_vortex') {
      if (mat.color) mat.color.setHex(0x8b5cf6);
    } else if (skinId === 'skin_matrix') {
      if (mat.color) mat.color.setHex(0x10b981);
    } else if (skinId === 'skin_inferno') {
      if (mat.color) mat.color.setHex(0xef4444);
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
    smg_bottom: { url: 'imagenes/armas_2d/subfusil_abajo.png?v=20261215_27', aspect: 860 / 83, scaleH: 0.08 },
    rifle: { url: 'imagenes/armas_2d/fusil_suelo.png?v=20261216_2', aspect: 860 / 298, scaleH: 0.305 },
    rifle_right: { url: 'imagenes/armas_2d/fusil_suelo_der.png?v=20261216_2', aspect: 860 / 299, scaleH: 0.305 },
    rifle_front: { url: 'imagenes/armas_2d/fusil_frente.png?v=20261216_2', aspect: 105 / 440, scaleH: 0.305 },
    rifle_top: { url: 'imagenes/armas_2d/fusil_arriba.png?v=20261216_2', aspect: 860 / 81, scaleH: 0.08 },
    rifle_bottom: { url: 'imagenes/armas_2d/fusil_abajo.png?v=20261216_2', aspect: 860 / 85, scaleH: 0.08 },
    sniper: { url: 'imagenes/armas_2d/franco_suelo.png?v=20261216_4', aspect: 860 / 238, scaleH: 0.295 },
    sniper_right: { url: 'imagenes/armas_2d/franco_suelo_der.png?v=20261216_4', aspect: 690 / 193, scaleH: 0.295 },
    sniper_front: { url: 'imagenes/armas_2d/franco_frente.png?v=20261216_4', aspect: 128 / 345, scaleH: 0.295 },
    sniper_top: { url: 'imagenes/armas_2d/franco_arriba.png?v=20261216_4', aspect: 860 / 97, scaleH: 0.09 },
    sniper_bottom: { url: 'imagenes/armas_2d/franco_abajo.png?v=20261216_4', aspect: 860 / 91, scaleH: 0.09 }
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
        if (typeof gameState !== 'undefined' && gameState === 'shop' && typeof renderShop === 'function') {
          renderShop('skins');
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

  // ========================================================
  // FUSIL DE ASALTO M4 2D RÍGIDO DE 6 CARAS (LATERALES + ARRIBA + ABAJO + FRENTE + GATILLO ÚNICO 3D)
  // ========================================================
  let _rigidRifle2DAssets = null;
  function getRigidRifle2DAssets() {
    if (_rigidRifle2DAssets) return _rigidRifle2DAssets;
    const entry = getWorld2DWeaponTexture('rifle');
    if (!entry) return null;
    const rightEntry = getWorld2DWeaponTexture('rifle_right') || entry;
    const frontEntry = getWorld2DWeaponTexture('rifle_front');
    const topEntry = getWorld2DWeaponTexture('rifle_top');
    const bottomEntry = getWorld2DWeaponTexture('rifle_bottom');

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

    const w = 0.88;
    const h = w / entry.spec.aspect; // 860x298 -> ~0.305 m
    const halfBody = 0.026;
    const bodyW = halfBody * 2.04;

    const faceGeo = new THREE.PlaneGeometry(w, h);

    // 4 franjas reales de la vista SUPERIOR (culata, cajón+guardamanos M-LOK, techo mira reflex, cañón+freno)
    const topStockGeo = makeUVBandPlane(w * 0.24, bodyW * 0.86, 0.00, 0.24, 0.14, 0.86);
    const topMainRailGeo = makeUVBandPlane(w * 0.54, bodyW * 1.14, 0.24, 0.78, 0.02, 0.98);
    const topReflexGeo = makeUVBandPlane(w * 0.11, bodyW * 0.78, 0.38, 0.49, 0.18, 0.82);
    const topBarrelGeo = makeUVBandPlane(w * 0.22, bodyW * 0.68, 0.78, 1.00, 0.24, 0.76);

    // 3 franjas reales de la vista INFERIOR (culata, guardamanos+riel inferior, cañón+bloque de gas+freno)
    const botStockGeo = makeUVBandPlane(w * 0.20, bodyW * 0.82, 0.03, 0.23, 0.22, 0.78);
    const botHandguardGeo = makeUVBandPlane(w * 0.27, bodyW * 0.96, 0.51, 0.78, 0.14, 0.86);
    const botBarrelGeo = makeUVBandPlane(w * 0.22, bodyW * 0.68, 0.78, 1.00, 0.24, 0.76);

    // 4 bandas reales de la vista FRONTAL (freno de boca, guardamanos+gas block, marco reflex abierto, cargador curvo)
    const frontFullW = h * (105 / 440);
    const brakeFrontGeo = makeUVBandPlane(frontFullW * 0.60, h * 0.14, 0.20, 0.80, 0.44, 0.58);
    const handguardFrontGeo = makeUVBandPlane(frontFullW * 0.96, h * 0.32, 0.02, 0.98, 0.38, 0.72);
    const reflexFrontGeo = makeUVBandPlane(frontFullW * 0.86, h * 0.24, 0.08, 0.92, 0.74, 1.00);
    const magFrontGeo = makeUVBandPlane(frontFullW * 0.56, h * 0.42, 0.22, 0.78, 0.00, 0.40);

    // Núcleos sólidos internos estrictamente contenidos dentro de la silueta
    const stockCoreGeo = new THREE.BoxGeometry(w * 0.21, h * 0.16, halfBody * 1.62);
    const buttPadGeo = new THREE.BoxGeometry(w * 0.045, h * 0.36, halfBody * 1.68);
    const receiverCoreGeo = new THREE.BoxGeometry(w * 0.26, h * 0.27, halfBody * 1.88);
    const handguardCoreGeo = new THREE.BoxGeometry(w * 0.265, h * 0.18, halfBody * 1.72);
    const barrelCoreGeo = new THREE.BoxGeometry(w * 0.21, h * 0.055, halfBody * 0.95);
    const gripCoreGeo = new THREE.BoxGeometry(w * 0.068, h * 0.31, halfBody * 1.48);
    const magCoreGeo = new THREE.BoxGeometry(w * 0.088, h * 0.38, halfBody * 1.38);

    // Único gatillo 3D curvo centrado en z = 0 dentro del guardamonte vacío (0 doble gatillo)
    const triggerUpperGeo = new THREE.BoxGeometry(w * 0.011, h * 0.062, halfBody * 0.40);
    const triggerLowerGeo = new THREE.BoxGeometry(w * 0.009, h * 0.060, halfBody * 0.38);
    const guardBottomGeo = new THREE.BoxGeometry(w * 0.082, h * 0.020, halfBody * 1.56);

    // Bisel 3D del reloj cronal únicamente en el flanco izquierdo + tiras cian del guardamanos
    const watchBezelGeo = new THREE.TorusGeometry(h * 0.095, h * 0.014, 8, 22);
    const watchCrownGeo = new THREE.CylinderGeometry(h * 0.014, h * 0.014, h * 0.022, 8);
    const railStripGeo = new THREE.BoxGeometry(w * 0.095, h * 0.016, 0.004);

    const makeFaceMat = (texEntry) => new THREE.MeshStandardMaterial({
      map: texEntry.tex,
      color: 0xc2cbd6,
      roughness: 0.52,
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

    const coreMat = new THREE.MeshStandardMaterial({ color: 0x222832, roughness: 0.54, metalness: 0.44 });
    const gripCoreMat = new THREE.MeshStandardMaterial({ color: 0x171b22, roughness: 0.78, metalness: 0.16 });
    const darkDetailMat = new THREE.MeshStandardMaterial({ color: 0x11141b, roughness: 0.64, metalness: 0.34 });
    const watchBezelMat = new THREE.MeshStandardMaterial({ color: 0xb08448, roughness: 0.36, metalness: 0.74 });
    const cyanRailMat = new THREE.MeshBasicMaterial({ color: 0x38e8ff });

    const allAssets = [
      faceGeo, topStockGeo, topMainRailGeo, topReflexGeo, topBarrelGeo,
      botStockGeo, botHandguardGeo, botBarrelGeo,
      brakeFrontGeo, handguardFrontGeo, reflexFrontGeo, magFrontGeo,
      stockCoreGeo, buttPadGeo, receiverCoreGeo, handguardCoreGeo, barrelCoreGeo, gripCoreGeo, magCoreGeo,
      triggerUpperGeo, triggerLowerGeo, guardBottomGeo,
      watchBezelGeo, watchCrownGeo, railStripGeo,
      leftFaceMat, rightFaceMat, coreMat, gripCoreMat, darkDetailMat, watchBezelMat, cyanRailMat
    ];
    if (frontMat) allAssets.push(frontMat);
    if (topMat) allAssets.push(topMat);
    if (bottomMat) allAssets.push(bottomMat);
    allAssets.forEach((a) => { a.userData = { isSharedGLBAsset: true }; });

    _rigidRifle2DAssets = {
      faceGeo, topStockGeo, topMainRailGeo, topReflexGeo, topBarrelGeo,
      botStockGeo, botHandguardGeo, botBarrelGeo,
      brakeFrontGeo, handguardFrontGeo, reflexFrontGeo, magFrontGeo,
      stockCoreGeo, buttPadGeo, receiverCoreGeo, handguardCoreGeo, barrelCoreGeo, gripCoreGeo, magCoreGeo,
      triggerUpperGeo, triggerLowerGeo, guardBottomGeo,
      watchBezelGeo, watchCrownGeo, railStripGeo,
      leftFaceMat, rightFaceMat, frontMat, topMat, bottomMat,
      coreMat, gripCoreMat, darkDetailMat, watchBezelMat, cyanRailMat,
      w, h, halfBody
    };
    return _rigidRifle2DAssets;
  }

  function buildRifle2DWorldMesh(targetGroup) {
    const assets = getRigidRifle2DAssets();
    if (!assets) return false;

    const holder = new THREE.Group();
    holder.name = 'rifle_2d_rigid_holder';
    // Alinear el cañón (+X en sprite) con +Z (dirección natural de disparo)
    holder.rotation.y = -Math.PI / 2;
    // Centrar la empuñadura (fx ≈ 0.285 -> x ≈ -0.19) en la mano del soldado
    holder.position.set(0, -0.02, 0.19);

    const tag = (mesh) => { mesh.userData = { isGLBMesh: true }; return mesh; };

    // 1. Flancos laterales: izquierdo CON reloj cronal, derecho LIMPIO con ventana de bronce
    const leftFace = tag(new THREE.Mesh(assets.faceGeo, assets.leftFaceMat));
    leftFace.position.z = assets.halfBody;
    const rightFace = tag(new THREE.Mesh(assets.faceGeo, assets.rightFaceMat));
    rightFace.position.z = -assets.halfBody;
    holder.add(leftFace, rightFace);

    // 2. Cara SUPERIOR real escalonada en 4 tramos (culata, riel Picatinny completo, techo reflex, cañón)
    if (assets.topMat) {
      const topStock = tag(new THREE.Mesh(assets.topStockGeo, assets.topMat));
      topStock.rotation.x = -Math.PI / 2;
      topStock.position.set(-assets.w * 0.38, assets.h * 0.255, 0);

      const topMainRail = tag(new THREE.Mesh(assets.topMainRailGeo, assets.topMat));
      topMainRail.rotation.x = -Math.PI / 2;
      topMainRail.position.set(assets.w * 0.01, assets.h * 0.322, 0);

      const topReflex = tag(new THREE.Mesh(assets.topReflexGeo, assets.topMat));
      topReflex.rotation.x = -Math.PI / 2;
      topReflex.position.set(-assets.w * 0.062, assets.h * 0.486, 0);

      const topBarrel = tag(new THREE.Mesh(assets.topBarrelGeo, assets.topMat));
      topBarrel.rotation.x = -Math.PI / 2;
      topBarrel.position.set(assets.w * 0.39, assets.h * 0.208, 0);

      holder.add(topStock, topMainRail, topReflex, topBarrel);
    }

    // 3. Cara INFERIOR real escalonada (culata, guardamanos + riel inferior, cañón + freno)
    if (assets.bottomMat) {
      const botStock = tag(new THREE.Mesh(assets.botStockGeo, assets.bottomMat));
      botStock.rotation.x = Math.PI / 2;
      botStock.position.set(-assets.w * 0.37, assets.h * 0.072, 0);

      const botHandguard = tag(new THREE.Mesh(assets.botHandguardGeo, assets.bottomMat));
      botHandguard.rotation.x = Math.PI / 2;
      botHandguard.position.set(assets.w * 0.145, assets.h * 0.088, 0);

      const botBarrel = tag(new THREE.Mesh(assets.botBarrelGeo, assets.bottomMat));
      botBarrel.rotation.x = Math.PI / 2;
      botBarrel.position.set(assets.w * 0.39, assets.h * 0.142, 0);

      holder.add(botStock, botHandguard, botBarrel);
    }

    // 4. Caras FRONTALES reales por profundidad (freno de boca, guardamanos, marco reflex abierto, cargador)
    if (assets.frontMat) {
      const brakeFront = tag(new THREE.Mesh(assets.brakeFrontGeo, assets.frontMat));
      brakeFront.rotation.y = Math.PI / 2;
      brakeFront.position.set(assets.w * 0.494, assets.h * 0.174, 0);

      const handguardFront = tag(new THREE.Mesh(assets.handguardFrontGeo, assets.frontMat));
      handguardFront.rotation.y = Math.PI / 2;
      handguardFront.position.set(assets.w * 0.285, assets.h * 0.190, 0);

      const reflexFront = tag(new THREE.Mesh(assets.reflexFrontGeo, assets.frontMat));
      reflexFront.rotation.y = Math.PI / 2;
      reflexFront.position.set(-assets.w * 0.016, assets.h * 0.402, 0);

      const magFront = tag(new THREE.Mesh(assets.magFrontGeo, assets.frontMat));
      magFront.rotation.y = Math.PI / 2;
      magFront.rotation.z = 0.16;
      magFront.position.set(assets.w * 0.008, -assets.h * 0.275, 0);

      holder.add(brakeFront, handguardFront, reflexFront, magFront);
    }

    // 5. Núcleos sólidos internos estrictamente contenidos detrás de las caras texturizadas
    const stockCore = tag(new THREE.Mesh(assets.stockCoreGeo, assets.gripCoreMat));
    stockCore.position.set(-assets.w * 0.365, assets.h * 0.165, 0);

    const buttPad = tag(new THREE.Mesh(assets.buttPadGeo, assets.gripCoreMat));
    buttPad.position.set(-assets.w * 0.470, assets.h * 0.02, 0);

    const receiverCore = tag(new THREE.Mesh(assets.receiverCoreGeo, assets.coreMat));
    receiverCore.position.set(-assets.w * 0.12, assets.h * 0.165, 0);

    const handguardCore = tag(new THREE.Mesh(assets.handguardCoreGeo, assets.coreMat));
    handguardCore.position.set(assets.w * 0.145, assets.h * 0.195, 0);

    const barrelCore = tag(new THREE.Mesh(assets.barrelCoreGeo, assets.darkDetailMat));
    barrelCore.position.set(assets.w * 0.385, assets.h * 0.174, 0);

    const gripCore = tag(new THREE.Mesh(assets.gripCoreGeo, assets.gripCoreMat));
    gripCore.position.set(-assets.w * 0.215, -assets.h * 0.165, 0);
    gripCore.rotation.z = -0.34;

    const magCore = tag(new THREE.Mesh(assets.magCoreGeo, assets.gripCoreMat));
    magCore.position.set(-assets.w * 0.036, -assets.h * 0.275, 0);
    magCore.rotation.z = 0.16;

    // 6. Único gatillo 3D curvo centrado en z = 0 + base inferior del guardamonte (CERO doble gatillo)
    const triggerUpper = tag(new THREE.Mesh(assets.triggerUpperGeo, assets.darkDetailMat));
    triggerUpper.position.set(-assets.w * 0.146, -assets.h * 0.036, 0);
    triggerUpper.rotation.z = 0.16;

    const triggerLower = tag(new THREE.Mesh(assets.triggerLowerGeo, assets.darkDetailMat));
    triggerLower.position.set(-assets.w * 0.135, -assets.h * 0.088, 0);
    triggerLower.rotation.z = 0.65;

    const guardBottom = tag(new THREE.Mesh(assets.guardBottomGeo, assets.coreMat));
    guardBottom.position.set(-assets.w * 0.130, -assets.h * 0.148, 0);

    // 7. Bisel 3D del reloj cronal únicamente en el flanco izquierdo + tiras emisivas cian del guardamanos
    const watchBezel = tag(new THREE.Mesh(assets.watchBezelGeo, assets.watchBezelMat));
    watchBezel.position.set(-assets.w * 0.158, assets.h * 0.155, assets.halfBody + 0.002);

    const watchCrown = tag(new THREE.Mesh(assets.watchCrownGeo, assets.watchBezelMat));
    watchCrown.rotation.z = Math.PI / 2;
    watchCrown.position.set(-assets.w * 0.125, assets.h * 0.155, assets.halfBody + 0.003);

    const railStripL = tag(new THREE.Mesh(assets.railStripGeo, assets.cyanRailMat));
    railStripL.position.set(assets.w * 0.220, assets.h * 0.175, assets.halfBody + 0.0025);

    const railStripR = tag(new THREE.Mesh(assets.railStripGeo, assets.cyanRailMat));
    railStripR.position.set(assets.w * 0.220, assets.h * 0.175, -(assets.halfBody + 0.0025));

    holder.add(
      stockCore, buttPad, receiverCore, handguardCore, barrelCore, gripCore, magCore,
      triggerUpper, triggerLower, guardBottom,
      watchBezel, watchCrown, railStripL, railStripR
    );
    targetGroup.userData.muzzleForwardSign = 1;
    targetGroup.add(holder);
    return true;
  }

  // ========================================================
  // RIFLE FRANCOTIRADOR PESADO 2D RÍGIDO DE 6 CARAS (LATERALES + ARRIBA + ABAJO + FRENTE + GATILLO ÚNICO 3D)
  // ========================================================
  let _rigidSniper2DAssets = null;
  function getRigidSniper2DAssets() {
    if (_rigidSniper2DAssets) return _rigidSniper2DAssets;
    const entry = getWorld2DWeaponTexture('sniper');
    if (!entry) return null;
    const rightEntry = getWorld2DWeaponTexture('sniper_right') || entry;
    const frontEntry = getWorld2DWeaponTexture('sniper_front');
    const topEntry = getWorld2DWeaponTexture('sniper_top');
    const bottomEntry = getWorld2DWeaponTexture('sniper_bottom');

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

    const w = 1.06;
    const h = w / entry.spec.aspect; // 860x238 -> ~0.293 m
    const halfBody = 0.025;
    const bodyW = halfBody * 2.04;

    const faceGeo = new THREE.PlaneGeometry(w, h);

    // 4 franjas reales de la vista SUPERIOR (culata, mira telescópica, riel guardamanos M-LOK, cañón + freno)
    const topStockGeo = makeUVBandPlane(w * 0.24, bodyW * 0.88, 0.00, 0.24, 0.20, 0.80);
    const topScopeGeo = makeUVBandPlane(w * 0.34, bodyW * 1.18, 0.24, 0.58, 0.14, 0.86);
    const topHandguardGeo = makeUVBandPlane(w * 0.21, bodyW * 1.02, 0.55, 0.76, 0.16, 0.84);
    const topBarrelGeo = makeUVBandPlane(w * 0.24, bodyW * 0.78, 0.76, 1.00, 0.24, 0.76);

    // 3 franjas reales de la vista INFERIOR (culata, guardamanos + riel inferior, cañón + freno)
    const botStockGeo = makeUVBandPlane(w * 0.21, bodyW * 0.84, 0.02, 0.23, 0.24, 0.76);
    const botHandguardGeo = makeUVBandPlane(w * 0.27, bodyW * 1.00, 0.49, 0.76, 0.18, 0.82);
    const botBarrelGeo = makeUVBandPlane(w * 0.24, bodyW * 0.76, 0.76, 1.00, 0.24, 0.76);

    // 4 bandas reales de la vista FRONTAL (lente mira telescópica, boca + freno, bípode plegado, frente cargador bronce)
    const frontFullW = h * (128 / 345);
    const scopeFrontGeo = makeUVBandPlane(frontFullW * 0.90, h * 0.28, 0.08, 0.96, 0.72, 1.00);
    const muzzleFrontGeo = makeUVBandPlane(frontFullW * 0.68, h * 0.21, 0.22, 0.86, 0.43, 0.66);
    const bipodFrontGeo = makeUVBandPlane(frontFullW * 0.90, h * 0.19, 0.10, 0.98, 0.24, 0.43);
    const magFrontGeo = makeUVBandPlane(frontFullW * 0.56, h * 0.27, 0.28, 0.84, 0.00, 0.26);

    // Núcleos sólidos internos estrictamente contenidos dentro de la silueta (sin tapar la culata calada)
    const stockSpineGeo = new THREE.BoxGeometry(w * 0.19, h * 0.14, halfBody * 1.56);
    const buttPadGeo = new THREE.BoxGeometry(w * 0.036, h * 0.40, halfBody * 1.66);
    const receiverCoreGeo = new THREE.BoxGeometry(w * 0.25, h * 0.24, halfBody * 1.88);
    const scopeTubeGeo = new THREE.CylinderGeometry(h * 0.068, h * 0.072, w * 0.31, 10);
    const handguardCoreGeo = new THREE.BoxGeometry(w * 0.245, h * 0.16, halfBody * 1.70);
    const barrelCoreGeo = new THREE.BoxGeometry(w * 0.23, h * 0.056, halfBody * 0.96);
    const gripCoreGeo = new THREE.BoxGeometry(w * 0.056, h * 0.31, halfBody * 1.44);
    const magCoreGeo = new THREE.BoxGeometry(w * 0.078, h * 0.28, halfBody * 1.42);

    // Único gatillo 3D curvo centrado en z = 0 dentro del guardamonte vacío (0 doble gatillo)
    const triggerUpperGeo = new THREE.BoxGeometry(w * 0.009, h * 0.056, halfBody * 0.40);
    const triggerLowerGeo = new THREE.BoxGeometry(w * 0.008, h * 0.054, halfBody * 0.38);
    const guardBottomGeo = new THREE.BoxGeometry(w * 0.065, h * 0.020, halfBody * 1.54);

    // Bisel 3D del reloj cronal únicamente en el flanco izquierdo + acento violeta-cian
    const watchBezelGeo = new THREE.TorusGeometry(h * 0.105, h * 0.015, 8, 22);
    const watchCrownGeo = new THREE.CylinderGeometry(h * 0.014, h * 0.014, h * 0.024, 8);
    const railAccentGeo = new THREE.BoxGeometry(w * 0.045, h * 0.016, 0.004);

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

    const coreMat = new THREE.MeshStandardMaterial({ color: 0x222631, roughness: 0.56, metalness: 0.40 });
    const gripCoreMat = new THREE.MeshStandardMaterial({ color: 0x171a22, roughness: 0.78, metalness: 0.16 });
    const darkDetailMat = new THREE.MeshStandardMaterial({ color: 0x11141c, roughness: 0.62, metalness: 0.36 });
    const watchBezelMat = new THREE.MeshStandardMaterial({ color: 0xb6864e, roughness: 0.38, metalness: 0.72 });
    const violetAccentMat = new THREE.MeshBasicMaterial({ color: 0xa855f7 });

    const allAssets = [
      faceGeo, topStockGeo, topScopeGeo, topHandguardGeo, topBarrelGeo,
      botStockGeo, botHandguardGeo, botBarrelGeo,
      scopeFrontGeo, muzzleFrontGeo, bipodFrontGeo, magFrontGeo,
      stockSpineGeo, buttPadGeo, receiverCoreGeo, scopeTubeGeo, handguardCoreGeo, barrelCoreGeo, gripCoreGeo, magCoreGeo,
      triggerUpperGeo, triggerLowerGeo, guardBottomGeo,
      watchBezelGeo, watchCrownGeo, railAccentGeo,
      leftFaceMat, rightFaceMat, coreMat, gripCoreMat, darkDetailMat, watchBezelMat, violetAccentMat
    ];
    if (frontMat) allAssets.push(frontMat);
    if (topMat) allAssets.push(topMat);
    if (bottomMat) allAssets.push(bottomMat);
    allAssets.forEach((a) => { a.userData = { isSharedGLBAsset: true }; });

    _rigidSniper2DAssets = {
      faceGeo, topStockGeo, topScopeGeo, topHandguardGeo, topBarrelGeo,
      botStockGeo, botHandguardGeo, botBarrelGeo,
      scopeFrontGeo, muzzleFrontGeo, bipodFrontGeo, magFrontGeo,
      stockSpineGeo, buttPadGeo, receiverCoreGeo, scopeTubeGeo, handguardCoreGeo, barrelCoreGeo, gripCoreGeo, magCoreGeo,
      triggerUpperGeo, triggerLowerGeo, guardBottomGeo,
      watchBezelGeo, watchCrownGeo, railAccentGeo,
      leftFaceMat, rightFaceMat, frontMat, topMat, bottomMat,
      coreMat, gripCoreMat, darkDetailMat, watchBezelMat, violetAccentMat,
      w, h, halfBody
    };
    return _rigidSniper2DAssets;
  }

  function buildSniper2DWorldMesh(targetGroup) {
    const assets = getRigidSniper2DAssets();
    if (!assets) return false;

    const holder = new THREE.Group();
    holder.name = 'sniper_2d_rigid_holder';
    // Alinear el cañón (+X en sprite) con +Z (dirección natural de disparo)
    holder.rotation.y = -Math.PI / 2;
    // Centrar la empuñadura (fx ≈ 0.26 -> x ≈ -0.25) en la mano del soldado
    holder.position.set(0, -0.02, 0.25);

    const tag = (mesh) => { mesh.userData = { isGLBMesh: true }; return mesh; };

    // 1. Flancos laterales: izquierdo CON reloj cronal de bronce, derecho LIMPIO (sin reloj duplicado)
    const leftFace = tag(new THREE.Mesh(assets.faceGeo, assets.leftFaceMat));
    leftFace.position.z = assets.halfBody;
    const rightFace = tag(new THREE.Mesh(assets.faceGeo, assets.rightFaceMat));
    rightFace.position.z = -assets.halfBody;
    holder.add(leftFace, rightFace);

    // 2. Cara SUPERIOR real escalonada en 4 tramos (culata, mira telescópica, guardamanos, cañón)
    if (assets.topMat) {
      const topStock = tag(new THREE.Mesh(assets.topStockGeo, assets.topMat));
      topStock.rotation.x = -Math.PI / 2;
      topStock.position.set(-assets.w * 0.38, assets.h * 0.165, 0);

      const topScope = tag(new THREE.Mesh(assets.topScopeGeo, assets.topMat));
      topScope.rotation.x = -Math.PI / 2;
      topScope.position.set(-assets.w * 0.09, assets.h * 0.445, 0);

      const topHandguard = tag(new THREE.Mesh(assets.topHandguardGeo, assets.topMat));
      topHandguard.rotation.x = -Math.PI / 2;
      topHandguard.position.set(assets.w * 0.155, assets.h * 0.185, 0);

      const topBarrel = tag(new THREE.Mesh(assets.topBarrelGeo, assets.topMat));
      topBarrel.rotation.x = -Math.PI / 2;
      topBarrel.position.set(assets.w * 0.38, assets.h * 0.115, 0);

      holder.add(topStock, topScope, topHandguard, topBarrel);
    }

    // 3. Cara INFERIOR real escalonada (culata, guardamanos + riel inferior, cañón + freno)
    if (assets.bottomMat) {
      const botStock = tag(new THREE.Mesh(assets.botStockGeo, assets.bottomMat));
      botStock.rotation.x = Math.PI / 2;
      botStock.position.set(-assets.w * 0.375, -assets.h * 0.015, 0);

      const botHandguard = tag(new THREE.Mesh(assets.botHandguardGeo, assets.bottomMat));
      botHandguard.rotation.x = Math.PI / 2;
      botHandguard.position.set(assets.w * 0.125, -assets.h * 0.045, 0);

      const botBarrel = tag(new THREE.Mesh(assets.botBarrelGeo, assets.bottomMat));
      botBarrel.rotation.x = Math.PI / 2;
      botBarrel.position.set(assets.w * 0.38, assets.h * 0.015, 0);

      holder.add(botStock, botHandguard, botBarrel);
    }

    // 4. Caras FRONTALES reales por profundidad (lente telescópico, freno de boca, bípode plegado, cargador bronce)
    if (assets.frontMat) {
      const scopeFront = tag(new THREE.Mesh(assets.scopeFrontGeo, assets.frontMat));
      scopeFront.rotation.y = Math.PI / 2;
      scopeFront.position.set(assets.w * 0.075, assets.h * 0.355, 0);

      const muzzleFront = tag(new THREE.Mesh(assets.muzzleFrontGeo, assets.frontMat));
      muzzleFront.rotation.y = Math.PI / 2;
      muzzleFront.position.set(assets.w * 0.496, assets.h * 0.065, 0);

      const bipodFront = tag(new THREE.Mesh(assets.bipodFrontGeo, assets.frontMat));
      bipodFront.rotation.y = Math.PI / 2;
      bipodFront.position.set(assets.w * 0.345, -assets.h * 0.130, 0);

      const magFront = tag(new THREE.Mesh(assets.magFrontGeo, assets.frontMat));
      magFront.rotation.y = Math.PI / 2;
      magFront.rotation.z = 0.06;
      magFront.position.set(-assets.w * 0.036, -assets.h * 0.295, 0);

      holder.add(scopeFront, muzzleFront, bipodFront, magFront);
    }

    // 5. Núcleos sólidos internos estrictamente contenidos dentro de la silueta
    const stockSpine = tag(new THREE.Mesh(assets.stockSpineGeo, assets.gripCoreMat));
    stockSpine.position.set(-assets.w * 0.365, assets.h * 0.065, 0);

    const buttPad = tag(new THREE.Mesh(assets.buttPadGeo, assets.gripCoreMat));
    buttPad.position.set(-assets.w * 0.482, -assets.h * 0.08, 0);

    const receiverCore = tag(new THREE.Mesh(assets.receiverCoreGeo, assets.coreMat));
    receiverCore.position.set(-assets.w * 0.13, assets.h * 0.025, 0);

    const scopeTube = tag(new THREE.Mesh(assets.scopeTubeGeo, assets.darkDetailMat));
    scopeTube.rotation.z = Math.PI / 2;
    scopeTube.position.set(-assets.w * 0.09, assets.h * 0.355, 0);

    const handguardCore = tag(new THREE.Mesh(assets.handguardCoreGeo, assets.coreMat));
    handguardCore.position.set(assets.w * 0.128, assets.h * 0.065, 0);

    const barrelCore = tag(new THREE.Mesh(assets.barrelCoreGeo, assets.darkDetailMat));
    barrelCore.position.set(assets.w * 0.375, assets.h * 0.065, 0);

    const gripCore = tag(new THREE.Mesh(assets.gripCoreGeo, assets.gripCoreMat));
    gripCore.position.set(-assets.w * 0.240, -assets.h * 0.295, 0);
    gripCore.rotation.z = -0.32;

    const magCore = tag(new THREE.Mesh(assets.magCoreGeo, assets.gripCoreMat));
    magCore.position.set(-assets.w * 0.080, -assets.h * 0.290, 0);
    magCore.rotation.z = 0.06;

    // 6. Único gatillo 3D curvo centrado en z = 0 + puente inferior del guardamonte (CERO doble gatillo)
    const triggerUpper = tag(new THREE.Mesh(assets.triggerUpperGeo, assets.darkDetailMat));
    triggerUpper.position.set(-assets.w * 0.172, -assets.h * 0.148, 0);
    triggerUpper.rotation.z = 0.16;

    const triggerLower = tag(new THREE.Mesh(assets.triggerLowerGeo, assets.darkDetailMat));
    triggerLower.position.set(-assets.w * 0.162, -assets.h * 0.194, 0);
    triggerLower.rotation.z = 0.65;

    const guardBottom = tag(new THREE.Mesh(assets.guardBottomGeo, assets.coreMat));
    guardBottom.position.set(-assets.w * 0.162, -assets.h * 0.244, 0);

    // 7. Bisel 3D del reloj cronal únicamente en el flanco izquierdo + acento violeta
    const watchBezel = tag(new THREE.Mesh(assets.watchBezelGeo, assets.watchBezelMat));
    watchBezel.position.set(-assets.w * 0.160, assets.h * 0.032, assets.halfBody + 0.002);

    const watchCrown = tag(new THREE.Mesh(assets.watchCrownGeo, assets.watchBezelMat));
    watchCrown.position.set(-assets.w * 0.160, assets.h * 0.152, assets.halfBody + 0.003);

    const railAccentL = tag(new THREE.Mesh(assets.railAccentGeo, assets.violetAccentMat));
    railAccentL.position.set(assets.w * 0.020, assets.h * 0.068, assets.halfBody + 0.0025);

    const railAccentR = tag(new THREE.Mesh(assets.railAccentGeo, assets.violetAccentMat));
    railAccentR.position.set(assets.w * 0.020, assets.h * 0.068, -(assets.halfBody + 0.0025));

    holder.add(
      stockSpine, buttPad, receiverCore, scopeTube, handguardCore, barrelCore, gripCore, magCore,
      triggerUpper, triggerLower, guardBottom,
      watchBezel, watchCrown, railAccentL, railAccentR
    );
    targetGroup.userData.muzzleForwardSign = 1;
    targetGroup.add(holder);
    return true;
  }

  function instantiateCachedGLBWeapon(weaponType, targetGroup, skinId, isDetailed = true) {
    // 1. Verificar si la skin tiene su propio modelo 3D exclusivo (.glb legendario)
    let entry = null;
    let usingDedicatedModel = false;
    const customUrl = getCustomSkinModelUrl(weaponType, skinId);
    if (customUrl) {
      const cKey = `${weaponType}__${skinId}`;
      if (customSkinGLBCache.has(cKey)) {
        entry = customSkinGLBCache.get(cKey);
        usingDedicatedModel = true;
      } else {
        loadCustomSkinGLB(weaponType, skinId, customUrl);
      }
    }
    if (!entry) {
      entry = weaponGLBCache.get(weaponType);
      if (!entry) {
        loadSingleWeaponGLB(weaponType);
        return false;
      }
    }

    const cfg = entry.cfg;
    const holder = new THREE.Group();
    holder.name = `${weaponType}_glb_holder`;
    holder.rotation.set(cfg.rotX || 0, cfg.rotY || 0, cfg.rotZ || 0);
    // Escala UNIFORME (mismo factor en X, Y y Z) para no deformar el modelo
    holder.scale.set(entry.uniformScale, entry.uniformScale, entry.uniformScale);
    holder.position.set(cfg.offsetX || 0, cfg.offsetY || 0, cfg.offsetZ || 0);

    const isCustomSkin = (!usingDedicatedModel && skinId && skinId !== 'skin_default');

    for (let i = 0; i < entry.parts.length; i++) {
      const part = entry.parts[i];
      // En enemigos y armas en el suelo omitimos micro-piezas del reloj invisibles a distancia (ahorra ~100+ draw calls)
      if (!isDetailed && part.isMicroDetail) continue;
      const sharedMat = (forceMobileMode || !isDetailed) ? part.mobileMat : part.baseMat;
      let matToUse = sharedMat;

      // Reutilizar material con tinte de skin desde caché para evitar clonar en cada instancia
      if (isCustomSkin && sharedMat) {
        const skinKey = `${weaponType}_${i}_${skinId}_${(forceMobileMode || !isDetailed) ? 1 : 0}`;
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
      if (part.localMatrix) mesh.applyMatrix4(part.localMatrix);
      mesh.castShadow = false;
      mesh.receiveShadow = false;
      mesh.userData.isGLBMesh = true;
      holder.add(mesh);
      if (usingDedicatedModel) registerSkinFXMesh(mesh, part, skinId);
    }

    if (usingDedicatedModel && isDetailed && !forceMobileMode && entry.fxAnchors && entry.fxAnchors.length) {
      for (const anc of entry.fxAnchors) createSkinFXEmitter(holder, anc, skinId);
    }

    targetGroup.add(holder);
    return true;
  }

  // ========================================================
  // Claude: EFECTOS VIVOS DE SKINS 3D (relojes que giran, fuego, rayos, datos, brillos)
  // Solo afecta a skins con modelo .glb propio (modelUrls). Se actualiza en el loop con updateSkinFX(dt).
  // ========================================================
  const skinFXClockHands = new Set();
  const skinFXEmitters = new Set();
  const skinFXMaterials = new Map();
  const _skinFXQ = new THREE.Quaternion();
  const _skinFXAxisY = new THREE.Vector3(0, 1, 0);
  let skinFXClockSeconds = (() => { const d = new Date(); return d.getHours() * 3600 + d.getMinutes() * 60 + d.getSeconds(); })();
  let skinFXTime = 0;
  const skinFXTextures = {};

  function skinFXModeFor(skinId) {
    return skinId === 'skin_inferno' ? 'fuego' : skinId === 'skin_vortex' ? 'rayo' : skinId === 'skin_matrix' ? 'datos' : skinId === 'skin_gold' ? 'brillo' : null;
  }

  function getSkinFXTexture(kind) {
    if (skinFXTextures[kind]) return skinFXTextures[kind];
    const c = document.createElement('canvas'); c.width = c.height = 64;
    const g = c.getContext('2d');
    if (kind === 'brillo') {
      const grd = g.createRadialGradient(32, 32, 0, 32, 32, 32);
      grd.addColorStop(0, 'rgba(255,255,255,1)'); grd.addColorStop(0.25, 'rgba(255,240,200,0.6)'); grd.addColorStop(1, 'rgba(255,220,120,0)');
      g.fillStyle = grd; g.fillRect(0, 0, 64, 64);
      g.fillStyle = 'rgba(255,255,255,0.95)';
      g.beginPath(); g.moveTo(32, 0); g.lineTo(35, 29); g.lineTo(64, 32); g.lineTo(35, 35); g.lineTo(32, 64); g.lineTo(29, 35); g.lineTo(0, 32); g.lineTo(29, 29); g.closePath(); g.fill();
    } else if (kind === 'datos') {
      g.fillStyle = 'rgba(255,255,255,1)'; g.fillRect(20, 20, 24, 24);
    } else {
      const grd = g.createRadialGradient(32, 32, 0, 32, 32, 32);
      grd.addColorStop(0, 'rgba(255,255,255,1)'); grd.addColorStop(0.35, 'rgba(255,255,255,0.55)'); grd.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = grd; g.fillRect(0, 0, 64, 64);
    }
    const t = new THREE.CanvasTexture(c);
    skinFXTextures[kind] = t;
    return t;
  }

  function registerSkinFXMesh(mesh, part, skinId) {
    if (part.clockHand) {
      mesh.userData.clockHand = part.clockHand;
      mesh.userData.clockBaseQuat = mesh.quaternion.clone();
      skinFXClockHands.add(mesh);
    }
    const mode = skinFXModeFor(skinId);
    const mats = [part.baseMat, part.mobileMat];
    for (const m of mats) {
      if (!m || !mode || skinFXMaterials.has(m)) continue;
      if (!m.emissive || (m.emissive.r + m.emissive.g + m.emissive.b) < 0.01) continue;
      skinFXMaterials.set(m, { mode, base: (m.emissiveIntensity !== undefined ? m.emissiveIntensity : 1), seed: Math.random() * 100 });
    }
  }

  function createSkinFXEmitter(holder, anc, skinId) {
    const mode = skinFXModeFor(skinId);
    if (!mode || anc.type !== mode) return;
    const isClock = anc.name.indexOf('reloj') !== -1;
    const group = new THREE.Group();
    group.name = 'skin_fx_' + anc.name;
    group.position.copy(anc.pos);
    holder.add(group);
    const colors = { fuego: [0xffcf40, 0xff5a10], rayo: [0xe9d5ff, 0xa855f7], datos: [0x86efac, 0x22c55e], brillo: [0xffffff, 0xffd166] }[mode];
    const count = mode === 'fuego' ? (isClock ? 6 : 12) : mode === 'datos' ? 6 : mode === 'rayo' ? 4 : 2;
    const sprites = [];
    for (let i = 0; i < count; i++) {
      const mat = new THREE.SpriteMaterial({ map: getSkinFXTexture(mode), color: colors[0], transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0 });
      const sp = new THREE.Sprite(mat);
      sp.userData = { life: -Math.random(), maxLife: 1, vel: new THREE.Vector3(), c0: new THREE.Color(colors[0]), c1: new THREE.Color(colors[1]) };
      sp.scale.setScalar(0.0001);
      group.add(sp);
      sprites.push(sp);
    }
    skinFXEmitters.add({ group, mode, sprites, isClock });
  }

  function respawnSkinFXSprite(sp, mode, isClock) {
    const u = sp.userData;
    u.life = 0;
    if (mode === 'fuego') {
      u.maxLife = 0.35 + Math.random() * 0.35;
      sp.position.set((Math.random() - 0.5) * 0.05, (Math.random() - 0.5) * 0.03, (Math.random() - 0.5) * 0.05);
      u.vel.set((Math.random() - 0.5) * 0.08, 0.35 + Math.random() * 0.3, (Math.random() - 0.5) * 0.08);
      u.size = isClock ? (0.025 + Math.random() * 0.03) : (0.07 + Math.random() * 0.07);
      if (isClock) { const a = Math.random() * Math.PI * 2; sp.position.set(Math.cos(a) * 0.075, Math.sin(a) * 0.075, 0); u.vel.multiplyScalar(0.6); }
    } else if (mode === 'rayo') {
      u.maxLife = 0.08 + Math.random() * 0.12;
      const r = isClock ? 0.11 : 0.06;
      const a = Math.random() * Math.PI * 2;
      sp.position.set(Math.cos(a) * r * Math.random(), Math.sin(a) * r * Math.random(), (Math.random() - 0.5) * 0.04);
      u.vel.set(0, 0, 0);
      u.size = 0.03 + Math.random() * 0.05;
      u.wait = Math.random() * 0.9;
    } else if (mode === 'datos') {
      u.maxLife = 0.8 + Math.random() * 0.6;
      sp.position.set((Math.random() - 0.5) * 0.12, (Math.random() - 0.5) * 0.05, (Math.random() - 0.5) * 0.08);
      u.vel.set(0, 0.12 + Math.random() * 0.1, 0);
      u.size = 0.012 + Math.random() * 0.012;
    } else {
      u.maxLife = 0.6 + Math.random() * 0.5;
      const r = isClock ? 0.08 : 0.05;
      sp.position.set((Math.random() - 0.5) * r * 2, (Math.random() - 0.5) * r * 2, (Math.random() - 0.5) * 0.03);
      u.vel.set(0, 0, 0);
      u.size = 0.05 + Math.random() * 0.05;
      u.wait = Math.random() * 2.5;
    }
  }

  function isSkinFXAlive(obj) {
    let o = obj;
    while (o.parent) o = o.parent;
    return !!o.isScene;
  }

  function updateSkinFX(dt, ts) {
    const scale = (typeof ts === 'number') ? ts : 1;
    skinFXTime += dt;
    // El reloj de las skins sigue el tiempo cronal del juego: si el tiempo se frena, las agujas también
    skinFXClockSeconds += dt * scale;
    const t = skinFXClockSeconds;
    const angS = (t % 60) / 60 * Math.PI * 2;
    const angM = ((t / 60) % 60) / 60 * Math.PI * 2;
    const angH = ((t / 3600) % 12) / 12 * Math.PI * 2;
    for (const mesh of skinFXClockHands) {
      if (!isSkinFXAlive(mesh)) { skinFXClockHands.delete(mesh); continue; }
      const k = mesh.userData.clockHand;
      const ang = k === 's' ? angS : (k === 'm' ? angM : angH);
      _skinFXQ.setFromAxisAngle(_skinFXAxisY, -ang);
      mesh.quaternion.copy(mesh.userData.clockBaseQuat).multiply(_skinFXQ);
    }
    // Brillo vivo de los materiales emisivos (parpadeo de fuego, destellos de rayo, pulso de datos, reflejo dorado)
    skinFXMaterials.forEach((info, m) => {
      const tt = skinFXTime + info.seed;
      let f = 1;
      if (info.mode === 'fuego') f = 0.8 + 0.2 * Math.sin(tt * 13.0) * Math.sin(tt * 7.3) + 0.12 * Math.sin(tt * 3.1);
      else if (info.mode === 'rayo') f = 0.75 + ((Math.sin(tt * 1.7) > 0.93 || Math.sin(tt * 2.9 + 1.0) > 0.96) ? 0.9 : 0.1 * Math.sin(tt * 5.0));
      else if (info.mode === 'datos') f = 0.8 + 0.25 * Math.sin(tt * 2.6);
      else if (info.mode === 'brillo') f = 0.9 + 0.15 * Math.sin(tt * 1.3);
      m.emissiveIntensity = info.base * f;
    });
    for (const em of skinFXEmitters) {
      if (!isSkinFXAlive(em.group)) {
        if (!em.group.parent) {
          for (const sp of em.sprites) sp.material.dispose();
          skinFXEmitters.delete(em);
        }
        continue;
      }
      for (const sp of em.sprites) {
        const u = sp.userData;
        if (u.wait && u.wait > 0) { u.wait -= dt; sp.material.opacity = 0; continue; }
        u.life += dt;
        if (u.life < 0) { sp.material.opacity = 0; continue; }
        if (u.life >= u.maxLife) { respawnSkinFXSprite(sp, em.mode, em.isClock); continue; }
        const p = u.life / u.maxLife;
        sp.position.addScaledVector(u.vel, dt);
        let size = u.size || 0.05, op = 0;
        if (em.mode === 'fuego') { size *= (1 - p * 0.6); op = Math.sin(p * Math.PI) * 0.9; sp.material.color.copy(u.c0).lerp(u.c1, p); }
        else if (em.mode === 'rayo') { op = Math.random() > 0.3 ? 1 : 0.2; sp.material.color.copy(u.c0).lerp(u.c1, Math.random()); }
        else if (em.mode === 'datos') { op = Math.sin(p * Math.PI) * 0.85; sp.material.color.copy(u.c0).lerp(u.c1, p); }
        else { op = Math.sin(p * Math.PI); size *= (0.4 + Math.sin(p * Math.PI)); sp.material.color.copy(u.c0).lerp(u.c1, p); }
        sp.material.opacity = op;
        sp.scale.setScalar(size);
      }
    }
  }

  // Iniciar precarga de modelos .glb; solo precargar texturas 2D si el modo 2D está activo (ahorra 23 decodificaciones PNG al inicio)
  preloadWeaponGLBModels();
  preloadChronoHands();
  if (window.CHRONO_2D_WEAPONS && window.CHRONO_2D_WEAPONS.enabled) {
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
    getWorld2DWeaponTexture('rifle');
    getWorld2DWeaponTexture('rifle_right');
    getWorld2DWeaponTexture('rifle_front');
    getWorld2DWeaponTexture('rifle_top');
    getWorld2DWeaponTexture('rifle_bottom');
    getWorld2DWeaponTexture('sniper');
    getWorld2DWeaponTexture('sniper_right');
    getWorld2DWeaponTexture('sniper_front');
    getWorld2DWeaponTexture('sniper_top');
    getWorld2DWeaponTexture('sniper_bottom');
  }

  // ========================================================
  // 4.5 CONSTRUCTOR DE ARMAS 3D (ESTILOS Y SILUETAS TOTALMENTE ÚNICAS)
  // ========================================================
  function createWeaponMesh3D(weaponType, isViewModel = false, themeKey = 'cyan', overrideSkin = null, force3D = false) {
    const group = new THREE.Group();
    const pal = THEME_PALETTES[themeKey] || THEME_PALETTES.cyan;
    const effectiveSkin = overrideSkin || getWeaponSkin(weaponType);

    const isGold = (effectiveSkin === 'skin_gold');
    const isVortex = (effectiveSkin === 'skin_vortex');
    const isMatrix = (effectiveSkin === 'skin_matrix');
    const isInferno = (effectiveSkin === 'skin_inferno');

    // Neón hiper-luminoso según la skin activa o el tema (cacheado vía createStylizedPBR)
    const neonHex = isGold ? 0xffea00 : (isVortex ? 0xc084fc : (isMatrix ? 0x22c55e : (isInferno ? 0xff3b30 : pal.primaryHex)));
    const skinNeonMat = createStylizedPBR(neonHex, neonHex, 1.8, 0.1, 0.2);

    let usedGLB = false;

    if (!weaponType || weaponType === 'fist') {
      // ========================================================
      // 1. PUÑOS 3D DUALES DEL PROTAGONISTA (GUANTES TÁCTICOS + ANTEBRAZOS BLINDADOS)
      // ========================================================
      const H = getSharedHandMaterials();
      usedGLB = true; // Evita escala no uniforme 1.2x1.2x1.0 sobre los guantes 3D

      function buildFistArm(isLeft) {
        const arm = new THREE.Group();
        arm.name = isLeft ? 'fist_left' : 'fist_right';
        const side = isLeft ? -1 : 1;

        const palm = new THREE.Mesh(H.palmGeo, H.gloveMat);
        palm.scale.set(1.18, 1.15, 1.18);
        palm.userData = { isGLBMesh: true };
        arm.add(palm);

        const knuckles = new THREE.Mesh(H.knuckleGeo, H.armorPlateMat);
        knuckles.scale.set(1.18, 1.25, 1.15);
        knuckles.position.set(0, 0.032, -0.036);
        knuckles.userData = { isGLBMesh: true };
        arm.add(knuckles);

        // Barra neón sutil en nudillos sincronizada con la skin activa
        const knuckleGlow = new THREE.Mesh(H.knuckleGlowGeo, skinNeonMat);
        knuckleGlow.position.set(0, 0.034, -0.056);
        knuckleGlow.userData = { isGLBMesh: true };
        arm.add(knuckleGlow);

        for (let f = 0; f < 4; f++) {
          const finger = new THREE.Mesh(H.fingerGeo, H.gloveMat);
          finger.scale.set(1.16, 1.02, 1.16);
          finger.rotation.x = Math.PI / 2 + 0.55;
          finger.position.set(-0.028 + f * 0.0185, -0.020, -0.044);
          finger.userData = { isGLBMesh: true };
          arm.add(finger);
        }

        const thumb = new THREE.Mesh(H.thumbGeo, H.gloveMat);
        thumb.scale.set(1.18, 1.05, 1.18);
        thumb.position.set(-side * 0.046, 0.004, -0.026);
        thumb.rotation.set(0.28, -side * 0.45, side * 1.15);
        thumb.userData = { isGLBMesh: true };
        arm.add(thumb);

        const forearmPivot = new THREE.Group();
        forearmPivot.position.set(0, -0.012, 0.042);
        forearmPivot.rotation.set(0.26, side * 0.22, 0);

        const cuff = new THREE.Mesh(H.cuffGeo, H.armorPlateMat);
        cuff.rotation.x = Math.PI / 2;
        cuff.position.set(0, 0, 0.036);
        cuff.userData = { isGLBMesh: true };
        forearmPivot.add(cuff);

        const buckle = new THREE.Mesh(H.brassBuckleGeo, H.brassMat);
        buckle.position.set(0, 0.044, 0.036);
        buckle.rotation.x = Math.PI / 2;
        buckle.userData = { isGLBMesh: true };
        forearmPivot.add(buckle);

        const forearm = new THREE.Mesh(H.forearmGeo, H.gloveMat);
        forearm.rotation.x = Math.PI / 2;
        forearm.position.set(0, 0, 0.245);
        forearm.userData = { isGLBMesh: true };
        forearmPivot.add(forearm);

        const dorsalPlate = new THREE.Mesh(H.forearmPlateGeo, H.armorPlateMat);
        dorsalPlate.rotation.x = Math.PI / 2;
        dorsalPlate.position.set(0, 0.040, 0.205);
        dorsalPlate.userData = { isGLBMesh: true };
        forearmPivot.add(dorsalPlate);

        const cyanSeam = new THREE.Mesh(H.cyanSeamGeo, H.cyanSeamMat);
        cyanSeam.rotation.x = Math.PI / 2;
        cyanSeam.position.set(side * 0.038, 0.024, 0.200);
        cyanSeam.userData = { isGLBMesh: true };
        forearmPivot.add(cyanSeam);

        if (isLeft) {
          const wristWatch = new THREE.Mesh(H.watchBezelGeo, H.brassMat);
          wristWatch.position.set(0, 0.050, 0.115);
          wristWatch.userData = { isGLBMesh: true };
          forearmPivot.add(wristWatch);
        }

        arm.add(forearmPivot);
        return arm;
      }

      const rightFist = buildFistArm(false);
      rightFist.position.set(0.02, -0.02, 0.02);
      rightFist.rotation.set(0.16, 0.22, -0.24);
      rightFist.userData.basePos = rightFist.position.clone();
      rightFist.userData.baseRot = rightFist.rotation.clone();

      const leftFist = buildFistArm(true);
      leftFist.position.set(-0.54, -0.04, 0.06);
      leftFist.rotation.set(0.18, -0.24, 0.26);
      leftFist.userData.basePos = leftFist.position.clone();
      leftFist.userData.baseRot = leftFist.rotation.clone();

      group.add(rightFist, leftFist);
      group.userData.isDualFist = true;

    } else if (weaponType === 'pistol') {
      if (!force3D && !isViewModel && window.CHRONO_2D_WEAPONS && window.CHRONO_2D_WEAPONS.enabled && buildPistol2DWorldMesh(group)) {
        usedGLB = true;
      } else if (instantiateCachedGLBWeapon('pistol', group, effectiveSkin, isViewModel || force3D)) {
        usedGLB = true;
      } else if (typeof buildPistolMesh === 'function') {
        buildPistolMesh(group, { activeSkin: effectiveSkin, createStylizedPBR, applyFortniteShader });
      }
    } else if (weaponType === 'shotgun') {
      if (!force3D && !isViewModel && window.CHRONO_2D_WEAPONS && window.CHRONO_2D_WEAPONS.enabled && buildShotgun2DWorldMesh(group)) {
        usedGLB = true;
      } else if (instantiateCachedGLBWeapon('shotgun', group, effectiveSkin, isViewModel || force3D)) {
        usedGLB = true;
      } else if (typeof buildShotgunMesh === 'function') {
        buildShotgunMesh(group, { activeSkin: effectiveSkin, createStylizedPBR, applyFortniteShader });
      }
    } else if (weaponType === 'smg') {
      if (!force3D && !isViewModel && window.CHRONO_2D_WEAPONS && window.CHRONO_2D_WEAPONS.enabled && buildSmg2DWorldMesh(group)) {
        usedGLB = true;
      } else if (instantiateCachedGLBWeapon('smg', group, effectiveSkin, isViewModel || force3D)) {
        usedGLB = true;
      } else if (typeof buildSmgMesh === 'function') {
        buildSmgMesh(group, { activeSkin: effectiveSkin, createStylizedPBR, applyFortniteShader, skinNeonMat, getSmgGradientTexture });
      }
    } else if (weaponType === 'rifle') {
      if (!force3D && !isViewModel && window.CHRONO_2D_WEAPONS && window.CHRONO_2D_WEAPONS.enabled && buildRifle2DWorldMesh(group)) {
        usedGLB = true;
      } else if (instantiateCachedGLBWeapon('rifle', group, effectiveSkin, isViewModel || force3D)) {
        usedGLB = true;
      } else if (typeof buildRifleMesh === 'function') {
        buildRifleMesh(group, { activeSkin: effectiveSkin, createStylizedPBR, applyFortniteShader, skinNeonMat, getScarGradientTexture });
      }
    } else if (weaponType === 'sniper') {
      if (!force3D && !isViewModel && window.CHRONO_2D_WEAPONS && window.CHRONO_2D_WEAPONS.enabled && buildSniper2DWorldMesh(group)) {
        usedGLB = true;
      } else if (instantiateCachedGLBWeapon('sniper', group, effectiveSkin, isViewModel || force3D)) {
        usedGLB = true;
      } else if (typeof buildSniperMesh === 'function') {
        buildSniperMesh(group, { activeSkin: effectiveSkin, createStylizedPBR, applyFortniteShader, skinNeonMat });
      }
    } else if (weaponType === 'plasma') {
      if (instantiateCachedGLBWeapon('plasma', group, effectiveSkin, isViewModel || force3D)) {
        usedGLB = true;
      } else if (typeof buildPlasmaMesh === 'function') {
        buildPlasmaMesh(group, { activeSkin: effectiveSkin, createStylizedPBR, applyFortniteShader });
      }
    } else if (weaponType === 'knife') {
      if (instantiateCachedGLBWeapon('knife', group, 'skin_default', isViewModel || force3D)) {
        usedGLB = true;
      } else {
        // Respaldo procedural limpio del cuchillo táctico mientras termina de cargar el .glb
        usedGLB = true;
        const knifeHolder = new THREE.Group();
        const bladeMat = createStylizedPBR(0xb8c4d4, 0x1a2634, 0.15, 0.22, 0.85);
        const guardMat = createStylizedPBR(0x1e2530, 0x000000, 0, 0.42, 0.72);
        const gripMat = createStylizedPBR(0x111419, 0x000000, 0, 0.78, 0.15);
        const blade = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.032, 0.20), bladeMat);
        blade.position.set(0, 0.004, -0.14);
        const guard = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.048, 0.018), guardMat);
        guard.position.set(0, 0, -0.035);
        const grip = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.030, 0.115), gripMat);
        grip.position.set(0, -0.002, 0.030);
        knifeHolder.add(blade, guard, grip);
        knifeHolder.position.set(0.014, -0.066, -0.055);
        group.add(knifeHolder);
      }
    } else if (weaponType === 'medkit') {
      // Botiquín Táctico Chrono 3D (.glb pintado v2, con respaldo procedural si aún carga)
      if (instantiateCachedGLBWeapon('medkit', group, 'skin_default', isViewModel || force3D)) {
        usedGLB = true;
      } else {
        usedGLB = true;
        const medHolder = new THREE.Group();
        const bodyMat = createStylizedPBR(0xe8eef6, 0x0a1929, 0.08, 0.36, 0.22);
        const trimMat = createStylizedPBR(0x1a2433, 0x000000, 0, 0.48, 0.55);
        const goldMat = createStylizedPBR(0xd4af5f, 0x3b2c0c, 0.15, 0.30, 0.75);
        const crossMat = createStylizedPBR(0x10b981, 0x10b981, 1.15, 0.20, 0.10);

        const boxBody = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.13, 0.075), bodyMat);
        const band = new THREE.Mesh(new THREE.BoxGeometry(0.186, 0.028, 0.080), trimMat);
        band.position.y = -0.042;
        const handleTop = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.018, 0.024), trimMat);
        handleTop.position.set(0, 0.074, 0);
        const latchL = new THREE.Mesh(new THREE.BoxGeometry(0.020, 0.028, 0.082), goldMat);
        latchL.position.set(-0.056, 0.046, 0);
        const latchR = latchL.clone();
        latchR.position.x = 0.056;
        const crossV = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.064, 0.080), crossMat);
        crossV.position.set(0, 0.006, 0);
        const crossH = new THREE.Mesh(new THREE.BoxGeometry(0.064, 0.022, 0.080), crossMat);
        crossH.position.set(0, 0.006, 0);

        medHolder.add(boxBody, band, handleTop, latchL, latchR, crossV, crossH);
        medHolder.position.set(0.0, -0.02, -0.06);
        group.add(medHolder);
      }
    }

    if (isViewModel && weaponType && weaponType !== 'fist' && weaponType !== 'medkit') {
      // Manos 3D con esqueleto (Guante Chrono) posadas para cada arma; si aún no cargan, se usan las manos de respaldo
      if (!(usedGLB && addChronoHandsToWeapon(group, weaponType))) {
        addPlayerHandsToWeapon(group, weaponType, neonHex, skinNeonMat, usedGLB);
      }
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

    // Geometrías redondeadas y ergonómicas (sin aspecto de caja) para guantes tácticos y puños duales
    const palmGeo = new THREE.SphereGeometry(0.042, 14, 12);
    palmGeo.scale(0.82, 0.72, 0.96);
    const knuckleGeo = new THREE.SphereGeometry(0.036, 12, 10);
    knuckleGeo.scale(1.05, 0.38, 0.62);
    const knuckleGlowGeo = new THREE.BoxGeometry(0.056, 0.007, 0.007);
    const fingerGeo = new THREE.CylinderGeometry(0.0085, 0.0070, 0.052, 8);
    const thumbGeo = new THREE.CylinderGeometry(0.010, 0.0082, 0.048, 8);
    const cuffGeo = new THREE.CylinderGeometry(0.039, 0.042, 0.038, 14);
    const brassBuckleGeo = new THREE.BoxGeometry(0.024, 0.028, 0.012);
    // Antebrazo de manga táctica (perfil de revolución): afinado en la muñeca, músculo al centro y codo redondeado
    const forearmGeo = (() => {
      const pts = [
        [0.000, -0.212], [0.030, -0.212], [0.036, -0.200], [0.040, -0.170],
        [0.044, -0.120], [0.047, -0.060], [0.048, 0.000], [0.047, 0.060],
        [0.044, 0.120], [0.040, 0.170], [0.034, 0.200], [0.024, 0.214], [0.000, 0.218]
      ];
      const geo = new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), 22);
      geo.computeVertexNormals();
      return geo;
    })();
    const forearmPlateGeo = new THREE.CylinderGeometry(0.024, 0.029, 0.22, 10);
    forearmPlateGeo.scale(1.0, 1.0, 0.42);
    const cyanSeamGeo = new THREE.BoxGeometry(0.0055, 0.19, 0.0055);
    const watchBezelGeo = new THREE.CylinderGeometry(0.023, 0.025, 0.010, 16);

    [palmGeo, knuckleGeo, knuckleGlowGeo, fingerGeo, thumbGeo, cuffGeo, brassBuckleGeo, forearmGeo, forearmPlateGeo, cyanSeamGeo, watchBezelGeo].forEach((g) => {
      g.userData = { isSharedGLBAsset: true };
    });

    _cachedHandAssets = {
      gloveMat, armorPlateMat, brassMat, cyanSeamMat,
      palmGeo, knuckleGeo, knuckleGlowGeo, fingerGeo, thumbGeo, cuffGeo, brassBuckleGeo,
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
        rightArmGroup.position.set(0.012, -0.088, 0.072);
        rightArmGroup.rotation.set(-0.14, 0.06, 0);
        rPivot.rotation.set(0.28, 0.22, 0);
      } else if (weaponType === 'smg') {
        rightArmGroup.position.set(0.014, -0.074, 0.084);
        rightArmGroup.rotation.set(-0.15, 0.06, 0);
        rPivot.rotation.set(0.24, 0.25, 0);
      } else if (weaponType === 'rifle') {
        rightArmGroup.position.set(0.016, -0.092, 0.145);
        rightArmGroup.rotation.set(-0.15, 0.06, 0);
        rPivot.rotation.set(0.22, 0.25, 0);
      } else if (weaponType === 'shotgun') {
        rightArmGroup.position.set(0.016, -0.080, 0.215);
        rightArmGroup.rotation.set(-0.14, 0.06, 0);
        rPivot.rotation.set(0.24, 0.24, 0);
      } else if (weaponType === 'sniper') {
        rightArmGroup.position.set(0.016, -0.100, 0.210);
        rightArmGroup.rotation.set(-0.14, 0.06, 0);
        rPivot.rotation.set(0.22, 0.25, 0);
      } else if (weaponType === 'plasma') {
        rightArmGroup.position.set(0.020, -0.100, 0.142);
        rightArmGroup.rotation.set(-0.15, 0.06, 0);
        rPivot.rotation.set(0.24, 0.27, 0);
      } else if (weaponType === 'knife') {
        rightArmGroup.position.set(0.015, -0.072, 0.032);
        rightArmGroup.rotation.set(-0.12, 0.08, -0.06);
        rPivot.rotation.set(0.26, 0.22, 0);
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

    // --- MANO Y ANTEBRAZO IZQUIERDO DE APOYO (agarre táctico a dos manos en armas de fuego) ---
    if (weaponType !== 'fist' && weaponType !== 'knife' && weaponType !== 'medkit') {
      const leftArmGroup = makeArm(true);
      const lPivot = leftArmGroup.userData.forearmPivot;

      if (isGLB) {
        if (weaponType === 'pistol') {
          leftArmGroup.position.set(-0.024, -0.118, 0.058);
          leftArmGroup.rotation.set(-0.14, 0.26, -0.18);
          lPivot.rotation.set(0.36, -0.38, 0);
        } else if (weaponType === 'shotgun') {
          leftArmGroup.position.set(-0.036, -0.062, -0.175);
          leftArmGroup.rotation.set(-0.14, 0.26, -0.22);
          lPivot.rotation.set(0.36, -0.38, 0);
        } else if (weaponType === 'smg') {
          leftArmGroup.position.set(-0.036, -0.078, -0.110);
          leftArmGroup.rotation.set(-0.15, 0.28, -0.24);
          lPivot.rotation.set(0.36, -0.40, 0);
        } else if (weaponType === 'rifle') {
          leftArmGroup.position.set(-0.040, -0.048, -0.170);
          leftArmGroup.rotation.set(-0.15, 0.28, -0.24);
          lPivot.rotation.set(0.38, -0.40, 0);
        } else if (weaponType === 'sniper') {
          leftArmGroup.position.set(-0.048, -0.082, -0.165);
          leftArmGroup.rotation.set(-0.14, 0.26, -0.22);
          lPivot.rotation.set(0.34, -0.38, 0);
        } else if (weaponType === 'plasma') {
          leftArmGroup.position.set(-0.072, -0.100, -0.175);
          leftArmGroup.rotation.set(-0.15, 0.30, -0.26);
          lPivot.rotation.set(0.34, -0.38, 0);
        }
      } else {
        if (weaponType === 'pistol') {
          leftArmGroup.position.set(-0.022, -0.095, 0.04);
          leftArmGroup.rotation.set(-0.14, 0.24, -0.16);
          lPivot.rotation.set(0.32, -0.42, 0);
        } else if (weaponType === 'shotgun') {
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
  // 4.7b MANOS 3D CON ESQUELETO (GUANTE CHRONO)
  // Un solo modelo (window.CHRONO_GLB_BASE64.manos): mano derecha + izquierda espejada,
  // 40 huesos (antebrazo, mano, 15 falanges por mano y 3 agujas del reloj de muñeca).
  // Cada arma tiene su propia postura guardada como clip 'pose_<arma>' (índice derecho en
  // el gatillo, mano izquierda en su apoyo), así que no hay un modelo distinto por arma.
  // El AnimationMixer queda en hands.userData.mixer para futuras animaciones (recarga, etc.).
  // ========================================================
  var chronoHandsAsset = null;
  var chronoHandsLoading = false;
  function preloadChronoHands() {
    if (chronoHandsAsset || chronoHandsLoading || typeof THREE.GLTFLoader === 'undefined') return;
    const b64 = window.CHRONO_GLB_BASE64 && window.CHRONO_GLB_BASE64.manos;
    if (!b64) return;
    chronoHandsLoading = true;
    try {
      const loader = getSharedGLBLoader();
      decodeBase64Fast(b64).then((buf) => {
        loader.parse(buf, '', (gltf) => {
          const root = gltf.scene || (gltf.scenes && gltf.scenes[0]);
          if (!root) return;
          const clips = new Map();
          (gltf.animations || []).forEach((clip) => clips.set(clip.name, clip));
          root.traverse((o) => {
            if (!o.isMesh) return;
            o.frustumCulled = false;
            o.castShadow = false;
            o.receiveShadow = false;
            o.userData.isGLBMesh = true;
            if (o.geometry) {
              o.geometry.userData = o.geometry.userData || {};
              o.geometry.userData.isSharedGLBAsset = true;
            }
            const mats = Array.isArray(o.material) ? o.material : [o.material];
            mats.forEach((m) => {
              if (!m) return;
              m.userData = m.userData || {};
              m.userData.isSharedGLBAsset = true;
              // Mismo criterio de color que las armas .glb (renderer sin salida sRGB)
              if (m.map) { m.map.encoding = THREE.LinearEncoding; m.map.needsUpdate = true; }
              if (m.emissiveMap) { m.emissiveMap.encoding = THREE.LinearEncoding; m.emissiveMap.needsUpdate = true; }
              // Guante: cuero/armadura satinada. Sin el mapa metálico del modelo IA (lo volvía espejo blanco)
              if (m.isMeshStandardMaterial) {
                if (m.map) {
                  m.metalnessMap = null;
                  m.roughnessMap = null;
                  m.metalness = 0.22;
                  m.roughness = 0.48;
                } else {
                  m.metalness = Math.min(m.metalness, 0.6);
                  m.roughness = Math.max(m.roughness, 0.3);
                }
                m.envMapIntensity = 0.7;
                m.needsUpdate = true;
              }
            });
          });
          chronoHandsAsset = { scene: root, clips: clips };
          chronoHandsLoading = false;
          if (typeof player !== 'undefined' && player && typeof player.updateViewWeaponModel === 'function') {
            player.updateViewWeaponModel();
          }
          scheduleBackgroundGPUWarmup();
        }, (err) => {
          chronoHandsLoading = false;
          console.warn('Manos 3D: no se pudieron cargar, se usan las manos de respaldo.', err);
        });
      }).catch((err) => {
        chronoHandsLoading = false;
        console.warn('Manos 3D: error decodificando el modelo.', err);
      });
    } catch (err) {
      chronoHandsLoading = false;
      console.warn('Manos 3D: error preparando el modelo.', err);
    }
  }

  // Calibración fina de postura, escala y agarre de los guantes Chrono 3D por arma
  // Corrige la sobreescala heredada (v11 1.35x sobre clips v1), envuelve los dedos con firmeza
  // alrededor del guardamanos/empuñadura y orienta el antebrazo de forma natural en 1ª persona.
  const CHRONO_HAND_CALIBRATION = {
    pistol: {
      left: {
        scale: 0.84,
        dPos: [0.024, 0.006, -0.030],
        rot: [0.14, 0.16, -0.14],
        curl: [-0.28, -0.40, -0.48],
        thumb1: [0.28, -0.14, -0.22],
        thumb2: [-0.16, 0.0, 0.0],
        forearmAim: [-0.40, -0.68, 0.61],
        forearmLen: 1.22
      },
      right: {
        scale: 0.86,
        dPos: [-0.016, 0.006, -0.012],
        rot: [0.0, 0.0, 0.0],
        curl: [-0.20, -0.28, -0.34],
        skipIndexCurl: true,
        forearmAim: [0.35, -0.68, 0.64],
        forearmLen: 1.22
      }
    },
    smg: {
      left: {
        scale: 0.78,
        dPos: [0.036, 0.004, -0.105],
        rot: [0.28, 0.10, -0.22],
        curl: [-0.24, -0.38, -0.52],
        thumb1: [0.24, -0.16, 0.08],
        thumb2: [-0.12, 0.0, 0.0],
        forearmAim: [-0.44, -0.62, 0.65],
        forearmLen: 1.22
      },
      right: {
        scale: 0.80,
        dPos: [-0.004, -0.068, 0.032],
        rot: [0.0, 0.0, 0.0],
        curl: [-0.18, -0.28, -0.34],
        skipIndexCurl: true,
        forearmAim: [0.38, -0.64, 0.66],
        forearmLen: 1.20
      }
    },
    rifle: {
      left: {
        scale: 0.78,
        dPos: [0.020, -0.012, -0.048],
        rot: [0.28, 0.08, -0.22],
        curl: [-0.22, -0.34, -0.48],
        thumb1: [0.20, -0.14, 0.08],
        thumb2: [-0.10, 0.0, 0.0],
        forearmAim: [-0.44, -0.62, 0.65],
        forearmLen: 1.22
      },
      right: {
        scale: 0.78,
        dPos: [-0.004, -0.008, 0.005],
        rot: [0.0, 0.0, 0.0],
        curl: [-0.16, -0.24, -0.28],
        skipIndexCurl: true,
        forearmAim: [0.38, -0.64, 0.66],
        forearmLen: 1.20
      }
    },
    shotgun: {
      left: {
        scale: 0.78,
        dPos: [0.018, -0.003, -0.012],
        rot: [0.26, 0.06, -0.18],
        curl: [-0.24, -0.36, -0.48],
        thumb1: [0.18, -0.14, 0.06],
        thumb2: [-0.10, 0.0, 0.0],
        forearmAim: [-0.44, -0.62, 0.65],
        forearmLen: 1.24
      },
      right: {
        scale: 0.78,
        dPos: [-0.006, -0.006, 0.004],
        rot: [0.0, 0.0, 0.0],
        curl: [-0.16, -0.24, -0.28],
        skipIndexCurl: true,
        forearmAim: [0.38, -0.64, 0.66],
        forearmLen: 1.20
      }
    },
    sniper: {
      left: {
        scale: 0.78,
        dPos: [0.016, -0.008, -0.025],
        rot: [0.24, 0.06, -0.18],
        curl: [-0.22, -0.34, -0.46],
        thumb1: [0.18, -0.12, 0.06],
        thumb2: [-0.10, 0.0, 0.0],
        forearmAim: [-0.44, -0.62, 0.65],
        forearmLen: 1.24
      },
      right: {
        scale: 0.78,
        dPos: [-0.006, -0.004, 0.004],
        rot: [0.0, 0.0, 0.0],
        curl: [-0.16, -0.24, -0.28],
        skipIndexCurl: true,
        forearmAim: [0.38, -0.64, 0.66],
        forearmLen: 1.20
      }
    },
    plasma: {
      left: {
        scale: 0.78,
        dPos: [0.020, 0.002, -0.068],
        rot: [0.24, 0.08, -0.20],
        curl: [-0.20, -0.32, -0.44],
        thumb1: [0.20, -0.14, 0.08],
        thumb2: [-0.10, 0.0, 0.0],
        forearmAim: [-0.44, -0.62, 0.65],
        forearmLen: 1.22
      },
      right: {
        scale: 0.78,
        dPos: [-0.006, -0.006, 0.005],
        rot: [0.0, 0.0, 0.0],
        curl: [-0.16, -0.24, -0.28],
        skipIndexCurl: true,
        forearmAim: [0.38, -0.64, 0.66],
        forearmLen: 1.20
      }
    },
    knife: {
      right: {
        scale: 0.80,
        dPos: [-0.012, -0.028, -0.010],
        rot: [0.06, -0.08, -0.04],
        curl: [-0.30, -0.44, -0.46],
        skipIndexCurl: false,
        thumb1: [0.16, 0.12, 0.14],
        thumb2: [-0.16, 0.0, 0.0],
        forearmAim: [0.44, -0.58, 0.68]
      }
    }
  };

  function applyChronoHandPoseFix(hands, weaponType) {
    const cal = CHRONO_HAND_CALIBRATION[weaponType];
    if (!cal) return;
    const boneMap = new Map();
    hands.traverse((o) => {
      if (o.name) boneMap.set(o.name, o);
    });

    const applySide = (suffix, cfg) => {
      if (!cfg) return;
      const hand = boneMap.get('mano_' + suffix);
      if (!hand) return;
      if (typeof cfg.scale === 'number') {
        hand.scale.set(cfg.scale, cfg.scale, cfg.scale);
      }
      if (cfg.dPos) {
        hand.position.x += cfg.dPos[0];
        hand.position.y += cfg.dPos[1];
        hand.position.z += cfg.dPos[2];
      }
      if (cfg.rot) {
        if (cfg.rot[0]) hand.rotateX(cfg.rot[0]);
        if (cfg.rot[1]) hand.rotateY(cfg.rot[1]);
        if (cfg.rot[2]) hand.rotateZ(cfg.rot[2]);
      }

      if (cfg.curl) {
        const fingers = cfg.skipIndexCurl
          ? ['medio', 'anular', 'menique']
          : ['indice', 'medio', 'anular', 'menique'];
        for (let fi = 0; fi < fingers.length; fi++) {
          const fname = fingers[fi];
          for (let ph = 1; ph <= 3; ph++) {
            const b = boneMap.get(fname + '_' + ph + '_' + suffix);
            if (b && cfg.curl[ph - 1]) b.rotateX(cfg.curl[ph - 1]);
          }
        }
      }

      if (cfg.thumb1) {
        const t1 = boneMap.get('pulgar_1_' + suffix);
        if (t1) {
          if (cfg.thumb1[0]) t1.rotateX(cfg.thumb1[0]);
          if (cfg.thumb1[1]) t1.rotateY(cfg.thumb1[1]);
          if (cfg.thumb1[2]) t1.rotateZ(cfg.thumb1[2]);
        }
      }
      if (cfg.thumb2) {
        const t2 = boneMap.get('pulgar_2_' + suffix);
        if (t2) {
          if (cfg.thumb2[0]) t2.rotateX(cfg.thumb2[0]);
          if (cfg.thumb2[1]) t2.rotateY(cfg.thumb2[1]);
          if (cfg.thumb2[2]) t2.rotateZ(cfg.thumb2[2]);
        }
      }

      // Orientación suave del antebrazo hacia el hombro del jugador sin retorcer la muñeca
      if (cfg.forearmAim || cfg.forearmLen) {
        const forearm = boneMap.get('antebrazo_' + suffix);
        if (forearm) {
          if (cfg.forearmAim) {
            hands.updateMatrixWorld(true);
            const handWorldQ = new THREE.Quaternion();
            hand.getWorldQuaternion(handWorldQ);
            const armWorldQ = new THREE.Quaternion();
            forearm.getWorldQuaternion(armWorldQ);
            const curDir = new THREE.Vector3(0, 1, 0).applyQuaternion(armWorldQ).normalize();
            const tgtDir = new THREE.Vector3(cfg.forearmAim[0], cfg.forearmAim[1], cfg.forearmAim[2]).normalize();
            const swingWorld = new THREE.Quaternion().setFromUnitVectors(curDir, tgtDir);
            const newArmWorldQ = swingWorld.multiply(armWorldQ);
            const invHandQ = handWorldQ.clone().invert();
            forearm.quaternion.copy(invHandQ.multiply(newArmWorldQ));
          }
          if (typeof cfg.forearmLen === 'number') {
            forearm.scale.set(1, cfg.forearmLen, 1);
          }
        }
      }
    };

    applySide('L', cal.left);
    applySide('R', cal.right);
    hands.updateMatrixWorld(true);
  }

  function addChronoHandsToWeapon(group, weaponType) {
    if (!chronoHandsAsset) return false;
    const poseKey = (weaponType === 'knife') ? 'pose_pistol' : ('pose_' + weaponType);
    const clip = chronoHandsAsset.clips.get(poseKey);
    if (!clip) return false;
    const hands = cloneSkinnedGLTFScene(chronoHandsAsset.scene);
    hands.name = 'player_hands_3d';
    hands.traverse((o) => {
      if (o.isMesh) {
        o.frustumCulled = false;
        o.userData.isGLBMesh = true;
        if (weaponType === 'knife' && o.name && o.name.toLowerCase().includes('guante_l')) {
          o.visible = false;
        }
      }
    });
    const mixer = new THREE.AnimationMixer(hands);
    mixer.clipAction(clip).play();
    mixer.update(0);
    applyChronoHandPoseFix(hands, weaponType);
    hands.userData.mixer = mixer;
    hands.userData.poseClip = clip.name;
    group.add(hands);
    return true;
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
    constructor(spawnX, spawnZ, startRotY, weaponData, initialHp = 100, initialMedkits = 2, initialShield = 100, initialSlots = null, initialActiveSlot = -1, initialAmmoPool = null) {
      this.position = new THREE.Vector3(spawnX, PLAYER_HEIGHT, spawnZ);
      this.yaw = startRotY || 0;
      this.pitch = 0;
      this.walkSpeed = 6.0; // m/s al caminar (solo WASD)
      this.sprintSpeed = 10.8; // m/s al correr (W + Shift Izquierdo)
      this.speed = this.walkSpeed;
      this.isSprinting = false;
      this.radius = PLAYER_RADIUS;
      this.hp = initialHp;
      this.maxHp = 100;
      this.shield = Math.max(0, Math.min(100, initialShield !== undefined ? initialShield : 100));
      this.maxShield = 100;
      this.maxMedkits = MAX_MEDKITS;
      this.medkits = Math.max(0, Math.min(this.maxMedkits, initialMedkits || 0));
      this.invulnTimer = 0;

      // Reserva de munición compartida en mochila por calibre (funciona incluso antes de recoger el arma)
      this.ammoPool = { pistol: 0, smg: 0, rifle: 0, shotgun: 0, sniper: 0, plasma: 0 };
      if (initialAmmoPool && typeof initialAmmoPool === 'object') {
        for (const k of Object.keys(this.ammoPool)) {
          const cap = AMMO_POOL_CAPS[k] || 180;
          this.ammoPool[k] = Math.max(0, Math.min(cap, Math.round(initialAmmoPool[k] || 0)));
        }
      }

      // Inventario táctico de 5 casillas (armas, cuchillo, botiquín)
      this.slots = new Array(HOTBAR_SLOT_COUNT).fill(null);
      if (Array.isArray(initialSlots) && initialSlots.length === HOTBAR_SLOT_COUNT) {
        for (let i = 0; i < HOTBAR_SLOT_COUNT; i++) {
          const it = initialSlots[i];
          if (!it) {
            this.slots[i] = null;
          } else if (it.kind === 'knife' || it.type === 'knife') {
            this.slots[i] = { ...KNIFE_ITEM_BASE };
          } else if (it.kind === 'medkit' || it.type === 'medkit') {
            this.slots[i] = { ...MEDKIT_ITEM_BASE, count: this.medkits };
          } else {
            this.slots[i] = this._normalizeGunItem(it);
          }
        }
        this.activeSlot = (initialActiveSlot >= 0 && initialActiveSlot < HOTBAR_SLOT_COUNT) ? initialActiveSlot : 1;
        this.syncMedkitSlot(false);
      } else {
        // Distribución inicial: [1] Cuchillo, [2] Arma principal, [3-4] Libres para armas, [5] Botiquín
        this.slots[0] = { ...KNIFE_ITEM_BASE };
        if (weaponData) {
          const startGun = this._normalizeGunItem(weaponData);
          this.slots[1] = startGun;
          if (!initialAmmoPool && startGun && this.ammoPool[startGun.type] !== undefined) {
            const cap = AMMO_POOL_CAPS[startGun.type] || 180;
            this.ammoPool[startGun.type] = Math.max(0, Math.min(cap, startGun.reserveAmmo || 0));
          }
        }
        if (this.medkits > 0) {
          this.slots[4] = { ...MEDKIT_ITEM_BASE, count: this.medkits };
        }
        this.activeSlot = this.slots[1] ? 1 : 0;
      }
      this.syncGunReservesFromPool();
      this.weapon = this.slots[this.activeSlot] || null;
      this.fireCooldown = 0;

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

      // Variables de Animación Dinámica (Viewmodel Sway, Bobbing, Recoil, ADS 3D suave, Reload, Knife Slash y Punch alterno)
      this.isPunching = false;
      this.punchProgress = 0;
      this.punchHand = 1;
      this.isKnifeSlashing = false;
      this.knifeSlashProgress = 0;
      this.knifeSlashSide = 1;
      this.adsBlend = 0;
      this.reloadBlend = 0;
      this.equipBlend = 1;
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

    _normalizeGunItem(raw) {
      if (!raw) return null;
      const wType = (raw.type && WEAPONS_BASE[raw.type]) ? raw.type : 'pistol';
      const rId = (raw.rarity && WEAPON_RARITIES[raw.rarity]) ? raw.rarity : 'common';
      const baseInst = createWeaponInstance(wType, rId);
      return {
        kind: 'gun',
        type: baseInst.type,
        name: raw.name || baseInst.name,
        rarity: baseInst.rarity,
        rarityName: baseInst.rarityName,
        rarityColor: baseInst.rarityColor,
        rarityHex: baseInst.rarityHex,
        damageMult: raw.damageMult !== undefined ? raw.damageMult : baseInst.damageMult,
        ammo: raw.ammo !== undefined ? raw.ammo : baseInst.maxAmmo,
        maxAmmo: raw.maxAmmo || baseInst.maxAmmo,
        reserveAmmo: raw.reserveAmmo !== undefined ? raw.reserveAmmo : baseInst.reserveAmmo,
        maxReserve: raw.maxReserve || baseInst.maxReserve,
        reloadTime: raw.reloadTime || baseInst.reloadTime,
        fireRate: raw.fireRate || baseInst.fireRate
      };
    }

    serializeSlots() {
      this.syncGunReservesFromPool();
      return this.slots.map((it) => (it ? { ...it } : null));
    }

    serializeAmmoPool() {
      return Object.assign({ pistol: 0, smg: 0, rifle: 0, shotgun: 0, sniper: 0, plasma: 0 }, this.ammoPool || {});
    }

    syncGunReservesFromPool() {
      if (!this.ammoPool || !Array.isArray(this.slots)) return;
      for (let i = 0; i < this.slots.length; i++) {
        const it = this.slots[i];
        if (it && it.kind === 'gun' && this.ammoPool[it.type] !== undefined) {
          it.reserveAmmo = this.ammoPool[it.type];
          it.maxReserve = AMMO_POOL_CAPS[it.type] || it.maxReserve || 180;
        }
      }
    }

    addAmmoToPool(weaponType, amount) {
      if (!this.ammoPool || this.ammoPool[weaponType] === undefined || !amount || amount <= 0) return 0;
      const cap = AMMO_POOL_CAPS[weaponType] || 180;
      const before = this.ammoPool[weaponType] || 0;
      const after = Math.min(cap, before + Math.round(amount));
      const added = after - before;
      if (added > 0) {
        this.ammoPool[weaponType] = after;
        this.syncGunReservesFromPool();
        updateHUD(true);
        if (isInventoryModalOpen) renderInventoryModal();
      }
      return added;
    }

    consumeAmmoFromPool(weaponType, amount) {
      if (!this.ammoPool || this.ammoPool[weaponType] === undefined || !amount || amount <= 0) return 0;
      const avail = this.ammoPool[weaponType] || 0;
      const used = Math.min(avail, Math.round(amount));
      this.ammoPool[weaponType] = Math.max(0, avail - used);
      this.syncGunReservesFromPool();
      return used;
    }

    getFirearmForAmmoShop() {
      if (this.weapon && this.weapon.kind === 'gun') return this.weapon;
      for (let i = 0; i < this.slots.length; i++) {
        if (this.slots[i] && this.slots[i].kind === 'gun') return this.slots[i];
      }
      return null;
    }

    syncMedkitSlot(allowAutoSwitch = true) {
      let medIdx = -1;
      for (let i = 0; i < this.slots.length; i++) {
        if (this.slots[i] && this.slots[i].type === 'medkit') {
          medIdx = i;
          break;
        }
      }
      if (this.medkits > 0) {
        if (medIdx >= 0) {
          this.slots[medIdx].count = this.medkits;
        } else {
          // Preferir casilla 5 (índice 4) si está libre, si no la primera libre
          let targetIdx = (this.slots[4] === null) ? 4 : this.slots.findIndex((s) => s === null);
          if (targetIdx >= 0) {
            this.slots[targetIdx] = { ...MEDKIT_ITEM_BASE, count: this.medkits };
          }
        }
      } else if (medIdx >= 0) {
        this.slots[medIdx] = null;
        if (this.activeSlot === medIdx) {
          this.weapon = null;
          if (allowAutoSwitch) {
            const nextGun = this.slots.findIndex((s) => s && s.kind === 'gun');
            const nextKnife = this.slots.findIndex((s) => s && s.type === 'knife');
            const fallback = nextGun >= 0 ? nextGun : (nextKnife >= 0 ? nextKnife : medIdx);
            if (fallback !== medIdx) {
              this.selectSlot(fallback, false);
              return;
            }
          }
          this.updateViewWeaponModel();
        }
      }
      if (this.activeSlot >= 0 && this.activeSlot < this.slots.length) {
        this.weapon = this.slots[this.activeSlot] || null;
      }
    }

    selectMedkitSlot() {
      const medIdx = this.slots.findIndex((s) => s && s.type === 'medkit');
      if (medIdx >= 0) {
        this.selectSlot(medIdx, true);
        return true;
      }
      window.chronoAudio.playEmptyClick();
      return false;
    }

    selectSlot(slotIdx, playSound = true) {
      if (slotIdx < 0 || slotIdx >= HOTBAR_SLOT_COUNT) return false;
      if (slotIdx === this.activeSlot) return false;
      this.activeSlot = slotIdx;
      this.weapon = this.slots[slotIdx] || null;
      this.isReloading = false;
      this.reloadTimer = 0;
      this.isAiming = false;
      this.adsBlend = 0;
      this.isKnifeSlashing = false;
      this.knifeSlashProgress = 0;
      this.fireCooldown = Math.min(this.fireCooldown, 0.12);
      if (playSound && window.chronoAudio && typeof window.chronoAudio.playSlotSwitch === 'function') {
        window.chronoAudio.playSlotSwitch();
      }
      this.updateViewWeaponModel();
      updateHUD(true);
      return true;
    }

    swapSlots(idxA, idxB, playSound = true) {
      if (idxA === idxB || idxA < 0 || idxB < 0 || idxA >= HOTBAR_SLOT_COUNT || idxB >= HOTBAR_SLOT_COUNT) return false;
      const tmp = this.slots[idxA];
      this.slots[idxA] = this.slots[idxB];
      this.slots[idxB] = tmp;
      if (this.activeSlot === idxA) {
        this.activeSlot = idxB;
      } else if (this.activeSlot === idxB) {
        this.activeSlot = idxA;
      }
      this.weapon = this.slots[this.activeSlot] || null;
      if (playSound && window.chronoAudio && typeof window.chronoAudio.playSlotSwitch === 'function') {
        window.chronoAudio.playSlotSwitch();
      }
      this.updateViewWeaponModel();
      updateHUD(true);
      return true;
    }

    cycleSlot(delta) {
      const step = delta >= 0 ? 1 : -1;
      const occupied = [];
      for (let i = 0; i < HOTBAR_SLOT_COUNT; i++) {
        if (this.slots[i] !== null) occupied.push(i);
      }
      if (occupied.length >= 2) {
        const curPos = occupied.indexOf(this.activeSlot);
        if (curPos >= 0) {
          const nextPos = (curPos + step + occupied.length) % occupied.length;
          return this.selectSlot(occupied[nextPos], true);
        }
        // Si la casilla activa estaba vacía, ir a la ocupada siguiente en esa dirección
        if (step > 0) {
          const after = occupied.find((idx) => idx > this.activeSlot);
          return this.selectSlot(after !== undefined ? after : occupied[0], true);
        } else {
          let before = -1;
          for (let j = occupied.length - 1; j >= 0; j--) {
            if (occupied[j] < this.activeSlot) { before = occupied[j]; break; }
          }
          return this.selectSlot(before >= 0 ? before : occupied[occupied.length - 1], true);
        }
      }
      const nextIdx = (this.activeSlot + step + HOTBAR_SLOT_COUNT) % HOTBAR_SLOT_COUNT;
      return this.selectSlot(nextIdx, true);
    }

    addWeaponToInventory(rawWeapon, opts = {}) {
      const gun = this._normalizeGunItem(rawWeapon);
      if (!gun) return { added: false };

      // 1. Buscar primera casilla vacía (se permiten armas repetidas en casillas distintas)
      const emptyIdx = this.slots.findIndex((s) => s === null);
      if (emptyIdx >= 0) {
        this.slots[emptyIdx] = gun;
        const cur = this.slots[this.activeSlot];
        const curDry = !!(cur && cur.kind === 'gun' && cur.ammo <= 0 && (cur.reserveAmmo || 0) <= 0 && !this.isReloading);
        const shouldAutoEquip = !!(opts.autoEquip || !cur || curDry || (opts.fromChest && cur.kind !== 'gun'));
        if (shouldAutoEquip) {
          this.selectSlot(emptyIdx, false);
        } else {
          updateHUD(true);
        }
        return { added: true, slotIdx: emptyIdx };
      }

      // 2. Si todas las casillas están llenas, solo reemplazar automáticamente si el arma activa está totalmente seca (0/0)
      const cur = this.slots[this.activeSlot];
      const curDry = !!(cur && cur.kind === 'gun' && cur.ammo <= 0 && (cur.reserveAmmo || 0) <= 0 && !this.isReloading);
      const hasBullets = (gun.ammo > 0 || (gun.reserveAmmo || 0) > 0);
      if (curDry && hasBullets) {
        this.slots[this.activeSlot] = gun;
        this.weapon = gun;
        this.updateViewWeaponModel();
        updateHUD(true);
        return { added: true, swapped: true, slotIdx: this.activeSlot };
      }

      return { added: false };
    }

    startReload() {
      if (!this.weapon || this.weapon.kind !== 'gun' || this.isReloading || gameState !== 'playing') return false;
      const wBase = WEAPONS_BASE[this.weapon.type] || {};
      const max = this.weapon.maxAmmo || wBase.maxAmmo || 6;
      if (this.weapon.ammo >= max) return false;
      
      const reserve = (this.weapon.reserveAmmo !== undefined) ? this.weapon.reserveAmmo : (wBase.reserveAmmo || 60);
      if (reserve <= 0) {
        window.chronoAudio.playEmptyClick();
        if (this.weapon.ammo <= 0) triggerNoAmmoPulse();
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
      if (this.aimCooldown <= 0 && !this.isBulletTime && !brActive) {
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
      this.syncMedkitSlot(true);
      window.chronoAudio.playHeal();
      triggerScreenGreenFlash();
      updateHUD(true);
      return true;
    }

    takeDamage(amount = 18) {
      if (this.invulnTimer > 0 || gameState !== 'playing' || isInSafeZone) return;
      let remaining = Math.max(0, Math.round(amount));
      let hitShield = false;
      let hitHp = false;

      // El Escudo absorbe primero el daño antes de tocar la Vida
      if (this.shield > 0 && remaining > 0) {
        const absorbed = Math.min(this.shield, remaining);
        this.shield = Math.max(0, Math.round(this.shield - absorbed));
        remaining -= absorbed;
        hitShield = true;
      }
      if (remaining > 0) {
        this.hp = Math.max(0, Math.round(this.hp - remaining));
        hitHp = true;
      }
      this.invulnTimer = 0.38;

      window.chronoAudio.playPlayerHurt();
      if (hitHp) {
        triggerScreenRedFlash();
      } else if (hitShield) {
        triggerScreenShieldFlash();
      }
      updateHUD();

      if (this.hp <= 0) {
        triggerPlayerDeath();
      }
    }

    update(dt, isMoving) {
      if (this.invulnTimer > 0) {
        this.invulnTimer -= dt;
      }
      if (this.fireCooldown > 0) {
        this.fireCooldown = Math.max(0, this.fireCooldown - dt);
      }

      this.idleTimer += dt;

      // Disparo continuo al mantener presionado clic izquierdo (o botón táctil de disparo)
      if (((isMouseFireHeld && isPointerLocked) || isTouchFireHeld) && !isSafeZoneModalOpen && gameState === 'playing') {
        if (this.fireCooldown <= 0 && !this.isReloading) {
          this.shoot(true);
        }
      }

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
            const needed = Math.max(0, max - this.weapon.ammo);
            const fill = this.consumeAmmoFromPool(this.weapon.type, needed);
            this.weapon.ammo += fill;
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

      // Perfiles calibrados de posición/ADS/FOV para las 6 armas 3D (medidos al milímetro sobre los .glb en Blender)
      const wKey = (this.weapon && this.weapon.type) ? this.weapon.type : 'fist';
      const adsProfiles = FPSPlayer.WEAPON_3D_PROFILES;
      const prof = adsProfiles[wKey] || adsProfiles.pistol;

      const isGunWeapon = !!(this.weapon && this.weapon.kind === 'gun');
      const wantAds = !!(this.isAiming && isGunWeapon && !this.isReloading && this.weapon.ammo > 0);
      this.adsBlend = THREE.MathUtils.lerp(this.adsBlend, wantAds ? 1 : 0, Math.min(1, dt * 13));
      if (this.adsBlend < 0.002) this.adsBlend = 0;
      if (this.adsBlend > 0.998) this.adsBlend = 1;

      this.reloadBlend = THREE.MathUtils.lerp(this.reloadBlend, this.isReloading ? 1 : 0, Math.min(1, dt * 10));
      this.equipBlend = Math.min(1, this.equipBlend + dt * 4.8);

      // Animación de zoom de cámara FOV y alineación ADS (solo actualiza matriz cuando cambia el FOV)
      let targetFOV = 75;
      if (wantAds) {
        targetFOV = prof.adsFov || 48;
      } else if (this.isSprinting) {
        targetFOV = 80;
      }
      if (Math.abs(camera.fov - targetFOV) > 0.01) {
        camera.fov = THREE.MathUtils.lerp(camera.fov, targetFOV, dt * 14);
        if (Math.abs(camera.fov - targetFOV) <= 0.01) camera.fov = targetFOV;
        camera.updateProjectionMatrix();
      }

      // Control unificado de las 6 Miras Ópticas 3D (mira a través del lente real de cada arma sin cajas sólidas encima)
      const using2DWeapon = !!(window.chronoWeapon2D && typeof window.chronoWeapon2D.shouldUse2D === 'function' && window.chronoWeapon2D.shouldUse2D(this));
      const isOpticLocked = updateWeaponOpticOverlay(this, wKey, wantAds, using2DWeapon);
      if (isOpticLocked !== this._lastSniperScoped) {
        this._lastSniperScoped = isOpticLocked;
        if (!this._fpsCrosshairEl) this._fpsCrosshairEl = document.getElementById('fps-crosshair');
        if (this._fpsCrosshairEl) this._fpsCrosshairEl.style.opacity = isOpticLocked ? '0' : '1';
      }
      if (this.viewWeaponGroup) {
        this.viewWeaponGroup.visible = !using2DWeapon && !isOpticLocked;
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

      // Animación de puño marcial y corte de cuchillo táctico
      if (this.isPunching) {
        this.punchProgress += dt * 5.2;
        if (this.punchProgress >= 1.0) {
          this.isPunching = false;
          this.punchProgress = 0;
        }
      }
      if (this.isKnifeSlashing) {
        this.knifeSlashProgress += dt * 4.4;
        if (this.knifeSlashProgress >= 1.0) {
          this.isKnifeSlashing = false;
          this.knifeSlashProgress = 0;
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
      // Caminar con W solo; correr rápido únicamente al mantener W + Shift Izquierdo (o joystick a fondo en móvil) sin apuntar
      const desktopSprint = !!((keys.KeyW || keys.ArrowUp) && keys.ShiftLeft && moveZ > 0.1 && !this.isAiming);
      const touchSprint = !!(joystick.active && !this.isAiming && (-joystick.dirY > 0.82));
      this.isSprinting = desktopSprint || touchSprint;

      const targetMoveSpeed = this.isSprinting ? this.sprintSpeed : this.walkSpeed;
      this.speed = THREE.MathUtils.lerp(this.speed, targetMoveSpeed, Math.min(1, dt * 10));

      if (inputLen > 0.01) {
        const norm = Math.min(1.0, inputLen) / inputLen;
        moveX *= norm;
        moveZ *= norm;
        if (this.isGrounded) {
          this.bobTimer += dt * (this.isSprinting ? 11.0 : 6.8);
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
        this.feetY = Math.max(brActive ? -5 : 0, nextFeetY);
      }

      this.landDip = THREE.MathUtils.lerp(this.landDip, 0, dt * 12);
      newPos.y = this.feetY + PLAYER_HEIGHT - this.landDip;

      this.position.copy(newPos);
      this.updateCameraTransform();
    }

    updateCameraTransform() {
      cameraRig.position.copy(this.position);
      cameraRig.rotation.y = this.yaw;
      cameraPitchObject.rotation.x = this.pitch + this.cameraShakePitch;
      cameraPitchObject.rotation.z = this.strafeTilt;

      const wKey = (this.weapon && this.weapon.type) ? this.weapon.type : 'fist';
      const prof = FPSPlayer.WEAPON_3D_PROFILES[wKey] || FPSPlayer.WEAPON_3D_PROFILES.pistol;
      const tAds = this.adsBlend || 0;
      const adsEase = tAds * tAds * (3 - 2 * tAds);
      const motionDamp = 1 - adsEase * 0.86;

      const bobX = Math.cos(this.bobTimer * 0.5) * 0.032 * motionDamp;
      const bobY = Math.abs(Math.sin(this.bobTimer)) * 0.026 * motionDamp;
      const bobRotZ = Math.sin(this.bobTimer * 0.5) * 0.038 * motionDamp;
      const bobRotX = Math.sin(this.bobTimer) * 0.024 * motionDamp;

      const idleBreatheY = Math.sin(this.idleTimer * 2.2) * 0.006 * motionDamp;
      const idleBreatheRotX = Math.sin(this.idleTimer * 1.6) * 0.006 * motionDamp;

      // Animación táctica de recarga 3D (inclinación + hundimiento suave) y subida al equipar arma
      const rB = this.reloadBlend || 0;
      const reloadProgress = (this.isReloading && this.reloadDuration > 0)
        ? (1 - this.reloadTimer / this.reloadDuration)
        : 0;
      const reloadMagBump = (this.isReloading && reloadProgress > 0.55 && reloadProgress < 0.82)
        ? Math.sin(((reloadProgress - 0.55) / 0.27) * Math.PI) * 0.032
        : 0;
      const reloadY = -0.11 * rB + reloadMagBump;
      const reloadRotX = 0.24 * rB;
      const reloadRotZ = 0.42 * rB;

      const eqInv = 1 - (this.equipBlend !== undefined ? this.equipBlend : 1);
      const equipY = -0.22 * eqInv * eqInv;
      const equipRotX = -0.35 * eqInv * eqInv;

      // Golpe alterno en puños duales 3D, corte diagonal con cuchillo o golpe estándar
      const viewChild = this.viewWeaponGroup.children[0];
      const isDualFist = !!(viewChild && viewChild.userData && viewChild.userData.isDualFist);
      let punchOffsetX = 0;
      let punchOffsetY = 0;
      let punchOffsetZ = 0;
      let punchRotX = 0;
      let punchRotY = 0;
      let punchRotZ = 0;
      if (this.isKnifeSlashing && wKey === 'knife') {
        // Corte diagonal rápido de derecha a izquierda (alternando ángulo)
        const t = this.knifeSlashProgress;
        const swing = Math.sin(t * Math.PI);
        const dir = this.knifeSlashSide || 1;
        const arc = Math.sin((t - 0.18) * Math.PI * 1.15);
        punchOffsetX = -swing * 0.24 * dir + arc * -0.06 * dir;
        punchOffsetY = Math.sin(t * Math.PI * 2) * 0.045 - swing * 0.03;
        punchOffsetZ = -swing * 0.34;
        punchRotX = -swing * 0.42;
        punchRotY = swing * 0.82 * dir;
        punchRotZ = swing * 0.72 * dir;
      } else if (isDualFist) {
        const pSwing = this.isPunching ? Math.sin(this.punchProgress * Math.PI) : 0;
        const rFist = viewChild.getObjectByName('fist_right');
        const lFist = viewChild.getObjectByName('fist_left');
        if (rFist && rFist.userData.basePos) {
          const rAct = (this.punchHand > 0) ? pSwing : 0;
          rFist.position.set(
            rFist.userData.basePos.x - rAct * 0.14,
            rFist.userData.basePos.y + rAct * 0.06,
            rFist.userData.basePos.z - rAct * 0.44
          );
          rFist.rotation.set(
            rFist.userData.baseRot.x - rAct * 0.25,
            rFist.userData.baseRot.y + rAct * 0.28,
            rFist.userData.baseRot.z - rAct * 0.30
          );
        }
        if (lFist && lFist.userData.basePos) {
          const lAct = (this.punchHand < 0) ? pSwing : 0;
          lFist.position.set(
            lFist.userData.basePos.x + lAct * 0.14,
            lFist.userData.basePos.y + lAct * 0.06,
            lFist.userData.basePos.z - lAct * 0.44
          );
          lFist.rotation.set(
            lFist.userData.baseRot.x - lAct * 0.25,
            lFist.userData.baseRot.y - lAct * 0.28,
            lFist.userData.baseRot.z + lAct * 0.30
          );
        }
      } else if (this.isPunching) {
        const pSwing = Math.sin(this.punchProgress * Math.PI);
        punchOffsetZ = pSwing * -0.58;
        punchRotY = pSwing * 0.32;
        punchRotZ = pSwing * -0.25;
      }

      const currX = THREE.MathUtils.lerp(prof.hip[0], prof.ads[0], adsEase);
      const currY = THREE.MathUtils.lerp(prof.hip[1], prof.ads[1], adsEase);
      const currZ = THREE.MathUtils.lerp(prof.hip[2], prof.ads[2], adsEase);

      const baseRotX = THREE.MathUtils.lerp(prof.hipRot[0], prof.adsRot[0], adsEase);
      const baseRotY = THREE.MathUtils.lerp(prof.hipRot[1], prof.adsRot[1], adsEase);
      const baseRotZ = THREE.MathUtils.lerp(prof.hipRot[2], prof.adsRot[2], adsEase);

      const recoilDamp = 1 - adsEase * 0.42;

      this.viewWeaponGroup.position.set(
        currX + bobX + this.swayX * motionDamp + this.recoilX * recoilDamp + punchOffsetX,
        currY - bobY + idleBreatheY + this.swayY * motionDamp + reloadY + equipY + punchOffsetY,
        currZ + this.recoilZ * recoilDamp + punchOffsetZ
      );

      this.viewWeaponGroup.rotation.set(
        baseRotX + this.recoilRot * recoilDamp + bobRotX + idleBreatheRotX + reloadRotX + equipRotX + punchRotX,
        baseRotY + punchRotY,
        baseRotZ + bobRotZ + this.swayRotZ * motionDamp + punchRotZ + reloadRotZ
      );
    }

    destroy() {
      hideWeaponOpticOverlay();
      this._lastSniperScoped = false;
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

      const curWType = this.weapon ? this.weapon.type : 'fist';
      const curSkin = getWeaponSkin(curWType);
      if (!this.weapon) {
        const model = createWeaponMesh3D('fist', true, currentGlobalTheme, curSkin);
        this.viewWeaponGroup.add(model);
      } else {
        const model = createWeaponMesh3D(this.weapon.type, true, currentGlobalTheme, curSkin);
        this.viewWeaponGroup.add(model);
      }
      this.equipBlend = 0;
      // Sincronizar luz de contorno (rim light) del arma 3D con la skin equipada en ESTA arma
      if (typeof viewmodelRimLight !== 'undefined' && viewmodelRimLight) {
        const skinMeta = SKINS_DATA[curSkin];
        const skinRimHex = (skinMeta && skinMeta.neonHex) ? skinMeta.neonHex : 0x38e8ff;
        viewmodelRimLight.color.setHex(skinRimHex);
      }
      triggerReticlePulse();
    }

    shoot(isAutoRepeat = false) {
      if (this.isReloading) return false;
      if (this.fireCooldown > 0) return false;

      // Casilla de Botiquín: un clic cura +40 (sin repetir al mantener pulsado)
      if (this.weapon && this.weapon.type === 'medkit') {
        if (isAutoRepeat) return false;
        this.fireCooldown = MEDKIT_ITEM_BASE.fireRate;
        return this.useMedkit();
      }

      // Casilla de Cuchillo Táctico: corte rápido continuo si se mantiene clic izquierdo
      if (this.weapon && this.weapon.type === 'knife') {
        this.fireCooldown = KNIFE_ITEM_BASE.fireRate;
        this.knifeSlash();
        return true;
      }

      if (this.weapon && this.weapon.kind === 'gun' && this.weapon.ammo > 0) {
        const wBase = WEAPONS_BASE[this.weapon.type] || {};
        this.fireCooldown = this.weapon.fireRate || wBase.fireRate || 0.20;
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
        const curGunSkin = getWeaponSkin(this.weapon.type);
        const isCustomSkin = (curGunSkin !== 'skin_default');
        const customSkinNeon = (SKINS_DATA[curGunSkin] && SKINS_DATA[curGunSkin].neonHex) ? SKINS_DATA[curGunSkin].neonHex : null;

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

        const dmgMult = this.weapon.damageMult || 1.0;
        const wRarity = this.weapon.rarity || 'common';

        if (this.weapon.type === 'pistol') {
          const col = bulletColor || pal.bulletHex;
          bullets.push(new Bullet3D(spawnPos, shootDir, 48, false, 'pistol', col, dmgMult, wRarity));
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
            bullets.push(new Bullet3D(spawnPos, spreadDir, 44 + Math.random() * 6, false, 'shotgun', col, dmgMult, wRarity, i, count));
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
          bullets.push(new Bullet3D(spawnPos, spreadDir, 58, false, 'smg', col, dmgMult, wRarity));
          window.chronoAudio.playRifle();
          triggerMuzzleLight(col);

        } else if (this.weapon.type === 'rifle') {
          const col = bulletColor || 0x10b981;
          const spreadDir = shootDir.clone();
          spreadDir.x += (Math.random() - 0.5) * 0.035;
          spreadDir.y += (Math.random() - 0.5) * 0.035;
          spreadDir.z += (Math.random() - 0.5) * 0.035;
          spreadDir.normalize();
          bullets.push(new Bullet3D(spawnPos, spreadDir, 62, false, 'rifle', col, dmgMult, wRarity));
          window.chronoAudio.playRifle();
          triggerMuzzleLight(col);

        } else if (this.weapon.type === 'sniper') {
          const col = bulletColor || 0xa855f7;
          bullets.push(new Bullet3D(spawnPos, shootDir, 95, false, 'sniper', col, dmgMult, wRarity));
          window.chronoAudio.playSniper();
          triggerMuzzleLight(col);

        } else if (this.weapon.type === 'plasma') {
          const col = bulletColor || 0x2fe0d0; // cian cronal (combina con el cañón de plasma nuevo)
          bullets.push(new Bullet3D(spawnPos, shootDir, 34, false, 'plasma', col, dmgMult, wRarity));
          window.chronoAudio.playPlasma();
          triggerMuzzleLight(col);
        }

        if (!using2DWeapon && this.weapon.type !== 'fist' && this.weapon.type !== 'plasma') {
          ejectedShells.push(new EjectedShell3D(spawnPos, shootDir, this.weapon.type !== 'shotgun'));
        }

        updateHUD();
        // Si se acabó el cargador: recargar automáticamente si queda reserva; si no queda nada, el arma SIGUE en manos con aviso SIN MUNICIÓN
        if (this.weapon.ammo <= 0) {
          const reserve = (this.weapon.reserveAmmo !== undefined) ? this.weapon.reserveAmmo : 0;
          if (reserve > 0 && typeof this.startReload === 'function') {
            this.startReload();
          } else {
            updateHUD(true);
            triggerNoAmmoPulse();
          }
        }
        return true;
      } else if (this.weapon && this.weapon.kind === 'gun' && this.weapon.ammo <= 0) {
        const reserve = (this.weapon.reserveAmmo !== undefined) ? this.weapon.reserveAmmo : 0;
        if (reserve > 0 && typeof this.startReload === 'function') {
          return this.startReload();
        }
        if (isAutoRepeat) return false;
        this.fireCooldown = 0.38;
        // Disparo en seco (0 / 0): el arma PERMANECE en las manos, suena clic vacío, sale humo del cañón y parpadea "SIN MUNICIÓN"
        window.chronoAudio.playEmptyClick();
        this.recoilZ = Math.max(this.recoilZ, 0.036);
        this.recoilRot = Math.max(this.recoilRot, 0.045);

        const using2DWeapon = !!(window.chronoWeapon2D && window.chronoWeapon2D.shouldUse2D(this));
        if (using2DWeapon && typeof window.chronoWeapon2D.onDryFire === 'function') {
          window.chronoWeapon2D.onDryFire(this, canvas);
        } else {
          const dryDir = new THREE.Vector3();
          camera.getWorldDirection(dryDir);
          const dryOrigin = new THREE.Vector3();
          camera.getWorldPosition(dryOrigin);
          dryOrigin.addScaledVector(dryDir, 0.72);
          const rightVec = new THREE.Vector3(1, 0, 0).applyQuaternion(camera.quaternion);
          const upVec = new THREE.Vector3(0, 1, 0).applyQuaternion(camera.quaternion);
          if (!this.isAiming) {
            dryOrigin.addScaledVector(rightVec, 0.22);
            dryOrigin.addScaledVector(upVec, -0.14);
          } else {
            dryOrigin.addScaledVector(upVec, -0.06);
          }
          for (let s = 0; s < 4; s++) {
            smokeParticles.push(new SmokeParticle3D(dryOrigin, dryDir, true));
          }
        }
        updateHUD(true);
        triggerNoAmmoPulse();
        return false;
      } else {
        this.fireCooldown = 0.30;
        this.punch();
        return true;
      }
    }

    knifeSlash() {
      this.isKnifeSlashing = true;
      this.knifeSlashProgress = 0;
      this.knifeSlashSide = -(this.knifeSlashSide || 1);
      if (window.chronoAudio && typeof window.chronoAudio.playKnifeSlash === 'function') {
        window.chronoAudio.playKnifeSlash();
      } else {
        window.chronoAudio.playMelee();
      }

      const lookDir = new THREE.Vector3();
      camera.getWorldDirection(lookDir);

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

      const slashRange = KNIFE_ITEM_BASE.range || 3.25;
      for (let i = enemies.length - 1; i >= 0; i--) {
        const en = enemies[i];
        const dx = en.position.x - pX;
        const dz = en.position.z - pZ;
        const dy = Math.abs((en.position.y || 0) - (this.feetY || 0));
        if (dy > 2.2) continue;
        const horizDist = Math.hypot(dx, dz);

        if (horizDist <= slashRange) {
          const toEnemyH = new THREE.Vector2(dx, dz);
          const lenSq = toEnemyH.lengthSq();
          let dotH = 1.0;
          if (lenSq > 0.0001) {
            toEnemyH.multiplyScalar(1 / Math.sqrt(lenSq));
            dotH = lookH.dot(toEnemyH);
          }
          const minDot = horizDist < 1.65 ? 0.05 : 0.35;
          if (dotH >= minDot && horizDist < closestDist) {
            closestDist = horizDist;
            closestEnemy = en;
            closestIndex = i;
          }
        }
      }

      if (closestEnemy) {
        closestEnemy.position.x += lookH.x * 0.24;
        closestEnemy.position.z += lookH.y * 0.24;
        resolveCircleAABBCollision(closestEnemy.position, closestEnemy.radius, 'x', closestEnemy.position.y);
        resolveCircleAABBCollision(closestEnemy.position, closestEnemy.radius, 'z', closestEnemy.position.y);

        closestEnemy.telegraphTimer = 0;
        if (closestEnemy.laserLine) closestEnemy.laserLine.visible = false;
        closestEnemy.cooldownTimer = Math.max(closestEnemy.cooldownTimer, 0.85);

        const hitPos = closestEnemy.position.clone();
        hitPos.y += 1.2;
        for (let s = 0; s < 6; s++) {
          sparkParticles.push(new SparkParticle3D(hitPos, lookDir, 0x38e8ff));
        }
        if (typeof triggerHitmarker === 'function') triggerHitmarker();

        if (closestEnemy.takeDamage(KNIFE_ITEM_BASE.damage || 75, lookDir)) {
          enemies.splice(closestIndex, 1);
          checkVictory();
        }
      }
    }

    punch() {
      if (this.isPunching) return;
      this.isPunching = true;
      this.punchProgress = 0;
      this.punchHand = -(this.punchHand || 1);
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

    dropWeaponAtSlot(slotIdx = this.activeSlot) {
      if (slotIdx < 0 || slotIdx >= HOTBAR_SLOT_COUNT) return false;
      const gun = this.slots[slotIdx];
      // Solo se sueltan armas de fuego (nunca el cuchillo ni el botiquín)
      if (!gun || gun.kind !== 'gun') return false;

      const lookDir = new THREE.Vector3();
      camera.getWorldDirection(lookDir);
      let fwdX = lookDir.x;
      let fwdZ = lookDir.z;
      const hLen = Math.hypot(fwdX, fwdZ);
      if (hLen > 0.001) {
        fwdX /= hLen;
        fwdZ /= hLen;
      } else {
        fwdX = 0;
        fwdZ = -1;
      }

      let sx = this.position.x + fwdX * 1.15;
      let sz = this.position.z + fwdZ * 1.15;
      if (currentRoomBounds) {
        const margin = 0.65;
        sx = Math.max(currentRoomBounds.minX + margin, Math.min(currentRoomBounds.maxX - margin, sx));
        sz = Math.max(currentRoomBounds.minZ + margin, Math.min(currentRoomBounds.maxZ - margin, sz));
      }
      const floorY = getSupportHeightAt(sx, sz, 0.35, Math.max(0, this.feetY));
      const dropped = new GroundWeapon3D(
        sx,
        sz,
        gun.type,
        gun.name,
        gun.ammo,
        gun.maxAmmo,
        0.55,
        0, // La munición de reserva se conserva en la mochila por calibre (evita perder o duplicar balas)
        floorY,
        gun.rarity || 'common'
      );
      dropped.hopAnim = 0.42;
      groundWeapons.push(dropped);

      if (window.chronoAudio && typeof window.chronoAudio.playSlotSwitch === 'function') {
        window.chronoAudio.playSlotSwitch();
      } else {
        window.chronoAudio.playThrow();
      }
      this.slots[slotIdx] = null;
      if (slotIdx === this.activeSlot) {
        this.isAiming = false;
        this.adsBlend = 0;
        this.isReloading = false;
        this.reloadTimer = 0;
        this.weapon = null; // La casilla queda libre hasta recoger otra arma o cambiar de casilla
        this.updateViewWeaponModel();
      }
      updateHUD(true);
      return true;
    }

    dropWeapon() {
      return this.dropWeaponAtSlot(this.activeSlot);
    }

    throwWeapon() {
      // Solo se lanzan armas de fuego (nunca el cuchillo ni el botiquín)
      if (!this.weapon || this.weapon.kind !== 'gun') return;

      const shootDir = new THREE.Vector3();
      camera.getWorldDirection(shootDir);

      const spawnPos = new THREE.Vector3();
      camera.getWorldPosition(spawnPos);
      spawnPos.addScaledVector(shootDir, 0.72);
      spawnPos.y -= 0.10;

      const thrown = new ThrownWeapon3D(spawnPos, shootDir, 24, this.weapon);
      thrownWeapons.push(thrown);

      window.chronoAudio.playThrow();
      this.isAiming = false;
      this.adsBlend = 0;
      this.isReloading = false;
      this.reloadTimer = 0;
      this.slots[this.activeSlot] = null;
      this.weapon = null; // La casilla queda libre (puños hasta recoger otra arma o cambiar con la rueda)
      this.updateViewWeaponModel();
      updateHUD(true);
    }

    pickupGroundWeapon(gw) {
      if (!gw || gw.pickupDelay > 0) return false;
      const idx = groundWeapons.indexOf(gw);
      if (idx < 0) return false;

      const bonusReserve = Math.max(0, gw.reserveAmmo || 0);
      const incoming = createWeaponInstance(gw.type, gw.rarity || 'common', {
        ammo: gw.ammo,
        reserveAmmo: (this.ammoPool && this.ammoPool[gw.type] !== undefined) ? this.ammoPool[gw.type] : 0
      });

      const res = this.addWeaponToInventory(incoming, { autoEquip: false });
      if (res.added) {
        if (bonusReserve > 0) this.addAmmoToPool(gw.type, bonusReserve);
        this.syncGunReservesFromPool();
        gw.destroy();
        groundWeapons.splice(idx, 1);
        window.chronoAudio.playPickup();
        updateHUD(true);
        return true;
      }

      // Si todas las casillas están llenas y el jugador sostiene un arma de fuego, intercambiarla limpiamente
      if (this.weapon && this.weapon.kind === 'gun') {
        const oldGun = this.weapon;
        const dropX = gw.position.x;
        const dropZ = gw.position.z;
        const dropY = gw.baseY || 0;
        const swapped = this._normalizeGunItem(incoming);
        this.slots[this.activeSlot] = swapped;
        this.weapon = swapped;
        if (bonusReserve > 0) this.addAmmoToPool(gw.type, bonusReserve);
        this.syncGunReservesFromPool();
        this.isReloading = false;
        this.reloadTimer = 0;
        this.isAiming = false;
        this.adsBlend = 0;

        gw.destroy();
        groundWeapons.splice(idx, 1);

        const droppedOld = new GroundWeapon3D(
          dropX,
          dropZ,
          oldGun.type,
          oldGun.name,
          oldGun.ammo,
          oldGun.maxAmmo,
          0.55,
          0,
          dropY,
          oldGun.rarity || 'common'
        );
        droppedOld.hopAnim = 0.35;
        groundWeapons.push(droppedOld);

        this.updateViewWeaponModel();
        window.chronoAudio.playPickup();
        updateHUD(true);
        return true;
      }

      window.chronoAudio.playEmptyClick();
      return false;
    }
  }

  // Perfiles calibrados de posición en cadera (hip) y elevación al ojo (ADS) para las 6 armas 3D (.glb) + cuchillo + botiquín
  // Nota: NO modifica WEAPON_GLB_CONFIG para mantener intactas las posturas de las manos 3D con esqueleto de Claude
  FPSPlayer.WEAPON_3D_PROFILES = {
    fist:    { hip: [0.27, -0.22, -0.50], hipRot: [0.03, 0.00, 0.00],   ads: [0.27, -0.22, -0.50], adsRot: [0, 0, 0], adsFov: 75 },
    knife:   { hip: [0.23, -0.135, -0.42], hipRot: [0.14, 0.28, -0.10],  ads: [0.23, -0.135, -0.42], adsRot: [0.14, 0.28, -0.10], adsFov: 75 },
    medkit:  { hip: [0.20, -0.24, -0.48], hipRot: [0.14, -0.26, 0.06],  ads: [0.20, -0.24, -0.48], adsRot: [0.14, -0.26, 0.06], adsFov: 75 },
    pistol:  { hip: [0.23, -0.21, -0.47], hipRot: [0.02, 0.06, -0.03],  ads: [0.00, -0.105, -0.34], adsRot: [0, 0, 0], adsFov: 58 },
    smg:     { hip: [0.26, -0.22, -0.53], hipRot: [0.02, 0.07, -0.03],  ads: [0.00, -0.105, -0.34], adsRot: [0, 0, 0], adsFov: 50 },
    rifle:   { hip: [0.27, -0.22, -0.56], hipRot: [0.02, 0.07, -0.03],  ads: [0.00, -0.102, -0.33], adsRot: [0, 0, 0], adsFov: 38 },
    shotgun: { hip: [0.28, -0.23, -0.58], hipRot: [0.02, 0.06, -0.03],  ads: [0.00, -0.098, -0.36], adsRot: [0, 0, 0], adsFov: 56 },
    sniper:  { hip: [0.30, -0.23, -0.60], hipRot: [0.02, 0.06, -0.03],  ads: [0.00, -0.108, -0.32], adsRot: [0, 0, 0], adsFov: 22 },
    plasma:  { hip: [0.31, -0.24, -0.58], hipRot: [0.02, 0.06, -0.03],  ads: [0.00, -0.104, -0.34], adsRot: [0, 0, 0], adsFov: 46 }
  };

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
          // Alinear encoding de texturas de enemigos con el renderer Linear (evita oscurecimiento/distorsión sRGB)
          root.traverse((o) => {
            if (!o.isMesh && !o.isSkinnedMesh) return;
            const mats = Array.isArray(o.material) ? o.material : [o.material];
            mats.forEach((m) => {
              if (!m) return;
              if (m.map) { m.map.encoding = THREE.LinearEncoding; m.map.needsUpdate = true; }
              if (m.emissiveMap) { m.emissiveMap.encoding = THREE.LinearEncoding; m.emissiveMap.needsUpdate = true; }
            });
          });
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
          scheduleBackgroundGPUWarmup();
        }
        resolve();
      };

      const onError = (err) => {
        console.warn(`No se pudo cargar ${spec.key}, usando respaldo:`, err);
        resolve();
      };

      // Usar el paquete Base64 si está disponible con decodificación asíncrona nativa (cero trabón en el hilo principal)
      if (window.CHRONO_ENEMY_GLB_BASE64 && window.CHRONO_ENEMY_GLB_BASE64[spec.key]) {
        decodeBase64Fast(window.CHRONO_ENEMY_GLB_BASE64[spec.key])
          .then((buf) => {
            try {
              loader.parse(buf, '', onLoaded, onError);
            } catch (parseErr) {
              console.warn(`Error parseando bundle Base64 de ${spec.key}, intentando carga HTTP:`, parseErr);
              loader.load(spec.file, onLoaded, undefined, onError);
            }
          })
          .catch(() => loader.load(spec.file, onLoaded, undefined, onError));
        return;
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
      hpFillGeo,
      shadowGeo: new THREE.CircleGeometry(0.50, 12),
      shadowMat: new THREE.MeshBasicMaterial({ color: 0x060a14, transparent: true, opacity: 0.34, depthWrite: false })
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
      // Temporizadores escalonados de IA (evita 11 sondeos de colisión/frame en todos los soldados a la vez)
      this._steerTimer = Math.random() * 0.11;
      this._cachedSteerAngle = null;
      this._losTimer = Math.random() * 0.08;
      this._cachedLOS = false;

      // Escalado por dificultad seleccionada + Sector infinito
      const isHeavy = this.modelType === 'soldadoGris';
      const diffSpeed = (currentDifficultyConfig && currentDifficultyConfig.enemySpeedMod) ? currentDifficultyConfig.enemySpeedMod : 1.0;
      const diffHp    = (currentDifficultyConfig && currentDifficultyConfig.enemyHpMod) ? currentDifficultyConfig.enemyHpMod : 1.0;
      const sectorSpeed = 1 + Math.max(0, currentSector - 1) * 0.12;
      const sectorHp    = 1 + Math.max(0, currentSector - 1) * 0.25;
      const totalMod = currentMapDifficultyMod * diffSpeed * sectorSpeed;

      this.speed = (this.isBoss ? 3.55 : (isHeavy ? 3.85 : 4.25)) * totalMod;
      this.radius = this.isBoss ? 0.72 : (isHeavy ? 0.58 : 0.52);
      this.hitboxHeight = (isHeavy ? 1.94 : 1.82) * (this.isBoss ? 1.28 : 1.0);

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

      this.weaponRarity = 'common';
      this.isRigged = false;
      this.mixer = null;
      this.actions = {};
      this.currentAnim = null;
      this.soldierMats = [];
      this.rightHandBone = null;
      this.gunMount = null;
      this.heldGun = null;
      this.fallbackGroup = null;
      this._lodAnimAccum = 0;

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
      const gun = createWeaponMesh3D(this.weaponType, false, 'crimson', 'skin_default');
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
          if (isBossMat) {
            newMat = oldMat.clone();
            if (isSkinned) newMat.skinning = true;
            if (newMat.isMeshStandardMaterial) {
              newMat.roughness = 0.42;
              newMat.metalness = 0.36;
              newMat.color.setHex(0xffe0a3);
              newMat.emissive = new THREE.Color(0x6b2c08);
              newMat.emissiveIntensity = 0.28;
              newMat.userData.baseEmissiveHex = 0x6b2c08;
              newMat.userData.baseEmissiveIntensity = 0.28;
            }
          } else {
            // MeshLambertMaterial con textura original (encoding Linear ya alineado) + relleno emisivo mínimo
            const emInt = isNegro ? 0.08 : 0.05;
            newMat = new THREE.MeshLambertMaterial({
              map: oldMat.map,
              color: oldMat.color ? oldMat.color.clone() : new THREE.Color(0xffffff),
              emissive: new THREE.Color(0xffffff),
              emissiveMap: oldMat.map,
              emissiveIntensity: emInt,
              skinning: !!isSkinned
            });
            newMat.userData.baseEmissiveHex = 0xffffff;
            newMat.userData.baseEmissiveIntensity = emInt;
          }
        } else if (oldMat && oldMat.isMaterial) {
          newMat = new THREE.MeshLambertMaterial({
            color: oldMat.color ? oldMat.color.clone() : new THREE.Color(0x1a1d24),
            emissive: oldMat.emissive ? oldMat.emissive.clone() : new THREE.Color(0x050608),
            emissiveIntensity: oldMat.emissiveIntensity || 0.12,
            skinning: !!isSkinned
          });
          newMat.userData.baseEmissiveHex = newMat.emissive.getHex();
          newMat.userData.baseEmissiveIntensity = newMat.emissiveIntensity;
        } else {
          newMat = new THREE.MeshLambertMaterial({
            color: 0x1a1d24,
            emissive: 0x050608,
            emissiveIntensity: 0.15,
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
          // Sombras de contacto ligeras en los pies en lugar de skinning doble al shadowMap cada frame
          obj.castShadow = false;
          obj.receiveShadow = false;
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

      // Sombra de contacto ligera en el suelo bajo los pies del soldado (0 costo de shadowMap)
      const sharedGeosForShadow = getSharedEnemyGeos();
      if (sharedGeosForShadow.shadowGeo && sharedGeosForShadow.shadowMat) {
        const contactShadow = new THREE.Mesh(sharedGeosForShadow.shadowGeo, sharedGeosForShadow.shadowMat);
        contactShadow.rotation.x = -Math.PI / 2;
        contactShadow.position.y = 0.025;
        if (this.isBoss) contactShadow.scale.setScalar(1.3);
        this.mesh.add(contactShadow);
      }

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
      const heldGun = createWeaponMesh3D(displayGunType, false, this.isBoss ? 'gold' : 'crimson', 'skin_default');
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

        // Compensar exactamente el desplazamiento de la empuñadura de cada .glb en la palma derecha del soldado
        if (!isPlusZWeapon) {
          const enemyGripOffsets = {
            pistol:  { y: 0.080, z: 0.065 },
            smg:     { y: 0.060, z: 0.070 },
            rifle:   { y: 0.070, z: 0.135 },
            shotgun: { y: 0.060, z: 0.185 },
            sniper:  { y: 0.080, z: 0.185 },
            plasma:  { y: 0.080, z: 0.135 }
          };
          const gOff = enemyGripOffsets[displayGunType];
          if (gOff) {
            heldGun.position.y += gOff.y;
            heldGun.position.z += gOff.z;
          }
        }

        gunMount.add(heldGun);
        this.rightHandBone.add(gunMount);
        this.gunMount = gunMount;
        this._invHandInMeshQuat = invHandInMeshQuat.clone();
      } else {
        heldGun.scale.setScalar(0.94);
        if (!isPlusZWeapon) heldGun.rotation.y = Math.PI;
        heldGun.position.set(0.32, 1.25, 0.48);
        this.mesh.add(heldGun);
      }
      return true;
    }

    // Cambia el arma equipada del bot en tiempo real (modelo 3D en mano + cadencia + cargador + rareza)
    equipWeapon(weaponType, rarity = 'common') {
      if (!weaponType || !WEAPONS_BASE[weaponType]) return;
      this.weaponType = weaponType;
      this.weaponRarity = (rarity && WEAPON_RARITIES[rarity]) ? rarity : 'common';

      const rDef = getRarityDef(this.weaponRarity);
      const fireMult = rDef.fireRateMult || 1.0;
      const baseTele = weaponType === 'sniper' ? 0.62 : (weaponType === 'smg' ? 0.38 : (weaponType === 'rifle' ? 0.42 : (weaponType === 'plasma' ? 0.56 : 0.52)));
      const baseCool = weaponType === 'smg' ? 0.72 : (weaponType === 'rifle' ? 0.78 : (weaponType === 'sniper' ? 1.38 : (weaponType === 'plasma' ? 1.18 : 0.96)));
      this.telegraphDuration = Math.max(0.24, baseTele * fireMult);
      this.cooldownDuration = Math.max(0.45, baseCool * fireMult);
      this.maxAmmoInMag = weaponType === 'plasma' ? 4 : (weaponType === 'sniper' ? 5 : (weaponType === 'smg' || weaponType === 'rifle' ? 8 : 6));
      this.ammoInMag = this.maxAmmoInMag;
      this.isReloading = false;
      this.reloadTimer = 0;

      // Reemplazar visualmente el arma 3D en la mano del soldado
      if (this.heldGun && this.heldGun.parent) {
        this.heldGun.parent.remove(this.heldGun);
      }
      const displayGunType = (weaponType === 'boss') ? 'plasma' : weaponType;
      const themeColor = (this.weaponRarity === 'legendary' || this.isBoss) ? 'gold' : 'crimson';
      const newGun = createWeaponMesh3D(displayGunType, false, themeColor, 'skin_default');
      this.heldGun = newGun;
      const isPlusZWeapon = !!(newGun.userData && newGun.userData.muzzleForwardSign === 1);

      if (this.isRigged && this.gunMount && this._invHandInMeshQuat) {
        const targetInMeshQuat = new THREE.Quaternion().setFromEuler(
          new THREE.Euler(0, isPlusZWeapon ? 0 : Math.PI, 0, 'YXZ')
        );
        this.gunMount.quaternion.copy(this._invHandInMeshQuat).multiply(targetInMeshQuat);
        if (!isPlusZWeapon) {
          const enemyGripOffsets = {
            pistol:  { y: 0.080, z: 0.065 },
            smg:     { y: 0.060, z: 0.070 },
            rifle:   { y: 0.070, z: 0.135 },
            shotgun: { y: 0.060, z: 0.185 },
            sniper:  { y: 0.080, z: 0.185 },
            plasma:  { y: 0.080, z: 0.135 }
          };
          const gOff = enemyGripOffsets[displayGunType];
          if (gOff) {
            newGun.position.y += gOff.y;
            newGun.position.z += gOff.z;
          }
        }
        this.gunMount.add(newGun);
      } else if (this.fallbackGroup) {
        newGun.scale.setScalar(0.92);
        if (!isPlusZWeapon) newGun.rotation.y = Math.PI;
        newGun.position.set(0.35, 1.2, 0.45);
        this.fallbackGroup.add(newGun);
      } else if (this.mesh) {
        newGun.scale.setScalar(0.94);
        if (!isPlusZWeapon) newGun.rotation.y = Math.PI;
        newGun.position.set(0.32, 1.25, 0.48);
        this.mesh.add(newGun);
      }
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

    takeDamage(amount = 22, impactDir = null, hitZone = 'body', hitWorldPos = null) {
      if (this.isDying) return false;
      if (brActive && !this.brHitByBot) { this.brLastAttacker = 'player'; this.brAlert = true; }
      const isHeadshot = (hitZone === 'head');
      const actualDmg = Math.max(1, Math.round(amount));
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
        ejectFromRampUnderWedge(this.position, this.radius, this.position.y);
        if (currentRoomBounds) {
          this.position.x = Math.max(currentRoomBounds.minX, Math.min(currentRoomBounds.maxX, this.position.x));
          this.position.z = Math.max(currentRoomBounds.minZ, Math.min(currentRoomBounds.maxZ, this.position.z));
        }
        const debrisOrigin = hitWorldPos ? hitWorldPos.clone() : this.position.clone().add(new THREE.Vector3(0, 1.2, 0));
        for (let d = 0; d < 5; d++) {
          debrisParticles.push(new DebrisParticle3D(debrisOrigin, impactDir.clone().negate()));
        }
      }

      if (!this.brHitByBot || (player && this.position.distanceTo(player.position) < 30)) window.chronoAudio.playEnemyHurt();
      const markerPos = hitWorldPos ? hitWorldPos.clone() : this.position.clone().add(new THREE.Vector3(0, isHeadshot ? (this.hitboxHeight || 1.82) * 0.92 : 1.35, 0));
      if (!this.brHitByBot) triggerHitmarker(actualDmg, markerPos, isHeadshot, false, hitZone);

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
      const distP = (brActive && player) ? this.position.distanceTo(player.position) : 0;
      if (!this.brHitByBot || distP < 48) {
        window.chronoAudio.playCrystalShatter();
      }

      // Recompensa inmediata en monedas por cada soldado abatido (+5 Negro / +8 Heavy / +120 Jefe Final!)
      const killReward = this.isBoss ? 45 : ((this.modelType === 'soldadoGris') ? 4 : 2);
      if (!this.brHitByBot) awardMatchCoins(killReward, this.isBoss ? 'JEFE' : (this.modelType === 'soldadoGris' ? 'HEAVY' : 'BAJA'));
      if (this.isBoss) updateBossHUD(true);

      // Soltar arma cargada al suelo en el mismo piso del soldado (con tope sano en BR)
      if (!brActive || groundWeapons.length < 105) {
        dropEnemyWeapon3D(this);
      }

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

        if (!brActive || distP < 60) {
          const origin = this.position.clone().add(new THREE.Vector3(0, 1.1, 0));
          for (let s = 0; s < 8; s++) {
            sparkParticles.push(new SparkParticle3D(origin, impactDir || new THREE.Vector3(0, 1, 0)));
          }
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
      if (brActive && brMap) {
        const brTarget = getBattleRoyaleBotTarget(this, pPos);
        if (brTarget) return brTarget;
      }
      const playerFeetY = (brActive && this.brTargetBot) ? this.brTargetBot.position.y
        : ((player && player.feetY !== undefined) ? player.feetY : Math.max(0, pPos.y - PLAYER_HEIGHT));
      // En la isla la "altura de piso" se mide sobre el terreno (las lomas no cuentan como 2.º piso)
      const enemyGroundY = (brActive && brMap) ? brMap.heightAt(this.position.x, this.position.z) : 0;
      const playerGroundY = (brActive && brMap) ? brMap.heightAt(pPos.x, pPos.z) : 0;
      const enemyUpper = this.position.y - enemyGroundY > 1.5;
      const playerUpper = playerFeetY - playerGroundY > 1.5;

      // Comprobar si ya estamos subiendo/bajando una rampa
      let currentRamp = null;
      for (let i = 0; i < walkableRamps.length; i++) {
        const r = walkableRamps[i];
        if (this.position.x >= r.minX - 0.15 && this.position.x <= r.maxX + 0.15 &&
            this.position.z >= r.minZ - 0.25 && this.position.z <= r.maxZ + 0.25 &&
            this.position.y - enemyGroundY > 0.25 && this.position.y - enemyGroundY < 5.0) {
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
          if (!brActive && this.position.z < -8.6 && r.topZ > -8.0) {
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
      const distToRealPlayer = (brActive && player)
        ? Math.hypot(player.position.x - this.position.x, player.position.z - this.position.z)
        : 0;
      const isFarBRBot = brActive && distToRealPlayer > 85;
      const isCulledBRBot = brActive && distToRealPlayer > 165;
      if (this.mesh) this.mesh.visible = !isCulledBRBot;

      // Avanzar animaciones del esqueleto sincronizadas con el Bullet-Time (con LOD y culling lejano en BR)
      if (this.mixer && !isCulledBRBot) {
        if (isFarBRBot) {
          this._lodAnimAccum += scaledDt;
          if (this._lodAnimAccum >= 0.068) {
            this.mixer.update(this._lodAnimAccum);
            this._lodAnimAccum = 0;
          }
        } else {
          this.mixer.update(scaledDt);
        }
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

      // En Battle Royale: lógica inteligente de cofres, armas del suelo, cambio de arma y botiquines
      if (brActive && brState) {
        updateBattleRoyaleBotBrain(this, dt, scaledDt, distToRealPlayer);
        if (this.isDying || !this.mesh) return;
      }

      // En la isla cada bot apunta a su objetivo: el jugador u otro bot
      const pPos = brActive ? getBattleRoyaleAimPoint(this) : player.position;
      const dx = pPos.x - this.position.x;
      const dz = pPos.z - this.position.z;
      const distToPlayer = Math.sqrt(dx * dx + dz * dz);

      // Comprobar línea de visión directa en 3D con caché (LOD en bots lejanos de BR)
      this._losTimer -= dt;
      if (this._losTimer <= 0) {
        this._losTimer = isFarBRBot ? 0.24 : 0.085;
        if (brActive && distToPlayer > getBattleRoyaleBotRange(this) + 4) {
          this._cachedLOS = false;
        } else {
          _enemyRayStart.set(this.position.x, this.position.y + 1.45, this.position.z);
          _enemyRayTarget.set(pPos.x, pPos.y - 0.15, pPos.z);
          this._cachedLOS = checkLineOfSight3D(_enemyRayStart, _enemyRayTarget);
        }
      }
      let hasLOS = this._cachedLOS;
      if (brActive && hasLOS && distToPlayer > getBattleRoyaleBotRange(this)) hasLOS = false;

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
      if (distToNav > desiredDist && scaledDt > 0.0004) {
        this._steerTimer -= dt;
        if (this._steerTimer <= 0 || this._cachedSteerAngle === null) {
          this._steerTimer = isFarBRBot ? 0.24 : 0.11;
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
              const alignBonus = Math.cos(offsets[i]) * 1.5;
              const sideBias = (offsets[i] * s > 0) ? 0.12 : 0;
              const total = alignBonus + sideBias + clearScore;
              if (total > bestScore) {
                bestScore = total;
                bestAngle = candAngle;
              }
            }
          }
          this._cachedSteerAngle = bestAngle;
        }
        const bestAngle = this._cachedSteerAngle;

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
          ejectFromRampUnderWedge(this.position, this.radius, this.position.y);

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

          // Detector de atasco mejorado: si avanza poco, recalcula ruta A* en BR sin oscilar en círculos
          this.stuckCheckTimer += scaledDt;
          if (this.stuckCheckTimer >= 1.10) {
            const prog = Math.hypot(this.position.x - this.lastStuckCheckPos.x, this.position.z - this.lastStuckCheckPos.z);
            if (prog < 0.42) {
              this.brStuckCount = (this.brStuckCount || 0) + 1;
              this.brPath = null;
              this.brPathUntil = 0;
              if (this.brStuckCount >= 2) {
                this.flankSign = -this.flankSign;
                if (brActive) {
                  this.brWp = null;
                  this.brTargetLoot = null;
                  this.brTargetChest = null;
                }
                this.brStuckCount = 0;
              }
            } else {
              this.brStuckCount = 0;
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
        const showBar = !brActive || distToRealPlayer < 65;
        this.healthPipsGroup.visible = showBar;
        if (showBar) this.healthPipsGroup.lookAt(camera.position);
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
      const sfx = (brActive && this.position.distanceTo(player.position) > 50) ? BR_SILENT_AUDIO : window.chronoAudio;

      const playerTarget = (brActive && this.brTargetBot && !this.brTargetBot.isDying)
        ? this.brTargetBot.position.clone().add(new THREE.Vector3(0, 1.25, 0))
        : player.position.clone().add(new THREE.Vector3(0, -0.18, 0));
      const gunTip = this.getGunMuzzleWorldPos(new THREE.Vector3());
      const shootDir = playerTarget.clone().sub(gunTip).normalize();

      if (this.weaponType === 'pistol') {
        shootDir.x += (Math.random() - 0.5) * 0.05;
        shootDir.z += (Math.random() - 0.5) * 0.05;
        shootDir.normalize();
        bullets.push(new Bullet3D(gunTip, shootDir, 28, true, 'pistol', 0xff2052));
        sfx.playPistol();

      } else if (this.weaponType === 'shotgun') {
        for (let i = 0; i < 5; i++) {
          const spreadDir = shootDir.clone();
          spreadDir.x += (Math.random() - 0.5) * 0.14;
          spreadDir.y += (Math.random() - 0.5) * 0.1;
          spreadDir.z += (Math.random() - 0.5) * 0.14;
          spreadDir.normalize();
          bullets.push(new Bullet3D(gunTip, spreadDir, 26 + Math.random() * 4, true, 'shotgun', 0xff2052));
        }
        sfx.playShotgun();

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
            sfx.playRifle();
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
            sfx.playRifle();
          }, r * 110);
        }

      } else if (this.weaponType === 'sniper') {
        bullets.push(new Bullet3D(gunTip, shootDir, 55, true, 'sniper', 0xff2052));
        sfx.playSniper();

      } else if (this.weaponType === 'plasma') {
        bullets.push(new Bullet3D(gunTip, shootDir, 25, true, 'plasma', 0xff0a85));
        sfx.playPlasma();

      } else if (this.weaponType === 'boss') {
        this.bossVolleyCount++;
        if (this.bossVolleyCount % 3 === 0) {
          // Orbe de plasma pesado dorado/magenta cada 3 ráfagas
          bullets.push(new Bullet3D(gunTip, shootDir, 24, true, 'plasma', 0xff0a85));
          sfx.playPlasma();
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
          sfx.playRifle();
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
    constructor(pos, dir, speed, isEnemy, weaponType = 'pistol', hexColor = 0x00f0ff, damageMult = 1.0, rarity = 'common', pelletIdx = -1, pelletCount = 1) {
      this.position = pos.clone();
      this.velocity = dir.clone().multiplyScalar(speed);
      this.speed = speed;
      this.isEnemy = isEnemy;
      this.brOrigin = isEnemy ? pos.clone() : null; // de dónde salió (para saber qué bot disparó)
      this.weaponType = weaponType;
      this.hexColor = hexColor;
      this.damageMult = damageMult || 1.0;
      this.rarity = rarity || 'common';
      this.pelletIdx = pelletIdx;
      this.pelletCount = pelletCount || 1;
      this.radius = weaponType === 'plasma' ? 0.35 : (weaponType === 'shotgun' ? 0.12 : 0.16);
      this.lifeTime = weaponType === 'sniper' ? 1.8 : 2.5;
      this.damage = (weaponType === 'sniper' || weaponType === 'plasma') ? 2 : 1;
      this.hitEnemies = [];
      this.travelDist = 0;
      this.ghostMeshes = null;
      this.ghostBaseSpacing = 0.22;

      const geos = getBulletSharedGeos();
      const whiteMat = getBulletSharedMat(0xffffff, 1.0);

      // Malla 3D de la bala (usa los modelos 3D reales de balas_mejorado / cajas_municion.glb + estela y fantasmas cronales)
      this.mesh = new THREE.Group();

      if (weaponType === 'plasma') {
        const coreMesh = new THREE.Mesh(geos.legacyPlasmaCore, whiteMat);
        const haloMesh = new THREE.Mesh(geos.legacyPlasmaHalo, getBulletSharedMat(hexColor, 0.58));
        const ringGeo = new THREE.TorusGeometry(0.42, 0.032, 6, 18);
        const ringMat = getBulletSharedMat(hexColor, 0.85);
        const ring1 = new THREE.Mesh(ringGeo, ringMat);
        const ring2 = new THREE.Mesh(ringGeo, ringMat);
        ring1.rotation.x = Math.PI * 0.35;
        ring2.rotation.y = Math.PI * 0.45;
        ring2.rotation.x = -Math.PI * 0.25;
        this.plasmaRings = [ring1, ring2];
        this.mesh.add(coreMesh, haloMesh, ring1, ring2);
      } else {
        const model3D = createBulletModel3D(weaponType);
        const isLong = (weaponType === 'rifle' || weaponType === 'sniper');
        const trailGeo = isLong ? geos.rifleTrail : geos.pistolTrail;
        const ghostGeo = isLong ? geos.rifleGhost : geos.pistolGhost;

        if (model3D) {
          this.mesh.add(model3D);
          // Halo energético sutil (más visible en balas enemigas rojas para poder esquivarlas en Bullet-Time)
          const haloGeo = isLong ? geos.rifleHalo : geos.pistolHalo;
          const haloMesh = new THREE.Mesh(haloGeo, getBulletSharedMat(hexColor, isEnemy ? 0.52 : 0.28));
          haloMesh.scale.setScalar(isEnemy ? 1.25 : 1.05);
          const trailMesh = new THREE.Mesh(trailGeo, getBulletSharedMat(hexColor, isEnemy ? 0.40 : 0.30));
          this.mesh.add(haloMesh, trailMesh);
        } else {
          const coreGeo = isLong ? geos.rifleCore : geos.pistolCore;
          const haloGeo = isLong ? geos.rifleHalo : geos.pistolHalo;
          const coreMesh = new THREE.Mesh(coreGeo, whiteMat);
          const haloMesh = new THREE.Mesh(haloGeo, getBulletSharedMat(hexColor, 0.56));
          const trailMesh = new THREE.Mesh(trailGeo, getBulletSharedMat(hexColor, 0.32));
          this.mesh.add(coreMesh, haloMesh, trailMesh);
        }

        if (!isEnemy) {
          const ghost1 = new THREE.Mesh(ghostGeo, getBulletSharedMat(hexColor, 0.38));
          const ghost2 = new THREE.Mesh(ghostGeo, getBulletSharedMat(hexColor, 0.18));
          ghost1.scale.setScalar(0.92);
          ghost2.scale.setScalar(0.80);
          ghost1.position.set(0, -0.01, 0);
          ghost2.position.set(0, -0.02, 0);
          this.mesh.add(ghost1, ghost2);
          this.ghostMeshes = [ghost1, ghost2];
          this.ghostBaseSpacing = isLong ? 0.34 : 0.22;
        }
        this.mesh.quaternion.setFromUnitVectors(_bulletUpAxis, dir);
      }

      this.mesh.position.copy(this.position);
      this.light = null;

      scene.add(this.mesh);
    }

    update(dt, timeScale) {
      const scaledDt = dt * timeScale;
      this.lifeTime -= scaledDt;

      const prevX = this.position.x;
      const prevY = this.position.y;
      const prevZ = this.position.z;

      this.position.addScaledVector(this.velocity, scaledDt);
      this.travelDist += this.speed * scaledDt;
      this.mesh.position.copy(this.position);

      // Giro energético de los anillos de contención del orbe de plasma en vuelo
      if (this.plasmaRings) {
        this.plasmaRings[0].rotation.z += scaledDt * 9.0;
        this.plasmaRings[0].rotation.y += scaledDt * 5.0;
        this.plasmaRings[1].rotation.x += scaledDt * 8.0;
        this.plasmaRings[1].rotation.z -= scaledDt * 6.5;
      }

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

      // Colisión de bala contra muros 3D, cuñas sólidas bajo rampas y suelo (para detonar el Plasma al impactar piso)
      let hitWallOrRamp = isPointInsideRampWedge(this.position);
      if (!hitWallOrRamp && this.weaponType === 'plasma') {
        const floorY = getSupportHeightAt(this.position.x, this.position.z, 0.22, Math.max(0, this.position.y + 0.5));
        if (this.position.y <= floorY + 0.14) {
          this.position.y = floorY + 0.14;
          hitWallOrRamp = true;
        }
      }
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
        // En la isla las balas de los bots también le pegan a otros bots
        if (brActive && brBulletHitsBot(this)) {
          this.destroy();
          return true;
        }
      } else {
        // Bala del jugador contra Enemigos: hitbox real de 3 zonas (CABEZA / CUERPO / PIERNAS) + daño exacto por arma y rareza
        const dxSeg = this.position.x - prevX;
        const dySeg = this.position.y - prevY;
        const dzSeg = this.position.z - prevZ;
        const segXZLenSq = dxSeg * dxSeg + dzSeg * dzSeg;
        for (let i = enemies.length - 1; i >= 0; i--) {
          const en = enemies[i];
          const enH = en.hitboxHeight || ((en.modelType === 'soldadoGris' ? 1.94 : 1.82) * (en.isBoss ? 1.28 : 1.0));
          let tClosest = 1.0;
          if (segXZLenSq > 1e-6) {
            tClosest = ((en.position.x - prevX) * dxSeg + (en.position.z - prevZ) * dzSeg) / segXZLenSq;
            tClosest = Math.max(0, Math.min(1, tClosest));
          }
          const hitX = prevX + dxSeg * tClosest;
          const hitY = prevY + dySeg * tClosest;
          const hitZ = prevZ + dzSeg * tClosest;
          const relY = hitY - en.position.y;
          if (relY < -0.10 || relY > enH + 0.14) continue;

          const normY = relY / Math.max(0.1, enH);
          const horizDist = Math.hypot(hitX - en.position.x, hitZ - en.position.z);

          let hitZone = null;
          if (normY >= 0.80) {
            // Zona CABEZA (cuello a casco)
            if (horizDist <= en.radius * 0.72 + this.radius) {
              hitZone = 'head';
            }
          } else if (normY >= 0.46) {
            // Zona CUERPO (cintura a hombros)
            if (horizDist <= en.radius * 1.08 + this.radius) {
              hitZone = 'body';
            }
          } else {
            // Zona PIERNAS (pies a cintura)
            if (horizDist <= en.radius * 0.94 + this.radius) {
              hitZone = 'legs';
            }
          }

          if (hitZone) {
            if (this.weaponType === 'plasma') {
              this.position.set(hitX, hitY, hitZ);
              this.detonatePlasma(en);
              this.destroy();
              return true;
            }
            const shotDmg = getWeaponZoneDamage(this.weaponType, this.rarity, hitZone, this.pelletIdx, this.pelletCount);
            const hitWorldPos = new THREE.Vector3(hitX, hitY, hitZ);
            if (this.weaponType === 'sniper') {
              if (!this.hitEnemies.includes(en)) {
                this.hitEnemies.push(en);
                if (en.takeDamage(shotDmg, this.velocity.clone().normalize(), hitZone, hitWorldPos)) {
                  enemies.splice(i, 1);
                  checkVictory();
                }
              }
            } else {
              if (en.takeDamage(shotDmg, this.velocity.clone().normalize(), hitZone, hitWorldPos)) {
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

    detonatePlasma(directEnemy = null) {
      const cfg = PLASMA_EXPLOSION_TABLE[this.rarity] || PLASMA_EXPLOSION_TABLE.common;
      const blastRadius = cfg.radius;
      window.chronoAudio.playPlasma();
      triggerScreenRedFlash(0.30);

      // Onda expansiva 3D de Plasma + domo energético + chispas
      plasmaExplosions.push(new PlasmaExplosion3D(this.position, blastRadius, this.hexColor));
      for (let sp = 0; sp < 28; sp++) {
        sparkParticles.push(new SparkParticle3D(this.position, null, this.hexColor));
      }

      for (let j = enemies.length - 1; j >= 0; j--) {
        const en = enemies[j];
        const enemyCenter = en.position.clone().add(new THREE.Vector3(0, 1.05, 0));
        const dist = this.position.distanceTo(enemyCenter);
        const isDirect = (en === directEnemy);
        if (isDirect || dist <= blastRadius) {
          let dmg;
          let zoneTag;
          if (isDirect) {
            dmg = cfg.direct;
            zoneTag = 'plasma_direct';
          } else {
            const falloff = Math.max(0, Math.min(1, 1 - (dist / Math.max(0.1, blastRadius))));
            dmg = Math.round(cfg.splashMin + (cfg.splashMax - cfg.splashMin) * falloff);
            zoneTag = 'plasma_splash';
          }
          const pushDir = enemyCenter.clone().sub(this.position);
          if (pushDir.lengthSq() < 0.0001) pushDir.set(0, 0.2, 1);
          pushDir.normalize();
          if (en.takeDamage(dmg, pushDir, zoneTag, enemyCenter)) {
            enemies.splice(j, 1);
            checkVictory();
          }
        }
      }
    }

    destroy() {
      if (this.plasmaRings) {
        this.plasmaRings[0].geometry.dispose();
        this.plasmaRings = null;
      }
      if (this.light) scene.remove(this.light);
      if (this.mesh) scene.remove(this.mesh);
    }
  }

  class PlasmaExplosion3D {
    constructor(pos, maxRadius = 4.2, hexColor = 0x2fe0d0) {
      this.position = pos.clone();
      this.maxRadius = maxRadius;
      this.age = 0;
      this.duration = 0.42;

      this.group = new THREE.Group();
      this.group.position.copy(this.position);

      // Núcleo incandescente blanco-cian
      this.coreGeo = new THREE.SphereGeometry(0.45, 14, 10);
      this.coreMat = new THREE.MeshBasicMaterial({
        color: 0xffffff,
        transparent: true,
        opacity: 0.95,
        depthWrite: false,
        blending: THREE.AdditiveBlending
      });
      this.coreMesh = new THREE.Mesh(this.coreGeo, this.coreMat);

      // Domo energético expansivo hasta el radio exacto de explosión
      this.domeGeo = new THREE.SphereGeometry(1.0, 18, 12);
      this.domeMat = new THREE.MeshBasicMaterial({
        color: hexColor,
        transparent: true,
        opacity: 0.48,
        side: THREE.DoubleSide,
        depthWrite: false,
        blending: THREE.AdditiveBlending
      });
      this.domeMesh = new THREE.Mesh(this.domeGeo, this.domeMat);

      // Anillo horizontal de onda de choque
      this.ringGeo = new THREE.RingGeometry(0.76, 1.0, 28);
      this.ringMat = new THREE.MeshBasicMaterial({
        color: hexColor,
        transparent: true,
        opacity: 0.85,
        side: THREE.DoubleSide,
        depthWrite: false,
        blending: THREE.AdditiveBlending
      });
      this.ringMesh = new THREE.Mesh(this.ringGeo, this.ringMat);
      this.ringMesh.rotation.x = -Math.PI / 2;

      this.group.add(this.coreMesh, this.domeMesh, this.ringMesh);
      scene.add(this.group);
    }

    update(dt, timeScale) {
      this.age += dt * Math.max(0.18, timeScale);
      const t = Math.min(1, this.age / this.duration);
      const easeOut = 1 - Math.pow(1 - t, 3);

      const curRadius = 0.35 + (this.maxRadius - 0.35) * easeOut;
      this.domeMesh.scale.setScalar(curRadius);
      this.domeMat.opacity = 0.46 * (1 - t);

      const coreScale = 0.6 + easeOut * (this.maxRadius * 0.42);
      this.coreMesh.scale.setScalar(coreScale);
      this.coreMat.opacity = Math.max(0, 0.95 * (1 - t * 1.45));

      this.ringMesh.scale.setScalar(curRadius * 1.08);
      this.ringMat.opacity = 0.88 * (1 - t);

      if (t >= 1) {
        this.destroy();
        return true;
      }
      return false;
    }

    destroy() {
      if (this.group) scene.remove(this.group);
      if (this.coreGeo) this.coreGeo.dispose();
      if (this.coreMat) this.coreMat.dispose();
      if (this.domeGeo) this.domeGeo.dispose();
      if (this.domeMat) this.domeMat.dispose();
      if (this.ringGeo) this.ringGeo.dispose();
      if (this.ringMat) this.ringMat.dispose();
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
      const model = createWeaponMesh3D(wType, false, currentGlobalTheme, getWeaponSkin(wType));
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
        floorY,
        this.weapon.rarity || 'common'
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
    constructor(x, z, type, name, ammo, maxAmmo, pickupDelay = 0, reserveAmmo = undefined, baseY = 0, rarity = 'common') {
      const rDef = getRarityDef(rarity);
      const scaledInst = createWeaponInstance(type, rDef.id, {
        ammo: ammo !== undefined ? ammo : undefined,
        reserveAmmo: reserveAmmo !== undefined ? reserveAmmo : undefined
      });
      this.baseY = baseY || 0;
      this.position = new THREE.Vector3(x, this.baseY + 0.50, z);
      this.type = scaledInst.type;
      this.name = name || scaledInst.name;
      this.rarity = rDef.id;
      this.rarityName = rDef.name;
      this.rarityColor = rDef.color;
      this.rarityHex = rDef.hex;
      this.ammo = ammo !== undefined ? ammo : scaledInst.ammo;
      this.maxAmmo = maxAmmo || scaledInst.maxAmmo;
      this.reserveAmmo = reserveAmmo !== undefined ? reserveAmmo : scaledInst.reserveAmmo;
      this.pickupDelay = pickupDelay || 0;
      this.rotY = Math.random() * Math.PI * 2;
      this.bobTimer = Math.random() * Math.PI * 2;
      this.hopAnim = 0; // Para animación de salto al salir del cofre

      const hexColor = rDef.hex;

      this.mesh = new THREE.Group();
      // Mismo modelo rígido 3D que el enemigo y el resto de armas (rotación limpia centrada sobre el aro)
      this.worldSprite = null;
      const model = createWeaponMesh3D(type, false, currentGlobalTheme, 'skin_default');
      const is2DWorldModel = !!(model.userData && model.userData.muzzleForwardSign === 1);
      model.scale.setScalar(type === 'pistol' ? 1.35 : 1.25);
      if (is2DWorldModel) {
        if (type === 'pistol') model.position.z = -0.12;
        else if (type === 'shotgun') model.position.z = -0.22;
        else if (type === 'smg') model.position.z = -0.08;
        else if (type === 'rifle') model.position.z = -0.19;
        else if (type === 'sniper') model.position.z = -0.25;
      } else {
        // Centrado simétrico exacto de modelos 3D .glb sobre el aro luminoso del suelo
        const glbFloorCenterZ = { pistol: 0.075, smg: 0.015, rifle: 0.010, shotgun: -0.010, sniper: 0.044, plasma: 0.065 };
        model.position.z = glbFloorCenterZ[type] || 0;
      }
      model.rotation.z = 0.22;
      this.mesh.add(model);
      this.mesh.position.copy(this.position);

      // Halo en el suelo coloreado según la rareza (Común / Raro / Épico / Legendario)
      const ringGeo = new THREE.RingGeometry(0.24, 0.34, 24);
      const ringMat = new THREE.MeshBasicMaterial({
        color: hexColor,
        transparent: true,
        opacity: rDef.id === 'common' ? 0.56 : 0.78,
        side: THREE.DoubleSide
      });
      this.floorRing = new THREE.Mesh(ringGeo, ringMat);
      this.floorRing.rotation.x = -Math.PI / 2;
      this.floorRing.position.set(x, this.baseY + 0.035, z);
      scene.add(this.floorRing);

      // Haz vertical de botín para armas Raras, Épicas y Legendarias
      this.rarityBeam = null;
      if (rDef.beamHeight > 0) {
        const beamGeo = new THREE.CylinderGeometry(0.035, 0.16, rDef.beamHeight, 12, 1, true);
        const beamMat = new THREE.MeshBasicMaterial({
          color: hexColor,
          transparent: true,
          opacity: rDef.beamOpacity,
          side: THREE.DoubleSide,
          depthWrite: false,
          blending: THREE.AdditiveBlending
        });
        this.rarityBeam = new THREE.Mesh(beamGeo, beamMat);
        this.rarityBeam.position.set(x, this.baseY + rDef.beamHeight * 0.5 + 0.04, z);
        scene.add(this.rarityBeam);
      }

      // Sin PointLight dinámico en armas caídas (el aro + haz de rareza destacan el arma sin recompilar shaders WebGL)
      this.light = null;

      scene.add(this.mesh);
    }

    update(dt) {
      if (this.pickupDelay > 0) {
        this.pickupDelay = Math.max(0, this.pickupDelay - dt);
      }
      if (brActive && player) {
        const dx = player.position.x - this.position.x;
        const dz = player.position.z - this.position.z;
        const vis = (dx * dx + dz * dz) <= 7225; // 85 m
        if (this.mesh) this.mesh.visible = vis;
        if (this.floorRing) this.floorRing.visible = vis;
        if (this.rarityBeam) this.rarityBeam.visible = vis;
        if (!vis) return;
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
      if (this.rarityBeam && this.rarityBeam.material) {
        const rDef = getRarityDef(this.rarity);
        this.rarityBeam.material.opacity = rDef.beamOpacity * (0.82 + Math.sin(this.bobTimer * 1.6) * 0.22);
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
      if (this.rarityBeam) {
        scene.remove(this.rarityBeam);
        this.rarityBeam.geometry.dispose();
        this.rarityBeam.material.dispose();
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

    // Texturas 2D ornamentales procedurales (256x256) para que los cofres luzcan blindados, grabados y premium
    function makeChestPlateTex(isLeg) {
      const c = document.createElement('canvas');
      c.width = 256; c.height = 256;
      const ctx = c.getContext('2d');
      const g = ctx.createLinearGradient(0, 0, 256, 256);
      if (isLeg) {
        g.addColorStop(0, '#5a380c'); g.addColorStop(0.5, '#3b2208'); g.addColorStop(1, '#261405');
      } else {
        g.addColorStop(0, '#1c2b4a'); g.addColorStop(0.5, '#111c33'); g.addColorStop(1, '#0b1222');
      }
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, 256, 256);

      // Marco biselado metálico doble
      ctx.strokeStyle = isLeg ? '#facc15' : '#d99b26';
      ctx.lineWidth = 12;
      ctx.strokeRect(8, 8, 240, 240);
      ctx.strokeStyle = isLeg ? 'rgba(255,230,130,0.65)' : 'rgba(56,232,255,0.55)';
      ctx.lineWidth = 3;
      ctx.strokeRect(22, 22, 212, 212);

      // Remaches en las esquinas
      const rivetCol = isLeg ? '#fde047' : '#e2b857';
      for (const [rx, ry] of [[32, 32], [224, 32], [32, 224], [224, 224], [128, 30], [128, 226]]) {
        ctx.fillStyle = rivetCol;
        ctx.beginPath(); ctx.arc(rx, ry, 6, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = 'rgba(0,0,0,0.45)';
        ctx.beginPath(); ctx.arc(rx + 2, ry + 2, 2.5, 0, Math.PI * 2); ctx.fill();
      }

      // Filigrana Chrono central (circuito / engranaje grabado)
      ctx.strokeStyle = isLeg ? 'rgba(255,215,90,0.45)' : 'rgba(56,232,255,0.38)';
      ctx.lineWidth = 4;
      ctx.beginPath(); ctx.arc(128, 128, 54, 0, Math.PI * 2); ctx.stroke();
      ctx.beginPath(); ctx.arc(128, 128, 36, 0, Math.PI * 2); ctx.stroke();
      for (let a = 0; a < 8; a++) {
        const ang = (a / 8) * Math.PI * 2;
        ctx.beginPath();
        ctx.moveTo(128 + Math.cos(ang) * 38, 128 + Math.sin(ang) * 38);
        ctx.lineTo(128 + Math.cos(ang) * 70, 128 + Math.sin(ang) * 70);
        ctx.stroke();
      }
      // Líneas diagonales de refuerzo
      ctx.strokeStyle = 'rgba(255,255,255,0.12)';
      ctx.lineWidth = 2;
      for (let i = -120; i <= 360; i += 28) {
        ctx.beginPath(); ctx.moveTo(i, 24); ctx.lineTo(i - 60, 232); ctx.stroke();
      }

      const tex = new THREE.CanvasTexture(c);
      tex.encoding = THREE.LinearEncoding;
      tex.needsUpdate = true;
      return tex;
    }

    function makeChestIvoryTex(isLeg) {
      const c = document.createElement('canvas');
      c.width = 256; c.height = 128;
      const ctx = c.getContext('2d');
      const g = ctx.createLinearGradient(0, 0, 0, 128);
      if (isLeg) {
        g.addColorStop(0, '#ffe89c'); g.addColorStop(0.5, '#eab308'); g.addColorStop(1, '#a16207');
      } else {
        g.addColorStop(0, '#f0e6d2'); g.addColorStop(0.5, '#d6c5a3'); g.addColorStop(1, '#ab9874');
      }
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, 256, 128);
      ctx.strokeStyle = isLeg ? '#713f12' : '#574a35';
      ctx.lineWidth = 6;
      ctx.strokeRect(5, 5, 246, 118);
      ctx.fillStyle = isLeg ? 'rgba(255,250,210,0.45)' : 'rgba(255,255,255,0.28)';
      ctx.fillRect(14, 14, 228, 10);
      // Ranuras tácticas grabadas
      ctx.fillStyle = isLeg ? 'rgba(110,55,8,0.45)' : 'rgba(30,45,65,0.32)';
      for (let x = 28; x < 228; x += 26) ctx.fillRect(x, 38, 14, 52);
      const tex = new THREE.CanvasTexture(c);
      tex.encoding = THREE.LinearEncoding;
      tex.needsUpdate = true;
      return tex;
    }

    const stdPlateTex = makeChestPlateTex(false);
    const legPlateTex = makeChestPlateTex(true);
    const stdIvoryTex = makeChestIvoryTex(false);
    const legGoldTex  = makeChestIvoryTex(true);

    const navyArmorMat = applyFortniteShader(createStylizedPBR(0xffffff, 0x091529, 0.14, 0.34, 0.52), { edge: 0.72, grad: 0.18, rim: 0.24 });
    navyArmorMat.map = stdPlateTex;
    const legArmorMat = applyFortniteShader(createStylizedPBR(0xffffff, 0x7c2d12, 0.26, 0.24, 0.78), { edge: 0.80, grad: 0.14, rim: 0.30 });
    legArmorMat.map = legPlateTex;

    const darkObsidianMat = applyFortniteShader(createStylizedPBR(0x0c111d, 0x000000, 0, 0.50, 0.35), { edge: 0.55, grad: 0.16, rim: 0.15 });
    const ivoryPlateMat = applyFortniteShader(createStylizedPBR(0xffffff, 0x000000, 0, 0.30, 0.28), { edge: 0.78, grad: 0.20, rim: 0.26 });
    ivoryPlateMat.map = stdIvoryTex;
    const legGoldPlateMat = applyFortniteShader(createStylizedPBR(0xffffff, 0xb45309, 0.28, 0.20, 0.88), { edge: 0.85, grad: 0.14, rim: 0.32 });
    legGoldPlateMat.map = legGoldTex;

    const chronoGoldMat = applyFortniteShader(createStylizedPBR(0xfbbf24, 0x92400e, 0.26, 0.22, 0.88), { edge: 0.82, grad: 0.14, rim: 0.28 });
    const copperTrimMat = applyFortniteShader(createStylizedPBR(0xd97706, 0x7c2d12, 0.18, 0.26, 0.82), { edge: 0.75, grad: 0.14, rim: 0.22 });
    const legCrimsonTrimMat = applyFortniteShader(createStylizedPBR(0x991b1b, 0x7f1d1d, 0.25, 0.28, 0.65), { edge: 0.75, grad: 0.14, rim: 0.24 });
    const neonCyanMat = new THREE.MeshBasicMaterial({ color: 0x00f0ff });
    const neonGoldMat = new THREE.MeshBasicMaterial({ color: 0xffea00 });
    const neonAmberMat = new THREE.MeshBasicMaterial({ color: 0xffb703 });

    _sharedChestAssets = {
      navyArmorMat,
      legArmorMat,
      darkObsidianMat,
      ivoryPlateMat,
      legGoldPlateMat,
      chronoGoldMat,
      copperTrimMat,
      legCrimsonTrimMat,
      neonCyanMat,
      neonGoldMat,
      neonAmberMat,
      // Geometrías reutilizables
      plinthGeo: new THREE.BoxGeometry(1.62, 0.13, 1.08),
      footGeo: new THREE.BoxGeometry(0.26, 0.18, 0.26),
      lowerHullGeo: new THREE.BoxGeometry(1.46, 0.54, 0.92),
      wallFBGeo: new THREE.BoxGeometry(1.46, 0.24, 0.10),
      wallLRGeo: new THREE.BoxGeometry(0.10, 0.24, 0.72),
      ivoryPanelFBGeo: new THREE.BoxGeometry(1.14, 0.42, 0.05),
      ivoryPanelSideGeo: new THREE.BoxGeometry(0.05, 0.40, 0.60),
      cornerPillarGeo: new THREE.BoxGeometry(0.16, 0.74, 0.16),
      pillarNeonGeo: new THREE.BoxGeometry(0.042, 0.56, 0.17),
      goldBeltGeo: new THREE.BoxGeometry(1.54, 0.09, 1.00),
      cyanBeltGeo: new THREE.BoxGeometry(1.50, 0.032, 0.96),
      handleBracketGeo: new THREE.BoxGeometry(0.06, 0.10, 0.08),
      handleBarGeo: new THREE.CylinderGeometry(0.024, 0.024, 0.36, 10),
      interiorTrayGeo: new THREE.BoxGeometry(1.20, 0.05, 0.66),
      interiorRailGeo: new THREE.BoxGeometry(1.08, 0.035, 0.045),
      coreCrystalGeo: new THREE.OctahedronGeometry(0.16, 0),
      // Geometrías de la Tapa Abovedada
      lidBaseGeo: new THREE.BoxGeometry(1.52, 0.13, 0.98),
      lidDomeMidGeo: new THREE.BoxGeometry(1.36, 0.13, 0.80),
      lidDomeTopGeo: new THREE.BoxGeometry(1.16, 0.09, 0.58),
      lidArchGeo: new THREE.BoxGeometry(0.14, 0.26, 1.00),
      lidSpineGeo: new THREE.BoxGeometry(0.92, 0.048, 0.12),
      lidCrownGeo: new THREE.OctahedronGeometry(0.12, 0),
      hingeCylGeo: new THREE.CylinderGeometry(0.06, 0.06, 0.24, 12),
      // Geometrías de la Cerradura de Reloj Chrono
      lockHousingGeo: new THREE.CylinderGeometry(0.22, 0.24, 0.075, 16),
      lockDialGeo: new THREE.CylinderGeometry(0.16, 0.16, 0.085, 16),
      gearRingGeo: new THREE.TorusGeometry(0.17, 0.024, 8, 20),
      gearToothGeo: new THREE.BoxGeometry(0.048, 0.40, 0.04),
      gearHubGeo: new THREE.CylinderGeometry(0.045, 0.045, 0.10, 12),
      handHourGeo: new THREE.BoxGeometry(0.026, 0.11, 0.02),
      handMinGeo: new THREE.BoxGeometry(0.020, 0.15, 0.02),
      ringGeo: new THREE.RingGeometry(0.36, 0.44, 32),
      outerRingGeo: new THREE.RingGeometry(0.48, 0.51, 6),
      // Aura luminosa del cofre (hace que brille como un cofre real de Fortnite/Chrono sin luces extra)
      floorBeaconGeo: new THREE.RingGeometry(0.86, 1.08, 28),
      auraBeamGeo: new THREE.CylinderGeometry(0.38, 0.82, 2.35, 16, 1, true)
    };
    return _sharedChestAssets;
  }

  class CyberChest3D {
    constructor(x, z, loot, baseY = 0, isLegendary = false) {
      this.position = new THREE.Vector3(x, baseY || 0, z);
      this.loot = loot || { type: 'rifle', name: 'RIFLE DE ASALTO', ammo: 24, maxAmmo: 24 };
      this.isLegendary = !!isLegendary;
      this.isOpened = false;
      this.openAnim = 0;
      this.holdProgress = 0;
      this.requiredHoldTime = this.isLegendary ? 0.55 : 1.0;
      this.animTime = Math.random() * Math.PI * 2;

      const A = getSharedChestAssets();
      const hullMat   = this.isLegendary ? A.legArmorMat      : A.navyArmorMat;
      const panelMat  = this.isLegendary ? A.legGoldPlateMat  : A.ivoryPlateMat;
      const trimMat   = this.isLegendary ? A.chronoGoldMat    : A.copperTrimMat;
      const accentMat = this.isLegendary ? A.neonGoldMat      : A.neonCyanMat;
      const beltMat   = this.isLegendary ? A.legCrimsonTrimMat: A.chronoGoldMat;

      // Grupo raíz del Cofre 3D
      this.group = new THREE.Group();
      this.group.position.copy(this.position);
      if (this.isLegendary) {
        this.group.scale.setScalar(1.22);
      }

      // 1. ZÓCALO TÁCTICO Y PATAS DE ANCLAJE (BASE PLINTH)
      const plinth = new THREE.Mesh(A.plinthGeo, A.darkObsidianMat);
      plinth.position.y = 0.065;
      plinth.castShadow = !forceMobileMode;
      plinth.receiveShadow = !forceMobileMode;
      this.group.add(plinth);

      for (const sx of [-0.70, 0.70]) {
        for (const sz of [-0.44, 0.44]) {
          const foot = new THREE.Mesh(A.footGeo, trimMat);
          foot.position.set(sx, 0.09, sz);
          this.group.add(foot);
        }
      }

      // 2. CASCO PRINCIPAL ACORAZADO CON CAVIDAD INTERIOR REAL
      const lowerHull = new THREE.Mesh(A.lowerHullGeo, hullMat);
      lowerHull.position.y = 0.37;
      lowerHull.castShadow = !forceMobileMode;
      lowerHull.receiveShadow = !forceMobileMode;
      this.group.add(lowerHull);

      const wallF = new THREE.Mesh(A.wallFBGeo, hullMat);
      wallF.position.set(0, 0.73, 0.41);
      const wallB = new THREE.Mesh(A.wallFBGeo, hullMat);
      wallB.position.set(0, 0.73, -0.41);
      const wallL = new THREE.Mesh(A.wallLRGeo, hullMat);
      wallL.position.set(-0.68, 0.73, 0);
      const wallR = new THREE.Mesh(A.wallLRGeo, hullMat);
      wallR.position.set(0.68, 0.73, 0);
      this.group.add(wallF, wallB, wallL, wallR);

      // Paneles blindados grabados (Marfil en Estándar, Oro 24K en Legendario)
      for (const sz of [-0.465, 0.465]) {
        const panelFB = new THREE.Mesh(A.ivoryPanelFBGeo, panelMat);
        panelFB.position.set(0, 0.45, sz);
        this.group.add(panelFB);
      }
      for (const sx of [-0.735, 0.735]) {
        const panelSide = new THREE.Mesh(A.ivoryPanelSideGeo, panelMat);
        panelSide.position.set(sx, 0.45, 0);
        this.group.add(panelSide);
      }

      // 4 Pilares esquineros blindados con venas luminosas
      for (const sx of [-0.70, 0.70]) {
        for (const sz of [-0.43, 0.43]) {
          const pillar = new THREE.Mesh(A.cornerPillarGeo, trimMat);
          pillar.position.set(sx, 0.49, sz);
          const neonStrip = new THREE.Mesh(A.pillarNeonGeo, accentMat);
          neonStrip.position.set(sx, 0.49, sz);
          this.group.add(pillar, neonStrip);
        }
      }

      // Cinturón perimetral + línea de energía bajo la unión de la tapa
      const goldBelt = new THREE.Mesh(A.goldBeltGeo, beltMat);
      goldBelt.position.y = 0.79;
      const cyanBelt = new THREE.Mesh(A.cyanBeltGeo, accentMat);
      cyanBelt.position.y = 0.74;
      this.group.add(goldBelt, cyanBelt);

      // Asas mecánicas laterales
      for (const sx of [-0.76, 0.76]) {
        const b1 = new THREE.Mesh(A.handleBracketGeo, trimMat);
        b1.position.set(sx, 0.48, -0.14);
        const b2 = new THREE.Mesh(A.handleBracketGeo, trimMat);
        b2.position.set(sx, 0.48, 0.14);
        const bar = new THREE.Mesh(A.handleBarGeo, A.chronoGoldMat);
        bar.rotation.x = Math.PI / 2;
        bar.position.set(sx + (sx > 0 ? 0.03 : -0.03), 0.48, 0);
        this.group.add(b1, b2, bar);
      }

      // 3. CÁMARA DE ENERGÍA INTERIOR (VISIBLE AL ABRIR EL COFRE)
      const tray = new THREE.Mesh(A.interiorTrayGeo, A.darkObsidianMat);
      tray.position.y = 0.64;
      const rail1 = new THREE.Mesh(A.interiorRailGeo, accentMat);
      rail1.position.set(0, 0.67, -0.18);
      const rail2 = new THREE.Mesh(A.interiorRailGeo, accentMat);
      rail2.position.set(0, 0.67, 0.18);
      this.group.add(tray, rail1, rail2);

      this.interiorCrystal = new THREE.Mesh(A.coreCrystalGeo, this.isLegendary ? A.neonAmberMat : A.neonGoldMat);
      this.interiorCrystal.position.set(0, 0.77, 0);
      this.group.add(this.interiorCrystal);

      // 4. TAPA ABOVEDADA ARTICULADA (VAULTED SCI-FI LID)
      this.lidGroup = new THREE.Group();
      this.lidGroup.position.set(0, 0.83, -0.47);

      const lidBase = new THREE.Mesh(A.lidBaseGeo, hullMat);
      lidBase.position.set(0, 0.065, 0.47);
      lidBase.castShadow = !forceMobileMode;

      const lidDomeMid = new THREE.Mesh(A.lidDomeMidGeo, panelMat);
      lidDomeMid.position.set(0, 0.17, 0.47);

      const lidDomeTop = new THREE.Mesh(A.lidDomeTopGeo, hullMat);
      lidDomeTop.position.set(0, 0.255, 0.47);

      for (const archX of [-0.47, 0.47]) {
        const arch = new THREE.Mesh(A.lidArchGeo, A.chronoGoldMat);
        arch.position.set(archX, 0.14, 0.47);
        this.lidGroup.add(arch);
      }

      const lidSpine = new THREE.Mesh(A.lidSpineGeo, accentMat);
      lidSpine.position.set(0, 0.295, 0.47);

      if (this.isLegendary) {
        const crown = new THREE.Mesh(A.lidCrownGeo, A.neonGoldMat);
        crown.position.set(0, 0.37, 0.47);
        crown.scale.set(1.1, 1.35, 1.1);
        this.lidGroup.add(crown);
      }

      for (const hx of [-0.47, 0.47]) {
        const hinge = new THREE.Mesh(A.hingeCylGeo, trimMat);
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
        lockGroup.position.set(0, 0.79, sideZ * 0.49);
        if (sideZ < 0) lockGroup.rotation.y = Math.PI;

        const housing = new THREE.Mesh(A.lockHousingGeo, trimMat);
        housing.rotation.x = Math.PI / 2;

        const dial = new THREE.Mesh(A.lockDialGeo, accentMat);
        dial.rotation.x = Math.PI / 2;

        const gearRotor = new THREE.Group();
        gearRotor.position.z = 0.032;
        const gearRing = new THREE.Mesh(A.gearRingGeo, A.chronoGoldMat);
        gearRotor.add(gearRing);
        for (let t = 0; t < 4; t++) {
          const tooth = new THREE.Mesh(A.gearToothGeo, A.chronoGoldMat);
          tooth.rotation.z = (t * Math.PI) / 4;
          gearRotor.add(tooth);
        }
        this.clockGears.push(gearRotor);

        const handsGroup = new THREE.Group();
        handsGroup.position.z = 0.050;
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

      // 6. AURA LUMINOSA Y BALIZA DE SUELO (hace los cofres irresistibles e identificables a distancia!)
      this.beaconMat = new THREE.MeshBasicMaterial({
        color: this.isLegendary ? 0xffd147 : 0x38e8ff,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: this.isLegendary ? 0.58 : 0.34,
        depthWrite: false
      });
      this.floorBeacon = new THREE.Mesh(A.floorBeaconGeo, this.beaconMat);
      this.floorBeacon.rotation.x = -Math.PI / 2;
      this.floorBeacon.position.y = 0.04;
      this.group.add(this.floorBeacon);

      this.auraMat = new THREE.MeshBasicMaterial({
        color: this.isLegendary ? 0xffc83d : 0x22d3ee,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: this.isLegendary ? 0.16 : 0.075,
        depthWrite: false
      });
      this.auraBeam = new THREE.Mesh(A.auraBeamGeo, this.auraMat);
      this.auraBeam.position.y = 1.32;
      this.group.add(this.auraBeam);

      // 7. ANILLO HOLOGRÁFICO 3D DE PROGRESO RADIAL
      this.ringMat = new THREE.MeshBasicMaterial({
        color: this.isLegendary ? 0xffd147 : 0x00f0ff,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0
      });
      this.ringMesh = new THREE.Mesh(A.ringGeo, this.ringMat);
      this.ringMesh.position.y = 1.68;

      this.outerRingMat = new THREE.MeshBasicMaterial({
        color: 0xfbbf24,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0
      });
      this.outerRingMesh = new THREE.Mesh(A.outerRingGeo, this.outerRingMat);
      this.ringMesh.add(this.outerRingMesh);
      this.group.add(this.ringMesh);

      this.light = null;
      scene.add(this.group);
    }

    update(dt) {
      this.animTime += dt;

      if (brActive && player) {
        const dx = player.position.x - this.position.x;
        const dz = player.position.z - this.position.z;
        const vis = (dx * dx + dz * dz) <= 14400; // 120 m
        if (this.group) this.group.visible = vis;
        if (!vis) return;
      }

      if (this.isOpened) {
        if (this.openAnim < 1.0) {
          this.openAnim = Math.min(1.0, this.openAnim + dt * 4.2);
          const easeOut = 1 - Math.pow(1 - this.openAnim, 3);
          this.lidGroup.rotation.x = -easeOut * 1.95;
          if (this.auraMat) this.auraMat.opacity = Math.max(0, (1 - this.openAnim) * (this.isLegendary ? 0.16 : 0.075));
          if (this.beaconMat) this.beaconMat.opacity = Math.max(0, (1 - this.openAnim) * (this.isLegendary ? 0.58 : 0.34));
          if (this.openAnim >= 1.0) {
            if (this.auraBeam) this.auraBeam.visible = false;
            if (this.floorBeacon) this.floorBeacon.visible = false;
          }
        }
        if (this.interiorCrystal) {
          this.interiorCrystal.rotation.y += dt * 3.5;
          this.interiorCrystal.rotation.x += dt * 1.8;
          this.interiorCrystal.position.y = 0.85 + Math.sin(this.animTime * 4.0) * 0.08;
        }
        return;
      }

      // Pulso vivo del aura y baliza de suelo
      const pulse = 0.82 + Math.sin(this.animTime * 3.2) * 0.18;
      if (this.floorBeacon) {
        this.floorBeacon.rotation.z += dt * (this.isLegendary ? 1.15 : 0.65);
        this.beaconMat.opacity = (this.isLegendary ? 0.56 : 0.32) * pulse;
      }
      if (this.auraBeam) {
        this.auraBeam.rotation.y -= dt * 0.55;
        this.auraMat.opacity = (this.isLegendary ? 0.15 : 0.07) * pulse;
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
            this.open(player);
          }
        } else {
          this.holdProgress = Math.max(0, this.holdProgress - dt * 2.8);
          this.ringMat.color.setHex(this.isLegendary ? 0xffd147 : 0x00f0ff);
          this.ringMat.opacity = 0.55;
          this.outerRingMat.opacity = 0.38;
          this.ringMesh.scale.setScalar(0.82 + Math.sin(this.animTime * 4.0) * 0.04);
        }
      } else {
        this.holdProgress = Math.max(0, this.holdProgress - dt * 3.5);
        this.ringMat.opacity = 0;
        this.outerRingMat.opacity = 0;
      }
    }

    open(openerEntity = null) {
      if (this.isOpened) return null;
      this.isOpened = true;
      const openedByBot = !!(openerEntity && openerEntity !== player);
      const distToP = player ? this.position.distanceTo(player.position) : 0;

      if (!openedByBot || distToP < 48) {
        window.chronoAudio.playChestUnlock();
      }
      if (!openedByBot) {
        awardMatchCoins(this.isLegendary ? 15 : 5, this.isLegendary ? 'COFRE LEGENDARIO' : 'COFRE');
      }
      this.ringMat.opacity = 0;
      this.outerRingMat.opacity = 0;
      if (this.light) {
        this.light.color.setHex(0xffea00);
        this.light.intensity = 2.2;
      }

      // Ráfaga de chispas doradas (solo si está cerca del jugador para ahorrar partículas)
      if (!openedByBot || distToP < 65) {
        const burstOrigin = new THREE.Vector3(this.position.x, this.position.y + 0.9, this.position.z);
        const sparkCount = this.isLegendary ? 18 : 10;
        for (let s = 0; s < sparkCount; s++) {
          sparkParticles.push(new SparkParticle3D(burstOrigin, new THREE.Vector3(0, 1, 0), this.isLegendary ? 0xffd75e : undefined));
        }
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

      const chestRarity = rollWeaponRarity(this.isLegendary ? 'legendary_chest' : 'chest', currentRoomIndex, currentSector);
      const chestInst = createWeaponInstance(chosenLoot.type, chestRarity);
      const refEntity = openerEntity || player;
      let dropX = this.position.x;
      let dropZ = this.position.z + 1.15;
      if (refEntity && refEntity.position) {
        const toPX = refEntity.position.x - this.position.x;
        const toPZ = refEntity.position.z - this.position.z;
        const len = Math.hypot(toPX, toPZ);
        if (len > 0.05) {
          dropX = this.position.x + (toPX / len) * 1.15;
          dropZ = this.position.z + (toPZ / len) * 1.15;
        }
      }
      if (currentRoomBounds) {
        const margin = 0.65;
        dropX = Math.max(currentRoomBounds.minX + margin, Math.min(currentRoomBounds.maxX - margin, dropX));
        dropZ = Math.max(currentRoomBounds.minZ + margin, Math.min(currentRoomBounds.maxZ - margin, dropZ));
      }
      const dropFloorY = getSupportHeightAt(dropX, dropZ, 0.35, Math.max(0, this.position.y));
      const groundW = new GroundWeapon3D(
        dropX,
        dropZ,
        chestInst.type,
        chestInst.name,
        chestInst.ammo,
        chestInst.maxAmmo,
        openedByBot ? 0.25 : 0.65,
        chestInst.reserveAmmo,
        dropFloorY,
        chestInst.rarity
      );
      groundW.hopAnim = 1.0;
      groundWeapons.push(groundW);

      // Si es el Cofre Legendario central de campaña (no abierto por bot), suelta recompensas extra
      if (!openedByBot && this.isLegendary && window.ChronoMapEngine && window.ChronoMapEngine.portalWaveSystem) {
        const refGun = (player && typeof player.getFirearmForAmmoShop === 'function') ? player.getFirearmForAmmoShop() : null;
        window.ChronoMapEngine.portalWaveSystem.spawnLegendaryRewards(scene, this.position, (refGun && refGun.type) || chestInst.type);
      }
      return groundW;
    }

    destroy() {
      if (this.group) scene.remove(this.group);
      if (this.ringMat) this.ringMat.dispose();
      if (this.outerRingMat) this.outerRingMat.dispose();
      if (this.beaconMat) this.beaconMat.dispose();
      if (this.auraMat) this.auraMat.dispose();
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
  let plasmaExplosions = [];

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
    constructor(origin, normalDir, colorHex) {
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
        color: colorHex || 0xffd700,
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
    constructor(origin, dir, isDryFire = false) {
      this.isDryFire = !!isDryFire;
      this.position = origin.clone();
      const right = new THREE.Vector3(1, 0, 0).applyQuaternion(camera.quaternion);
      this.position.addScaledVector(right, (Math.random() - 0.5) * (this.isDryFire ? 0.14 : 0.22));
      this.position.y += this.isDryFire ? (Math.random() * 0.06) : 0.12;

      this.velocity = right.clone().multiplyScalar((Math.random() - 0.5) * (this.isDryFire ? 0.35 : 0.6));
      if (this.isDryFire && dir) {
        this.velocity.addScaledVector(dir, 0.75 + Math.random() * 0.45);
      }
      this.velocity.y += this.isDryFire ? (0.65 + Math.random() * 0.45) : (1.4 + Math.random() * 0.6);

      this.lifeTime = this.isDryFire ? (0.58 + Math.random() * 0.28) : (0.14 + Math.random() * 0.08);
      this.initialLife = this.lifeTime;
      this.maxOpacity = this.isDryFire ? 0.46 : 0.18;

      if (!_sharedSmokeGeo) {
        _sharedSmokeGeo = new THREE.SphereGeometry(1, 6, 6);
      }
      const size = this.isDryFire ? (0.048 + Math.random() * 0.036) : (0.035 + Math.random() * 0.035);
      const mat = new THREE.MeshBasicMaterial({
        color: this.isDryFire ? 0xdbe4f0 : 0xcbd5e1,
        transparent: true,
        opacity: this.maxOpacity
      });

      this.mesh = new THREE.Mesh(_sharedSmokeGeo, mat);
      this.mesh.scale.setScalar(size);
      this.mesh.position.copy(this.position);
      scene.add(this.mesh);
    }

    update(dt, timeScale) {
      this.lifeTime -= dt * (this.isDryFire ? 1.15 : 3.5);
      if (this.lifeTime <= 0) {
        this.destroy();
        return true;
      }

      this.position.addScaledVector(this.velocity, dt);
      if (this.isDryFire) {
        this.velocity.multiplyScalar(Math.exp(-dt * 2.2));
        this.mesh.scale.multiplyScalar(1 + dt * 1.35);
      }
      this.mesh.position.copy(this.position);

      const ratio = Math.max(0, this.lifeTime / this.initialLife);
      this.mesh.material.opacity = ratio * this.maxOpacity;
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
        const minY = r.openUnder ? (surfY - 0.38) : (r.yStart - 0.05);
        if (p.y >= minY && p.y <= surfY + 0.04) return true;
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
        const blockedUnder = r.openUnder
          ? (entFeetY < surfY - 0.52 && entFeetY + PLAYER_HEIGHT > surfY - 0.30)
          : (entFeetY < surfY - 0.52);
        if (blockedUnder) {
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

  // Red de seguridad anti-atasco: expulsa por la salida horizontal más corta a cualquier entidad que quede bajo la cuña de una rampa
  function ejectFromRampUnderWedge(pos, radius, feetY) {
    const entY = (feetY !== null && feetY !== undefined) ? feetY : (pos.y || 0);
    for (let i = 0; i < walkableRamps.length; i++) {
      const r = walkableRamps[i];
      const padMinX = r.minX - (r.railSide < 0 ? 0.34 : 0);
      const padMaxX = r.maxX + (r.railSide > 0 ? 0.34 : 0);
      if (
        pos.x + radius > padMinX &&
        pos.x - radius < padMaxX &&
        pos.z + radius > r.minZ &&
        pos.z - radius < r.maxZ
      ) {
        const clampedX = Math.max(r.minX, Math.min(r.maxX, pos.x));
        const clampedZ = Math.max(r.minZ, Math.min(r.maxZ, pos.z));
        const surfY = getRampSurfaceY(r, clampedX, clampedZ);
        const trappedUnder = r.openUnder
          ? (entY < surfY - 0.52 && entY + PLAYER_HEIGHT > surfY - 0.30)
          : (entY < surfY - 0.52);
        if (trappedUnder) {
          const candLeft = padMinX - radius - 0.14;
          const candRight = padMaxX + radius + 0.14;
          const dLeft = Math.abs(pos.x - candLeft);
          const dRight = Math.abs(pos.x - candRight);
          if (dLeft <= dRight) {
            pos.x = candLeft;
          } else {
            pos.x = candRight;
          }
          resolveCircleAABBCollision(pos, radius, 'x', entY);
          resolveCircleAABBCollision(pos, radius, 'z', entY);
          if (currentRoomBounds) {
            pos.x = Math.max(currentRoomBounds.minX, Math.min(currentRoomBounds.maxX, pos.x));
            pos.z = Math.max(currentRoomBounds.minZ, Math.min(currentRoomBounds.maxZ, pos.z));
          }
        }
      }
    }
  }

  function getSupportHeightAt(x, z, radius, currentFeetY, boxFootFactor = 0.65) {
    let supportY = (brActive && brMap) ? brMap.heightAt(x, z) : 0;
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
    if (brActive && brMap && !isTerrainLineClear(startPos, endPos)) return false;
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
    const dropType = (enemy.weaponType === 'boss') ? 'plasma' : (WEAPONS_BASE[enemy.weaponType] ? enemy.weaponType : 'pistol');
    const rolledRarity = (brActive && enemy.weaponRarity && WEAPON_RARITIES[enemy.weaponRarity])
      ? enemy.weaponRarity
      : rollWeaponRarity(enemy.isBoss ? 'boss' : 'enemy', currentRoomIndex, currentSector);
    const dropInst = createWeaponInstance(dropType, rolledRarity);

    groundWeapons.push(new GroundWeapon3D(
      enemy.position.x,
      enemy.position.z,
      dropInst.type,
      dropInst.name,
      dropInst.ammo,
      dropInst.maxAmmo,
      0.15,
      dropInst.reserveAmmo,
      enemy.position.y || 0,
      dropInst.rarity
    ));

    // Soltar también una Caja de Munición 3D del calibre correspondiente junto al arma caída
    if (window.ChronoMapEngine && window.ChronoMapEngine.portalWaveSystem && typeof window.ChronoMapEngine.portalWaveSystem.spawnAmmoDrop === 'function') {
      const ang = Math.random() * Math.PI * 2;
      let ax = enemy.position.x + Math.cos(ang) * 0.92;
      let az = enemy.position.z + Math.sin(ang) * 0.92;
      if (currentRoomBounds) {
        const m = 0.75;
        ax = Math.max(currentRoomBounds.minX + m, Math.min(currentRoomBounds.maxX - m, ax));
        az = Math.max(currentRoomBounds.minZ + m, Math.min(currentRoomBounds.maxZ - m, az));
      }
      const ay = getSupportHeightAt(ax, az, 0.35, Math.max(0, enemy.position.y || 0));
      window.ChronoMapEngine.portalWaveSystem.spawnAmmoDrop(scene, ax, ay, az, dropInst.type);
    }
  }

  function triggerMuzzleLight(hexColor) {
    muzzleLight.color.setHex(hexColor);
    muzzleLight.intensity = 2.65;
    muzzleLight.distance = 9.0;
    muzzleLightFlashTimer = 0.065;
  }

  function triggerScreenRedFlash(intensity = 0.5) {
    const wrapper = document.getElementById('canvas-wrapper');
    if (!wrapper) return;
    wrapper.style.boxShadow = `inset 0 0 60px rgba(255, 32, 82, ${intensity})`;
    setTimeout(() => { wrapper.style.boxShadow = ''; }, 160);
  }

  function triggerScreenShieldFlash(intensity = 0.55) {
    const wrapper = document.getElementById('canvas-wrapper');
    if (!wrapper) return;
    wrapper.style.boxShadow = `inset 0 0 64px rgba(56, 189, 248, ${intensity})`;
    setTimeout(() => { wrapper.style.boxShadow = ''; }, 150);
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

    const frameMat  = new THREE.MeshLambertMaterial({ color: 0x161d2a });
    const leafMat   = new THREE.MeshLambertMaterial({ color: 0x334155 });
    const stripeMat = new THREE.MeshLambertMaterial({ color: 0x1e293b });
    const ledMat   = new THREE.MeshBasicMaterial({ color: 0xff2052 }); // Rojo = BLOQUEADA
    const beamMat  = new THREE.MeshBasicMaterial({ color: 0xff2052, transparent: true, opacity: 0.88 });
    const exitTex = (window.ChronoMapEngine && currentVaultRoomMeta && currentVaultRoomMeta.exitPortalTex)
      ? currentVaultRoomMeta.exitPortalTex
      : null;
    const portalMat = new THREE.MeshBasicMaterial({
      color: isFinalRoom ? 0xfacc15 : 0x10b981,
      map: isFinalRoom ? null : exitTex,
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
    const clearBonus = rCfg.clearReward || 12;
    const diffMult = (currentDifficultyConfig && currentDifficultyConfig.coinMult) ? currentDifficultyConfig.coinMult : 1.0;
    const sectorMult = 1 + Math.max(0, currentSector - 1) * 0.25;
    const shownBonus = Math.max(1, Math.round(clearBonus * diffMult * sectorMult));
    awardMatchCoins(clearBonus, `SALA ${currentRoomIndex + 1}`);

    const total = CAMPAIGN_ROOMS.length;
    const skipStdBanner = !!(window.ChronoMapEngine && window.ChronoMapEngine.portalWaveSystem && window.ChronoMapEngine.portalWaveSystem.legendarySpawned && !roomExitDoor.isFinalRoom);
    if (roomExitDoor.isFinalRoom) {
      showRoomBanner(`¡SECTOR ${currentSector} DESPEJADO! (+${shownBonus} 🪙)`, 'CRUZA LA PUERTA DORADA AL NORTE PARA COMPLETAR EL SECTOR', 'victory', 4200);
    } else if (!skipStdBanner) {
      const nextNum = currentRoomIndex + 2;
      showRoomBanner(`SALA ${currentRoomIndex + 1} DESPEJADA (+${shownBonus} 🪙)`, `PUERTA ABIERTA · CRUZA A LA ZONA SEGURA ANTES DE SALA ${nextNum}/${total}`, 'open', 4000);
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
        const rem = (window.ChronoMapEngine && window.ChronoMapEngine.portalWaveSystem && !isInSafeZone)
          ? window.ChronoMapEngine.portalWaveSystem.getRemainingCount(enemies.length)
          : enemies.length;
        promptEl.textContent = `🔒 PUERTA BLOQUEADA · ELIMINA A TODOS LOS ENEMIGOS (${rem} ${rem === 1 ? 'RESTANTE' : 'RESTANTES'})`;
        promptEl.className = 'door-status-prompt locked';
      } else if (isNearDoor && roomExitDoor.isOpen) {
        promptEl.textContent = isInSafeZone
          ? `✦ DESPLIEGUE LISTO · CRUZA PARA SALA ${safeZoneNextRoomIndex + 1}/${CAMPAIGN_ROOMS.length}`
          : (roomExitDoor.isFinalRoom
              ? '✦ EXTRACCIÓN ABIERTA · AVANZA PARA GANAR'
              : '✦ PUERTA ABIERTA · CRUZA A LA ZONA SEGURA');
        promptEl.className = 'door-status-prompt open';
      } else {
        promptEl.classList.add('hidden');
      }
    }

    // Cruzar la puerta abierta -> Zona Segura, siguiente sala o Victoria Final
    if (
      roomExitDoor.isOpen &&
      roomExitDoor.openProgress > 0.35 &&
      !isTransitioningRoom &&
      !isSafeZoneModalOpen &&
      nearDoorX < 1.65 &&
      distFromDoorZ <= 1.55 &&
      player.feetY < 1.6
    ) {
      advanceThroughExitDoor();
    }
  }

  // ========================================================
  // ZONA SEGURA 3D (REFUGIO CRONAL ENTRE SALAS + TERMINAL DE SUMINISTROS)
  // ========================================================
  let isInSafeZone = false;
  let safeZoneNextRoomIndex = 1;
  let safeZoneTerminalGroup = null;
  let safeZoneTerminalParts = null;
  let isNearSafeZoneTerminal = false;
  let isSafeZoneModalOpen = false;
  const SAFE_ZONE_PRICES = {
    ammoStandard: 65,
    ammoHeavy: 110,
    medkit: 120,
    shield50: 95,
    fullRestore: 180
  };

  function disposeSafeZoneTerminal() {
    if (safeZoneTerminalGroup) {
      scene.remove(safeZoneTerminalGroup);
      safeZoneTerminalGroup.traverse((o) => {
        if (o.isMesh) {
          if (o.geometry && o.geometry.dispose) o.geometry.dispose();
          if (o.material && o.material.dispose) o.material.dispose();
        }
      });
      safeZoneTerminalGroup = null;
      safeZoneTerminalParts = null;
    }
    isNearSafeZoneTerminal = false;
    const szPrompt = document.getElementById('safe-zone-terminal-prompt');
    if (szPrompt) szPrompt.classList.add('hidden');
  }

  function buildSafeZoneEnvironment() {
    teardownBattleRoyale();
    for (const mesh of envMeshes) {
      scene.remove(mesh);
      if (mesh.geometry && (!mesh.geometry.userData || !mesh.geometry.userData.isSharedGLBAsset)) {
        mesh.geometry.dispose();
      }
      if (mesh.material) {
        if (Array.isArray(mesh.material)) mesh.material.forEach(m => m && m.dispose && m.dispose());
        else if (mesh.material.dispose) mesh.material.dispose();
      }
    }
    envMeshes = [];
    mapColliders = [];
    walkableRamps = [];
    disposeSafeZoneTerminal();

    const w = 18;
    const d = 22;
    const hw = w * 0.5;
    const hd = d * 0.5;

    currentRoomBounds = {
      minX: -hw + PLAYER_RADIUS + 0.35,
      maxX: hw - PLAYER_RADIUS - 0.35,
      minZ: -hd + PLAYER_RADIUS + 0.35,
      maxZ: hd - PLAYER_RADIUS - 0.35
    };

    if (scene.background && scene.background.isColor) scene.background.setHex(0xbad7f0);
    else scene.background = new THREE.Color(0xbad7f0);
    if (scene.fog && scene.fog.isFogExp2) {
      scene.fog.color.setHex(0xcbe2f5);
      scene.fog.density = 0.0045;
    }

    const texSet = getArenaArchitecturalTextures('cobalt');
    const floorTex = texSet.grey.clone();
    floorTex.repeat.set(6, 7);
    floorTex.needsUpdate = true;
    const floorMat = new THREE.MeshLambertMaterial({ map: floorTex });
    const wallMat = new THREE.MeshLambertMaterial({ color: 0x162235 });
    const upperWallMat = new THREE.MeshLambertMaterial({ color: 0xd9e2ec });
    const goldTrimMat = new THREE.MeshLambertMaterial({ color: 0xc9a45c });
    const cyanGlowMat = new THREE.MeshBasicMaterial({ color: 0x38e8ff });

    const addSafeBox = (cx, cy, cz, bw, bh, bd, mat, collide = true, shadow = false) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(bw, bh, bd), mat);
      m.position.set(cx, cy, cz);
      m.castShadow = shadow && !forceMobileMode;
      m.receiveShadow = !forceMobileMode;
      scene.add(m);
      envMeshes.push(m);
      if (collide) {
        mapColliders.push(new THREE.Box3(
          new THREE.Vector3(cx - bw * 0.5, cy - bh * 0.5, cz - bd * 0.5),
          new THREE.Vector3(cx + bw * 0.5, cy + bh * 0.5, cz + bd * 0.5)
        ));
      }
      return m;
    };

    const floor = new THREE.Mesh(new THREE.PlaneGeometry(w, d), floorMat);
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = !forceMobileMode;
    scene.add(floor);
    envMeshes.push(floor);

    const wallList = [
      { cx: 0, cz: -hd - 0.35, bw: w + 1.4, bd: 0.7 },
      { cx: 0, cz:  hd + 0.35, bw: w + 1.4, bd: 0.7 },
      { cx: -hw - 0.35, cz: 0, bw: 0.7, bd: d + 1.4 },
      { cx:  hw + 0.35, cz: 0, bw: 0.7, bd: d + 1.4 }
    ];
    for (const ws of wallList) {
      addSafeBox(ws.cx, 1.3, ws.cz, ws.bw, 2.6, ws.bd, wallMat, true, false);
      addSafeBox(ws.cx, 4.4, ws.cz, ws.bw, 3.6, ws.bd, upperWallMat, false, false);
      addSafeBox(ws.cx, 6.7, ws.cz, ws.bw, 1.4, ws.bd, wallMat, false, false);
      addSafeBox(ws.cx, 2.62, ws.cz, ws.bw + 0.04, 0.14, ws.bd + 0.04, goldTrimMat, false, false);
    }

    for (const [px, pz] of [[-6.4, -5.2], [6.4, -5.2], [-6.4, 4.8], [6.4, 4.8]]) {
      addSafeBox(px, 3.5, pz, 1.15, 7.0, 1.15, wallMat, true, true);
      addSafeBox(px, 0.20, pz, 1.42, 0.40, 1.42, goldTrimMat, false, false);
      addSafeBox(px, 3.5, pz, 1.22, 0.12, 1.22, cyanGlowMat, false, false);
    }

    addSafeBox(0, 0.015, 3.2, 2.1, 0.03, 14.5, goldTrimMat, false, false);
    addSafeBox(-1.12, 0.02, 3.2, 0.09, 0.03, 14.5, cyanGlowMat, false, false);
    addSafeBox( 1.12, 0.02, 3.2, 0.09, 0.03, 14.5, cyanGlowMat, false, false);

    // Terminal de Suministros 3D interactiva en el centro (0, 0, -1.6)
    const term = new THREE.Group();
    term.position.set(0, 0, -1.6);

    const basePed = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.28, 1.6), new THREE.MeshLambertMaterial({ color: 0x101a2a }));
    basePed.position.y = 0.14;
    const desk = new THREE.Mesh(new THREE.BoxGeometry(1.55, 1.05, 0.95), new THREE.MeshLambertMaterial({ color: 0x1b2940 }));
    desk.position.y = 0.78;
    const goldBand = new THREE.Mesh(new THREE.BoxGeometry(1.64, 0.10, 1.02), new THREE.MeshLambertMaterial({ color: 0xd4af5f }));
    goldBand.position.y = 1.26;
    const holoScreen = new THREE.Mesh(new THREE.BoxGeometry(1.26, 0.62, 0.08), new THREE.MeshBasicMaterial({ color: 0x38e8ff, transparent: true, opacity: 0.72 }));
    holoScreen.position.set(0, 1.72, 0);
    const crystal = new THREE.Mesh(new THREE.OctahedronGeometry(0.24, 0), new THREE.MeshBasicMaterial({ color: 0xf6dc9b }));
    crystal.position.set(0, 2.48, 0);
    const gearRing = new THREE.Mesh(new THREE.TorusGeometry(0.46, 0.035, 8, 24), new THREE.MeshBasicMaterial({ color: 0x38e8ff }));
    gearRing.position.set(0, 2.48, 0);
    const floorHalo = new THREE.Mesh(new THREE.RingGeometry(1.55, 1.74, 32), new THREE.MeshBasicMaterial({ color: 0xf6dc9b, transparent: true, opacity: 0.75, side: THREE.DoubleSide }));
    floorHalo.rotation.x = -Math.PI / 2;
    floorHalo.position.y = 0.03;

    term.add(basePed, desk, goldBand, holoScreen, crystal, gearRing, floorHalo);
    scene.add(term);
    safeZoneTerminalGroup = term;
    safeZoneTerminalParts = { crystal, gearRing, floorHalo, holoScreen };

    mapColliders.push(new THREE.Box3(
      new THREE.Vector3(-1.05, 0, -2.4),
      new THREE.Vector3( 1.05, 1.6, -0.8)
    ));

    // Puerta Norte ya ABIERTA para cruzar a la siguiente sala cuando estés listo
    buildRoomExitDoor(-hd, false);
    if (roomExitDoor) {
      roomExitDoor.isOpen = true;
      roomExitDoor.openProgress = 1;
      roomExitDoor.leftLeaf.position.x = -0.76 - 1.48;
      roomExitDoor.rightLeaf.position.x = 0.76 + 1.48;
      roomExitDoor.ledMat.color.setHex(0x10b981);
      roomExitDoor.lockBeam.visible = false;
      roomExitDoor.portalMat.opacity = 0.52;
    }

    if (renderer.shadowMap.enabled) {
      renderer.shadowMap.needsUpdate = true;
    }
  }

  function updateSafeZoneTerminal(dt) {
    const szPrompt = document.getElementById('safe-zone-terminal-prompt');
    if (!isInSafeZone || !safeZoneTerminalGroup || !player || gameState !== 'playing') {
      isNearSafeZoneTerminal = false;
      if (szPrompt) szPrompt.classList.add('hidden');
      return;
    }
    if (safeZoneTerminalParts) {
      const t = performance.now() * 0.003;
      safeZoneTerminalParts.crystal.rotation.y += dt * 1.8;
      safeZoneTerminalParts.crystal.position.y = 2.48 + Math.sin(t) * 0.09;
      safeZoneTerminalParts.gearRing.rotation.z -= dt * 1.4;
      safeZoneTerminalParts.gearRing.rotation.x = Math.sin(t * 0.7) * 0.45;
      safeZoneTerminalParts.floorHalo.material.opacity = 0.58 + Math.sin(t * 1.4) * 0.18;
    }
    const dist = Math.hypot(player.position.x, player.position.z + 1.6);
    isNearSafeZoneTerminal = (dist <= 4.8);
    if (szPrompt) {
      szPrompt.classList.toggle('hidden', !isNearSafeZoneTerminal || isSafeZoneModalOpen);
    }
  }

  function getSafeZoneAmmoPrice() {
    const gun = (player && typeof player.getFirearmForAmmoShop === 'function') ? player.getFirearmForAmmoShop() : (player && player.weapon);
    const wt = gun ? gun.type : 'pistol';
    return (wt === 'sniper' || wt === 'plasma') ? SAFE_ZONE_PRICES.ammoHeavy : SAFE_ZONE_PRICES.ammoStandard;
  }

  function setSafeZoneFeedback(msg, isErr = false) {
    const fb = document.getElementById('sz-feedback-msg');
    if (!fb) return;
    fb.textContent = msg || '';
    fb.classList.toggle('err', !!isErr);
  }

  function refreshSafeZoneShopUI() {
    updateCoinDisplays();
    if (!player) return;
    const stShield = document.getElementById('sz-stat-shield');
    const stHp = document.getElementById('sz-stat-hp');
    const stMed = document.getElementById('sz-stat-medkits');
    const stW = document.getElementById('sz-stat-weapon');
    const stAmmo = document.getElementById('sz-stat-ammo');
    if (stShield) stShield.textContent = `${Math.round(player.shield)}/${player.maxShield}`;
    if (stHp) stHp.textContent = `${Math.round(player.hp)}/${player.maxHp}`;
    if (stMed) stMed.textContent = `${player.medkits}/${MAX_MEDKITS}`;

    const w = (typeof player.getFirearmForAmmoShop === 'function') ? player.getFirearmForAmmoShop() : player.weapon;
    const wBase = w ? (WEAPONS_BASE[w.type] || {}) : null;
    if (stW) stW.textContent = w ? w.name.split(' ')[0] : 'SIN ARMA';
    if (stAmmo) stAmmo.textContent = w ? `${w.ammo}/${w.reserveAmmo || 0}` : '0/0';

    const ammoPrice = getSafeZoneAmmoPrice();
    const btnAmmo = document.getElementById('btn-sz-buy-ammo');
    const btnMed = document.getElementById('btn-sz-buy-medkit');
    const btnSh = document.getElementById('btn-sz-buy-shield');
    const btnFull = document.getElementById('btn-sz-buy-full');
    const ammoTitle = document.getElementById('sz-ammo-title');
    const ammoDesc = document.getElementById('sz-ammo-desc');

    if (ammoTitle) ammoTitle.textContent = w ? `MUNICIÓN · ${w.name.split('(')[0].trim()}` : 'CAJA DE MUNICIÓN';
    const maxCap = w ? (AMMO_POOL_CAPS[w.type] || (wBase ? Math.max((wBase.maxReserve || 60), (w.maxAmmo || 10) * 5) : 0)) : 0;
    const ammoFull = !w || (w.ammo >= (w.maxAmmo || 6) && (w.reserveAmmo || 0) >= maxCap);
    if (ammoDesc) {
      ammoDesc.textContent = w
        ? `Rellena cargador + añade +${(w.maxAmmo || 10) * 2} balas de reserva (máx. ${maxCap}).`
        : 'Equipa un arma para comprar munición.';
    }
    if (btnAmmo) {
      btnAmmo.textContent = ammoFull ? (w ? 'AL MÁXIMO' : 'SIN ARMA') : `🪙 ${ammoPrice}`;
      btnAmmo.disabled = ammoFull || playerCoins < ammoPrice;
    }

    const medFull = player.medkits >= MAX_MEDKITS;
    if (btnMed) {
      btnMed.textContent = medFull ? 'MOCHILA LLENA' : `🪙 ${SAFE_ZONE_PRICES.medkit}`;
      btnMed.disabled = medFull || playerCoins < SAFE_ZONE_PRICES.medkit;
    }

    const shFull = player.shield >= player.maxShield;
    if (btnSh) {
      btnSh.textContent = shFull ? 'ESCUDO LLENO' : `🪙 ${SAFE_ZONE_PRICES.shield50}`;
      btnSh.disabled = shFull || playerCoins < SAFE_ZONE_PRICES.shield50;
    }

    const bothFull = (player.shield >= player.maxShield && player.hp >= player.maxHp);
    if (btnFull) {
      btnFull.textContent = bothFull ? 'AL MÁXIMO' : `🪙 ${SAFE_ZONE_PRICES.fullRestore}`;
      btnFull.disabled = bothFull || playerCoins < SAFE_ZONE_PRICES.fullRestore;
    }

    const btnNext = document.getElementById('btn-sz-next-room');
    if (btnNext) {
      const nextNum = Math.min(CAMPAIGN_ROOMS.length, safeZoneNextRoomIndex + 1);
      btnNext.textContent = `DESPLEGAR A SALA ${nextNum} →`;
    }
  }

  function openSafeZoneShop() {
    if (!isInSafeZone || !player || gameState !== 'playing') return;
    if (isInventoryModalOpen) closeInventoryModal(false);
    isSafeZoneModalOpen = true;
    isMouseFireHeld = false;
    isTouchFireHeld = false;
    for (const k in keys) keys[k] = false;
    if (player.isAiming) player.stopAiming();
    hideWeaponOpticOverlay();
    resetJoystick();
    if (document.pointerLockElement && document.exitPointerLock) {
      try { document.exitPointerLock(); } catch (_) {}
    }
    if (pointerLockPrompt) pointerLockPrompt.classList.add('hidden');
    const szPrompt = document.getElementById('safe-zone-terminal-prompt');
    if (szPrompt) szPrompt.classList.add('hidden');
    setSafeZoneFeedback('');
    refreshSafeZoneShopUI();
    const modal = document.getElementById('safe-zone-shop-modal');
    if (modal) modal.classList.remove('hidden');
  }

  function closeSafeZoneShop(lockPointer = true) {
    isSafeZoneModalOpen = false;
    const modal = document.getElementById('safe-zone-shop-modal');
    if (modal) modal.classList.add('hidden');
    if (lockPointer && gameState === 'playing' && !isTouchActive) {
      requestPointerLock();
    }
  }

  // ========================================================
  // INVENTARIO TÁCTICO (ARMAS REORDENABLES + MUNICIÓN Y CUCHILLO)
  // ========================================================
  let isInventoryModalOpen = false;
  let invSelectedTarget = null; // { kind: 'slot', slotIdx: number } | { kind: 'ammo', ammoType: string }
  let invDragSourceSlot = null;

  const INVENTORY_WEAPON_IMAGES = {
    pistol:  'imagenes/armas_2d/pistola_suelo.png',
    shotgun: 'imagenes/armas_2d/escopeta_suelo.png',
    smg:     'imagenes/armas_2d/subfusil_suelo.png',
    rifle:   'imagenes/armas_2d/fusil_suelo.png',
    sniper:  'imagenes/armas_2d/franco_suelo.png'
  };

  const INVENTORY_PLASMA_SVG = `
    <svg viewBox="0 0 180 62" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
      <defs>
        <linearGradient id="inv-pl-body" x1="12" y1="12" x2="164" y2="52" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stop-color="#94a3b8"/>
          <stop offset="45%" stop-color="#334155"/>
          <stop offset="100%" stop-color="#0f172a"/>
        </linearGradient>
        <linearGradient id="inv-pl-glow" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stop-color="#38e8ff"/>
          <stop offset="55%" stop-color="#c084fc"/>
          <stop offset="100%" stop-color="#f43f5e"/>
        </linearGradient>
      </defs>
      <path d="M12 22h24l10-6h68l14 4h28v6h12v10h-12v6h-28l-14 4H82l-10 12H54l8-14H36l-10 6H12V22z" fill="url(#inv-pl-body)" stroke="#cbd5e1" stroke-opacity="0.45" stroke-width="1.6"/>
      <rect x="64" y="13" width="44" height="5" rx="2.5" fill="url(#inv-pl-glow)"/>
      <rect x="92" y="25" width="32" height="10" rx="4" fill="#081326" stroke="#38e8ff" stroke-width="1.6"/>
      <rect x="96" y="28" width="24" height="4" rx="2" fill="url(#inv-pl-glow)"/>
      <circle cx="56" cy="30" r="10.5" fill="#1e293b" stroke="#f59e0b" stroke-width="2.2"/>
      <circle cx="56" cy="30" r="7" fill="#0f172a" stroke="#38e8ff" stroke-width="1.1"/>
      <line x1="56" y1="30" x2="56" y2="25" stroke="#fde68a" stroke-width="1.7" stroke-linecap="round"/>
      <line x1="56" y1="30" x2="60" y2="32" stroke="#38e8ff" stroke-width="1.5" stroke-linecap="round"/>
      <rect x="148" y="22" width="6" height="18" rx="2" fill="#f59e0b"/>
    </svg>`;

  const INVENTORY_KNIFE_SVG = `
    <svg viewBox="0 0 110 56" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
      <defs>
        <linearGradient id="inv-kn-blade" x1="36" y1="28" x2="104" y2="8" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stop-color="#94a3b8"/>
          <stop offset="48%" stop-color="#f1f5f9"/>
          <stop offset="100%" stop-color="#cbd5e1"/>
        </linearGradient>
        <linearGradient id="inv-kn-grip" x1="8" y1="42" x2="40" y2="26" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stop-color="#1e293b"/>
          <stop offset="100%" stop-color="#475569"/>
        </linearGradient>
      </defs>
      <path d="M40 27 L98 9 C103 7.5 104 11 97 18 C85 29 66 36 45 36 L40 27 Z" fill="url(#inv-kn-blade)" stroke="#e2e8f0" stroke-width="1.2"/>
      <path d="M48 29 L86 16" stroke="#38e8ff" stroke-width="2" stroke-linecap="round" opacity="0.85"/>
      <rect x="35" y="22" width="7" height="19" rx="2.5" transform="rotate(-18 38.5 31.5)" fill="#d4a74b" stroke="#fef08a" stroke-width="0.9"/>
      <path d="M12 37 L36 28 L41 38 L17 48 C13 49.5 9.5 47 9.5 43 C9.5 40 10.5 38 12 37 Z" fill="url(#inv-kn-grip)" stroke="#94a3b8" stroke-opacity="0.5" stroke-width="1.2"/>
      <line x1="18" y1="36" x2="22" y2="44" stroke="#0f172a" stroke-width="2"/>
      <line x1="25" y1="33" x2="29" y2="41" stroke="#0f172a" stroke-width="2"/>
      <circle cx="14" cy="43" r="2.2" fill="#38e8ff"/>
    </svg>`;

  const INVENTORY_AMMO_DEFS = [
    {
      type: 'pistol',
      label: 'Munición 9mm',
      weaponName: 'Pistola Táctica',
      desc: 'Cartuchos 9mm de alta velocidad para pistolas tácticas.',
      svg: `<svg viewBox="0 0 44 44" fill="none" xmlns="http://www.w3.org/2000/svg"><rect x="6" y="15" width="32" height="22" rx="4" fill="#1e293b" stroke="#60a5fa" stroke-width="1.6"/><rect x="6" y="15" width="32" height="7" rx="3" fill="#2563eb"/><rect x="12" y="8" width="5" height="10" rx="2" fill="#f59e0b"/><rect x="19.5" y="7" width="5" height="11" rx="2" fill="#fbbf24"/><rect x="27" y="8" width="5" height="10" rx="2" fill="#f59e0b"/><text x="22" y="32" text-anchor="middle" fill="#bae6fd" font-family="Orbitron,sans-serif" font-size="8.5" font-weight="900">9MM</text></svg>`
    },
    {
      type: 'smg',
      label: 'Munición SMG',
      weaponName: 'Subfusil Vector',
      desc: 'Cajas de munición ligera de recarga rápida diseñadas para cadencia extrema.',
      svg: `<svg viewBox="0 0 44 44" fill="none" xmlns="http://www.w3.org/2000/svg"><rect x="5" y="14" width="34" height="23" rx="4" fill="#2b1b18" stroke="#f97316" stroke-width="1.6"/><rect x="5" y="14" width="34" height="7" rx="3" fill="#b91c1c"/><rect x="11" y="7" width="4" height="9" rx="1.6" fill="#fcd34d"/><rect x="17" y="7" width="4" height="9" rx="1.6" fill="#fbbf24"/><rect x="23" y="7" width="4" height="9" rx="1.6" fill="#fcd34d"/><rect x="29" y="7" width="4" height="9" rx="1.6" fill="#fbbf24"/><text x="22" y="32" text-anchor="middle" fill="#fed7aa" font-family="Orbitron,sans-serif" font-size="8.2" font-weight="900">SMG</text></svg>`
    },
    {
      type: 'rifle',
      label: 'Munición de Fusil',
      weaponName: 'Fusil de Asalto M4',
      desc: 'Proyectiles 5.56mm equilibrados con gran penetración a media distancia.',
      svg: `<svg viewBox="0 0 44 44" fill="none" xmlns="http://www.w3.org/2000/svg"><path d="M12 16 L15 7 L18 16 V36 H12 Z" fill="#d97706" stroke="#fde68a" stroke-width="1"/><path d="M19 14 L22 5 L25 14 V36 H19 Z" fill="#f59e0b" stroke="#fef3c7" stroke-width="1.1"/><path d="M26 16 L29 7 L32 16 V36 H26 Z" fill="#d97706" stroke="#fde68a" stroke-width="1"/><rect x="10" y="34" width="24" height="4" rx="1.5" fill="#475569"/><rect x="19" y="14" width="6" height="4" fill="#34d399"/></svg>`
    },
    {
      type: 'shotgun',
      label: 'Munición Escopeta',
      weaponName: 'Escopeta de Combate',
      desc: 'Cartuchos calibre 12 cargados con perdigones de impacto masivo a corta distancia.',
      svg: `<svg viewBox="0 0 44 44" fill="none" xmlns="http://www.w3.org/2000/svg"><rect x="10" y="9" width="10" height="20" rx="2" fill="#dc2626" stroke="#fca5a5" stroke-width="1.1"/><rect x="10" y="29" width="10" height="8" rx="1.5" fill="#eab308"/><rect x="24" y="12" width="10" height="17" rx="2" fill="#b91c1c" stroke="#fca5a5" stroke-width="1.1"/><rect x="24" y="29" width="10" height="8" rx="1.5" fill="#ca8a04"/><line x1="13" y1="13" x2="13" y2="25" stroke="#fecaca" stroke-width="1.4" opacity="0.65"/><line x1="27" y1="16" x2="27" y2="25" stroke="#fecaca" stroke-width="1.4" opacity="0.65"/></svg>`
    },
    {
      type: 'sniper',
      label: 'Munición Franco',
      weaponName: 'Francotirador Pesado',
      desc: 'Munición cinética de gran calibre capaz de atravesar blindajes a larga distancia.',
      svg: `<svg viewBox="0 0 44 44" fill="none" xmlns="http://www.w3.org/2000/svg"><path d="M15 15 L18 4 L21 15 V37 H15 Z" fill="#a855f7" stroke="#e9d5ff" stroke-width="1.1"/><path d="M23 17 L26 6 L29 17 V37 H23 Z" fill="#7c3aed" stroke="#d8b4fe" stroke-width="1.1"/><rect x="14" y="34" width="16" height="4.5" rx="1.5" fill="#f59e0b"/><circle cx="18" cy="21" r="1.8" fill="#38e8ff"/></svg>`
    },
    {
      type: 'plasma',
      label: 'Células Plasma',
      weaponName: 'Cañón de Plasma',
      desc: 'Núcleos de energía cronal comprimida que detonan en ondas explosivas.',
      svg: `<svg viewBox="0 0 44 44" fill="none" xmlns="http://www.w3.org/2000/svg"><rect x="12" y="8" width="20" height="28" rx="5" fill="#0f172a" stroke="#38e8ff" stroke-width="1.8"/><rect x="16" y="5" width="12" height="4" rx="1.5" fill="#94a3b8"/><rect x="16" y="35" width="12" height="4" rx="1.5" fill="#94a3b8"/><rect x="16" y="13" width="12" height="18" rx="3" fill="#06b6d4" fill-opacity="0.35" stroke="#67e8f9" stroke-width="1"/><path d="M23 15 L18 23 H22 L21 29 L26 21 H22 Z" fill="#f43f5e"/></svg>`
    }
  ];

  const INVENTORY_WEAPON_DESCS = {
    pistol:  'Pistola táctica precisa y ágil con recarga rápida. Excelente respaldo en cualquier situación.',
    smg:     'Subfusil compacto de altísima cadencia de fuego. Ideal para combates frenéticos a corta y media distancia.',
    rifle:   'Rifle equilibrado con gran precisión y daño constante. Ideal para todo tipo de combates.',
    shotgun: 'Escopeta de combate devastadora de cerca con abanico de perdigones de alto impacto.',
    sniper:  'Rifle de precisión de largo alcance con daño crítico masivo a la cabeza.',
    plasma:  'Cañón pesado que dispara esferas de plasma con impacto directo y onda expansiva explosiva.',
    knife:   'Cuchillo de combate cuerpo a cuerpo. Silencioso, letal de cerca y nunca consume munición.',
    medkit:  'Botiquín táctico (+40 Vida). Equipa su casilla y presiona disparar (o CURAR en celular) para usarlo. Máximo 4.'
  };

  function getInventoryWeaponSlotIndices(p) {
    if (!p || !Array.isArray(p.slots)) return [1, 2, 3];
    const indices = [];
    for (let i = 0; i < HOTBAR_SLOT_COUNT; i++) {
      const it = p.slots[i];
      if (it && (it.type === 'knife' || it.type === 'medkit')) continue;
      if (i === 4 && (!it || it.kind !== 'gun')) continue;
      indices.push(i);
    }
    return indices;
  }

  function getInventoryKnifeSlotIndex(p) {
    if (!p || !Array.isArray(p.slots)) return 0;
    const idx = p.slots.findIndex((s) => s && s.type === 'knife');
    return idx >= 0 ? idx : 0;
  }

  function getInventoryAmmoTotals(p) {
    const totals = {};
    for (const def of INVENTORY_AMMO_DEFS) {
      const poolRes = (p && p.ammoPool && p.ammoPool[def.type] !== undefined) ? Math.max(0, p.ammoPool[def.type]) : 0;
      totals[def.type] = { reserve: poolRes, loaded: 0, count: 0, firstSlotIdx: -1 };
    }
    if (!p || !Array.isArray(p.slots)) return totals;
    for (let i = 0; i < p.slots.length; i++) {
      const it = p.slots[i];
      if (!it || it.kind !== 'gun') continue;
      const entry = totals[it.type];
      if (!entry) continue;
      entry.loaded += Math.max(0, it.ammo || 0);
      entry.count++;
      if (entry.firstSlotIdx < 0) entry.firstSlotIdx = i;
    }
    return totals;
  }

  function buildInventoryWeaponArtHTML(weaponType) {
    const imgSrc = INVENTORY_WEAPON_IMAGES[weaponType];
    if (imgSrc) {
      return `<img src="${imgSrc}" alt="${weaponType}" draggable="false">`;
    }
    if (weaponType === 'plasma') return INVENTORY_PLASMA_SVG;
    return WEAPON_SILHOUETTE_SVGS[weaponType] || WEAPON_SILHOUETTE_SVGS.pistol;
  }

  function reorderInventoryWeaponSlot(slotIdx, direction) {
    if (!player) return;
    const wSlots = getInventoryWeaponSlotIndices(player);
    const pos = wSlots.indexOf(slotIdx);
    const targetPos = pos + direction;
    if (pos < 0 || targetPos < 0 || targetPos >= wSlots.length) return;
    const targetSlotIdx = wSlots[targetPos];
    if (player.swapSlots(slotIdx, targetSlotIdx, true)) {
      if (invSelectedTarget && invSelectedTarget.kind === 'slot') {
        if (invSelectedTarget.slotIdx === slotIdx) invSelectedTarget.slotIdx = targetSlotIdx;
        else if (invSelectedTarget.slotIdx === targetSlotIdx) invSelectedTarget.slotIdx = slotIdx;
      }
      renderInventoryModal();
    }
  }

  function renderInventoryModal() {
    if (!player) return;
    const weaponsListEl = document.getElementById('inv-weapons-list');
    const knifeSlotEl = document.getElementById('inv-knife-slot');
    const medkitSlotEl = document.getElementById('inv-medkit-slot');
    const ammoGridEl = document.getElementById('inv-ammo-grid');
    const ammoTotalBadge = document.getElementById('inv-ammo-total-badge');
    const detailNameEl = document.getElementById('inv-detail-name');
    const detailBadgeEl = document.getElementById('inv-detail-badge');
    const detailDescEl = document.getElementById('inv-detail-desc');
    const detailStatsEl = document.getElementById('inv-detail-stats');
    const btnDiscard = document.getElementById('btn-inv-discard');
    const btnEquip = document.getElementById('btn-inv-equip');
    const btnEquipText = document.getElementById('btn-inv-equip-text');

    const weaponSlots = getInventoryWeaponSlotIndices(player);
    const knifeSlotIdx = getInventoryKnifeSlotIndex(player);
    const ammoTotals = getInventoryAmmoTotals(player);

    // Asegurar que la selección actual sea válida
    if (!invSelectedTarget) {
      if (weaponSlots.includes(player.activeSlot) || player.activeSlot === knifeSlotIdx) {
        invSelectedTarget = { kind: 'slot', slotIdx: player.activeSlot };
      } else {
        const firstGun = weaponSlots.find((idx) => player.slots[idx] && player.slots[idx].kind === 'gun');
        invSelectedTarget = { kind: 'slot', slotIdx: firstGun !== undefined ? firstGun : knifeSlotIdx };
      }
    }

    // 1. Renderizar columna izquierda: Armas (1ª, 2ª, 3ª...)
    if (weaponsListEl) {
      weaponsListEl.innerHTML = '';
      weaponSlots.forEach((slotIdx, orderPos) => {
        const it = player.slots[slotIdx];
        const isEquipped = (slotIdx === player.activeSlot);
        const isSelected = !!(invSelectedTarget && invSelectedTarget.kind === 'slot' && invSelectedTarget.slotIdx === slotIdx);
        const orderLabel = `${orderPos + 1}ª`;
        const keyNum = slotIdx + 1;

        const card = document.createElement('div');
        card.className = 'inv-weapon-card';
        card.setAttribute('data-slot', String(slotIdx));
        card.setAttribute('draggable', 'true');
        if (it && it.kind === 'gun') {
          const rDef = getRarityDef(it.rarity);
          card.classList.add(`inv-rarity-${rDef.id}`);
        } else {
          card.classList.add('is-empty');
        }
        if (isSelected) card.classList.add('is-selected');

        const canMoveUp = orderPos > 0;
        const canMoveDown = orderPos < weaponSlots.length - 1;

        if (it && it.kind === 'gun') {
          const rDef = getRarityDef(it.rarity);
          const isDry = (it.ammo <= 0 && (it.reserveAmmo || 0) <= 0);
          card.innerHTML = `
            <div class="inv-weapon-main">
              <div class="inv-weapon-top">
                <div class="inv-slot-tags">
                  <span class="inv-order-pill">${orderLabel} <span class="inv-key-mini">[${keyNum}]</span></span>
                  ${isEquipped ? '<span class="inv-equipped-tag">EQUIPADA</span>' : ''}
                </div>
                <div class="inv-weapon-ammo ${isDry ? 'is-dry' : ''}">
                  <span>${it.ammo}</span><span class="inv-ammo-sep">/</span><span>${it.reserveAmmo || 0}</span>
                </div>
              </div>
              <div class="inv-weapon-art-row">
                <div class="inv-weapon-art">${buildInventoryWeaponArtHTML(it.type)}</div>
                <div class="inv-weapon-meta">
                  <div class="inv-weapon-name">${it.name}</div>
                  <div class="inv-weapon-sub">
                    <span class="inv-detail-badge rarity-${rDef.id}">${rDef.name}</span>
                  </div>
                </div>
              </div>
            </div>
            <div class="inv-order-controls">
              <button type="button" class="inv-move-btn inv-move-up" title="Subir a ${orderPos}ª posición" ${canMoveUp ? '' : 'disabled'}>▲</button>
              <span class="inv-drag-grip" title="Arrastra para reordenar">⋮⋮</span>
              <button type="button" class="inv-move-btn inv-move-down" title="Bajar a ${orderPos + 2}ª posición" ${canMoveDown ? '' : 'disabled'}>▼</button>
            </div>
          `;
        } else {
          card.innerHTML = `
            <div class="inv-weapon-main">
              <div class="inv-weapon-top">
                <div class="inv-slot-tags">
                  <span class="inv-order-pill">${orderLabel} <span class="inv-key-mini">[${keyNum}]</span></span>
                </div>
              </div>
              <div class="inv-empty-label">RANURA VACÍA · ARRASTRA UN ARMA AQUÍ</div>
            </div>
            <div class="inv-order-controls">
              <button type="button" class="inv-move-btn inv-move-up" title="Subir posición" ${canMoveUp ? '' : 'disabled'}>▲</button>
              <span class="inv-drag-grip">⋮⋮</span>
              <button type="button" class="inv-move-btn inv-move-down" title="Bajar posición" ${canMoveDown ? '' : 'disabled'}>▼</button>
            </div>
          `;
        }

        // Selección al hacer clic y equipar con doble clic
        card.addEventListener('click', (e) => {
          if (e.target.closest('.inv-move-btn')) return;
          invSelectedTarget = { kind: 'slot', slotIdx };
          renderInventoryModal();
        });
        card.addEventListener('dblclick', (e) => {
          if (e.target.closest('.inv-move-btn')) return;
          if (player && player.slots[slotIdx] && player.slots[slotIdx].kind === 'gun') {
            player.selectSlot(slotIdx, true);
            invSelectedTarget = { kind: 'slot', slotIdx };
            renderInventoryModal();
          }
        });

        // Botones ▲ / ▼ para acomodar 1ª, 2ª, 3ª (PC y móvil)
        const btnUp = card.querySelector('.inv-move-up');
        const btnDown = card.querySelector('.inv-move-down');
        if (btnUp) {
          btnUp.addEventListener('click', (e) => {
            e.stopPropagation();
            reorderInventoryWeaponSlot(slotIdx, -1);
          });
        }
        if (btnDown) {
          btnDown.addEventListener('click', (e) => {
            e.stopPropagation();
            reorderInventoryWeaponSlot(slotIdx, 1);
          });
        }

        // Drag & Drop entre ranuras de armas
        card.addEventListener('dragstart', (e) => {
          invDragSourceSlot = slotIdx;
          card.classList.add('is-dragging');
          if (e.dataTransfer) {
            e.dataTransfer.effectAllowed = 'move';
            e.dataTransfer.setData('text/plain', String(slotIdx));
          }
        });
        card.addEventListener('dragover', (e) => {
          if (invDragSourceSlot === null || invDragSourceSlot === slotIdx) return;
          e.preventDefault();
          if (e.dataTransfer) e.dataTransfer.dropEffect = 'move';
          card.classList.add('is-drag-over');
        });
        card.addEventListener('dragleave', () => {
          card.classList.remove('is-drag-over');
        });
        card.addEventListener('drop', (e) => {
          e.preventDefault();
          card.classList.remove('is-drag-over');
          const src = invDragSourceSlot;
          invDragSourceSlot = null;
          if (src !== null && src !== slotIdx && player) {
            if (player.swapSlots(src, slotIdx, true)) {
              invSelectedTarget = { kind: 'slot', slotIdx };
              renderInventoryModal();
            }
          }
        });
        card.addEventListener('dragend', () => {
          invDragSourceSlot = null;
          card.classList.remove('is-dragging');
          weaponsListEl.querySelectorAll('.is-drag-over').forEach((el) => el.classList.remove('is-drag-over'));
        });

        weaponsListEl.appendChild(card);
      });
    }

    // 2. Renderizar Cuchillo (lado derecho arriba)
    if (knifeSlotEl) {
      const isKnifeEquipped = (player.activeSlot === knifeSlotIdx);
      const isKnifeSelected = !!(invSelectedTarget && invSelectedTarget.kind === 'slot' && invSelectedTarget.slotIdx === knifeSlotIdx);
      const knifeKeyNum = knifeSlotIdx + 1;
      knifeSlotEl.innerHTML = `
        <div class="inv-knife-card ${isKnifeSelected ? 'is-selected' : ''}" role="button" tabindex="0">
          <div class="inv-knife-art">${INVENTORY_KNIFE_SVG}</div>
          <div class="inv-knife-info">
            <div class="inv-knife-top">
              <div class="inv-slot-tags">
                <span class="inv-order-pill">MELEE <span class="inv-key-mini">[${knifeKeyNum}]</span></span>
                ${isKnifeEquipped ? '<span class="inv-equipped-tag">EQUIPADO</span>' : ''}
              </div>
              <span class="inv-knife-infinity" title="Usos infinitos">∞</span>
            </div>
            <div class="inv-knife-name">CUCHILLO TÁCTICO</div>
            <div class="inv-knife-sub">Corte rápido cuerpo a cuerpo · Daño 75</div>
          </div>
        </div>
      `;
      const knifeCard = knifeSlotEl.querySelector('.inv-knife-card');
      if (knifeCard) {
        knifeCard.addEventListener('click', () => {
          invSelectedTarget = { kind: 'slot', slotIdx: knifeSlotIdx };
          renderInventoryModal();
        });
        knifeCard.addEventListener('dblclick', () => {
          player.selectSlot(knifeSlotIdx, true);
          invSelectedTarget = { kind: 'slot', slotIdx: knifeSlotIdx };
          renderInventoryModal();
        });
      }
    }

    // 2B. Renderizar Botiquines (lado derecho arriba junto al cuchillo)
    if (medkitSlotEl) {
      const medSlotIdx = player.slots.findIndex((s) => s && s.type === 'medkit');
      const isMedEquipped = (medSlotIdx >= 0 && player.activeSlot === medSlotIdx);
      const isMedSelected = !!(invSelectedTarget && invSelectedTarget.kind === 'medkit');
      const medCount = Math.max(0, player.medkits || 0);
      const medCap = player.maxMedkits || MAX_MEDKITS;
      medkitSlotEl.innerHTML = `
        <div class="inv-medkit-card ${isMedSelected ? 'is-selected' : ''} ${medCount <= 0 ? 'is-empty' : ''}" role="button" tabindex="0">
          <div class="inv-medkit-art">${WEAPON_SILHOUETTE_SVGS.medkit}</div>
          <div class="inv-knife-info">
            <div class="inv-knife-top">
              <div class="inv-slot-tags">
                <span class="inv-order-pill">CURA <span class="inv-key-mini">[${medSlotIdx >= 0 ? medSlotIdx + 1 : 5}]</span></span>
                ${isMedEquipped ? '<span class="inv-equipped-tag">ACTIVO</span>' : ''}
              </div>
              <span class="inv-medkit-count">${medCount}/${medCap}</span>
            </div>
            <div class="inv-knife-name">BOTIQUÍN</div>
            <div class="inv-knife-sub">+40 Vida · Disparar para usar</div>
          </div>
        </div>
      `;
      const medCard = medkitSlotEl.querySelector('.inv-medkit-card');
      if (medCard) {
        medCard.addEventListener('click', () => {
          invSelectedTarget = { kind: 'medkit' };
          renderInventoryModal();
        });
        medCard.addEventListener('dblclick', () => {
          if (player.selectMedkitSlot()) {
            invSelectedTarget = { kind: 'medkit' };
            renderInventoryModal();
          }
        });
      }
    }

    // 3. Renderizar cuadrícula de Munición (lado derecho abajo)
    let grandTotalReserve = 0;
    if (ammoGridEl) {
      ammoGridEl.innerHTML = '';
      for (const def of INVENTORY_AMMO_DEFS) {
        const info = ammoTotals[def.type] || { reserve: 0, loaded: 0, count: 0, firstSlotIdx: -1 };
        grandTotalReserve += info.reserve;
        const hasWeapon = info.count > 0;
        const isAmmoSelected = !!(invSelectedTarget && invSelectedTarget.kind === 'ammo' && invSelectedTarget.ammoType === def.type);

        const card = document.createElement('div');
        card.className = 'inv-ammo-card';
        if (hasWeapon) card.classList.add('is-carried');
        if (info.reserve <= 0 && info.loaded <= 0) card.classList.add('is-empty-ammo');
        if (isAmmoSelected) card.classList.add('is-selected');

        card.innerHTML = `
          <div class="inv-ammo-ico">${def.svg}</div>
          <div class="inv-ammo-text">
            <span class="inv-ammo-name">${def.label}</span>
            <span class="inv-ammo-mag-hint">${hasWeapon ? `+${info.loaded} en cargador` : 'Sin arma'}</span>
          </div>
          <span class="inv-ammo-count">${info.reserve}</span>
        `;
        card.addEventListener('click', () => {
          invSelectedTarget = { kind: 'ammo', ammoType: def.type };
          renderInventoryModal();
        });
        ammoGridEl.appendChild(card);
      }
    }
    if (ammoTotalBadge) {
      ammoTotalBadge.textContent = `TOTAL RESERVA: ${grandTotalReserve}`;
    }

    // 4. Renderizar pie de detalles + botones Descartar / Equipar
    if (invSelectedTarget && invSelectedTarget.kind === 'medkit') {
      const medSlotIdx = player.slots.findIndex((s) => s && s.type === 'medkit');
      const isMedEquipped = (medSlotIdx >= 0 && player.activeSlot === medSlotIdx);
      const medCount = Math.max(0, player.medkits || 0);
      const medCap = player.maxMedkits || MAX_MEDKITS;
      if (detailNameEl) detailNameEl.textContent = 'BOTIQUÍN TÁCTICO';
      if (detailBadgeEl) {
        detailBadgeEl.textContent = `${medCount} / ${medCap}`;
        detailBadgeEl.className = 'inv-detail-badge badge-medkit';
      }
      if (detailDescEl) detailDescEl.textContent = INVENTORY_WEAPON_DESCS.medkit;
      if (detailStatsEl) {
        detailStatsEl.innerHTML = `
          <span>CURACIÓN: +40 VIDA</span>
          <span>CANTIDAD: ${medCount}/${medCap}</span>
          <span>CASILLA: [${medSlotIdx >= 0 ? medSlotIdx + 1 : 5}]</span>
        `;
      }
      if (btnDiscard) btnDiscard.disabled = true;
      if (btnEquip) {
        btnEquip.disabled = medCount <= 0 || isMedEquipped;
        btnEquip.classList.toggle('is-equipped', isMedEquipped);
        if (btnEquipText) btnEquipText.textContent = isMedEquipped ? 'Equipado' : (medCount > 0 ? 'Equipar' : 'Sin botiquines');
      }
    } else if (invSelectedTarget && invSelectedTarget.kind === 'ammo') {
      const def = INVENTORY_AMMO_DEFS.find((d) => d.type === invSelectedTarget.ammoType) || INVENTORY_AMMO_DEFS[0];
      const info = ammoTotals[def.type] || { reserve: 0, loaded: 0, count: 0, firstSlotIdx: -1 };
      if (detailNameEl) detailNameEl.textContent = def.label.toUpperCase();
      if (detailBadgeEl) {
        detailBadgeEl.textContent = 'MUNICIÓN';
        detailBadgeEl.className = 'inv-detail-badge badge-ammo';
      }
      if (detailDescEl) detailDescEl.textContent = def.desc;
      if (detailStatsEl) {
        detailStatsEl.innerHTML = `
          <span>ARMA: ${def.weaponName}</span>
          <span>EN CARGADOR: ${info.loaded}</span>
          <span>EN RESERVA: ${info.reserve}</span>
        `;
      }
      if (btnDiscard) btnDiscard.disabled = true;
      if (btnEquip) {
        const hasCompatibleWeapon = info.firstSlotIdx >= 0;
        const alreadyEquipped = hasCompatibleWeapon && player.activeSlot === info.firstSlotIdx;
        btnEquip.disabled = !hasCompatibleWeapon || alreadyEquipped;
        btnEquip.classList.toggle('is-equipped', alreadyEquipped);
        if (btnEquipText) {
          btnEquipText.textContent = alreadyEquipped ? 'Equipada' : (hasCompatibleWeapon ? 'Equipar arma' : 'Sin arma');
        }
      }
    } else {
      const selIdx = (invSelectedTarget && invSelectedTarget.kind === 'slot') ? invSelectedTarget.slotIdx : player.activeSlot;
      const selItem = (selIdx >= 0 && selIdx < HOTBAR_SLOT_COUNT) ? player.slots[selIdx] : null;
      const isAlreadyEquipped = (selIdx === player.activeSlot);

      if (selItem && selItem.type === 'knife') {
        if (detailNameEl) detailNameEl.textContent = selItem.name || 'CUCHILLO TÁCTICO';
        if (detailBadgeEl) {
          detailBadgeEl.textContent = 'MELEE';
          detailBadgeEl.className = 'inv-detail-badge badge-melee';
        }
        if (detailDescEl) detailDescEl.textContent = INVENTORY_WEAPON_DESCS.knife;
        if (detailStatsEl) {
          detailStatsEl.innerHTML = `<span>DAÑO: ${selItem.damage || 75}</span><span>ALCANCE: ${(selItem.range || 3.25).toFixed(1)}m</span><span>CASILLA: [${selIdx + 1}]</span>`;
        }
        if (btnDiscard) btnDiscard.disabled = true;
        if (btnEquip) {
          btnEquip.disabled = isAlreadyEquipped;
          btnEquip.classList.toggle('is-equipped', isAlreadyEquipped);
          if (btnEquipText) btnEquipText.textContent = isAlreadyEquipped ? 'Equipado' : 'Equipar';
        }
      } else if (selItem && selItem.kind === 'gun') {
        const rDef = getRarityDef(selItem.rarity);
        const orderPos = weaponSlots.indexOf(selIdx);
        const orderTxt = orderPos >= 0 ? `${orderPos + 1}ª ARMA` : `CASILLA ${selIdx + 1}`;
        let dmgStatHtml = '';
        if (selItem.type === 'plasma') {
          const pCfg = PLASMA_EXPLOSION_TABLE[rDef.id] || PLASMA_EXPLOSION_TABLE.common;
          dmgStatHtml = `<span>DIRECTO: ${pCfg.direct} · EXPLOSIÓN: ${pCfg.splashMax} (${pCfg.radius}m)</span>`;
        } else {
          const dmgHead = getWeaponZoneDamage(selItem.type, rDef.id, 'head');
          const dmgBody = getWeaponZoneDamage(selItem.type, rDef.id, 'body');
          const dmgLegs = getWeaponZoneDamage(selItem.type, rDef.id, 'legs');
          dmgStatHtml = `<span>CABEZA: ${dmgHead} · CUERPO: ${dmgBody} · PIERNAS: ${dmgLegs}</span>`;
        }

        if (detailNameEl) detailNameEl.textContent = selItem.name;
        if (detailBadgeEl) {
          detailBadgeEl.textContent = rDef.name;
          detailBadgeEl.className = `inv-detail-badge rarity-${rDef.id}`;
        }
        if (detailDescEl) detailDescEl.textContent = INVENTORY_WEAPON_DESCS[selItem.type] || 'Arma táctica de combate.';
        if (detailStatsEl) {
          detailStatsEl.innerHTML = `
            <span>POSICIÓN: ${orderTxt} [${selIdx + 1}]</span>
            <span>CARGADOR: ${selItem.ammo}/${selItem.maxAmmo}</span>
            <span>MOCHILA: ${selItem.reserveAmmo || 0}</span>
            ${dmgStatHtml}
          `;
        }
        if (btnDiscard) btnDiscard.disabled = false;
        if (btnEquip) {
          btnEquip.disabled = isAlreadyEquipped;
          btnEquip.classList.toggle('is-equipped', isAlreadyEquipped);
          if (btnEquipText) btnEquipText.textContent = isAlreadyEquipped ? 'Equipada' : 'Equipar';
        }
      } else {
        const orderPos = weaponSlots.indexOf(selIdx);
        const orderTxt = orderPos >= 0 ? `${orderPos + 1}ª RANURA` : `CASILLA ${selIdx + 1}`;
        if (detailNameEl) detailNameEl.textContent = `${orderTxt} VACÍA`;
        if (detailBadgeEl) {
          detailBadgeEl.textContent = 'LIBRE';
          detailBadgeEl.className = 'inv-detail-badge rarity-common';
        }
        if (detailDescEl) detailDescEl.textContent = 'Arrastra cualquiera de tus armas hacia esta ranura o recoge un arma del suelo con [E].';
        if (detailStatsEl) detailStatsEl.innerHTML = `<span>TECLA RÁPIDA: [${selIdx + 1}]</span>`;
        if (btnDiscard) btnDiscard.disabled = true;
        if (btnEquip) {
          btnEquip.disabled = true;
          btnEquip.classList.remove('is-equipped');
          if (btnEquipText) btnEquipText.textContent = 'Equipar';
        }
      }
    }
  }

  function openInventoryModal() {
    if (!player || gameState !== 'playing' || isSafeZoneModalOpen) return;
    isInventoryModalOpen = true;
    isMouseFireHeld = false;
    isTouchFireHeld = false;
    isHoldingTouchChest = false;
    for (const k in keys) keys[k] = false;
    if (player.isAiming) player.stopAiming();
    hideWeaponOpticOverlay();
    resetJoystick();
    if (document.pointerLockElement && document.exitPointerLock) {
      try { document.exitPointerLock(); } catch (_) {}
    }
    if (pointerLockPrompt) pointerLockPrompt.classList.add('hidden');
    if (hudPickupPrompt) hudPickupPrompt.classList.add('hidden');
    if (hudChestPrompt) hudChestPrompt.classList.add('hidden');

    const weaponSlots = getInventoryWeaponSlotIndices(player);
    const knifeSlotIdx = getInventoryKnifeSlotIndex(player);
    if (weaponSlots.includes(player.activeSlot) || player.activeSlot === knifeSlotIdx) {
      invSelectedTarget = { kind: 'slot', slotIdx: player.activeSlot };
    } else {
      const firstGun = weaponSlots.find((idx) => player.slots[idx] && player.slots[idx].kind === 'gun');
      invSelectedTarget = { kind: 'slot', slotIdx: firstGun !== undefined ? firstGun : knifeSlotIdx };
    }

    renderInventoryModal();
    const modal = document.getElementById('inventory-modal');
    if (modal) modal.classList.remove('hidden');
    if (window.chronoAudio && typeof window.chronoAudio.playSlotSwitch === 'function') {
      window.chronoAudio.playSlotSwitch();
    }
  }

  function closeInventoryModal(lockPointer = true) {
    if (!isInventoryModalOpen) return;
    isInventoryModalOpen = false;
    invDragSourceSlot = null;
    const modal = document.getElementById('inventory-modal');
    if (modal) modal.classList.add('hidden');
    if (lockPointer && gameState === 'playing' && !isTouchActive) {
      requestPointerLock();
    }
  }

  function toggleInventoryModal() {
    if (isInventoryModalOpen) {
      closeInventoryModal(true);
    } else {
      openInventoryModal();
    }
  }

  (function bindInventoryControls() {
    const invModalEl = document.getElementById('inventory-modal');
    const btnClose = document.getElementById('btn-inv-close');
    const btnDiscard = document.getElementById('btn-inv-discard');
    const btnEquip = document.getElementById('btn-inv-equip');
    const btnHudInv = document.getElementById('hud-inventory-btn');
    const btnMobInv = document.getElementById('btn-mobile-inventory');

    if (btnHudInv) {
      btnHudInv.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        window.chronoAudio.init();
        toggleInventoryModal();
      });
    }
    if (btnMobInv) {
      const onMobInv = (e) => {
        e.preventDefault();
        e.stopPropagation();
        window.chronoAudio.init();
        toggleInventoryModal();
      };
      btnMobInv.addEventListener('touchstart', onMobInv, { passive: false });
      btnMobInv.addEventListener('click', onMobInv);
    }
    if (btnClose) {
      btnClose.addEventListener('click', (e) => {
        e.stopPropagation();
        window.chronoAudio.init();
        closeInventoryModal(true);
      });
    }
    if (invModalEl) {
      invModalEl.addEventListener('click', (e) => {
        if (e.target === invModalEl) {
          window.chronoAudio.init();
          closeInventoryModal(true);
        }
      });
    }
    if (btnDiscard) {
      btnDiscard.addEventListener('click', (e) => {
        e.stopPropagation();
        if (!player || !invSelectedTarget || invSelectedTarget.kind !== 'slot') return;
        const idx = invSelectedTarget.slotIdx;
        if (player.dropWeaponAtSlot(idx)) {
          renderInventoryModal();
        }
      });
    }
    if (btnEquip) {
      btnEquip.addEventListener('click', (e) => {
        e.stopPropagation();
        if (!player || !invSelectedTarget) return;
        if (invSelectedTarget.kind === 'medkit') {
          if (player.selectMedkitSlot()) {
            renderInventoryModal();
          }
        } else if (invSelectedTarget.kind === 'slot') {
          const idx = invSelectedTarget.slotIdx;
          const it = player.slots[idx];
          if (it && (it.kind === 'gun' || it.type === 'knife')) {
            player.selectSlot(idx, true);
            renderInventoryModal();
          }
        } else if (invSelectedTarget.kind === 'ammo') {
          const totals = getInventoryAmmoTotals(player);
          const info = totals[invSelectedTarget.ammoType];
          if (info && info.firstSlotIdx >= 0) {
            player.selectSlot(info.firstSlotIdx, true);
            invSelectedTarget = { kind: 'slot', slotIdx: info.firstSlotIdx };
            renderInventoryModal();
          }
        }
      });
    }
  })();

  // Listeners interactivos de la Terminal de Suministros en Zona Segura
  (function bindSafeZoneTerminalControls() {
    const szPromptBtn = document.getElementById('safe-zone-terminal-prompt');
    if (szPromptBtn) {
      szPromptBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        window.chronoAudio.init();
        openSafeZoneShop();
      });
    }
    const btnAmmo = document.getElementById('btn-sz-buy-ammo');
    if (btnAmmo) {
      btnAmmo.addEventListener('click', () => {
        const w = (player && typeof player.getFirearmForAmmoShop === 'function') ? player.getFirearmForAmmoShop() : (player && player.weapon);
        if (!player || !w) return;
        const price = getSafeZoneAmmoPrice();
        if (!spendCoins(price)) {
          setSafeZoneFeedback('Monedas insuficientes para munición.', true);
          return;
        }
        const wBase = WEAPONS_BASE[w.type] || {};
        const maxAmmo = w.maxAmmo || wBase.maxAmmo || 10;
        w.ammo = maxAmmo;
        if (typeof player.addAmmoToPool === 'function') {
          player.addAmmoToPool(w.type, maxAmmo * 2);
        } else {
          const maxCap = AMMO_POOL_CAPS[w.type] || Math.max((wBase.maxReserve || 60), maxAmmo * 5);
          w.reserveAmmo = Math.min(maxCap, (w.reserveAmmo || 0) + maxAmmo * 2);
        }
        window.chronoAudio.playBuy();
        setSafeZoneFeedback(`✔ Munición recargada para ${w.name.split('(')[0].trim()}!`);
        updateHUD(true);
        refreshSafeZoneShopUI();
      });
    }
    const btnMed = document.getElementById('btn-sz-buy-medkit');
    if (btnMed) {
      btnMed.addEventListener('click', () => {
        if (!player || player.medkits >= MAX_MEDKITS) return;
        if (!spendCoins(SAFE_ZONE_PRICES.medkit)) {
          setSafeZoneFeedback('Monedas insuficientes para botiquín.', true);
          return;
        }
        player.medkits = Math.min(MAX_MEDKITS, player.medkits + 1);
        if (typeof player.syncMedkitSlot === 'function') player.syncMedkitSlot(false);
        window.chronoAudio.playBuy();
        setSafeZoneFeedback(`✔ +1 Botiquín añadido a tu casilla (${player.medkits}/${MAX_MEDKITS}).`);
        updateHUD(true);
        refreshSafeZoneShopUI();
      });
    }
    const btnShield = document.getElementById('btn-sz-buy-shield');
    if (btnShield) {
      btnShield.addEventListener('click', () => {
        if (!player || player.shield >= player.maxShield) return;
        if (!spendCoins(SAFE_ZONE_PRICES.shield50)) {
          setSafeZoneFeedback('Monedas insuficientes para escudo.', true);
          return;
        }
        player.shield = Math.min(player.maxShield, Math.round(player.shield + 50));
        window.chronoAudio.playHeal();
        triggerScreenShieldFlash(0.45);
        setSafeZoneFeedback(`✔ Escudo recargado (${player.shield}/${player.maxShield}).`);
        updateHUD(true);
        refreshSafeZoneShopUI();
      });
    }
    const btnFull = document.getElementById('btn-sz-buy-full');
    if (btnFull) {
      btnFull.addEventListener('click', () => {
        if (!player || (player.shield >= player.maxShield && player.hp >= player.maxHp)) return;
        if (!spendCoins(SAFE_ZONE_PRICES.fullRestore)) {
          setSafeZoneFeedback('Monedas insuficientes para recarga integral.', true);
          return;
        }
        player.shield = player.maxShield;
        player.hp = player.maxHp;
        window.chronoAudio.playHeal();
        triggerScreenGreenFlash(0.5);
        setSafeZoneFeedback('✔ Escudo (100/100) y Vida (100/100) restaurados al máximo.');
        updateHUD(true);
        refreshSafeZoneShopUI();
      });
    }
    const btnClose = document.getElementById('btn-sz-close');
    if (btnClose) {
      btnClose.addEventListener('click', () => closeSafeZoneShop(true));
    }
    const btnNext = document.getElementById('btn-sz-next-room');
    if (btnNext) {
      btnNext.addEventListener('click', () => {
        closeSafeZoneShop(false);
        advanceThroughExitDoor();
      });
    }
  })();

  function loadSafeZone(nextRoomIdx) {
    isMouseFireHeld = false;
    isTouchFireHeld = false;
    const carriedState = player ? {
      hp: Math.min(player.maxHp || 100, (player.hp || 100) + 5),
      maxHp: 100,
      shield: player.shield !== undefined ? player.shield : 100,
      medkits: player.medkits,
      weapon: player.weapon ? { ...player.weapon } : null,
      slots: typeof player.serializeSlots === 'function' ? player.serializeSlots() : null,
      activeSlot: player.activeSlot !== undefined ? player.activeSlot : 1,
      ammoPool: typeof player.serializeAmmoPool === 'function' ? player.serializeAmmoPool() : null
    } : null;

    closeSafeZoneShop(false);
    isInSafeZone = true;
    safeZoneNextRoomIndex = Math.max(0, Math.min(CAMPAIGN_ROOMS.length - 1, nextRoomIdx));

    if (player) {
      player.destroy();
      player = null;
    }
    if (window.ChronoMapEngine && window.ChronoMapEngine.portalWaveSystem) {
      window.ChronoMapEngine.portalWaveSystem.clear(scene);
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
    for (const pe of plasmaExplosions) pe.destroy();

    bullets = []; thrownWeapons = []; groundWeapons = []; chests = [];
    enemies = []; dyingEnemies = []; crystalShards = []; ejectedShells = [];
    sparkParticles = []; smokeParticles = []; muzzleFlashes = []; debrisParticles = []; plasmaExplosions = [];
    isTransitioningRoom = false;

    buildSafeZoneEnvironment();

    const defaultHp = (currentDifficultyConfig && currentDifficultyConfig.hp) ? currentDifficultyConfig.hp : 100;
    const defaultShield = (currentDifficultyConfig && currentDifficultyConfig.shield !== undefined) ? currentDifficultyConfig.shield : 100;
    const defaultMedkits = (currentDifficultyConfig && currentDifficultyConfig.medkits !== undefined) ? currentDifficultyConfig.medkits : 2;
    let startWeapon = carriedState && carriedState.weapon ? carriedState.weapon : Object.assign({}, BASE_STAGE.startWeapon);

    player = new FPSPlayer(
      0, 2.4, 0,
      startWeapon,
      carriedState ? carriedState.hp : defaultHp,
      carriedState ? carriedState.medkits : defaultMedkits,
      carriedState ? carriedState.shield : defaultShield,
      carriedState ? carriedState.slots : null,
      carriedState ? carriedState.activeSlot : -1,
      carriedState ? carriedState.ammoPool : null
    );
    hadEnemiesInMatch = false;
    aimedChestTarget = null;
    aimedGroundWeapon = null;
    if (hudPickupPrompt) hudPickupPrompt.classList.add('hidden');
    updateBossHUD(true);
    updateCoinDisplays();
    modalDeath.classList.remove('active');
    modalVictory.classList.remove('active');
    if (typeof hidePauseMenu === 'function') hidePauseMenu(false);

    gameState = 'playing';
    timeScale = TIME_SCALE_ACTIVE;
    targetTimeScale = TIME_SCALE_ACTIVE;
    showScreen(screenGame);
    onWindowResize();
    updateHUD(true);

    const nextRoomCfg = CAMPAIGN_ROOMS[safeZoneNextRoomIndex] || CAMPAIGN_ROOMS[0];
    showRoomBanner(
      'ZONA SEGURA · REFUGIO CRONAL',
      `TERMINAL [E] PARA SUMINISTROS · SIGUIENTE: SALA ${nextRoomCfg.id}`,
      'safe',
      5000
    );
    if (pointerLockPrompt && !isPointerLocked && !isTouchActive) {
      pointerLockPrompt.classList.remove('hidden');
    }
  }

  function advanceThroughExitDoor() {
    if (isTransitioningRoom) return;
    isTransitioningRoom = true;
    closeSafeZoneShop(false);
    const promptEl = document.getElementById('door-status-prompt');
    if (promptEl) promptEl.classList.add('hidden');

    if (!isInSafeZone && currentRoomIndex >= CAMPAIGN_ROOMS.length - 1) {
      isTransitioningRoom = false;
      triggerCampaignVictory();
      return;
    }

    const veil = document.getElementById('room-transition-veil');
    if (veil) veil.classList.add('active');
    const goingToCombat = isInSafeZone;
    const targetRoom = goingToCombat ? safeZoneNextRoomIndex : (currentRoomIndex + 1);
    setTimeout(() => {
      if (goingToCombat) {
        loadRoom(targetRoom, true);
      } else {
        loadSafeZone(targetRoom);
      }
      isTransitioningRoom = false;
      if (veil) {
        setTimeout(() => veil.classList.remove('active'), 160);
      }
    }, 180);
  }

  // ========================================================
  // 13. ARENAS ARQUITECTÓNICAS DE 2 NIVELES (HÍBRIDO 2D+3D CHRONO VAULT)
  // ========================================================
  let currentVaultRoomMeta = null;

  function buildMapEnvironment(stageData) {
    teardownBattleRoyale();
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
    currentVaultRoomMeta = null;

    const { w, d } = stageData.roomSize;
    const hw = w / 2;
    const hd = d / 2;

    currentRoomBounds = {
      minX: -hw + PLAYER_RADIUS + 0.35,
      maxX: hw - PLAYER_RADIUS - 0.35,
      minZ: -hd + PLAYER_RADIUS + 0.35,
      maxZ: hd - PLAYER_RADIUS - 0.35
    };

    if (window.ChronoMapEngine && typeof window.ChronoMapEngine.buildVaultRoom === 'function') {
      currentVaultRoomMeta = window.ChronoMapEngine.buildVaultRoom({
        scene,
        stageData,
        envMeshes,
        mapColliders,
        walkableRamps,
        forceMobileMode,
        ambientLight,
        hemiLight,
        dirLight,
        currentRoomIndex,
        totalRooms: CAMPAIGN_ROOMS.length,
        buildRoomExitDoor
      });
      if (roomExitDoor && roomExitDoor.portalMat && currentVaultRoomMeta && currentVaultRoomMeta.exitPortalTex && !roomExitDoor.isFinalRoom) {
        roomExitDoor.portalMat.map = currentVaultRoomMeta.exitPortalTex;
        roomExitDoor.portalMat.needsUpdate = true;
      }
    } else {
      const UPPER_Y = 3.2;
      const layout = stageData.layout || 'room1';
      const palette = stageData.palette || 'crimson';
      const accentHex = stageData.accentHex || 0x961d1d;

    // Cielo diurno luminoso y luz solar diagonal con sombras arquitectónicas nítidas
    if (scene.background && scene.background.isColor) {
      scene.background.setHex(stageData.skyHex || 0xc5dcf2);
    } else {
      scene.background = new THREE.Color(stageData.skyHex || 0xc5dcf2);
    }
    if (scene.fog && scene.fog.isFogExp2) {
      scene.fog.color.setHex(stageData.fogHex || 0xd2e3f4);
      scene.fog.density = 0.0045;
    } else {
      scene.fog = new THREE.FogExp2(stageData.fogHex || 0xd2e3f4, 0.0045);
    }
    ambientLight.color.setHex(0xffffff);
    ambientLight.intensity = 0.42;
    if (typeof hemiLight !== 'undefined' && hemiLight) {
      hemiLight.color.setHex(0xffffff);
      hemiLight.groundColor.setHex(0x666666);
      hemiLight.intensity = 0.38;
    }
    dirLight.color.setHex(0xffffff);
    dirLight.intensity = 1.05;
    dirLight.position.set(16, 28, 14);
    if (dirLight.shadow && dirLight.shadow.camera) {
      dirLight.shadow.camera.left = -22;
      dirLight.shadow.camera.right = 22;
      dirLight.shadow.camera.top = 22;
      dirLight.shadow.camera.bottom = -22;
      dirLight.shadow.camera.updateProjectionMatrix();
    }

    const texSet = getArenaArchitecturalTextures(palette);
    const arenaMatCache = new Map();
    const makeMat = (baseTex, repX, repY) => {
      const rx = Math.max(1, repX);
      const ry = Math.max(1, repY);
      const key = `${baseTex.uuid}_${rx}_${ry}`;
      if (arenaMatCache.has(key)) return arenaMatCache.get(key);
      const t = baseTex.clone();
      t.repeat.set(rx, ry);
      t.needsUpdate = true;
      // MeshLambertMaterial en muros/bloques mate ahorra ~3x costo GPU de fragmento (sin muestrear PMREM IBL en 90% de la pantalla)
      const mat = new THREE.MeshLambertMaterial({ map: t });
      arenaMatCache.set(key, mat);
      return mat;
    };

    const redSolidMat = new THREE.MeshLambertMaterial({ color: accentHex });
    const graphiteMat = new THREE.MeshLambertMaterial({ color: 0x252d3a });
    const slateMidMat = new THREE.MeshLambertMaterial({ color: 0x475569 });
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

    // Fusión estática (batching) de todos los bloques de la sala por material/sombras: ~75 draw calls -> ~10 draw calls
    const arenaBatches = new Map();
    const unbatchedEnv = [];
    for (let i = 0; i < envMeshes.length; i++) {
      const m = envMeshes[i];
      if (!m || !m.isMesh || !m.geometry || !m.material || Array.isArray(m.material) || (m.userData && m.userData.isAnimatedEnv)) {
        unbatchedEnv.push(m);
        continue;
      }
      const g = m.geometry;
      const hasNorm = !!(g.attributes && g.attributes.normal);
      const hasUv = !!(g.attributes && g.attributes.uv);
      let bList = arenaBatches.get(m.material);
      if (!bList) {
        bList = [];
        arenaBatches.set(m.material, bList);
      }
      let b = bList.find(x => x.cast === m.castShadow && x.recv === m.receiveShadow && x.hasNorm === hasNorm && x.hasUv === hasUv);
      if (!b) {
        b = { mat: m.material, cast: m.castShadow, recv: m.receiveShadow, hasNorm, hasUv, meshes: [] };
        bList.push(b);
      }
      b.meshes.push(m);
    }
    const nextEnvMeshes = unbatchedEnv.slice();
    arenaBatches.forEach((bList) => {
      for (const b of bList) {
        if (b.meshes.length === 1) {
          nextEnvMeshes.push(b.meshes[0]);
          continue;
        }
        const geoms = [];
        for (const m of b.meshes) {
          m.updateMatrix();
          const gc = m.geometry.clone();
          gc.applyMatrix4(m.matrix);
          if (!gc.attributes.normal && b.hasNorm) gc.computeVertexNormals();
          geoms.push(gc);
        }
        const merged = mergeBufferGeometriesCustom(geoms);
        for (const gc of geoms) {
          if (gc !== merged && gc.dispose) gc.dispose();
        }
        if (merged) {
          for (const m of b.meshes) {
            scene.remove(m);
            if (m.geometry && m.geometry.dispose) m.geometry.dispose();
          }
          const batchMesh = new THREE.Mesh(merged, b.mat);
          batchMesh.castShadow = b.cast;
          batchMesh.receiveShadow = b.recv;
          scene.add(batchMesh);
          nextEnvMeshes.push(batchMesh);
        } else {
          for (const m of b.meshes) nextEnvMeshes.push(m);
        }
      }
    });
    envMeshes = nextEnvMeshes;

    // Hornear el shadowMap estático de toda la sala una sola vez (0 costo de sombras en cada frame de combate)
    if (renderer.shadowMap.enabled) {
      renderer.shadowMap.needsUpdate = true;
    }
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

  let currentDifficultyConfig = getProgressiveDifficultyConfig(0);
  let hadEnemiesInMatch = false;

  function updateProgressiveDifficulty(roomIndex = 0) {
    currentDifficultyConfig = getProgressiveDifficultyConfig(roomIndex);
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

  const hudAmmoChip = document.getElementById('hud-ammo-chip');
  const hudAmmoText = document.getElementById('hud-ammo-text');
  const hudWeaponName = document.getElementById('hud-weapon-name');
  const hudWeaponRarity = document.getElementById('hud-weapon-rarity');
  const hudAmmoPips = document.getElementById('hud-ammo-pips');
  const hudNoAmmoAlert = document.getElementById('hud-no-ammo-alert');
  let _noAmmoPulseTimeout = null;
  function triggerNoAmmoPulse() {
    if (!hudNoAmmoAlert) return;
    hudNoAmmoAlert.classList.remove('hidden');
    hudNoAmmoAlert.classList.remove('dry-pulse');
    void hudNoAmmoAlert.offsetWidth;
    hudNoAmmoAlert.classList.add('dry-pulse');
    if (_noAmmoPulseTimeout) clearTimeout(_noAmmoPulseTimeout);
    _noAmmoPulseTimeout = setTimeout(() => {
      if (hudNoAmmoAlert) hudNoAmmoAlert.classList.remove('dry-pulse');
    }, 340);
  }
  const hudMatchTimer = document.getElementById('hud-match-timer');
  const hudLivesChip = document.getElementById('hud-lives-chip');
  const hudLivesNum = document.getElementById('hud-lives-num');
  const hudHpBarFill = document.getElementById('hud-hp-bar-fill');
  const hudHpBarTrail = document.getElementById('hud-hp-bar-trail');
  const hudMedkitCount = document.getElementById('hud-medkit-count');
  const hudChestPrompt = document.getElementById('chest-interact-prompt');
  const hudChestProgressFill = document.getElementById('chest-progress-fill');
  const hudPickupPrompt = document.getElementById('weapon-pickup-prompt');
  const hudPickupRarity = document.getElementById('weapon-pickup-rarity');
  const hudPickupText = document.getElementById('weapon-pickup-text');
  let lastHudMatchSec = -1;
  function showScreen(screenElement) {
    [screenLogin, screenInstructions, screenMainMenu, screenShop, screenGame].forEach(s => {
      if (s) s.classList.remove('active');
    });
    if (screenElement) screenElement.classList.add('active');

    updateCoinDisplays();

    const brHudEl = document.getElementById('br-hud');
    if (brHudEl) brHudEl.style.display = (screenElement === screenGame && brActive) ? 'flex' : 'none';
    if (screenElement === screenGame) {
      window.chronoAudio.startDrone();
    } else {
      window.chronoAudio.stopDrone();
      hideWeaponOpticOverlay();
      closeSafeZoneShop(false);
      closeInventoryModal(false);
      if (hudNoAmmoAlert) hudNoAmmoAlert.classList.add('hidden');
      if (hudPickupPrompt) hudPickupPrompt.classList.add('hidden');
      if (document.exitPointerLock) {
        document.exitPointerLock();
      }
    }
  }

  function loadBaseStage() {
    currentSector = 1;
    let startRoomIdx = 0;
    if (location.hostname === 'localhost' || location.hostname === '127.0.0.1') {
      const qs = new URLSearchParams(location.search);
      if (qs.get('devSafeZone') === '1') {
        loadSafeZone(1);
        if (player) {
          player.hp = 72;
          player.shield = 45;
          if (player.weapon) player.weapon.ammo = Math.max(1, player.weapon.ammo - 2);
          updateHUD(true);
        }
        return;
      }
      const devR = parseInt(qs.get('devRoom'), 10);
      if (devR >= 1 && devR <= CAMPAIGN_ROOMS.length) startRoomIdx = devR - 1;
    }
    loadRoom(startRoomIdx, false);
  }

  function loadRoom(roomIndex = 0, carryPlayer = false, isNewSector = false) {
    if (!weaponModelsReady && weaponModelsPreloadPromise) {
      weaponModelsPreloadPromise.then(() => loadRoom(roomIndex, carryPlayer, isNewSector));
      return;
    }
    const _t0 = performance.now();
    const cameFromSafeZone = isInSafeZone;
    isInSafeZone = false;
    closeSafeZoneShop(false);
    closeInventoryModal(false);
    disposeSafeZoneTerminal();
    const clampedIdx = Math.max(0, Math.min(CAMPAIGN_ROOMS.length - 1, roomIndex));
    currentRoomIndex = clampedIdx;
    updateProgressiveDifficulty(clampedIdx);
    const roomCfg = CAMPAIGN_ROOMS[clampedIdx];
    currentMapTheme = roomCfg.palette || 'crimson';
    currentMapDifficultyMod = roomCfg.difficultyMod || 1.0;

    // Preservar equipamiento (5 casillas), botiquines, escudo y vida entre salas (o 100% Escudo + Vida + 1 botiquín en nuevo Sector)
    isMouseFireHeld = false;
    isTouchFireHeld = false;
    const carriedState = (carryPlayer && player) ? {
      hp: isNewSector ? 100 : (cameFromSafeZone ? (player.hp || 100) : Math.min(100, (player.hp || 100) + 10)),
      maxHp: 100,
      shield: isNewSector ? 100 : (player.shield !== undefined ? player.shield : 100),
      medkits: isNewSector ? Math.min(MAX_MEDKITS, player.medkits + 1) : Math.min(MAX_MEDKITS, player.medkits),
      weapon: player.weapon ? { ...player.weapon } : null,
      slots: typeof player.serializeSlots === 'function' ? player.serializeSlots() : null,
      activeSlot: player.activeSlot !== undefined ? player.activeSlot : 1,
      ammoPool: typeof player.serializeAmmoPool === 'function' ? player.serializeAmmoPool() : null
    } : null;

    const wrapper = document.getElementById('canvas-wrapper');
    if (wrapper) {
      wrapper.className = '';
    }

    if (player) {
      player.destroy();
      player = null;
    }
    if (window.ChronoMapEngine && window.ChronoMapEngine.portalWaveSystem) {
      window.ChronoMapEngine.portalWaveSystem.clear(scene);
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
    for (const pe of plasmaExplosions) pe.destroy();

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
    plasmaExplosions = [];
    isTransitioningRoom = false;

    if (window.chronoWeapon2D && typeof window.chronoWeapon2D.reset === 'function') {
      window.chronoWeapon2D.reset();
    }
    if (window.CHRONO_2D_WEAPONS && window.CHRONO_2D_WEAPONS.enabled) {
      Object.keys(WORLD_2D_WEAPONS).forEach(getWorld2DWeaponTexture);
    }

    const _tEnv0 = performance.now();
    buildMapEnvironment(roomCfg);
    const _tEnv1 = performance.now();

    const defaultHp = (currentDifficultyConfig && currentDifficultyConfig.hp) ? currentDifficultyConfig.hp : 100;
    const defaultShield = (currentDifficultyConfig && currentDifficultyConfig.shield !== undefined) ? currentDifficultyConfig.shield : 100;
    const defaultMedkits = (currentDifficultyConfig && currentDifficultyConfig.medkits !== undefined) ? currentDifficultyConfig.medkits : 2;
    const playerHp = carriedState ? carriedState.hp : defaultHp;
    const playerShield = carriedState ? carriedState.shield : defaultShield;
    const playerMedkits = carriedState ? carriedState.medkits : defaultMedkits;

    let chosenStartWeapon = carriedState && carriedState.weapon
      ? carriedState.weapon
      : createWeaponInstance('pistol', 'common');

    if (!carriedState && (location.hostname === 'localhost' || location.hostname === '127.0.0.1')) {
      const qs = new URLSearchParams(location.search);
      const devW = qs.get('devWeapon');
      const devRarity = qs.get('devRarity') || 'common';
      if (devW && WEAPONS_BASE[devW]) {
        chosenStartWeapon = createWeaponInstance(devW, devRarity);
      }
      if (qs.get('devEmpty') === '1' && chosenStartWeapon) {
        chosenStartWeapon.ammo = 0;
        chosenStartWeapon.reserveAmmo = 0;
      }
    }

    const _tPl0 = performance.now();
    player = new FPSPlayer(
      roomCfg.playerSpawn.x,
      roomCfg.playerSpawn.z,
      roomCfg.playerSpawn.rotY,
      chosenStartWeapon,
      carriedState ? carriedState.maxHp : defaultHp,
      playerMedkits,
      playerShield,
      carriedState ? carriedState.slots : null,
      carriedState ? carriedState.activeSlot : -1,
      carriedState ? carriedState.ammoPool : null
    );
    player.hp = playerHp;
    const _tPl1 = performance.now();

    // Generar oleadas de enemigos desde portales luminosos (piso + pasarelas altas)
    const spawnOneEnemyFromPortal = (c, sx, sy, sz, portalSpec) => {
      const soldier = new Enemy3D(sx, sz, c.weapon || 'pistol', 0, sy, c.model || 'soldadoNegro', !!c.isBoss, c.bossName || '');
      ejectFromRampUnderWedge(soldier.position, soldier.radius, soldier.position.y);
      resolveCircleAABBCollision(soldier.position, soldier.radius, 'x', soldier.position.y);
      resolveCircleAABBCollision(soldier.position, soldier.radius, 'z', soldier.position.y);
      if (soldier.mesh) soldier.mesh.position.copy(soldier.position);
      soldier.isTrainingDummy = false;
      enemies.push(soldier);
      // Destello cian de aparición del portal
      const burst = new THREE.Vector3(sx, sy + 1.25, sz);
      const bDir = new THREE.Vector3(portalSpec ? portalSpec.dirX : 0, 0.25, portalSpec ? portalSpec.dirZ : 1);
      for (let s = 0; s < 7; s++) {
        sparkParticles.push(new SparkParticle3D(burst, bDir, 0x38e8ff));
      }
      if (c.isBoss) updateBossHUD(true);
      updateHUD(true);
    };

    function spawnRoomSquad() {
      if (window.ChronoMapEngine && window.ChronoMapEngine.portalWaveSystem && currentVaultRoomMeta) {
        window.ChronoMapEngine.portalWaveSystem.setupForRoom(scene, currentVaultRoomMeta, roomCfg, {
          spawnEnemyFromPortal: spawnOneEnemyFromPortal,
          createLegendaryChest: (cx, cz, cy) => {
            const leg = new CyberChest3D(cx, cz, null, cy, true);
            chests.push(leg);
            return leg;
          },
          showRoomBanner,
          createMedkitMesh: () => {
            const mGroup = new THREE.Group();
            if (instantiateCachedGLBWeapon('medkit', mGroup, 'skin_default', true)) {
              // Escalar de tamaño de mano (~0.24m) a pickup visible en el suelo (~0.56m)
              mGroup.scale.setScalar(2.35);
              return mGroup;
            }
            return null;
          },
          createAmmoBoxMesh: (weaponType) => createAmmoBoxMesh3D(weaponType),
          onPickupMedkit: () => {
            window.chronoAudio.playHeal();
            triggerScreenGreenFlash();
            updateHUD(true);
          },
          onPickupAmmo: () => {
            window.chronoAudio.playPickup();
            updateHUD(true);
          }
        });
      } else {
        (roomCfg.enemies || []).forEach(c => {
          spawnOneEnemyFromPortal(c, c.x, c.y || 0, c.z, null);
        });
      }
    }
    spawnRoomSquad();
    const _tEn1 = performance.now();
    loadBaseStage._spawnPracticeTargets = spawnRoomSquad;
    updateBossHUD();

    // En la Bóveda Cronal el Cofre Legendario emerge en la plataforma central al limpiar la ola
    if (!(window.ChronoMapEngine && currentVaultRoomMeta)) {
      (roomCfg.chests || []).forEach(ch => {
        chests.push(new CyberChest3D(ch.x, ch.z, null, ch.y || 0));
      });
    }
    const _tCh1 = performance.now();

    // En Sala 1, si equipó otra arma en tienda, dejar la Pistola Táctica al lado
    if (clampedIdx === 0 && chosenStartWeapon && chosenStartWeapon.type !== 'pistol') {
      groundWeapons.push(new GroundWeapon3D(-2.2, 8.8, 'pistol', 'PISTOLA TÁCTICA 9MM', 15, 15, 0, undefined, 0));
    }

    hadEnemiesInMatch = (roomCfg.enemies && roomCfg.enemies.length > 0);
    if (!carryPlayer && clampedIdx === 0) {
      matchElapsedSec = 0;
      matchCoinsEarned = 0;
    }
    aimedChestTarget = null;
    aimedGroundWeapon = null;
    if (hudPickupPrompt) hudPickupPrompt.classList.add('hidden');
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
    const _tEnd = performance.now();
    window.__chronoLoadProfile = {
      warmedUp: gpuShadersWarmedUp,
      buildEnvMs: Math.round(_tEnv1 - _tEnv0),
      playerMs: Math.round(_tPl1 - _tPl0),
      enemiesMs: Math.round(_tEn1 - _tPl1),
      chestsMs: Math.round(_tCh1 - _tEn1),
      showScreenMs: Math.round(_tEnd - _tCh1),
      totalLoadRoomMs: Math.round(_tEnd - _t0),
      firstRenderMs: -1
    };
    startDeferredWeaponPreload();

    const sectorTag = currentSector > 1 ? `SECTOR ${currentSector} · ` : '';
    const totalRoomEnemies = (roomCfg.enemies && roomCfg.enemies.length) ? roomCfg.enemies.length : enemies.length;
    showRoomBanner(
      `${sectorTag}SALA ${roomCfg.id} / ${CAMPAIGN_ROOMS.length} · ${roomCfg.name}`,
      roomCfg.isBossRoom
        ? `☠ PORTALES ACTIVOS · DERROTA AL COMANDANTE CRONAL (${totalRoomEnemies} OBJETIVOS)`
        : `⚡ PORTALES ACTIVOS · ELIMINA LA OLEADA (${totalRoomEnemies} ENEMIGOS) PARA DESBLOQUEAR EL COFRE LEGENDARIO`,
      roomCfg.isBossRoom ? 'victory' : 'info',
      roomCfg.isBossRoom ? 4000 : 3200
    );

    if (pointerLockPrompt && !isPointerLocked && !isTouchActive) {
      pointerLockPrompt.classList.remove('hidden');
    }
  }

  // ========================================================
  // 14-B. MODO BATTLE ROYALE · ISLA CRONAL (map-battle-royale.js)
  //       Jugador + bots en mundo abierto, loot en el suelo,
  //       cofres, tormenta que se cierra y victoria al quedar solo.
  // ========================================================
  const BR_STORM_STAGES = [
    { wait: 52, shrink: 45, radius: 175, dps: 2 },
    { wait: 44, shrink: 40, radius: 118, dps: 4 },
    { wait: 38, shrink: 35, radius: 68,  dps: 6 },
    { wait: 32, shrink: 30, radius: 30,  dps: 9 },
    { wait: 25, shrink: 25, radius: 4,   dps: 14 }
  ];
  // Ajustes de la pelea y saqueo inteligente de bots en la Gran Isla (420 m)
  const BR_BOT_TRUCE_SEC = 24;       // segundos iniciales para abrir cofres y recoger armas antes de pelear entre sí
  const BR_BOT_VS_BOT_RANGE = 36;    // a cuántos metros un bot decide atacar a otro bot
  const BR_BOT_VS_BOT_DMG = 0.36;    // daño de bot a bot (mantiene partidas vivas y dinámicas con 38 bots)
  const BR_SILENT_AUDIO = new Proxy({}, { get: () => () => {} }); // para disparos muy lejanos
  const BR_BOT_WEAPONS = ['pistol', 'pistol', 'pistol', 'smg', 'smg', 'shotgun', 'rifle'];
  const BR_LOOT_WEAPONS = ['pistol', 'smg', 'smg', 'rifle', 'rifle', 'shotgun', 'shotgun', 'sniper', 'plasma'];

  const BR_WEAPON_BASE_SCORE = { pistol: 15, shotgun: 34, smg: 36, rifle: 46, sniper: 50, plasma: 56 };
  const BR_RARITY_SCORE_MULT = { common: 1.0, rare: 1.28, epic: 1.58, legendary: 1.95 };

  function brWeaponScore(type, rarity = 'common') {
    return (BR_WEAPON_BASE_SCORE[type] || 15) * (BR_RARITY_SCORE_MULT[rarity] || 1.0);
  }

  function brInitBotLoadout(bot, startType, startRarity = 'common') {
    bot.brLoadout = [{ type: startType, rarity: startRarity }, null];
    bot.brMedkits = 1 + (Math.random() < 0.55 ? 1 : 0);
    bot.brTargetChest = null;
    bot.brTargetLoot = null;
    bot.brChestOpenTimer = 0;
    bot.brNextLootScan = Math.random() * 1.4;
    bot.brLastSwitchTime = -10;
    bot.brHealCooldown = 0;
    bot.brStormDmgTimer = 0;
    bot.weaponRarity = startRarity;
  }

  function brBotTryEquipBetterSlot(bot, targetDist) {
    if (!bot.brLoadout || !bot.brLoadout[0] || !bot.brLoadout[1]) return;
    const now = brState ? brState.clock : 0;
    if (now - (bot.brLastSwitchTime || -10) < 2.6) return;
    const scoreForDist = (slot) => {
      let sc = brWeaponScore(slot.type, slot.rarity);
      if (targetDist < 13) {
        if (slot.type === 'shotgun') sc += 26;
        else if (slot.type === 'smg') sc += 16;
        else if (slot.type === 'sniper') sc -= 20;
      } else if (targetDist > 26) {
        if (slot.type === 'sniper') sc += 24;
        else if (slot.type === 'rifle' || slot.type === 'plasma') sc += 12;
        else if (slot.type === 'shotgun') sc -= 28;
      }
      return sc;
    };
    const s0 = scoreForDist(bot.brLoadout[0]);
    const s1 = scoreForDist(bot.brLoadout[1]);
    const desired = (s1 > s0 + 5) ? bot.brLoadout[1] : bot.brLoadout[0];
    if (desired && (desired.type !== bot.weaponType || desired.rarity !== bot.weaponRarity)) {
      bot.equipWeapon(desired.type, desired.rarity);
      bot.brLastSwitchTime = now;
    }
  }

  function brBotPickupGroundWeapon(bot, gw) {
    const idx = groundWeapons.indexOf(gw);
    if (idx === -1) return false;
    if (!bot.brLoadout) brInitBotLoadout(bot, bot.weaponType, bot.weaponRarity);

    const newItem = { type: gw.type, rarity: gw.rarity || 'common' };
    const newScore = brWeaponScore(newItem.type, newItem.rarity);
    let droppedOld = null;

    if (!bot.brLoadout[1] && bot.brLoadout[0].type !== newItem.type) {
      bot.brLoadout[1] = newItem;
    } else {
      const s0 = brWeaponScore(bot.brLoadout[0].type, bot.brLoadout[0].rarity);
      const s1 = bot.brLoadout[1] ? brWeaponScore(bot.brLoadout[1].type, bot.brLoadout[1].rarity) : -1;
      const replaceIdx = (s1 >= 0 && s1 < s0) ? 1 : 0;
      const curSlot = bot.brLoadout[replaceIdx];
      if (newScore <= brWeaponScore(curSlot.type, curSlot.rarity) + 6) return false;
      droppedOld = curSlot;
      bot.brLoadout[replaceIdx] = newItem;
    }

    // Quitar el arma recogida del suelo
    gw.destroy();
    groundWeapons.splice(idx, 1);

    // Soltar su arma vieja al suelo (límite sano de 95 armas en el mapa)
    if (droppedOld && groundWeapons.length < 95) {
      const floorY = getSupportHeightAt(bot.position.x, bot.position.z, 0.35, bot.position.y);
      groundWeapons.push(new GroundWeapon3D(
        bot.position.x + (Math.random() - 0.5) * 0.9,
        bot.position.z + (Math.random() - 0.5) * 0.9,
        droppedOld.type, undefined, undefined, undefined, 0.5, undefined, floorY, droppedOld.rarity
      ));
    }

    // Equipar inmediatamente si es mejor que el arma actual en mano
    if (newScore > brWeaponScore(bot.weaponType, bot.weaponRarity)) {
      bot.equipWeapon(newItem.type, newItem.rarity);
      bot.brLastSwitchTime = brState ? brState.clock : 0;
    }
    if (brState) brState.botPickups = (brState.botPickups || 0) + 1;
    return true;
  }

  function updateBattleRoyaleBotBrain(bot, dt, scaledDt, distToRealPlayer) {
    if (!brState || bot.isDying) return;
    const now = brState.clock;
    const st = brState.storm;
    if (!bot.brLoadout) brInitBotLoadout(bot, bot.weaponType, bot.weaponRarity);
    const dStorm = Math.hypot(bot.position.x - st.cx, bot.position.z - st.cz);

    // 2) Auto-curación con botiquín si tiene poca vida
    if (bot.hp > 0 && bot.hp < bot.maxHp * 0.48 && bot.brMedkits > 0 && now > (bot.brHealCooldown || 0) && bot.hitStaggerTimer <= 0) {
      bot.brMedkits--;
      bot.brHealCooldown = now + 9.0;
      bot.hp = Math.min(bot.maxHp, bot.hp + 42);
      if (bot.hpFillMesh && bot.hpFillMat) {
        const pct = Math.max(0, Math.min(1, bot.hp / Math.max(1, bot.maxHp)));
        bot.hpFillMesh.scale.x = Math.max(0.001, pct);
        if (pct > 0.58) bot.hpFillMat.color.setHex(bot.modelType === 'soldadoGris' ? 0x38bdf8 : 0xff2a55);
      }
      if (distToRealPlayer < 55) {
        const healPos = bot.position.clone().add(new THREE.Vector3(0, 1.2, 0));
        for (let s = 0; s < 5; s++) sparkParticles.push(new SparkParticle3D(healPos, new THREE.Vector3(0, 1, 0), 0x4ade80));
      }
    }

    // 3) Cambio táctico de arma según la distancia al enemigo
    if (bot.brLoadout[1]) {
      const targetPos = bot.brTargetBot ? bot.brTargetBot.position : (player ? player.position : null);
      if (targetPos) {
        const tDist = Math.hypot(targetPos.x - bot.position.x, targetPos.z - bot.position.z);
        brBotTryEquipBetterSlot(bot, tDist);
      }
    }

    // 4) Interacción al llegar junto a un cofre objetivo -> ¡lo abre físicamente!
    if (bot.brTargetChest) {
      if (bot.brTargetChest.isOpened || !chests.includes(bot.brTargetChest)) {
        bot.brTargetChest = null;
        bot.brChestOpenTimer = 0;
      } else {
        const cd = Math.hypot(bot.brTargetChest.position.x - bot.position.x, bot.brTargetChest.position.z - bot.position.z);
        const dy = Math.abs(bot.brTargetChest.position.y - bot.position.y);
        if (cd < 2.6 && dy < 1.8) {
          bot.brChestOpenTimer = (bot.brChestOpenTimer || 0) + scaledDt;
          if (bot.brChestOpenTimer >= 0.65) {
            const spawnedGw = bot.brTargetChest.open(bot);
            if (brState) brState.botChestsOpened = (brState.botChestsOpened || 0) + 1;
            bot.brTargetChest = null;
            bot.brChestOpenTimer = 0;
            if (spawnedGw) bot.brTargetLoot = spawnedGw;
          }
        }
      }
    }

    // 5) Recoger arma del suelo al llegar junto a ella
    if (bot.brTargetLoot) {
      if (!groundWeapons.includes(bot.brTargetLoot)) {
        bot.brTargetLoot = null;
      } else {
        const ld = Math.hypot(bot.brTargetLoot.position.x - bot.position.x, bot.brTargetLoot.position.z - bot.position.z);
        const dy = Math.abs((bot.brTargetLoot.baseY || 0) - bot.position.y);
        if (ld < 2.35 && dy < 1.8) {
          brBotPickupGroundWeapon(bot, bot.brTargetLoot);
          bot.brTargetLoot = null;
        }
      }
    }

    // 6) Escaneo periódico de cofres cerrados y mejores armas cercanas (cada ~1.4 s)
    if (now >= (bot.brNextLootScan || 0)) {
      bot.brNextLootScan = now + 1.35 + Math.random() * 0.7;
      const inDanger = bot.brAlert && distToRealPlayer < 26;
      const bestSlotScore = Math.max(
        brWeaponScore(bot.brLoadout[0].type, bot.brLoadout[0].rarity),
        bot.brLoadout[1] ? brWeaponScore(bot.brLoadout[1].type, bot.brLoadout[1].rarity) : 0
      );
      const weakestSlotScore = bot.brLoadout[1]
        ? Math.min(brWeaponScore(bot.brLoadout[0].type, bot.brLoadout[0].rarity), brWeaponScore(bot.brLoadout[1].type, bot.brLoadout[1].rarity))
        : 0;

      if (!inDanger && dStorm < st.radius - 6) {
        // Prioridad A: arma mejor en el suelo cercana (<= 26 m)
        let bestGw = null, bestGwVal = 0;
        for (let i = 0; i < groundWeapons.length; i++) {
          const gw = groundWeapons[i];
          const d = Math.hypot(gw.position.x - bot.position.x, gw.position.z - bot.position.z);
          if (d > 26 || Math.abs((gw.baseY || 0) - bot.position.y) > 2.2) continue;
          const sc = brWeaponScore(gw.type, gw.rarity);
          const fillsEmpty = !bot.brLoadout[1] && gw.type !== bot.brLoadout[0].type && sc >= 30;
          const upgrades = sc > weakestSlotScore + 8;
          if (!fillsEmpty && !upgrades) continue;
          const val = sc - d * 0.75;
          if (val > bestGwVal) { bestGwVal = val; bestGw = gw; }
        }
        bot.brTargetLoot = bestGw;

        // Prioridad B: cofre cerrado cercano (<= 38 m) si aún quiere mejor loot
        if (!bestGw && (!bot.brLoadout[1] || bestSlotScore < 76)) {
          let bestCh = null, bestChDist = 38;
          for (let i = 0; i < chests.length; i++) {
            const ch = chests[i];
            if (ch.isOpened) continue;
            if (Math.hypot(ch.position.x - st.cx, ch.position.z - st.cz) > st.radius - 4) continue;
            if (Math.abs(ch.position.y - bot.position.y) > 2.2) continue;
            const d = Math.hypot(ch.position.x - bot.position.x, ch.position.z - bot.position.z);
            const effD = ch.isLegendary ? d * 0.78 : d;
            if (effD < bestChDist) { bestChDist = effD; bestCh = ch; }
          }
          bot.brTargetChest = bestCh;
        }
      } else {
        bot.brTargetLoot = null;
        bot.brTargetChest = null;
      }
    }
  }

  // Las lomas de la isla tapan la línea de visión (muestreo sobre el terreno)
  function isTerrainLineClear(a, b) {
    const dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z;
    const dist = Math.hypot(dx, dz);
    if (dist < 3) return true;
    const steps = Math.min(48, Math.ceil(dist / 2.5));
    for (let k = 1; k < steps; k++) {
      const t = k / steps;
      const x = a.x + dx * t, z = a.z + dz * t;
      if (a.y + dy * t < brMap.heightAt(x, z) + 0.15) return false;
    }
    return true;
  }

  // Alcance de disparo de cada bot según su arma
  function getBattleRoyaleBotRange(bot) {
    if (bot.weaponType === 'sniper') return 95;
    if (bot.weaponType === 'shotgun') return 28;
    return 60;
  }

  function brRandomLandPoint(cx, cz, radius) {
    for (let i = 0; i < 40; i++) {
      const a = Math.random() * Math.PI * 2;
      const r = Math.sqrt(Math.random()) * radius;
      const x = cx + Math.cos(a) * r, z = cz + Math.sin(a) * r;
      if (brMap.isLand(x, z, 0.85) && (!brMap.isWalkable || brMap.isWalkable(x, z))) return { x, z };
    }
    return { x: cx, z: cz };
  }

  // Resuelve una ruta rodeando paredes y cruzando por puertas mediante el navGrid A* de la isla
  function brResolvePathWaypoint(bot, goalX, goalZ, forceMove) {
    if (!brMap || typeof brMap.findPath !== 'function') {
      return { x: goalX, z: goalZ, forceMove };
    }
    if (brMap.isLineWalkable(bot.position.x, bot.position.z, goalX, goalZ)) {
      bot.brPath = null;
      return { x: goalX, z: goalZ, forceMove };
    }
    const now = brState ? brState.clock : 0;
    const goalShifted = !bot.brPathGoal || Math.hypot(bot.brPathGoal.x - goalX, bot.brPathGoal.z - goalZ) > 5.0;
    if (!bot.brPath || bot.brPath.length === 0 || goalShifted || now > (bot.brPathUntil || 0)) {
      bot.brPath = brMap.findPath(bot.position.x, bot.position.z, goalX, goalZ, 420);
      bot.brPathGoal = { x: goalX, z: goalZ };
      bot.brPathUntil = now + 2.2 + Math.random() * 0.9;
    }
    while (bot.brPath.length > 1 && Math.hypot(bot.brPath[0].x - bot.position.x, bot.brPath[0].z - bot.position.z) < 2.2) {
      bot.brPath.shift();
    }
    const wp = bot.brPath[0] || { x: goalX, z: goalZ };
    return { x: wp.x, z: wp.z, forceMove: true };
  }

  // Cerebro del bot en la isla: huir de la tormenta > lootear > perseguir rodeando muros > patrullar
  function getBattleRoyaleBotTarget(bot, pPos) {
    if (!brState) return null;
    const st = brState.storm;
    const now = brState.clock;
    const dP = Math.hypot(pPos.x - bot.position.x, pPos.z - bot.position.z);
    if (bot.hp < bot.maxHp || dP < 38) bot.brAlert = true;
    if (bot.brAlert && dP > 110) bot.brAlert = false;

    // 1) Si está fuera (o al borde) de la zona segura, corre hacia el círculo por ruta libre de muros
    const dC = Math.hypot(bot.position.x - st.cx, bot.position.z - st.cz);
    if (dC > st.radius - 6) {
      if (!bot.brSafe || Math.hypot(bot.brSafe.x - st.tcx, bot.brSafe.z - st.tcz) > st.targetRadius) {
        bot.brSafe = brRandomLandPoint(st.tcx, st.tcz, Math.max(4, st.targetRadius * 0.55));
      }
      return brResolvePathWaypoint(bot, bot.brSafe.x, bot.brSafe.z, true);
    }
    bot.brSafe = null;

    // 2) Ir por arma del suelo o cofre cerrado (rodeando paredes y entrando por las puertas 3D!)
    if (bot.brTargetLoot && groundWeapons.includes(bot.brTargetLoot) && (!bot.brAlert || dP > 24)) {
      return brResolvePathWaypoint(bot, bot.brTargetLoot.position.x, bot.brTargetLoot.position.z, true);
    }
    if (bot.brTargetChest && !bot.brTargetChest.isOpened && (!bot.brAlert || dP > 26)) {
      return brResolvePathWaypoint(bot, bot.brTargetChest.position.x, bot.brTargetChest.position.z, true);
    }

    // 3) Alerta en combate: si hay un muro entre el bot y su objetivo, usa A* para rodearlo en vez de chocar!
    if (bot.brAlert) {
      if (dP > 7 && brMap && brMap.isLineWalkable && !brMap.isLineWalkable(bot.position.x, bot.position.z, pPos.x, pPos.z)) {
        return brResolvePathWaypoint(bot, pPos.x, pPos.z, false);
      }
      return null;
    }

    // 4) Patrulla: camina por rutas limpias entre puntos caminables dentro de la zona
    if (bot.brPauseUntil && now < bot.brPauseUntil) {
      return { x: bot.position.x, z: bot.position.z, forceMove: true };
    }
    const reached = bot.brWp && Math.hypot(bot.brWp.x - bot.position.x, bot.brWp.z - bot.position.z) < 3.5;
    if (!bot.brWp || reached || now > bot.brWpUntil) {
      if (reached && Math.random() < 0.40) bot.brPauseUntil = now + 2.0 + Math.random() * 3.5;
      bot.brWp = brRandomLandPoint(st.tcx, st.tcz, Math.max(8, st.targetRadius * 0.85));
      bot.brWpUntil = now + 24 + Math.random() * 18;
      bot.brPath = null;
    }
    return brResolvePathWaypoint(bot, bot.brWp.x, bot.brWp.z, true);
  }

  function getBattleRoyaleHud() {
    let el = document.getElementById('br-hud');
    if (!el) {
      el = document.createElement('div');
      el.id = 'br-hud';
      el.style.cssText = 'position:fixed;top:12px;left:50%;transform:translateX(-50%);z-index:40;pointer-events:none;' +
        'display:flex;gap:10px;font-family:Rajdhani,Orbitron,sans-serif;font-weight:700;font-size:15px;letter-spacing:1px;color:#e6fbff;';
      document.body.appendChild(el);
    }
    el.style.display = 'flex';
    return el;
  }

  function brSaveLights() {
    if (brSavedLights) return;
    brSavedLights = {
      background: scene.background,
      fog: scene.fog,
      amb: [ambientLight.color.getHex(), ambientLight.intensity],
      hemi: hemiLight ? [hemiLight.color.getHex(), hemiLight.groundColor.getHex(), hemiLight.intensity] : null,
      dir: [dirLight.color.getHex(), dirLight.intensity, dirLight.position.clone(), dirLight.castShadow]
    };
  }

  // Apaga el modo isla y deja todo como estaba para las Salas
  function teardownBattleRoyale() {
    if (brState) {
      [brState.stormMesh, brState.nextMesh].forEach((m) => {
        if (!m) return;
        scene.remove(m);
        if (m.geometry) m.geometry.dispose();
        if (m.material) m.material.dispose();
      });
    }
    const hud = document.getElementById('br-hud');
    if (hud) hud.style.display = 'none';
    if (brSavedLights) {
      const L = brSavedLights;
      scene.background = L.background;
      scene.fog = L.fog;
      ambientLight.color.setHex(L.amb[0]); ambientLight.intensity = L.amb[1];
      if (hemiLight && L.hemi) { hemiLight.color.setHex(L.hemi[0]); hemiLight.groundColor.setHex(L.hemi[1]); hemiLight.intensity = L.hemi[2]; }
      dirLight.color.setHex(L.dir[0]); dirLight.intensity = L.dir[1]; dirLight.position.copy(L.dir[2]); dirLight.castShadow = L.dir[3];
      brSavedLights = null;
      if (renderer.shadowMap.enabled) renderer.shadowMap.needsUpdate = true;
    }
    brActive = false;
    brMap = null;
    brState = null;
  }

  function buildBattleRoyaleEnvironment() {
    for (const mesh of envMeshes) {
      scene.remove(mesh);
      if (mesh.geometry && (!mesh.geometry.userData || !mesh.geometry.userData.isSharedGLBAsset)) mesh.geometry.dispose();
      if (mesh.material) {
        const disposeM = (m) => { if (m && (!m.userData || !m.userData.isSharedGLBAsset)) m.dispose(); };
        if (Array.isArray(mesh.material)) mesh.material.forEach(disposeM); else disposeM(mesh.material);
      }
    }
    envMeshes = [];
    mapColliders = [];
    walkableRamps = [];
    currentVaultRoomMeta = null;
    disposeRoomExitDoor();

    brSaveLights();
    brMap = window.ChronoBattleRoyaleMap.build({ scene, envMeshes, mapColliders, walkableRamps, ambientLight, hemiLight, dirLight });
    // La sombra horneada de las salas no cubre una isla de 260 m: se apaga mientras se juega aquí
    dirLight.castShadow = false;
    if (renderer.shadowMap.enabled) renderer.shadowMap.needsUpdate = true;

    const b = brMap.bounds;
    currentRoomBounds = { minX: b.minX + PLAYER_RADIUS, maxX: b.maxX - PLAYER_RADIUS, minZ: b.minZ + PLAYER_RADIUS, maxZ: b.maxZ - PLAYER_RADIUS };
    brActive = true;
  }

  function createBattleRoyaleStorm() {
    const R0 = brMap.borderRadius;
    const stormMat = new THREE.MeshBasicMaterial({ color: 0x8b5cf6, transparent: true, opacity: 0.2, side: THREE.DoubleSide, depthWrite: false, fog: false });
    const stormMesh = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 120, 72, 1, true), stormMat);
    stormMesh.position.set(0, 40, 0);
    stormMesh.scale.set(R0, 1, R0);
    stormMesh.renderOrder = 5;
    scene.add(stormMesh);
    const nextMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.07, side: THREE.DoubleSide, depthWrite: false, fog: false });
    const nextMesh = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 120, 72, 1, true), nextMat);
    nextMesh.position.set(0, 40, 0);
    nextMesh.renderOrder = 4;
    scene.add(nextMesh);
    const storm = { stage: 0, phase: 'wait', t: 0, cx: 0, cz: 0, radius: R0, tcx: 0, tcz: 0, targetRadius: R0, fromX: 0, fromZ: 0, fromR: R0, dmgTimer: 0 };
    return { storm, stormMesh, nextMesh };
  }

  function brPickNextStormCircle(st) {
    const stage = BR_STORM_STAGES[st.stage];
    if (!stage) return;
    const maxShift = Math.max(0, st.radius - stage.radius) * 0.7;
    const p = brRandomLandPoint(st.cx, st.cz, maxShift);
    st.tcx = p.x;
    st.tcz = p.z;
    st.targetRadius = stage.radius;
    for (const en of enemies) { en.brWp = null; en.brSafe = null; }
  }

  function updateBattleRoyale(dt, ts) {
    if (!brState || !brMap) return;
    const sdt = dt * ts; // la tormenta respeta el Bullet-Time: si el tiempo se para, ella también
    brState.clock += sdt;
    brMap.update(dt, player ? player.position : null, enemies);

    const st = brState.storm;
    const stage = BR_STORM_STAGES[st.stage];
    st.t += sdt;
    if (stage && st.phase === 'wait' && st.t >= stage.wait) {
      st.phase = 'shrink';
      st.t = 0;
      st.fromR = st.radius; st.fromX = st.cx; st.fromZ = st.cz;
      showRoomBanner('⚠ LA ZONA SE ESTÁ CERRANDO', 'Muévete al círculo blanco', 'info', 2600);
    } else if (stage && st.phase === 'shrink') {
      const k = Math.min(1, st.t / stage.shrink);
      st.radius = st.fromR + (st.targetRadius - st.fromR) * k;
      st.cx = st.fromX + (st.tcx - st.fromX) * k;
      st.cz = st.fromZ + (st.tcz - st.fromZ) * k;
      if (k >= 1) {
        st.stage++;
        st.t = 0;
        if (st.stage < BR_STORM_STAGES.length) {
          st.phase = 'wait';
          brPickNextStormCircle(st);
        } else {
          st.phase = 'final';
        }
      }
    }

    brState.stormMesh.position.set(st.cx, 40, st.cz);
    brState.stormMesh.scale.set(Math.max(0.5, st.radius), 1, Math.max(0.5, st.radius));
    brState.nextMesh.visible = st.phase !== 'final';
    brState.nextMesh.position.set(st.tcx, 40, st.tcz);
    brState.nextMesh.scale.set(Math.max(0.5, st.targetRadius), 1, Math.max(0.5, st.targetRadius));

    // Daño de tormenta al jugador (1 golpe por segundo, primero al escudo)
    let outside = false;
    if (player && gameState === 'playing') {
      outside = Math.hypot(player.position.x - st.cx, player.position.z - st.cz) > st.radius;
      if (outside) {
        st.dmgTimer += sdt;
        if (st.dmgTimer >= 1) {
          st.dmgTimer = 0;
          const dps = (BR_STORM_STAGES[Math.min(st.stage, BR_STORM_STAGES.length - 1)] || { dps: 10 }).dps;
          player.takeDamage(dps);
        }
      } else {
        st.dmgTimer = 0;
      }
    }

    // Daño letal de la tormenta a TODOS los bots fuera de la zona (1 golpe por segundo real/escalado)
    st.botDmgTimer = (st.botDmgTimer || 0) + Math.max(sdt, dt * 0.35);
    if (st.botDmgTimer >= 1.0 && gameState === 'playing') {
      st.botDmgTimer = 0;
      const baseDps = (BR_STORM_STAGES[Math.min(st.stage, BR_STORM_STAGES.length - 1)] || { dps: 12 }).dps;
      let anyStormKill = false;
      for (let i = enemies.length - 1; i >= 0; i--) {
        const bot = enemies[i];
        if (!bot || bot.isDying) continue;
        const distOut = Math.hypot(bot.position.x - st.cx, bot.position.z - st.cz) - st.radius;
        if (distOut > 0.5) {
          // Daño letal que sube si el bot se queda muy atrás en la zona (nunca aturde para que siga corriendo!)
          const stormDmg = Math.max(5, Math.round(baseDps * 2.2 + Math.min(12, distOut * 0.14)));
          bot.hp = Math.max(0, bot.hp - stormDmg);
          if (bot.hpFillMesh && bot.hpFillMat) {
            const pct = Math.max(0, Math.min(1, bot.hp / Math.max(1, bot.maxHp)));
            bot.hpFillMesh.scale.x = Math.max(0.001, pct);
            bot.hpFillMesh.visible = pct > 0;
            if (pct <= 0.35) bot.hpFillMat.color.setHex(0xc084fc);
          }
          if (bot.hp <= 0) {
            bot.brHitByBot = true;
            bot.shatter(null);
            bot.brHitByBot = false;
            enemies.splice(i, 1);
            if (brState) brState.stormKills = (brState.stormKills || 0) + 1;
            anyStormKill = true;
          }
        }
      }
      if (anyStormKill) {
        if (brState) brState.hudDirty = true;
        checkVictory();
      }
    }

    // HUD superior: vivos + estado de la zona
    brState.hudTimer -= dt;
    if (brState.hudTimer <= 0 || brState.hudDirty) {
      brState.hudTimer = 0.2;
      brState.hudDirty = false;
      const chip = (txt, bg) => `<span style="background:${bg};padding:5px 12px;border-radius:8px;border:1px solid #38e8ff66;box-shadow:0 0 8px #0006">${txt}</span>`;
      let zoneTxt;
      if (st.phase === 'wait' && stage) {
        const left = Math.max(0, Math.ceil(stage.wait - st.t));
        zoneTxt = `🌀 LA ZONA SE CIERRA EN ${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`;
      } else if (st.phase === 'shrink') {
        zoneTxt = '🌀 LA ZONA SE ESTÁ CERRANDO';
      } else {
        zoneTxt = '🌀 ZONA FINAL';
      }
      brState.hud.innerHTML =
        chip(`👤 ${enemies.length + 1} VIVOS`, '#0b1220cc') +
        chip(zoneTxt, '#2e1065cc') +
        (outside ? chip('⚠ FUERA DE LA ZONA', '#7f1d1dcc') : '');
    }
  }

  function loadBattleRoyale() {
    if (!window.ChronoBattleRoyaleMap) { loadBaseStage(); return; }
    if (!weaponModelsReady && weaponModelsPreloadPromise) {
      weaponModelsPreloadPromise.then(() => loadBattleRoyale());
      return;
    }
    teardownBattleRoyale();
    isInSafeZone = false;
    closeSafeZoneShop(false);
    closeInventoryModal(false);
    disposeSafeZoneTerminal();
    currentSector = 1;
    currentRoomIndex = 0;
    updateProgressiveDifficulty(0);
    currentMapTheme = 'crimson';
    currentMapDifficultyMod = 1.0;
    isMouseFireHeld = false;
    isTouchFireHeld = false;

    const wrapper = document.getElementById('canvas-wrapper');
    if (wrapper) wrapper.className = '';

    if (player) { player.destroy(); player = null; }
    if (window.ChronoMapEngine && window.ChronoMapEngine.portalWaveSystem) {
      window.ChronoMapEngine.portalWaveSystem.clear(scene);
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
    for (const pe of plasmaExplosions) pe.destroy();
    bullets = []; thrownWeapons = []; groundWeapons = []; chests = []; enemies = []; dyingEnemies = [];
    crystalShards = []; ejectedShells = []; sparkParticles = []; smokeParticles = []; muzzleFlashes = [];
    debrisParticles = []; plasmaExplosions = [];
    isTransitioningRoom = false;
    if (window.chronoWeapon2D && typeof window.chronoWeapon2D.reset === 'function') window.chronoWeapon2D.reset();

    // 1) La isla
    buildBattleRoyaleEnvironment();

    // 2) Jugador: 55% de probabilidad de aparecer en las avenidas de la Gran Ciudad Cronal (o en otro bioma al azar)
    const spawns = brMap.botSpawns.slice();
    const citySpawnsIdx = [];
    for (let i = 0; i < spawns.length; i++) {
      if (Math.hypot(spawns[i].x, spawns[i].z) < 72) citySpawnsIdx.push(i);
    }
    const pIdx = (citySpawnsIdx.length > 0 && Math.random() < 0.55)
      ? citySpawnsIdx[Math.floor(Math.random() * citySpawnsIdx.length)]
      : Math.floor(Math.random() * spawns.length);
    const ps = spawns.splice(pIdx, 1)[0];
    const defaultHp = (currentDifficultyConfig && currentDifficultyConfig.hp) ? currentDifficultyConfig.hp : 100;
    const defaultShield = (currentDifficultyConfig && currentDifficultyConfig.shield !== undefined) ? currentDifficultyConfig.shield : 100;
    const defaultMedkits = (currentDifficultyConfig && currentDifficultyConfig.medkits !== undefined) ? currentDifficultyConfig.medkits : 2;
    player = new FPSPlayer(ps.x, ps.z, ps.rotY, createWeaponInstance('pistol', 'common'), defaultHp, defaultMedkits, defaultShield, null, -1, null);
    player.hp = defaultHp;
    player.feetY = brMap.heightAt(ps.x, ps.z);
    player.position.y = player.feetY + PLAYER_HEIGHT;

    // 3) Bots: los más lejanos al jugador primero (nadie aparece encima de usted)
    spawns.sort((a, b) => Math.hypot(b.x - ps.x, b.z - ps.z) - Math.hypot(a.x - ps.x, a.z - ps.z));
    const botCount = Math.min(spawns.length, forceMobileMode ? 22 : 38);
    for (let i = 0; i < botCount; i++) {
      const s = spawns[i];
      const wType = BR_BOT_WEAPONS[Math.floor(Math.random() * BR_BOT_WEAPONS.length)];
      const startRarity = Math.random() < 0.72 ? 'common' : 'rare';
      const model = Math.random() < 0.32 ? 'soldadoGris' : 'soldadoNegro';
      const sy = brMap.heightAt(s.x, s.z);
      const bot = new Enemy3D(s.x, s.z, wType, s.rotY, sy, model, false, '');
      brInitBotLoadout(bot, wType, startRarity);
      resolveCircleAABBCollision(bot.position, bot.radius, 'x', bot.position.y);
      resolveCircleAABBCollision(bot.position, bot.radius, 'z', bot.position.y);
      if (bot.mesh) bot.mesh.position.copy(bot.position);
      bot.isTrainingDummy = false;
      enemies.push(bot);
    }

    // 4) Loot en el suelo y cofres
    for (const l of brMap.lootSpawns) {
      const type = BR_LOOT_WEAPONS[Math.floor(Math.random() * BR_LOOT_WEAPONS.length)];
      let rarity;
      if (l.tier === 'high') rarity = rollWeaponRarity('chest', 4, 1);
      else if (l.tier === 'mid') rarity = rollWeaponRarity('enemy', 4, 1);
      else rarity = Math.random() < 0.75 ? 'common' : 'rare';
      groundWeapons.push(new GroundWeapon3D(l.x, l.z, type, undefined, undefined, undefined, 0, undefined, l.y || 0, rarity));
    }
    for (const c of brMap.chestSpawns) {
      chests.push(new CyberChest3D(c.x, c.z, null, c.y || 0, !!c.legendary));
    }

    // 5) Tormenta y estado de la partida
    const stormParts = createBattleRoyaleStorm();
    brState = {
      clock: 0,
      totalBots: botCount,
      storm: stormParts.storm,
      stormMesh: stormParts.stormMesh,
      nextMesh: stormParts.nextMesh,
      hud: getBattleRoyaleHud(),
      hudTimer: 0,
      hudDirty: true
    };
    brPickNextStormCircle(brState.storm);

    hadEnemiesInMatch = true;
    matchElapsedSec = 0;
    matchCoinsEarned = 0;
    aimedChestTarget = null;
    aimedGroundWeapon = null;
    if (hudPickupPrompt) hudPickupPrompt.classList.add('hidden');
    updateCoinDisplays();
    modalDeath.classList.remove('active');
    modalVictory.classList.remove('active');
    if (typeof hidePauseMenu === 'function') hidePauseMenu(false);
    const doorPrompt = document.getElementById('door-status-prompt');
    if (doorPrompt) doorPrompt.classList.add('hidden');
    updateBossHUD(true);
    updateHUD(true);

    gameState = 'playing';
    timeScale = TIME_SCALE_STOPPED;
    targetTimeScale = TIME_SCALE_STOPPED;
    showScreen(screenGame);
    onWindowResize();
    startDeferredWeaponPreload();

    showRoomBanner('BATTLE ROYALE · ISLA CRONAL', `☠ ${botCount} BOTS EN LA ISLA · SÉ EL ÚLTIMO EN PIE`, 'info', 3600);
    if (pointerLockPrompt && !isPointerLocked && !isTouchActive) pointerLockPrompt.classList.remove('hidden');
  }

  // ---------- Bots contra bots ----------
  // Cada bot elige a quién atacar: el más cercano (jugador u otro bot), con preferencia por quien le disparó
  function getBattleRoyaleAimPoint(bot) {
    const now = brState ? brState.clock : 0;
    const cur = bot.brTargetBot;
    const curDead = cur && (cur.isDying || cur.hp <= 0 || !enemies.includes(cur));
    if (curDead) bot.brTargetBot = null;
    if (!bot.brNextPick || now >= bot.brNextPick || curDead) {
      bot.brNextPick = now + 1.2 + Math.random() * 0.6;
      if (bot.brLastAttacker && bot.brLastAttacker !== 'player' && (bot.brLastAttacker.isDying || !enemies.includes(bot.brLastAttacker))) {
        bot.brLastAttacker = null;
      }
      let best = null; // null = el jugador
      let bestScore = player ? Math.hypot(player.position.x - bot.position.x, player.position.z - bot.position.z) : 1e9;
      if (bot.brLastAttacker === 'player') bestScore -= 35;
      // Los primeros 25 s los bots no pelean entre ellos (tiempo para lootear)
      const botsFight = now > BR_BOT_TRUCE_SEC;
      for (let i = 0; botsFight && i < enemies.length; i++) {
        const o = enemies[i];
        if (o === bot || o.isDying) continue;
        let d = Math.hypot(o.position.x - bot.position.x, o.position.z - bot.position.z);
        const isAttacker = o === bot.brLastAttacker;
        if (d > (isAttacker ? 60 : BR_BOT_VS_BOT_RANGE)) continue;
        if (isAttacker) d -= 35;
        if (d < bestScore) { bestScore = d; best = o; }
      }
      bot.brTargetBot = best;
    }
    const t = bot.brTargetBot;
    if (t) {
      if (!bot._brAim) bot._brAim = new THREE.Vector3();
      return bot._brAim.set(t.position.x, t.position.y + PLAYER_HEIGHT - 0.05, t.position.z);
    }
    return player.position;
  }

  // Bala de bot contra otros bots (hitbox de cilindro sencillo)
  function brBulletHitsBot(b) {
    const enemyDmgMap = { pistol: 18, smg: 12, rifle: 15, shotgun: 10, sniper: 45, plasma: 35 };
    for (let i = enemies.length - 1; i >= 0; i--) {
      const en = enemies[i];
      if (en.isDying) continue;
      if (b.brOrigin && Math.hypot(b.brOrigin.x - en.position.x, b.brOrigin.z - en.position.z) < 1.4) continue; // no se pega a sí mismo
      const relY = b.position.y - en.position.y;
      if (relY < 0 || relY > (en.hitboxHeight || 1.82) + 0.1) continue;
      if (Math.hypot(b.position.x - en.position.x, b.position.z - en.position.z) > en.radius + b.radius + 0.1) continue;

      // Quién disparó: el bot más cercano al punto de salida de la bala
      let attacker = null, ad = 2.5;
      if (b.brOrigin) {
        for (const o of enemies) {
          if (o === en) continue;
          const d = Math.hypot(o.position.x - b.brOrigin.x, o.position.z - b.brOrigin.z);
          if (d < ad) { ad = d; attacker = o; }
        }
      }
      if (attacker) en.brLastAttacker = attacker;
      en.brAlert = true;
      en.brNextPick = 0; // reacciona al instante
      en.brHitByBot = true;
      const killed = en.takeDamage(Math.round((enemyDmgMap[b.weaponType] || 15) * BR_BOT_VS_BOT_DMG), b.velocity.clone().normalize(), 'body', b.position.clone());
      en.brHitByBot = false;
      if (killed) {
        enemies.splice(i, 1);
        checkVictory();
      }
      return true;
    }
    return false;
  }

  // Datos rápidos para depurar desde la consola: __chronoBR()
  window.__chronoBR = () => (brActive && player && brMap) ? {
    islandSize: brMap.islandSize,
    pois: brMap.pois ? brMap.pois.length : 0,
    x: +player.position.x.toFixed(1), z: +player.position.z.toFixed(1), feetY: +player.feetY.toFixed(2),
    suelo: +brMap.heightAt(player.position.x, player.position.z).toFixed(2),
    bots: enemies.length,
    cofresTotal: chests.length,
    cofresAbiertosPorBots: brState ? (brState.botChestsOpened || 0) : 0,
    armasRecogidasPorBots: brState ? (brState.botPickups || 0) : 0,
    zona: brState ? { r: +brState.storm.radius.toFixed(1), fase: brState.storm.phase } : null,
    botsCerca: enemies.filter((e) => Math.hypot(e.position.x - player.position.x, e.position.z - player.position.z) < 55).length
  } : null;

  function triggerBattleRoyaleVictory() {
    if (gameState !== 'playing') return;
    closeInventoryModal(false);
    gameState = 'won';
    isMouseFireHeld = false;
    isTouchFireHeld = false;
    hideWeaponOpticOverlay();
    updateBossHUD(true);
    window.chronoAudio.playVictory();
    awardMatchCoins(150, 'BATTLE ROYALE #1');
    setTimeout(() => { window.chronoAudio.playCoin(); }, 350);

    const secs = Math.floor(matchElapsedSec);
    const victoryTitle = document.getElementById('victory-modal-title');
    const victoryDesc = document.getElementById('victory-modal-desc');
    const victoryTag = document.getElementById('victory-modal-tag');
    if (victoryTag) victoryTag.textContent = '#1 · ÚLTIMO EN PIE';
    if (victoryTitle) victoryTitle.textContent = '¡VICTORIA CRONAL!';
    if (victoryDesc) victoryDesc.textContent = `Eliminaste a los ${brState ? brState.totalBots : ''} bots de la isla en ${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, '0')}.`;
    const btnNext = document.getElementById('btn-next-sector');
    if (btnNext) btnNext.textContent = '🔁 JUGAR OTRA VEZ';
    const victoryCoinsEarned = document.getElementById('victory-coins-earned');
    const victoryTotalCoins = document.getElementById('victory-total-coins');
    if (victoryCoinsEarned) victoryCoinsEarned.textContent = matchCoinsEarned;
    if (victoryTotalCoins) victoryTotalCoins.textContent = playerCoins;

    modalVictory.classList.add('active');
    if (document.exitPointerLock) document.exitPointerLock();
  }

  function triggerPlayerDeath() {
    if (gameState !== 'playing') return;
    closeInventoryModal(false);
    gameState = 'dead';
    isMouseFireHeld = false;
    isTouchFireHeld = false;
    hideWeaponOpticOverlay();
    window.chronoAudio.playPlayerDeath();
    modalDeath.classList.add('active');
    if (document.exitPointerLock) document.exitPointerLock();
  }

  function triggerCampaignVictory() {
    if (gameState !== 'playing') return;
    closeInventoryModal(false);
    gameState = 'won';
    isMouseFireHeld = false;
    isTouchFireHeld = false;
    hideWeaponOpticOverlay();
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
    if (victoryTag)   victoryTag.textContent = `SECTOR ${currentSector} ASEGURADO`;
    if (victoryTitle) victoryTitle.textContent = `¡SECTOR ${currentSector} COMPLETADO!`;
    if (victoryDesc)  victoryDesc.textContent = `Has despejado las ${CAMPAIGN_ROOMS.length} salas y derrotado al Comandante Cronal. ¿Listo para el siguiente Sector?`;

    const nextSec = currentSector + 1;
    const nextMult = (1 + (nextSec - 1) * 0.25).toFixed(2).replace(/\.00$/, '.0');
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

  // Cuando muere el último enemigo de la ola final: se cierran los portales, aparece el Cofre Legendario central y se abre la puerta verde
  function checkVictory() {
    if (brActive) {
      updateHUD(true);
      if (brState) brState.hudDirty = true;
      if (gameState === 'playing' && enemies.length === 0) triggerBattleRoyaleVictory();
      return;
    }
    const waveSys = (window.ChronoMapEngine && window.ChronoMapEngine.portalWaveSystem) ? window.ChronoMapEngine.portalWaveSystem : null;
    const totalRemaining = (waveSys && !isInSafeZone) ? waveSys.getRemainingCount(enemies.length) : enemies.length;
    updateHUD(true);
    if (hadEnemiesInMatch && totalRemaining === 0 && gameState === 'playing') {
      if (waveSys && currentVaultRoomMeta) {
        waveSys.spawnCentralLegendaryChest(scene);
      }
      unlockRoomExitDoor();
    }
  }

  let lastHudHp = -1;
  let lastHudMaxHp = -1;
  let lastHudShield = -1;
  let lastHudMaxShield = -1;
  let lastHudSector = -1;
  let lastHudWeaponType = null;
  let lastHudAmmo = -1;
  let lastHudReserve = -1;
  let lastHudIsStopped = null;
  let lastHudMedkits = -1;
  let lastHudAimKey = '';
  let lastHudSkinKey = '';
  let lastHudRoomKey = '';
  let lastHudReloading = null;
  let lastHudHotbarKey = '';

  // Referencias HUD cacheadas una sola vez (evita 9x getElementById + innerHTML 60 veces/seg)
  const hudHotbarEl = document.getElementById('hud-hotbar');
  const hudHotbarSlotEls = hudHotbarEl ? Array.from(hudHotbarEl.querySelectorAll('.hotbar-slot')) : [];
  hudHotbarSlotEls.forEach((slotBtn) => {
    const idx = parseInt(slotBtn.getAttribute('data-slot'), 10);
    const selectThisSlot = (e) => {
      e.preventDefault();
      e.stopPropagation();
      window.chronoAudio.init();
      if (gameState === 'playing' && player && !Number.isNaN(idx)) {
        player.selectSlot(idx, true);
      }
    };
    slotBtn.addEventListener('touchstart', selectThisSlot, { passive: false });
    slotBtn.addEventListener('click', selectThisSlot);
  });
  const hudShieldNum = document.getElementById('hud-shield-num');
  const hudShieldBarFill = document.getElementById('hud-shield-bar-fill');
  const hudShieldBarTrail = document.getElementById('hud-shield-bar-trail');
  const hudSectorBadge = document.getElementById('hud-sector-badge');
  const hudWeaponSilhouette = document.getElementById('hud-weapon-silhouette');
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
  let lastMobileShootHealMode = null;

  if (hudMedkitChip) {
    hudMedkitChip.addEventListener('click', (e) => {
      e.stopPropagation();
      window.chronoAudio.init();
      if (gameState === 'playing' && player) player.selectMedkitSlot();
    });
  }

  if (hudPickupPrompt) {
    const triggerPickupPrompt = (e) => {
      e.preventDefault();
      e.stopPropagation();
      window.chronoAudio.init();
      if (gameState === 'playing' && player && aimedGroundWeapon) {
        player.pickupGroundWeapon(aimedGroundWeapon);
      }
    };
    hudPickupPrompt.addEventListener('touchstart', triggerPickupPrompt, { passive: false });
    hudPickupPrompt.addEventListener('click', triggerPickupPrompt);
  }

  const WEAPON_SILHOUETTE_SVGS = {
    pistol: '<svg viewBox="0 0 64 28" fill="currentColor"><path d="M10 6h38a2 2 0 0 1 2 2v4a2 2 0 0 1-2 2H31l-2 3h-5l-4 9h-8l3-12h-5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2zm16 8h5l1-2h-5l-1 2z"/></svg>',
    smg: '<svg viewBox="0 0 68 28" fill="currentColor"><path d="M4 9h14v-3h18v3h18v2h8v3h-8v2H40l-4 10h-6l3-10h-9l-3 7h-6l2-7H6v5H4V9z"/></svg>',
    rifle: '<svg viewBox="0 0 72 28" fill="currentColor"><path d="M2 10h12l3-2h14v-3h8v3h17v1.5h14v2.5H56v2.5H45l3 10h-6l-4-10H29l-3 8h-5l2-8H13l-3 5H2v-9z"/></svg>',
    shotgun: '<svg viewBox="0 0 72 28" fill="currentColor"><path d="M2 12l11-2h15V8h36v2.5H50V13h18v2.5H44l-3 2.5H27l-5 8h-7l4-8h-5l-4 4H2v-10z"/></svg>',
    sniper: '<svg viewBox="0 0 76 28" fill="currentColor"><path d="M2 12h12l3-2h11V6h-4V4h22v2h-4v4h32v2H50v2.5H38l-2 6h-5l1.5-6H25l-4 8h-6l3-8h-5l-3 4H2v-8.5z"/></svg>',
    plasma: '<svg viewBox="0 0 72 28" fill="currentColor"><path d="M6 10h12l4-3h26l6 2h12v3h-6v3h6v3H54l-6 2H32l-4 6h-7l3-6H15l-3 4H6V10zm28 2v4h12v-4H34z"/></svg>',
    knife: '<svg viewBox="0 0 68 28" fill="currentColor"><path d="M5 17.5l14-2.5 2-4.5 3.5.5-1 3.2L62 7.5c-5.5 7.5-14 11.2-26.5 11.2H22l-1.5 3-3-.6 1-2.6-12.5 2a2 2 0 0 1-1-3z"/></svg>',
    medkit: '<svg viewBox="0 0 40 28" fill="currentColor"><path d="M14 4h12a2 2 0 0 1 2 2v2h5a3 3 0 0 1 3 3v12a3 3 0 0 1-3 3H7a3 3 0 0 1-3-3V11a3 3 0 0 1 3-3h5V6a2 2 0 0 1 2-2zm2 4h8V6.5h-8V8zm2 4v3.5h-3.5v3H18V22h4v-3.5h3.5v-3H22V12h-4z"/></svg>',
    fist: '<svg viewBox="0 0 48 28" fill="currentColor"><path d="M14 9a3 3 0 0 1 6 0v3h1V8a3 3 0 0 1 6 0v4h1V9a3 3 0 0 1 6 0v9a8 8 0 0 1-8 8h-6a8 8 0 0 1-8-8v-5a3 3 0 0 1 2-4z"/></svg>'
  };

  const HOTBAR_SHORT_LABELS = {
    knife: 'CUCHILLO',
    medkit: 'BOTIQUÍN',
    pistol: 'PISTOLA',
    smg: 'VECTOR',
    rifle: 'FUSIL M4',
    shotgun: 'ESCOPETA',
    sniper: 'FRANCO',
    plasma: 'PLASMA'
  };

  function updateHUD(force = false) {
    if (!player) return;
    if (force) {
      lastHudHp = -1;
      lastHudMaxHp = -1;
      lastHudShield = -1;
      lastHudMaxShield = -1;
      lastHudSector = -1;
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
      lastHudHotbarKey = '';
      lastMobileShootHealMode = null;
    }

    // 1A. Escudo del jugador (0 / 100) con barra cian-azul y estela de impacto
    const curShield = Math.max(0, Math.round(player.shield !== undefined ? player.shield : 0));
    const maxShield = Math.max(1, Math.round(player.maxShield || 100));
    if (curShield !== lastHudShield || maxShield !== lastHudMaxShield) {
      lastHudShield = curShield;
      lastHudMaxShield = maxShield;
      const shPct = Math.max(0, Math.min(100, Math.round((curShield / maxShield) * 100)));
      if (hudShieldNum) hudShieldNum.textContent = `${curShield} / ${maxShield}`;
      if (hudShieldBarFill) hudShieldBarFill.style.width = `${shPct}%`;
      if (hudShieldBarTrail) hudShieldBarTrail.style.width = `${shPct}%`;
    }
    if (hudSectorBadge && currentSector !== lastHudSector) {
      lastHudSector = currentSector;
      hudSectorBadge.textContent = `LVL ${currentSector}`;
    }

    // 1B. Vida del jugador (100 / 100) con barra esmeralda/ámbar/roja y estela de daño
    if (hudLivesChip && (player.hp !== lastHudHp || player.maxHp !== lastHudMaxHp)) {
      lastHudHp = player.hp;
      lastHudMaxHp = player.maxHp;
      const curHp = Math.max(0, Math.round(player.hp));
      const maxHp = Math.max(1, Math.round(player.maxHp));
      const hpPct = Math.max(0, Math.min(100, Math.round((curHp / maxHp) * 100)));
      const stateClass = hpPct <= 25 ? 'hp-low' : (hpPct <= 55 ? 'hp-mid' : 'hp-high');
      if (hudLivesNum) {
        hudLivesNum.textContent = `${curHp} / ${maxHp}`;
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

    // 2. Botiquines (máx. 4 · se usan desde su casilla disparando)
    if (player.medkits !== lastHudMedkits) {
      lastHudMedkits = player.medkits;
      if (hudMedkitCount) {
        hudMedkitCount.textContent = `${player.medkits}/${player.maxMedkits || MAX_MEDKITS}`;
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

    // 2B. En celular, cambiar el botón de Disparar por el botón CURAR cuando está seleccionada la casilla de Botiquín
    const isMedkitSlotActive = !!(player.weapon && player.weapon.type === 'medkit');
    if (isMedkitSlotActive !== lastMobileShootHealMode) {
      lastMobileShootHealMode = isMedkitSlotActive;
      const touchShootBtn = document.getElementById('btn-touch-shoot');
      const touchShootImg = document.getElementById('btn-touch-shoot-img');
      if (touchShootBtn) {
        touchShootBtn.classList.toggle('heal-mode', isMedkitSlotActive);
        touchShootBtn.setAttribute('aria-label', isMedkitSlotActive ? 'Curar' : 'Disparar');
      }
      if (touchShootImg) {
        touchShootImg.src = isMedkitSlotActive ? MOBILE_HEAL_ICON_URL : MOBILE_SHOOT_ICON_URL;
        touchShootImg.alt = isMedkitSlotActive ? 'Curar' : 'Disparar';
      }
    }

    // 3. Arma, rareza, munición y botón de recarga [R] en esquina inferior derecha
    const currentWeaponType = player.weapon ? `${player.weapon.type}_${player.weapon.rarity || 'common'}` : 'none';
    const currentAmmo = player.weapon ? player.weapon.ammo : 0;
    const currentReserve = (player.weapon && player.weapon.reserveAmmo !== undefined) ? player.weapon.reserveAmmo : -1;
    const isReloadingNow = !!player.isReloading;
    if (force || currentWeaponType !== lastHudWeaponType || currentAmmo !== lastHudAmmo || currentReserve !== lastHudReserve || isReloadingNow !== lastHudReloading) {
      lastHudWeaponType = currentWeaponType;
      lastHudAmmo = currentAmmo;
      lastHudReserve = currentReserve;
      lastHudReloading = isReloadingNow;
      if (hudAmmoChip) {
        hudAmmoChip.classList.remove('chip-rarity-common', 'chip-rarity-rare', 'chip-rarity-epic', 'chip-rarity-legendary');
      }
      if (player.weapon && player.weapon.type === 'knife') {
        if (hudAmmoChip) hudAmmoChip.classList.remove('no-ammo');
        if (hudNoAmmoAlert) hudNoAmmoAlert.classList.add('hidden');
        if (hudWeaponRarity) hudWeaponRarity.classList.add('hidden');
        if (hudWeaponName) {
          hudWeaponName.textContent = player.weapon.name || 'CUCHILLO TÁCTICO';
          hudWeaponName.className = 'fps-weapon-name';
        }
        if (hudAmmoPips) hudAmmoPips.innerHTML = '';
        if (hudAmmoText) hudAmmoText.innerHTML = '<strong>FILO</strong><span class="fps-ammo-slash"> // MELEE</span>';
        if (hudWeaponSilhouette) hudWeaponSilhouette.innerHTML = WEAPON_SILHOUETTE_SVGS.knife;
        if (btnHudReload) btnHudReload.classList.add('hidden');
      } else if (player.weapon && player.weapon.type === 'medkit') {
        if (hudAmmoChip) hudAmmoChip.classList.remove('no-ammo');
        if (hudNoAmmoAlert) hudNoAmmoAlert.classList.add('hidden');
        if (hudWeaponRarity) hudWeaponRarity.classList.add('hidden');
        if (hudWeaponName) {
          hudWeaponName.textContent = 'BOTIQUÍN TÁCTICO';
          hudWeaponName.className = 'fps-weapon-name';
        }
        if (hudAmmoPips) hudAmmoPips.innerHTML = '';
        if (hudAmmoText) hudAmmoText.innerHTML = `<strong>×${player.medkits}</strong><span class="fps-ammo-slash"> +40 VIDA</span>`;
        if (hudWeaponSilhouette) hudWeaponSilhouette.innerHTML = WEAPON_SILHOUETTE_SVGS.medkit;
        if (btnHudReload) btnHudReload.classList.add('hidden');
      } else if (player.weapon) {
        const wName = player.weapon.name;
        const ammo = player.weapon.ammo;
        const maxAmmo = player.weapon.maxAmmo || 6;
        const rDef = getRarityDef(player.weapon.rarity);
        let pipColorClass = '';
        if (player.weapon.type === 'rifle') pipColorClass = 'pip-rifle';
        else if (player.weapon.type === 'sniper') pipColorClass = 'pip-sniper';
        else if (player.weapon.type === 'plasma') pipColorClass = 'pip-plasma';
        else if (player.weapon.type === 'shotgun') pipColorClass = 'pip-shotgun';

        if (hudAmmoChip) {
          hudAmmoChip.classList.add(`chip-rarity-${rDef.id}`);
        }
        if (hudWeaponRarity) {
          hudWeaponRarity.textContent = rDef.name;
          hudWeaponRarity.className = `fps-rarity-badge rarity-${rDef.id}`;
        }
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
          const reserveTag = currentReserve >= 0 ? `<span class="fps-ammo-res">[${currentReserve}]</span>` : '';
          hudAmmoText.innerHTML = `<strong>${ammo}</strong><span class="fps-ammo-slash">/${maxAmmo}</span> ${reserveTag}`;
        }
        if (hudWeaponSilhouette) {
          hudWeaponSilhouette.innerHTML = WEAPON_SILHOUETTE_SVGS[player.weapon.type] || WEAPON_SILHOUETTE_SVGS.pistol;
        }
        const isOutOfAmmo = (!isReloadingNow && ammo <= 0 && currentReserve <= 0);
        if (hudAmmoChip) {
          hudAmmoChip.classList.toggle('no-ammo', isOutOfAmmo);
        }
        if (hudNoAmmoAlert) {
          hudNoAmmoAlert.classList.toggle('hidden', !isOutOfAmmo);
        }
        if (btnHudReload) {
          const canReload = !isReloadingNow && ammo < maxAmmo && currentReserve > 0;
          const isLowAmmo = ammo <= Math.ceil(maxAmmo * 0.35) && currentReserve > 0;
          btnHudReload.classList.remove('hidden');
          btnHudReload.classList.toggle('reloading', isReloadingNow);
          btnHudReload.classList.toggle('needs-reload', !isReloadingNow && isLowAmmo);
          btnHudReload.classList.toggle('no-ammo-btn', isOutOfAmmo);
          btnHudReload.classList.toggle('ready-full', !isReloadingNow && !canReload && !isOutOfAmmo);
          if (btnHudReloadText) {
            btnHudReloadText.textContent = isReloadingNow ? 'RECARGANDO...' : (isOutOfAmmo ? 'SIN BALAS' : 'RECARGAR');
          }
        }
      } else {
        if (hudAmmoChip) hudAmmoChip.classList.remove('no-ammo');
        if (hudNoAmmoAlert) hudNoAmmoAlert.classList.add('hidden');
        if (hudWeaponRarity) hudWeaponRarity.classList.add('hidden');
        if (hudWeaponName) {
          hudWeaponName.textContent = 'PUÑOS // DESARMADO';
          hudWeaponName.className = 'fps-weapon-name unequipped';
        }
        if (hudAmmoPips) hudAmmoPips.innerHTML = '';
        if (hudAmmoText) hudAmmoText.innerHTML = '<strong>MELEE</strong>';
        if (hudWeaponSilhouette) hudWeaponSilhouette.innerHTML = WEAPON_SILHOUETTE_SVGS.fist;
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

    const waveSysHud = (window.ChronoMapEngine && window.ChronoMapEngine.portalWaveSystem && !isInSafeZone)
      ? window.ChronoMapEngine.portalWaveSystem
      : null;
    const hudRemainingEnemies = waveSysHud ? waveSysHud.getRemainingCount(enemies.length) : enemies.length;
    const hudWaveTag = (waveSysHud && waveSysHud.totalWaves > 1) ? `W${waveSysHud.currentWave}/${waveSysHud.totalWaves}` : '';
    const roomKey = `${brActive ? 'BR' : ''}${isInSafeZone ? 1 : 0}_${safeZoneNextRoomIndex}_${currentSector}_${currentRoomIndex}_${hudRemainingEnemies}_${hudWaveTag}_${roomExitDoor && roomExitDoor.isOpen ? 1 : 0}`;
    if (roomKey !== lastHudRoomKey) {
      lastHudRoomKey = roomKey;
      const rCfg = CAMPAIGN_ROOMS[currentRoomIndex] || CAMPAIGN_ROOMS[0];
      if (brActive) {
        if (hudRoomLabel) hudRoomLabel.textContent = 'BATTLE ROYALE';
        if (hudEnemiesLeft) {
          hudEnemiesLeft.textContent = `☠ BOTS: ${enemies.length}`;
          hudEnemiesLeft.className = 'fps-room-status locked';
        }
      } else if (isInSafeZone) {
        if (hudRoomLabel) hudRoomLabel.textContent = 'ZONA SEGURA';
        if (hudEnemiesLeft) {
          hudEnemiesLeft.textContent = `✦ REFUGIO · SALA ${safeZoneNextRoomIndex + 1}`;
          hudEnemiesLeft.className = 'fps-room-status safe';
        }
      } else {
        if (hudRoomLabel) {
          hudRoomLabel.textContent = currentSector > 1
            ? `S${currentSector} · SALA ${rCfg.id}/${CAMPAIGN_ROOMS.length}`
            : `SALA ${rCfg.id} / ${CAMPAIGN_ROOMS.length}`;
        }
        if (hudEnemiesLeft) {
          if (hudRemainingEnemies === 0) {
            hudEnemiesLeft.textContent = (currentRoomIndex >= CAMPAIGN_ROOMS.length - 1) ? '✦ EXTRACCIÓN ABIERTA' : '✦ OLA COMPLETADA';
            hudEnemiesLeft.className = 'fps-room-status open';
          } else {
            const wPrefix = (waveSysHud && waveSysHud.totalWaves > 1) ? `OLA ${waveSysHud.currentWave}/${waveSysHud.totalWaves} · ` : '';
            hudEnemiesLeft.textContent = `☠ ${wPrefix}ENEMIGOS: ${hudRemainingEnemies}`;
            hudEnemiesLeft.className = 'fps-room-status locked';
          }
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

    // 6. Skin activa del arma actual en mano bajo el reloj
    const equippedHudSkin = (player && player.weapon) ? getWeaponSkin(player.weapon.type) : getWeaponSkin('fist');
    if (hudSkinText && equippedHudSkin !== lastHudSkinKey) {
      lastHudSkinKey = equippedHudSkin;
      const skinObj = SKINS_DATA[equippedHudSkin] || SKINS_DATA.skin_default;
      hudSkinText.textContent = skinObj.name.split('(')[0].trim();
      if (hudSkinChip) {
        hudSkinChip.className = `fps-skin-sub skin-chip-${equippedHudSkin}`;
      }
    }

    // 7. Barra Táctica de 5 Casillas (Armas, Cuchillo y Botiquín · Rueda del Ratón / 1-5)
    if (hudHotbarSlotEls.length === HOTBAR_SLOT_COUNT && player.slots) {
      let hbKey = `${player.activeSlot}|`;
      for (let i = 0; i < HOTBAR_SLOT_COUNT; i++) {
        const it = player.slots[i];
        if (!it) {
          hbKey += '-;';
        } else if (it.type === 'medkit') {
          hbKey += `m:${player.medkits};`;
        } else if (it.type === 'knife') {
          hbKey += 'k;';
        } else {
          hbKey += `${it.type}:${it.rarity || 'common'}:${it.ammo}/${it.reserveAmmo || 0};`;
        }
      }
      if (force || hbKey !== lastHudHotbarKey) {
        lastHudHotbarKey = hbKey;
        for (let i = 0; i < HOTBAR_SLOT_COUNT; i++) {
          const el = hudHotbarSlotEls[i];
          const it = player.slots[i];
          const isActive = (i === player.activeSlot);
          el.classList.toggle('active', isActive);
          el.classList.toggle('empty', !it);
          el.classList.toggle('slot-knife', !!(it && it.type === 'knife'));
          el.classList.toggle('slot-medkit', !!(it && it.type === 'medkit'));
          el.classList.remove('slot-rarity-common', 'slot-rarity-rare', 'slot-rarity-epic', 'slot-rarity-legendary');

          const iconEl = el.querySelector('.hotbar-icon');
          const nameEl = el.querySelector('.hotbar-name');
          const metaEl = el.querySelector('.hotbar-meta');
          if (!it) {
            if (iconEl) iconEl.innerHTML = '';
            if (nameEl) nameEl.textContent = 'VACÍO';
            if (metaEl) metaEl.textContent = '';
            el.classList.remove('slot-dry');
          } else if (it.type === 'knife') {
            if (iconEl) iconEl.innerHTML = WEAPON_SILHOUETTE_SVGS.knife;
            if (nameEl) nameEl.textContent = HOTBAR_SHORT_LABELS.knife;
            if (metaEl) metaEl.textContent = 'MELEE';
            el.classList.remove('slot-dry');
          } else if (it.type === 'medkit') {
            if (iconEl) iconEl.innerHTML = WEAPON_SILHOUETTE_SVGS.medkit;
            if (nameEl) nameEl.textContent = HOTBAR_SHORT_LABELS.medkit;
            if (metaEl) metaEl.textContent = `×${player.medkits}`;
            el.classList.remove('slot-dry');
          } else {
            const rDef = getRarityDef(it.rarity);
            el.classList.add(`slot-rarity-${rDef.id}`);
            if (iconEl) iconEl.innerHTML = WEAPON_SILHOUETTE_SVGS[it.type] || WEAPON_SILHOUETTE_SVGS.pistol;
            if (nameEl) nameEl.textContent = HOTBAR_SHORT_LABELS[it.type] || it.type.toUpperCase();
            if (metaEl) metaEl.textContent = `${it.ammo}/${it.reserveAmmo || 0}`;
            el.classList.toggle('slot-dry', it.ammo <= 0 && (it.reserveAmmo || 0) <= 0);
          }
        }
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
    // Modo elegido en el lobby (por defecto BATTLE ROYALE). "Salas" sigue usando la campaña de siempre.
    const selMode = window.CHRONO_SELECTED_MODE || 'battle_royale';
    const startFn = (selMode === 'battle_royale' && window.ChronoBattleRoyaleMap) ? loadBattleRoyale : loadBaseStage;
    if (!weaponModelsReady && weaponModelsPreloadPromise) {
      weaponModelsPreloadPromise.then(() => {
        startFn();
      });
      return;
    }
    startFn();
  });

  document.getElementById('btn-view-instructions').addEventListener('click', () => {
    window.chronoAudio.init();
    showScreen(screenInstructions);
    gameState = 'instructions';
  });

  // Botones de acceso a la Tienda (solo Skins por arma)
  const btnOpenShop = document.getElementById('btn-open-shop');
  if (btnOpenShop) {
    btnOpenShop.addEventListener('click', () => {
      window.chronoAudio.init();
      previousMenuState = 'menu';
      showScreen(screenShop);
      gameState = 'shop';
      renderShop('skins');
    });
  }

  const btnBackFromShop = document.getElementById('btn-back-from-shop');
  if (btnBackFromShop) {
    btnBackFromShop.addEventListener('click', () => {
      window.chronoAudio.init();
      stopShopShowcase3D();
      showScreen(screenMainMenu);
      gameState = 'menu';
    });
  }

  // Pestañas de la Tienda (única categoría activa: Skins)
  document.querySelectorAll('.shop-tab-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      window.chronoAudio.init();
      renderShop('skins');
    });
  });

  // ========================================================
  // VITRINA 3D INTERACTIVA DE LA TIENDA (PEDESTAL + CARRUSEL)
  // ========================================================
  let currentShopTab = 'skins';
  const shopTabIndex = { skins: 0 };

  let shopPvRenderer = null;
  let shopPvScene = null;
  let shopPvCam = null;
  let shopPvPivot = null;
  let shopPvRimLight = null;
  let shopPvRafId = null;
  let shopPvDragActive = false;
  let shopPvDragLastX = 0;
  let shopPvDragLastY = 0;
  let shopPvUserRotY = 0;
  let shopPvUserRotX = 0;
  let shopPvBaseRotY = Math.PI * 0.56;
  let shopPvStartTime = 0;
  let shopPvBound = false;

  function buildCyberMedkitMesh3D() {
    const g = new THREE.Group();
    const pal = THEME_PALETTES[currentGlobalTheme] || THEME_PALETTES.cyan;
    const caseMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.42, metalness: 0.55 });
    const trimMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.4, metalness: 0.72 });
    const crossMat = new THREE.MeshStandardMaterial({ color: 0xff2052, emissive: 0xff2052, emissiveIntensity: 0.85, roughness: 0.25 });
    const neonMat = new THREE.MeshStandardMaterial({ color: pal.primaryHex, emissive: pal.primaryHex, emissiveIntensity: 1.2, roughness: 0.2 });

    const body = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.48, 0.26), caseMat);
    g.add(body);

    const frameTop = new THREE.Mesh(new THREE.BoxGeometry(0.71, 0.06, 0.28), trimMat);
    frameTop.position.y = 0.23;
    const frameBot = frameTop.clone();
    frameBot.position.y = -0.23;
    g.add(frameTop, frameBot);

    const handle = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.024, 10, 24, Math.PI), trimMat);
    handle.position.set(0, 0.26, 0);
    g.add(handle);

    [-0.135, 0.135].forEach(z => {
      const vBar = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.24, 0.025), crossMat);
      vBar.position.z = z;
      const hBar = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.08, 0.025), crossMat);
      hBar.position.z = z;
      g.add(vBar, hBar);
    });

    [-0.35, 0.35].forEach(x => {
      const strip = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.34, 0.06), neonMat);
      strip.position.x = x;
      g.add(strip);
    });

    return g;
  }

  function buildDefaultArsenalHoloMesh3D() {
    const g = new THREE.Group();
    const pal = THEME_PALETTES[currentGlobalTheme] || THEME_PALETTES.cyan;
    const coreMat = new THREE.MeshStandardMaterial({
      color: 0x0b1626,
      emissive: pal.primaryHex,
      emissiveIntensity: 0.28,
      roughness: 0.22,
      metalness: 0.85
    });
    const wireMat = new THREE.MeshStandardMaterial({
      color: pal.primaryHex,
      emissive: pal.primaryHex,
      emissiveIntensity: 1.4,
      wireframe: true
    });
    const ringMat = new THREE.MeshStandardMaterial({
      color: 0xf59e0b,
      emissive: 0xf59e0b,
      emissiveIntensity: 0.9,
      roughness: 0.25,
      metalness: 0.8
    });

    const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.32, 0), coreMat);
    const wire = new THREE.Mesh(new THREE.OctahedronGeometry(0.38, 0), wireMat);
    const ring1 = new THREE.Mesh(new THREE.TorusGeometry(0.48, 0.018, 12, 48), ringMat);
    ring1.rotation.x = Math.PI * 0.35;
    const ring2 = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.014, 12, 48), wireMat);
    ring2.rotation.y = Math.PI * 0.4;
    ring2.rotation.x = -Math.PI * 0.25;

    g.add(core, wire, ring1, ring2);
    return g;
  }

  function ensureShopShowcase3D() {
    const canvas = document.getElementById('shop-stage-canvas');
    const viewport = document.getElementById('shop-stage-viewport');
    if (!canvas || !viewport) return false;

    if (!shopPvRenderer) {
      try {
        shopPvRenderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true });
        shopPvRenderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
        shopPvRenderer.setClearColor(0x000000, 0);

        shopPvScene = new THREE.Scene();
        if (typeof scene !== 'undefined' && scene && scene.environment) {
          shopPvScene.environment = scene.environment;
        }
        shopPvScene.add(new THREE.AmbientLight(0xffffff, 0.94));

        const keyLight = new THREE.DirectionalLight(0xfff4e0, 1.24);
        keyLight.position.set(2.8, 3.6, 4.2);
        shopPvScene.add(keyLight);

        shopPvRimLight = new THREE.DirectionalLight(0x00f0ff, 0.90);
        shopPvRimLight.position.set(-3.2, 1.8, -2.6);
        shopPvScene.add(shopPvRimLight);

        const bottomFill = new THREE.PointLight(0x00f0ff, 0.46, 6);
        bottomFill.position.set(0, -1.2, 0.8);
        shopPvScene.add(bottomFill);

        shopPvCam = new THREE.PerspectiveCamera(30, 16 / 9, 0.05, 50);
      } catch (e) {
        console.warn('No se pudo inicializar la vitrina 3D de la tienda:', e);
        return false;
      }
    }

    if (!shopPvBound) {
      shopPvBound = true;
      const onDown = (clientX, clientY) => {
        shopPvDragActive = true;
        shopPvDragLastX = clientX;
        shopPvDragLastY = clientY;
      };
      const onMove = (clientX, clientY) => {
        if (!shopPvDragActive) return;
        const dx = clientX - shopPvDragLastX;
        const dy = clientY - shopPvDragLastY;
        shopPvDragLastX = clientX;
        shopPvDragLastY = clientY;
        shopPvUserRotY += dx * 0.012;
        shopPvUserRotX = Math.max(-0.55, Math.min(0.55, shopPvUserRotX + dy * 0.008));
      };
      const onUp = () => { shopPvDragActive = false; };

      viewport.addEventListener('pointerdown', (e) => {
        onDown(e.clientX, e.clientY);
        if (viewport.setPointerCapture) {
          try { viewport.setPointerCapture(e.pointerId); } catch (err) {}
        }
      });
      viewport.addEventListener('pointermove', (e) => onMove(e.clientX, e.clientY));
      viewport.addEventListener('pointerup', onUp);
      viewport.addEventListener('pointercancel', onUp);
    }

    resizeShopShowcase3D();
    return true;
  }

  function resizeShopShowcase3D() {
    const viewport = document.getElementById('shop-stage-viewport');
    if (!viewport || !shopPvRenderer || !shopPvCam) return;
    const rect = viewport.getBoundingClientRect();
    const w = Math.max(240, Math.floor(rect.width));
    const h = Math.max(160, Math.floor(rect.height));
    shopPvRenderer.setSize(w, h, false);
    shopPvCam.aspect = w / h;
    shopPvCam.updateProjectionMatrix();
  }

  function stopShopShowcase3D() {
    if (shopPvRafId) {
      cancelAnimationFrame(shopPvRafId);
      shopPvRafId = null;
    }
  }

  function startShopShowcaseLoop() {
    if (shopPvRafId) return;
    shopPvStartTime = performance.now();
    const tick = (now) => {
      if (gameState !== 'shop') {
        shopPvRafId = null;
        return;
      }
      shopPvRafId = requestAnimationFrame(tick);
      if (!shopPvRenderer || !shopPvScene || !shopPvCam) return;
      if (shopPvPivot) {
        const t = (now - shopPvStartTime) * 0.001;
        if (!shopPvDragActive) {
          shopPvUserRotY += 0.0045;
        }
        shopPvPivot.rotation.y = shopPvBaseRotY + shopPvUserRotY;
        shopPvPivot.rotation.x = 0.06 + shopPvUserRotX;
        shopPvPivot.position.y = Math.sin(t * 2.1) * 0.035;
      }
      shopPvRenderer.render(shopPvScene, shopPvCam);
    };
    shopPvRafId = requestAnimationFrame(tick);
  }

  function setShopShowcaseModel(modelSpec) {
    if (!ensureShopShowcase3D()) return;

    if (shopPvPivot) {
      shopPvScene.remove(shopPvPivot);
      shopPvPivot = null;
    }

    const pal = THEME_PALETTES[currentGlobalTheme] || THEME_PALETTES.cyan;
    if (shopPvRimLight) {
      shopPvRimLight.color.setHex(modelSpec.accentHex || pal.primaryHex);
    }

    const pivot = new THREE.Group();
    let mesh = null;

    if (modelSpec.kind === 'weapon') {
      mesh = createWeaponMesh3D(modelSpec.weaponType, false, currentGlobalTheme, modelSpec.skinId || null, !!modelSpec.force3D);
      shopPvBaseRotY = Math.PI * 0.56;
    } else if (modelSpec.kind === 'medkit') {
      mesh = buildCyberMedkitMesh3D();
      shopPvBaseRotY = -0.32;
    } else {
      mesh = buildDefaultArsenalHoloMesh3D();
      shopPvBaseRotY = 0;
    }

    pivot.add(mesh);
    pivot.updateMatrixWorld(true);

    const box = new THREE.Box3().setFromObject(pivot);
    const center = new THREE.Vector3();
    const size = new THREE.Vector3();
    box.getCenter(center);
    box.getSize(size);
    mesh.position.sub(center);

    const vFov = THREE.MathUtils.degToRad(shopPvCam.fov);
    const hFov = 2 * Math.atan(Math.tan(vFov / 2) * shopPvCam.aspect);
    const maxDim = Math.max(size.x, size.y, size.z, 0.25);
    const distH = (Math.max(size.y, maxDim * 0.45) * 0.85) / Math.tan(vFov / 2);
    const distW = (Math.max(size.x, maxDim * 0.72) * 0.72) / Math.tan(hFov / 2);
    const dist = Math.max(distH, distW) + maxDim * 0.65;

    shopPvCam.position.set(0, 0.04, Math.max(dist, 0.85));
    shopPvCam.lookAt(0, 0, 0);

    shopPvUserRotY = 0;
    shopPvUserRotX = 0;
    shopPvPivot = pivot;
    shopPvScene.add(pivot);

    startShopShowcaseLoop();
  }

  window.addEventListener('resize', () => {
    if (gameState === 'shop') resizeShopShowcase3D();
  });

  window.addEventListener('chrono2d-toggle', () => {
    if (gameState === 'shop') {
      renderShop('skins');
    }
  });

  function getShopItemsForTab() {
    const targetWeapon = (shopSkinWeapon && WEAPONS_BASE[shopSkinWeapon]) ? shopSkinWeapon : 'pistol';
    const curWeaponSkinId = getWeaponSkin(targetWeapon);
    const skinRatings = {
      skin_default: { neon: 70, metal: 65, rarity: 40, style: 75 },
      skin_gold:    { neon: 98, metal: 100, rarity: 100, style: 98 },
      skin_vortex:  { neon: 94, metal: 82, rarity: 88, style: 95 },
      skin_matrix:  { neon: 90, metal: 78, rarity: 76, style: 88 },
      skin_inferno: { neon: 96, metal: 85, rarity: 90, style: 94 }
    };
    const eligibleSkins = Object.values(SKINS_DATA).filter(s => !s.weaponOnly || s.weaponOnly === targetWeapon);
    return eligibleSkins.map(s => {
      const isOwned = unlockedSkins.includes(s.id);
      const isEquipped = (curWeaponSkinId === s.id);
      const r = skinRatings[s.id] || { neon: 90, metal: 90, rarity: 95, style: 95 };
      const swatchHexes = [];
      if (s.neonHex) swatchHexes.push('#' + s.neonHex.toString(16).padStart(6, '0'));
      if (s.steelColor) swatchHexes.push('#' + s.steelColor.toString(16).padStart(6, '0'));
      if (s.chromeColor) swatchHexes.push('#' + s.chromeColor.toString(16).padStart(6, '0'));
      const wLabel = (WEAPONS_BASE[targetWeapon] && WEAPONS_BASE[targetWeapon].name) || 'ARMA';

      return {
        id: s.id,
        title: s.name,
        desc: s.desc,
        badge: isEquipped ? 'EQUIPADA' : s.badge,
        badgeClass: isEquipped ? 'badge-equipped' : s.badgeClass,
        price: s.price,
        isOwned,
        isEquipped,
        isConsumable: false,
        canApplyAll: !s.weaponOnly && isOwned,
        targetWeaponLabel: wLabel,
        swatches: swatchHexes,
        metaChips: [
          { text: `PARA: ${wLabel}`, cls: '' },
          getCustomSkinModelUrl(targetWeapon, s.id) ? { text: 'MODELO 3D EXCLUSIVO', cls: 'gold' } : { text: 'SHADER PBR POR ZONAS', cls: '' }
        ],
        stats: [
          { label: 'BRILLO NEÓN', value: r.neon },
          { label: 'ACABADO METÁLICO', value: r.metal },
          { label: 'RAREZA', value: r.rarity },
          { label: 'PRESENCIA VISUAL', value: r.style }
        ],
        modelSpec: { kind: 'weapon', weaponType: targetWeapon, skinId: s.id, force3D: true, accentHex: s.neonHex || null },
        onBuy: () => {
          if (spendCoins(s.price)) {
            unlockedSkins.push(s.id);
            setWeaponSkin(targetWeapon, s.id);
            saveEconomyState();
            window.chronoAudio.playBuy();
            if (player && player.viewWeaponGroup) player.updateViewWeaponModel();
            return true;
          }
          return false;
        },
        onSelect: () => {
          setWeaponSkin(targetWeapon, s.id);
          saveEconomyState();
          window.chronoAudio.playEquip();
          if (player && player.viewWeaponGroup) player.updateViewWeaponModel();
        },
        onApplyAll: () => {
          setAllWeaponSkins(s.id);
          saveEconomyState();
          window.chronoAudio.playEquip();
          if (player && player.viewWeaponGroup) player.updateViewWeaponModel();
        }
      };
    });
  }

  const btnShopPrev = document.getElementById('btn-shop-prev');
  const btnShopNext = document.getElementById('btn-shop-next');
  function stepShopCarousel(delta) {
    const items = getShopItemsForTab(currentShopTab);
    if (items.length <= 1) return;
    shopTabIndex[currentShopTab] = (shopTabIndex[currentShopTab] + delta + items.length) % items.length;
    window.chronoAudio.init();
    if (window.chronoAudio.playEquip) window.chronoAudio.playEquip();
    renderShop(currentShopTab);
  }
  if (btnShopPrev) btnShopPrev.addEventListener('click', () => stepShopCarousel(-1));
  if (btnShopNext) btnShopNext.addEventListener('click', () => stepShopCarousel(1));

  window.addEventListener('keydown', (e) => {
    if (gameState !== 'shop') return;
    if (e.key === 'ArrowLeft') {
      e.preventDefault();
      stepShopCarousel(-1);
    } else if (e.key === 'ArrowRight') {
      e.preventDefault();
      stepShopCarousel(1);
    } else if (e.key === 'Escape') {
      e.preventDefault();
      if (btnBackFromShop) btnBackFromShop.click();
    }
  });

  let shopSkinWeapon = 'pistol';
  const shopSkinWeaponBar = document.getElementById('shop-skin-weapon-bar');
  if (shopSkinWeaponBar) {
    shopSkinWeaponBar.querySelectorAll('.shop-w-pill').forEach(pill => {
      pill.addEventListener('click', () => {
        const wt = pill.getAttribute('data-wtype');
        if (!wt || !WEAPONS_BASE[wt]) return;
        shopSkinWeapon = wt;
        window.chronoAudio.init();
        if (window.chronoAudio.playEquip) window.chronoAudio.playEquip();
        renderShop('skins');
      });
    });
  }

  function renderShop() {
    const tab = 'skins';
    currentShopTab = 'skins';
    updateCoinDisplays();

    if (shopSkinWeaponBar) {
      shopSkinWeaponBar.classList.remove('hidden');
      shopSkinWeaponBar.querySelectorAll('.shop-w-pill').forEach(pill => {
        const wt = pill.getAttribute('data-wtype');
        pill.classList.toggle('active', wt === shopSkinWeapon);
        const eqSid = getWeaponSkin(wt);
        const hasCustom = (eqSid && eqSid !== 'skin_default');
        pill.classList.toggle('has-skin', hasCustom);
        if (hasCustom && SKINS_DATA[eqSid] && SKINS_DATA[eqSid].neonHex) {
          pill.style.setProperty('--pill-skin-dot', '#' + SKINS_DATA[eqSid].neonHex.toString(16).padStart(6, '0'));
        }
      });
    }

    const mainHeading = document.getElementById('shop-main-heading');
    const subHeading = document.getElementById('shop-sub-heading');
    if (mainHeading && subHeading) {
      mainHeading.textContent = 'SKINS';
      subHeading.textContent = 'ACABADOS CIBERNÉTICOS';
    }

    document.querySelectorAll('.shop-tab-btn').forEach(btn => {
      btn.classList.toggle('active', btn.getAttribute('data-tab') === 'skins');
    });

    const items = getShopItemsForTab(tab);
    if (!items.length) return;
    if (shopTabIndex[tab] >= items.length) shopTabIndex[tab] = 0;
    const idx = shopTabIndex[tab];
    const item = items[idx];
    if (item && item.modelSpec && item.modelSpec.weaponType) {
      loadSingleWeaponGLB(item.modelSpec.weaponType);
      const specSkinUrl = getCustomSkinModelUrl(item.modelSpec.weaponType, item.modelSpec.skinId);
      if (specSkinUrl) loadCustomSkinGLB(item.modelSpec.weaponType, item.modelSpec.skinId, specSkinUrl);
    }

    if (btnShopPrev) btnShopPrev.disabled = items.length <= 1;
    if (btnShopNext) btnShopNext.disabled = items.length <= 1;

    const paginationEl = document.getElementById('shop-stage-pagination');
    if (paginationEl) {
      paginationEl.innerHTML = '';
      if (items.length > 1) {
        items.forEach((it, i) => {
          const dot = document.createElement('button');
          dot.type = 'button';
          dot.className = `shop-dot-btn${i === idx ? ' active' : ''}${it.isEquipped ? ' is-equipped' : ''}`;
          dot.title = it.title;
          dot.addEventListener('click', () => {
            if (i === shopTabIndex[tab]) return;
            shopTabIndex[tab] = i;
            window.chronoAudio.init();
            if (window.chronoAudio.playEquip) window.chronoAudio.playEquip();
            renderShop(tab);
          });
          paginationEl.appendChild(dot);
        });
      }
    }

    const badgeEl = document.getElementById('shop-item-badge');
    const nameEl = document.getElementById('shop-item-name');
    const descEl = document.getElementById('shop-item-desc');
    const metaEl = document.getElementById('shop-item-meta');
    const statsEl = document.getElementById('shop-stats-list');
    const statusEl = document.getElementById('shop-status-bar');
    const buyBtn = document.getElementById('btn-shop-buy');
    const selectBtn = document.getElementById('btn-shop-select');

    if (badgeEl) {
      badgeEl.textContent = item.badge;
      badgeEl.className = `shop-item-badge ${item.badgeClass}`;
    }
    if (nameEl) nameEl.textContent = item.title;
    if (descEl) descEl.textContent = item.desc;

    if (metaEl) {
      metaEl.innerHTML = '';
      (item.metaChips || []).forEach(c => {
        const chip = document.createElement('span');
        chip.className = `shop-meta-chip ${c.cls || ''}`.trim();
        chip.textContent = c.text;
        metaEl.appendChild(chip);
      });
      if (item.swatches && item.swatches.length) {
        const swWrap = document.createElement('div');
        swWrap.className = 'shop-skin-swatches';
        item.swatches.forEach(hex => {
          const d = document.createElement('span');
          d.className = 'shop-swatch-dot';
          d.style.background = hex;
          swWrap.appendChild(d);
        });
        metaEl.appendChild(swWrap);
      }
    }

    if (statsEl) {
      statsEl.innerHTML = '';
      (item.stats || []).forEach(st => {
        const row = document.createElement('div');
        row.className = 'shop-stat-row';
        row.innerHTML = `
          <div class="shop-stat-label-row">
            <span>${st.label}</span>
            <span class="shop-stat-val">${st.value}%</span>
          </div>
          <div class="shop-stat-track">
            <div class="shop-stat-fill" style="width: 0%"></div>
          </div>
        `;
        statsEl.appendChild(row);
        const fill = row.querySelector('.shop-stat-fill');
        requestAnimationFrame(() => {
          if (fill) fill.style.width = `${st.value <= 0 ? 0 : Math.max(4, Math.min(100, st.value))}%`;
        });
      });
    }

    if (statusEl) {
      if (item.isConsumable) {
        statusEl.textContent = `EN RESERVA: ${item.reserveCount} BOTIQUÍN(ES)`;
        statusEl.className = 'shop-status-bar';
      } else if (item.isEquipped) {
        statusEl.textContent = 'EQUIPADO ACTUALMENTE';
        statusEl.className = 'shop-status-bar is-equipped';
      } else if (item.isOwned) {
        statusEl.textContent = 'ADQUIRIDO';
        statusEl.className = 'shop-status-bar';
      } else {
        statusEl.textContent = `BLOQUEADO · 🪙 ${item.price}`;
        statusEl.className = 'shop-status-bar is-locked';
      }
    }

    if (buyBtn) {
      buyBtn.onclick = null;
      if (item.isConsumable) {
        buyBtn.style.display = '';
        buyBtn.disabled = false;
        buyBtn.textContent = `COMPRAR (+1) · 🪙 ${item.price}`;
        buyBtn.onclick = () => {
          if (item.onBuy()) {
            renderShop(tab);
          } else {
            window.chronoAudio.playEmptyClick();
            buyBtn.textContent = '¡FALTAN MONEDAS!';
            setTimeout(() => { if (gameState === 'shop') renderShop(tab); }, 900);
          }
        };
      } else if (item.isOwned) {
        // Evitar doble caja redundante ("ADQUIRIDO" arriba + botón deshabilitado "ADQUIRIDO ✓")
        buyBtn.style.display = 'none';
      } else {
        buyBtn.style.display = '';
        buyBtn.disabled = false;
        buyBtn.textContent = `COMPRAR · 🪙 ${item.price}`;
        buyBtn.onclick = () => {
          if (item.onBuy()) {
            renderShop(tab);
          } else {
            window.chronoAudio.playEmptyClick();
            buyBtn.textContent = '¡FALTAN MONEDAS!';
            setTimeout(() => { if (gameState === 'shop') renderShop(tab); }, 900);
          }
        };
      }
    }

    if (selectBtn) {
      selectBtn.onclick = null;
      if (item.isConsumable) {
        selectBtn.style.display = 'none';
      } else {
        selectBtn.style.display = '';
        selectBtn.classList.toggle('is-equipped', !!item.isEquipped);
        if (item.isEquipped) {
          selectBtn.disabled = true;
          selectBtn.textContent = (tab === 'skins') ? 'EQUIPADA EN ESTA ARMA ✓' : 'SELECCIONADO ✓';
        } else if (item.isOwned) {
          selectBtn.disabled = false;
          selectBtn.textContent = (tab === 'skins') ? 'EQUIPAR EN ESTA ARMA' : 'SELECCIONAR';
          selectBtn.onclick = () => {
            item.onSelect();
            renderShop(tab);
          };
        } else {
          selectBtn.disabled = true;
          selectBtn.textContent = 'SELECCIONAR';
        }
      }
    }

    const applyAllBtn = document.getElementById('btn-shop-apply-all');
    if (applyAllBtn) {
      applyAllBtn.onclick = null;
      if (tab === 'skins' && item.canApplyAll && typeof item.onApplyAll === 'function') {
        applyAllBtn.classList.remove('hidden');
        const allHaveIt = Object.keys(WEAPONS_BASE).every(wt => getWeaponSkin(wt) === item.id);
        applyAllBtn.disabled = allHaveIt;
        applyAllBtn.textContent = allHaveIt ? 'ACTIVA EN TODAS LAS ARMAS ✓' : 'APLICAR A TODAS LAS ARMAS';
        if (!allHaveIt) {
          applyAllBtn.onclick = () => {
            item.onApplyAll();
            renderShop(tab);
          };
        }
      } else {
        applyAllBtn.classList.add('hidden');
      }
    }

    setShopShowcaseModel(item.modelSpec);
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
    closeInventoryModal(false);
    gameState = 'paused';
    for (const k in keys) keys[k] = false;
    isHoldingTouchChest = false;
    isMouseFireHeld = false;
    isTouchFireHeld = false;
    if (player && player.isAiming) player.stopAiming();
    hideWeaponOpticOverlay();
    if (player) {
      player.adsBlend = 0;
      player._lastSniperScoped = false;
      if (player.viewWeaponGroup) {
        const use2D = !!(window.chronoWeapon2D && typeof window.chronoWeapon2D.shouldUse2D === 'function' && window.chronoWeapon2D.shouldUse2D(player));
        player.viewWeaponGroup.visible = !use2D;
      }
    }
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
    if (brActive) { loadBattleRoyale(); return; }
    // Al morir, reintentar desde el inicio de la sala actual con 100% de vida
    loadRoom(currentRoomIndex, false);
  });

  // Dificultad progresiva automática según la sala y sector actual
  updateProgressiveDifficulty(0);

  const btnNextSector = document.getElementById('btn-next-sector');
  if (btnNextSector) {
    btnNextSector.addEventListener('click', () => {
      window.chronoAudio.init();
      modalVictory.classList.remove('active');
      if (brActive) { loadBattleRoyale(); return; }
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
      renderShop('skins');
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
      if (brActive) loadBattleRoyale(); else loadBaseStage();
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
    if (!isPointerLocked && !isTouchActive && gameState === 'playing' && !isInventoryModalOpen && !isSafeZoneModalOpen) {
      requestPointerLock();
    }
  });

  document.addEventListener('pointerlockchange', () => {
    const wasLocked = isPointerLocked;
    isPointerLocked = (document.pointerLockElement === canvas);
    if (isPointerLocked) {
      if (pointerLockPrompt) pointerLockPrompt.classList.add('hidden');
      if (gameState === 'paused') hidePauseMenu(false);
    } else {
      isMouseFireHeld = false;
      if (wasLocked && gameState === 'playing' && !isTouchActive && !isInventoryModalOpen && !isSafeZoneModalOpen) {
        // Al presionar ESC el navegador libera Pointer Lock -> abrir Menú de Pausa automáticamente
        openPauseMenu();
      }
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
    if (gameState !== 'playing' || !player || isInventoryModalOpen || isSafeZoneModalOpen) return;

    const target = e.target;
    if (target.tagName === 'BUTTON' || target.closest('button')) return;

    if (e.button === 2) {
      // Clic Derecho: Apuntar con Mira 3D (ADS) y ralentizar tiempo
      e.preventDefault();
      player.startAiming();
    } else if (e.button === 0) {
      if (isPointerLocked) {
        isMouseFireHeld = true;
        player.shoot(false);
      }
    }
  });

  window.addEventListener('mouseup', (e) => {
    if (e.button === 0) {
      isMouseFireHeld = false;
    }
    if (gameState !== 'playing' || !player) return;
    if (e.button === 2) {
      player.stopAiming();
    }
  });

  window.addEventListener('blur', () => {
    isMouseFireHeld = false;
    isTouchFireHeld = false;
  });

  // Rueda del ratón: cambiar entre las 5 casillas del inventario (armas, cuchillo, botiquín)
  let _lastWheelSwitchMs = 0;
  window.addEventListener('wheel', (e) => {
    if (gameState !== 'playing' || !player || isSafeZoneModalOpen || isInventoryModalOpen) return;
    if (Math.abs(e.deltaY) < 4) return;
    const now = performance.now();
    if (now - _lastWheelSwitchMs < 55) return;
    _lastWheelSwitchMs = now;
    e.preventDefault();
    player.cycleSlot(e.deltaY > 0 ? 1 : -1);
  }, { passive: false });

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
      if (isInventoryModalOpen) {
        e.preventDefault();
        closeInventoryModal(true);
        return;
      }
      if (isSafeZoneModalOpen) {
        e.preventDefault();
        closeSafeZoneShop(true);
        return;
      }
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

    // TAB / I = Abrir o cerrar Inventario táctico
    if ((e.code === 'Tab' || e.code === 'KeyI') && !e.repeat) {
      if (gameState === 'playing' && player && !isSafeZoneModalOpen) {
        e.preventDefault();
        toggleInventoryModal();
        return;
      }
    }

    if (isInventoryModalOpen) return;

    if (e.code in keys) {
      keys[e.code] = true;
    }

    // R = Recargar arma en combate (o reintento rápido en pantallas de muerte / victoria)
    if (e.code === 'KeyR' && !e.repeat) {
      if (gameState === 'playing' && player && !isSafeZoneModalOpen) {
        e.preventDefault();
        player.startReload();
      } else if (gameState === 'dead' || gameState === 'won') {
        loadRoom(gameState === 'dead' ? currentRoomIndex : 0, false);
      }
    }

    // Q = Soltar el arma equipada al suelo
    if (e.code === 'KeyQ' && !e.repeat) {
      e.preventDefault();
      if (gameState === 'playing' && player && !isSafeZoneModalOpen) {
        player.dropWeapon();
      }
    }

    // Teclas 1–5: selección directa de cualquiera de las 5 casillas
    if (e.code >= 'Digit1' && e.code <= 'Digit5' && !e.repeat) {
      if (gameState === 'playing' && player && !isSafeZoneModalOpen) {
        e.preventDefault();
        const slotIndex = parseInt(e.code.charAt(5), 10) - 1;
        player.selectSlot(slotIndex, true);
      }
    }

    // Espacio = Saltar (FPS estándar)
    if (e.code === 'Space') {
      e.preventDefault();
      if (gameState === 'playing' && player) {
        player.jump();
      }
    }

    // E = Terminal Zona Segura / Cofre (mantener) / Recoger arma del suelo
    if (e.code === 'KeyE' && !e.repeat) {
      if (gameState === 'playing' && player) {
        if (isInSafeZone && isNearSafeZoneTerminal && !isSafeZoneModalOpen) {
          e.preventDefault();
          openSafeZoneShop();
        } else if (!aimedChestTarget && !isSafeZoneModalOpen && aimedGroundWeapon) {
          e.preventDefault();
          player.pickupGroundWeapon(aimedGroundWeapon);
        }
      }
    }
    if (e.code === 'KeyB' && !e.repeat) {
      if (gameState === 'playing' && isInSafeZone && !isSafeZoneModalOpen) {
        e.preventDefault();
        openSafeZoneShop();
      }
    }

    // ShiftLeft se usa para correr (W + Shift Izquierdo); ShiftRight mantiene apuntado alternativo
    if (e.code === 'ShiftRight') {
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

    if (e.code === 'ShiftRight') {
      if (gameState === 'playing' && player) {
        player.stopAiming();
      }
    }
  });

  // Controles Táctiles para Móviles (btnTouchMedkit ya cacheado arriba en HUD)
  const btnTouchChest = document.getElementById('btn-touch-chest');
  const btnTouchPickup = document.getElementById('btn-touch-pickup');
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
      player.selectMedkitSlot();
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
      player.selectMedkitSlot();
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

  if (btnTouchPickup) {
    btnTouchPickup.addEventListener('touchstart', (e) => {
      e.preventDefault(); e.stopPropagation();
      window.chronoAudio.init();
      if (gameState !== 'playing' || !player || !aimedGroundWeapon) return;
      player.pickupGroundWeapon(aimedGroundWeapon);
      btnTouchPickup.classList.add('active-touch');
    }, { passive: false });

    btnTouchPickup.addEventListener('touchend', (e) => {
      e.preventDefault(); e.stopPropagation();
      btnTouchPickup.classList.remove('active-touch');
    }, { passive: false });

    btnTouchPickup.addEventListener('touchcancel', () => {
      btnTouchPickup.classList.remove('active-touch');
    });

    btnTouchPickup.addEventListener('click', (e) => {
      e.preventDefault(); e.stopPropagation();
      window.chronoAudio.init();
      if (gameState !== 'playing' || !player || !aimedGroundWeapon) return;
      player.pickupGroundWeapon(aimedGroundWeapon);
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
      player.dropWeapon();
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
      isTouchFireHeld = true;
      player.shoot(false);
      btnTouchShoot.classList.add('active-touch');
    }, { passive: false });

    btnTouchShoot.addEventListener('touchend', (e) => {
      e.preventDefault(); e.stopPropagation();
      isTouchFireHeld = false;
      btnTouchShoot.classList.remove('active-touch');
    }, { passive: false });

    btnTouchShoot.addEventListener('touchcancel', () => {
      isTouchFireHeld = false;
      btnTouchShoot.classList.remove('active-touch');
    });

    btnTouchShoot.addEventListener('click', (e) => {
      e.preventDefault(); e.stopPropagation();
      window.chronoAudio.init();
      if (gameState !== 'playing' || !player) return;
      player.shoot(false);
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
    if (gameState !== 'playing' || !player || isInventoryModalOpen || isSafeZoneModalOpen) return;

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

  const _pickupCamDir = new THREE.Vector3();
  const _pickupToTarget = new THREE.Vector3();
  let lastPickupPromptText = '';
  function updateAimedGroundWeapon() {
    aimedGroundWeapon = null;
    if (gameState === 'playing' && player && !isSafeZoneModalOpen && !isInventoryModalOpen && !aimedChestTarget && groundWeapons.length > 0) {
      camera.getWorldDirection(_pickupCamDir);
      let bestScore = -Infinity;
      for (let i = 0; i < groundWeapons.length; i++) {
        const gw = groundWeapons[i];
        if (!gw || gw.pickupDelay > 0) continue;
        if (Math.abs((gw.baseY || 0) - player.feetY) > 1.7) continue;
        const dx = gw.position.x - player.position.x;
        const dz = gw.position.z - player.position.z;
        const horizDist = Math.hypot(dx, dz);
        if (horizDist > 2.9) continue;
        _pickupToTarget.set(dx, gw.position.y - player.position.y, dz);
        const dist3 = _pickupToTarget.length();
        let dot = 1.0;
        if (dist3 > 0.05) {
          _pickupToTarget.multiplyScalar(1 / dist3);
          dot = _pickupCamDir.dot(_pickupToTarget);
        }
        // Aceptar si mira hacia el arma, o si está muy cerca al pie del jugador
        const minDot = horizDist <= 1.55 ? 0.25 : 0.65;
        if (dot >= minDot) {
          const score = dot * 2.2 - horizDist * 0.45;
          if (score > bestScore) {
            bestScore = score;
            aimedGroundWeapon = gw;
          }
        }
      }
    }

    if (btnTouchPickup) {
      btnTouchPickup.classList.toggle('pickup-hidden', !aimedGroundWeapon);
      if (!aimedGroundWeapon) {
        btnTouchPickup.classList.remove('active-touch');
      }
    }

    if (hudPickupPrompt) {
      const showPrompt = !!aimedGroundWeapon;
      hudPickupPrompt.classList.toggle('hidden', !showPrompt);
      if (showPrompt && hudPickupText) {
        const gw = aimedGroundWeapon;
        const rDef = getRarityDef(gw.rarity);
        const hasEmpty = player.slots.some((s) => s === null);
        const holdingGun = !!(player.weapon && player.weapon.kind === 'gun');
        let label = '';
        if (hasEmpty) {
          label = `RECOGER ${gw.name} (${gw.ammo}/${gw.reserveAmmo || 0})`;
        } else if (holdingGun) {
          label = `INTERCAMBIAR ${gw.name} (${gw.ammo}/${gw.reserveAmmo || 0})`;
        } else {
          label = `INVENTARIO LLENO · SUELTA UN ARMA [Q]`;
        }
        const promptKey = `${rDef.id}|${label}`;
        if (promptKey !== lastPickupPromptText) {
          lastPickupPromptText = promptKey;
          hudPickupText.textContent = label;
          hudPickupPrompt.style.borderColor = rDef.color;
          if (hudPickupRarity) {
            hudPickupRarity.textContent = rDef.name;
            hudPickupRarity.className = `pickup-rarity-pill rarity-${rDef.id}`;
          }
        }
      }
    }
  }

  let perfFrameCount = 0;
  let perfTimeAccum = 0;
  let renderedPausedFrame = false;

  function gameLoop(timestamp) {
    if (document.hidden) {
      lastTimestamp = timestamp;
      requestAnimationFrame(gameLoop);
      return;
    }
    if (!lastTimestamp) lastTimestamp = timestamp;
    const dt = Math.min((timestamp - lastTimestamp) / 1000, 0.1);
    lastTimestamp = timestamp;

    if (gameState === 'playing' && !isInventoryModalOpen) {
      renderedPausedFrame = false;
      matchElapsedSec += dt;

      // Retorno suave del fogonazo de luz de cámara al tono de estudio (sin setTimeout)
      if (muzzleLightFlashTimer > 0) {
        muzzleLightFlashTimer -= dt;
        if (muzzleLightFlashTimer <= 0) {
          muzzleLight.color.setHex(0xffffff);
          muzzleLight.intensity = 0.62;
          muzzleLight.distance = 2.2;
        }
      }

      // Detección de movimiento (incluye saltos/caídas en el aire)
      const isKeyboardMoving = keys.KeyW || keys.KeyA || keys.KeyS || keys.KeyD ||
                               keys.ArrowUp || keys.ArrowLeft || keys.ArrowDown || keys.ArrowRight;
      const isJoystickMoving = joystick.active && Math.hypot(joystick.dirX, joystick.dirY) > 0.08;
      const isAirborne = !!(player && !player.isGrounded);
      const isMoving = isKeyboardMoving || isJoystickMoving || isAirborne;

      // Detección contextual de cofre cercano en la mira y armas recogibles en el suelo
      updateAimedChestTarget();
      updateAimedGroundWeapon();

      // Actualizar cofres y comprobar interacción activa
      let isInteractingChest = false;
      for (const ch of chests) {
        ch.update(dt);
        if (ch === aimedChestTarget && !ch.isOpened && (keys.KeyE || isHoldingTouchChest)) {
          isInteractingChest = true;
        }
      }

      // En Zona Segura el tiempo fluye al 100% y la terminal 3D rota suavemente
      if (brActive) {
        // Battle Royale: sin cámara lenta, el tiempo siempre fluye al 100% (justo para todos)
        targetTimeScale = TIME_SCALE_ACTIVE;
        timeScale = TIME_SCALE_ACTIVE;
      } else if (isInSafeZone) {
        targetTimeScale = TIME_SCALE_ACTIVE;
      } else if (player && player.isBulletTime) {
        targetTimeScale = 0.025;
      } else if (isMoving || isInteractingChest) {
        targetTimeScale = TIME_SCALE_ACTIVE;
      } else {
        targetTimeScale = TIME_SCALE_STOPPED;
      }

      timeScale += (targetTimeScale - timeScale) * TIME_LERP_SPEED;

      // Modulación del drone de dilatación temporal
      window.chronoAudio.updateDrone(timeScale);

      // Actualizar Jugador solo cuando no está comprando en la Terminal de Zona Segura
      if (!isSafeZoneModalOpen) {
        player.update(dt, isMoving);
      }

      // Actualizar Terminal 3D de Zona Segura, puerta blindada y sistema de portales/oleadas/recompensas
      updateSafeZoneTerminal(dt);
      updateRoomExitDoor(dt);
      updateSkinFX(dt, timeScale);
      if (!isInSafeZone && window.ChronoMapEngine && window.ChronoMapEngine.portalWaveSystem) {
        window.ChronoMapEngine.portalWaveSystem.update(dt, timeScale, player, enemies, scene);
      }

      if (brActive) updateBattleRoyale(dt, timeScale);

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
      for (let i = plasmaExplosions.length - 1; i >= 0; i--) {
        if (plasmaExplosions[i].update(dt, timeScale)) plasmaExplosions.splice(i, 1);
      }

      updateHUD();

      // Reaparición automática de maniquíes de práctica en el escenario base (nunca dentro de la Zona Segura)
      if (!isInSafeZone && !hadEnemiesInMatch && enemies.length === 0 && !loadBaseStage._respawnPending && loadBaseStage._spawnPracticeTargets) {
        loadBaseStage._respawnPending = true;
        setTimeout(() => {
          loadBaseStage._respawnPending = false;
          if (!isInSafeZone && gameState === 'playing' && !hadEnemiesInMatch && enemies.length === 0) {
            loadBaseStage._spawnPracticeTargets();
          }
        }, 1600);
      }
    }

    // Renderizar escena 3D cuando la pantalla de juego está activa (en Pausa congela 1 frame para ahorrar 100% GPU)
    if (gameState === 'playing' || gameState === 'paused' || gameState === 'dead' || gameState === 'won') {
      const isPausedFrozen = (gameState === 'paused' && renderedPausedFrame);
      if (!isPausedFrozen) {
        const renderDt = (gameState === 'paused') ? 0 : dt;
        if (window.chronoWeapon2D) {
          window.chronoWeapon2D.updateAndRender(renderDt, timeScale, player, gameState, canvas);
        }
        const _r0 = (window.__chronoLoadProfile && window.__chronoLoadProfile.firstRenderMs === -1) ? performance.now() : 0;
        if (bloomEnabled && composer) {
          composer.render();
        } else {
          renderer.render(scene, camera);
        }
        if (_r0 > 0 && window.__chronoLoadProfile) {
          window.__chronoLoadProfile.firstRenderMs = Math.round(performance.now() - _r0);
          if (screenGame) screenGame.setAttribute('data-load-profile', JSON.stringify(window.__chronoLoadProfile));
        }
        renderDynamicCrosshair(renderDt);
        if (gameState === 'paused') renderedPausedFrame = true;
      }

      // Resolución dinámica ágil: reacciona en ~0.4s si detecta caídas de FPS (0.65..1.0) sin reflow de DOM
      if (gameState === 'playing') {
        perfFrameCount++;
        perfTimeAccum += dt;
        if (perfFrameCount >= 25) {
          const avgMs = (perfTimeAccum / perfFrameCount) * 1000;
          const minRatio = 0.65;
          const maxRatio = MAX_PIXEL_RATIO;
          let newRatio = currentPixelRatio;
          if (avgMs > 19.5 && currentPixelRatio > minRatio) {
            newRatio = Math.max(minRatio, currentPixelRatio - 0.12);
          } else if (avgMs < 13.0 && currentPixelRatio < maxRatio) {
            newRatio = Math.min(maxRatio, currentPixelRatio + 0.05);
          }
          if (Math.abs(newRatio - currentPixelRatio) > 0.001) {
            currentPixelRatio = newRatio;
            renderer.setPixelRatio(currentPixelRatio);
          }
          perfFrameCount = 0;
          perfTimeAccum = 0;
        }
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
  let _lastResizeW = _initW;
  let _lastResizeH = _initH;
  let _lastResizePR = currentPixelRatio;
  function onWindowResize(force = false) {
    const rect = canvas.getBoundingClientRect();
    const w = Math.round(rect.width);
    const h = Math.round(rect.height);
    if (w > 0 && h > 0) {
      if (!force && w === _lastResizeW && h === _lastResizeH && currentPixelRatio === _lastResizePR) {
        return;
      }
      _lastResizeW = w;
      _lastResizeH = h;
      _lastResizePR = currentPixelRatio;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h, false);
      crosshairSizeDirty = true;
      if (composer && bloomEnabled) {
        composer.setSize(w, h);
        if (bloomPass) {
          bloomPass.setSize(Math.max(256, Math.round(w * 0.5)), Math.max(160, Math.round(h * 0.5)));
        }
      }
    }
  }
  window.addEventListener('resize', onWindowResize);
  setTimeout(onWindowResize, 100);

  // Iniciar animación
  requestAnimationFrame(gameLoop);

})();
