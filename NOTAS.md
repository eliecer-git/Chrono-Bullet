# Chrono Bullet - Notas del Proyecto

## 1. Descripción del Juego
**Chrono Bullet** es un shooter en primera persona (FPS) en 3D desarrollado sobre la web con estética limpia y estilizada (look sci-fi premium / acabado realista de motor 3D tipo Fortnite / Valorant como la pantalla de inicio) y mecánicas centrales basadas en el control y la dilatación del tiempo.

> **Estado actual de armas (en evaluación):** La pistola (`pistol`) y las manos desarmadas (`fist`) funcionan con un sistema 2D reversible en primera persona (`armas-2d.js`) + malla rígida/sprite en el mundo, mientras en paralelo se evalúan nuevas armas 3D (con Claude) y una próxima reorganización de carpetas para decidir el formato definitivo.

---

## 2. Armas del Juego (6 Armas)
1. **Pistola táctica (`pistol`)**: Acabado grafito mate y bronce cepillado, tira emisiva cian en el riel delantero, miras luminosas de tritio y **reloj mecánico cronal integrado** en el lateral izquierdo de la corredera (actualmente implementada en modo 2D reversible con vista 3/4, mira centrada ADS estilo Fortnite FPS y respaldo 3D `.glb`).
2. **Subfusil Vector (`smg`)**: Compacto, cadencia rápida, chasis aerodinámico con emblema cronográfico y cámara expuesta.
3. **Fusil de asalto SCAR / M4 (`rifle`)**: Balanceado para distancias medias, detalles de reloj en el recibidor y cargador curvo.
4. **Escopeta pesada (`shotgun`)**: De alto impacto a corta distancia, cuerpo macizo con corredera acanalada y contrastes limpios.
5. **Rifle francotirador pesado (`sniper`)**: Cañón largo y delgado, bípode plegado, cerrojo rotativo y mira telescópica con lente cronográfica.
6. **Cañón de plasma (`plasma`)**: Arma especial pesada de 5 proyectiles, cuerpo en gris platino, negro carbón y oro, recámara abierta con orbe magenta hiper-luminoso, anillo de reloj giratorio en 3D e indicador diegético de munición de 5 segmentos en el lateral del cuerpo.

---

## 3. Qué hace cada archivo
*(Esta sección debe mantenerse actualizada cada vez que se cree, mueva o modifique un archivo)*

- **`index.html`**: Estructura principal del juego, pantalla de batalla 100 % pantalla completa (`#canvas-wrapper`, `#gameCanvas`, `#weapon-2d-canvas`, `#crosshairCanvas`), HUD minimalista en esquinas (reloj + skin + Bullet-Time discreto arriba-izquierda; **vida en porcentaje `100%` con barra táctica animada y estela de daño** + mochila abajo-izquierda; arma + barra de balas abajo-derecha), aviso contextual de cofre, menú de pausa por `ESC` (con sub-panel de Ajustes y Pantalla Completa), controles táctiles Battle Royale, menús y Tienda.
- **`style.css`**: Hojas de estilo para toda la UI, pantalla de batalla inmersiva `100vw × 100vh`, HUD minimalista en esquinas, menú de pausa flotante, botones táctiles circulares PNG sin blur pesado (`scale(0.9)` + `brightness(1.16)` al tocar), pantalla de inicio animada y Tienda.
- **`imagenes/ui_mobile/`**: 10 sprites PNG circulares con transparencia limpia extraídos del kit Battle Royale (`joystick_base.png`, `joystick_knob.png`, `btn_shoot.png`, `btn_aim.png`, `btn_medkit.png`, `btn_punch.png`, `btn_throw.png`, `btn_chest.png`, `btn_reload.png`, `btn_jump.png`).
- **`enemigos/soldadoNegro_animado.glb`**, **`enemigos/soldadoGris_animado.glb`** y **`enemigos/enemigos_glb_bundle.js`**: Modelos 3D riggeados y livianos (esqueleto Mixamo de 41 huesos, texturas originales restauradas y animaciones `idle`, `walk`, `hit`, `reload`, `death` limpiadas a **In Place** sin desplazamiento raíz de cadera) empaquetados juntos en Base64 (`window.CHRONO_ENEMY_GLB_BASE64.soldadoNegro` y `.soldadoGris`) para carga instantánea sin errores CORS en `file:///` y `http://`. Subcarpetas organizadas por personaje: `enemigos/soldado_negro/`, `enemigos/soldado_gris/` y `enemigos/soldado_normal/`.
- **`enemigos/soldado_mixamo.fbx`**: Versión limpia en una sola malla liviana de `soldado.glb` lista para subir al Auto-Rigger de Mixamo.
- **`menu-inicio.js`**: Módulo independiente de la pantalla de inicio: proyección en perspectiva del cartel `TIENDA` sobre el fondo, partículas ambientales flotantes en canvas, panel de ajustes de audio (volumen música/efectos y silencio), sonidos de hover/clic de botones, ciclo de vida de la música/ambiente y ajuste automático de rendimiento (`fx-lite` / `fx-min`).
- **`imagenes/fondo_inicio_sin_arma.jpg`**: Imagen limpia en 16:9 (1376×768) del lobby sin el arma de primer plano, utilizada como escenario base de la pantalla de inicio.
- **`imagenes/arma_inicio.png`**: Recorte PNG transparente del brazo y rifle en primera persona (estética de referencia del protagonista: guante oscuro, armadura grafito con costuras cian y bronce cepillado) animado sobre el menú de inicio.
- **`imagenes/fondo_tienda.jpg`**: Imagen limpia en 16:9 del taller cibernético utilizada como fondo de la pantalla de Tienda.
- **`imagenes/armas_2d/pistola_idle_fps.png`**: Sprite PNG RGBA (590×524) con estética realista de motor 3D en perspectiva frontal-trasera FPS idéntica a las armas 3D (apuntando recto hacia adelante hacia la mira, con el reloj mecánico cronal integrado en óvalo vertical sobre el flanco izquierdo y guante táctico oscuro completo).
- **`imagenes/armas_2d/pistola_ads_fps.png`**: Sprite PNG RGBA en vista centrada de apuntado (ADS estilo Fortnite FPS) mirando por encima de la corredera y las miras luminosas de tritio, con ambos guantes/antebrazos blindados y el borde del reloj cronal visible en el flanco izquierdo.
- **`imagenes/armas_2d/pistola_suelo.png`**: Recorte PNG limpio del flanco izquierdo (con reloj cronal) para la malla rígida 3D unificada en enemigos, suelo, lanzamientos y tienda.
- **`imagenes/armas_2d/pistola_suelo_der.png`**: Recorte PNG limpio del flanco derecho (misma silueta y acabado acero oscuro, sin reloj duplicado) para que la pistola en el mundo solo muestre el reloj en el lateral izquierdo igual que la del jugador.
- **`imagenes/armas_2d/pistola_frente.png`**: Recorte PNG limpio frontal (boca de cañón, guardamonte y empuñadura) dividido por UVs en 3 planos de profundidad real dentro de `buildPistol2DWorldMesh` para que el arma del enemigo se vea sólida también de frente.
- **`imagenes/armas_2d/armas_2d_world_bundle.js`**: Paquete JS Base64 optimizado (`window.CHRONO_2D_WORLD_TEXTURES`) de los 3 sprites de pistola en el mundo (`pistol`, `pistol_right`, `pistol_front`) para carga instantánea en WebGL con `LinearFilter` y sin errores CORS (`SecurityError`) al abrir en `file://` o `http://`.
- **`imagenes/armas_2d/mano_izq_fps.png` / `mano_der_fps.png`**: Manos y antebrazos blindados permanentes del protagonista (mismo traje de la portada) para el estado desarmado (`fist`) con animación alternada de puñetazos en primera persona.
- **`imagenes/armas_2d/pistola_idle_clean.png`**: Extracción RGBA de respaldo de la referencia inicial (`prueba de armas 2d/pistola_idle.png`).
- **`armas-2d.js`**: Módulo reversible (`window.CHRONO_2D_WEAPONS`, alternable en `STATS` / `F3`) que renderiza en `#weapon-2d-canvas` la pistola 2D (vista 3/4 con aguja cronal animada en elipse 3/4 + transición suave ADS sobre la mira + arcos diegéticos de Bullet-Time + retroceso/fogonazo/casquillos/recarga) y las manos desarmadas permanentes (`fist`) con golpes izquierdo/derecho alternados. Optimizado a `dpr = 1` con caché de tamaño por evento `resize` (sin `getBoundingClientRect()` por frame).
- **`juego2.wav`**: Pista musical de inicio (WAV estéreo 48 kHz, 30 s) reproducida en bucle con una única instancia gestionada desde `audio.js`.
- **`modelos/pistola.glb`**, **`subfusil.glb`**, **`fusil.glb`**, **`escopeta.glb`**, **`francotirador.glb`**, **`canon_plasma.glb`**: Modelos 3D `.glb` optimizados (18k–22k triángulos, texturas HD 1024–1536 px) generados a partir de `diseño 3D armas/`.
- **`modelos/armas_glb_bundle.js`**: Paquete JS Base64 con los 6 modelos `.glb` para carga directa con `gltfLoader.parse()` sin errores de CORS en `file://`.
- **`armas/pistola.js`**, **`subfusil.js`**, **`fusil.js`**, **`francotirador.js`**, **`escopeta.js`**, **`canon_plasma.js`**: Módulos 3D procedurales de respaldo para las 6 armas del juego.
- **`firebase-auth.js`**: Módulo de conexión con Firebase (proyecto `chrono-bullet`): Auth (Google, Cuenta Chrono `<usuario>@chrono.local`) y Cloud Firestore (`users/{uid}`) para sincronización en la nube.
- **`game.js`**: Núcleo lógico del juego:
  - Sesión y economía separada entre modo Invitado (`localStorage`) y cuentas en la nube (Firestore).
  - Bucle principal (`gameLoop`), física vertical 3D con **salto (`Espacio`)**, rampas transitables y plataformas del 2.º piso (`getSupportHeightAt` / `resolveCircleAABBCollision` vertical), **Bullet-Time corregido** (`player.isBulletTime`, 2.0 s en suelo, +3.5 s de bonus aéreo con **caída en cámara lenta** al apuntar en el aire y recarga de 30 s), menú de pausa por `ESC` con Ajustes + Pantalla Completa, **apertura contextual de cofres** (`updateAimedChestTarget` solo al apuntar de cerca) y tecla **`E` inteligente** (abre cofre si le apuntas de cerca / lanza arma si no, con `F` y `G` como alias).
  - Enemigos tácticos 3D animados (`Enemy3D` con **Soldado Negro** y **Soldado Gris Heavy** + `THREE.AnimationMixer` In-Place sincronizado a `timeScale`, gravedad vertical real, navegación multi-piso por las 3 rampas sin flotar en bordes, rodeo inteligente de bloques/pilares con dirección de flanqueo adaptativa y separación entre soldados, disparo con láser telegrafiado, recarga y muerte animada en cámara lenta).
  - Arena arquitectónica de 2 niveles (`buildMapEnvironment`): estilo limpio *Mirror's Edge × Valorant* con piso y muros gris claro cuadriculado, bloques/rampas rojo carmesí mate con **colisión sólida en la parte inferior, espalda, laterales y barandas de las rampas** (para jugador, enemigos, balas y línea de visión), marcos grafito oscuro, pasarelas elevadas a 3.2 m, 3 rampas transitables, tragaluz abierto al cielo diurno, enemigos en ambos pisos y 2 cofres tácticos.
  - Precarga/caché de modelos 3D `.glb` con respaldo procedural, skins, modo móvil y **brazos/guantes blindados 3D del protagonista (`addPlayerHandsToWeapon`) habilitados en todas las armas `.glb`** con estética coherente a la portada.
  - Armas en el mundo: `ThrownWeapon3D` con gravedad real y límites de sala (`currentRoomBounds`), `GroundWeapon3D` con anillo luminoso indicador en el suelo (`floorRing`), pausa breve de recogida (`pickupDelay`) y preservación de `reserveAmmo`, y malla rígida unificada `buildPistol2DWorldMesh` (materiales PBR calibrados al mismo acero oscuro mate del jugador, flanco izquierdo con reloj + bisel 3D, flanco derecho limpio sin reloj duplicado, único gatillo 3D curvo centrado + puente inferior sólido del guardamonte, 3 franjas frontales por profundidad, tiras cian laterales y corona superior biselada con recámara de bronce y miras 3D) usada por igual en enemigos, suelo, lanzamientos y tienda.
  - Enemigos `Enemy3D`, proyectiles `Bullet3D`, cofres 3D (`CyberChest3D`), partículas VFX, batching/fusión de geometrías estáticas y panel de depuración (`STATS` / `F3`).
- **`GUIA_ESTILO_ARMAS.md`**: Guía de estilo visual y técnico para las armas 3D de Chrono Bullet (paleta de colores, biseles, símbolo de reloj/engranaje y optimización móvil).
- **`docs/MECANICA_TIEMPO.md`**: Documentación de la mecánica central de dilatación temporal (`timeScale` al 4 % quieto, 100 % en movimiento y 1 % en apuntado ADS).
- **`docs/ARMAS.md`**: Tabla de referencia y fichas técnicas de las 6 armas del juego y sus skins.
- **`audio.js`**: Gestor de audio y efectos de sonido sintetizados y procedurales (disparos, recargas, impactos, habilidades temporales y música del menú).
- **`three.min.js`**: Biblioteca Three.js r128 para renderizado WebGL 3D.
- **`mapa 10.mp4`**: Recurso multimedia de video.
- **`iniciar_servidor.bat`** y **`serve.ps1`**: Scripts locales para levantar el servidor HTTP en Windows con soporte MIME y `Range`.
- **`.gitignore`**: Exclusiones de Git.
- **`NOTAS.md`**: Registro central del proyecto (este archivo).

---

## 4. Reglas de Trabajo
1. **Una sola cosa a la vez:** Trabajar en una sola tarea por vez (un arma específica o una sola función).
2. **Cero modificaciones no relacionadas:** Nunca modificar archivos que no tengan que ver directamente con la tarea pedida.
3. **Avisar antes de cambios grandes:** Antes de realizar cambios de envergadura, indicar explícitamente qué archivos se van a tocar y el motivo.
4. **Commits frecuentes y claros:** Al terminar cada tarea solicitada, realizar un commit en Git con un mensaje descriptivo y claro.
5. **Guía de estilo obligatoria:** Leer y seguir estrictamente `GUIA_ESTILO_ARMAS.md` antes de crear o retocar cualquier arma del juego (paletas de color, biseles, acento emisivo, niveles de valor y símbolo de reloj/engranaje).

---

## 5. Optimización y Rendimiento Móvil y PC
- **Render directo sin Bloom por defecto (2×–4× FPS en PC):** `EffectComposer`/`UnrealBloomPass` queda desactivado por defecto para renderizar en 1 sola pasada WebGL con MSAA por hardware y `alpha: false`, con botón opcional `Bloom Post-FX: OFF/ON` en `STATS` / `F3` (bloqueado a media resolución si se activa).
- **Resolución dinámica universal y `#crosshairCanvas` a 1×:** Arranca en `1.0` (máx. `1.25` en PC y `1.0` en móvil, escalado adaptativo hasta `0.75` si `avgMs > 21 ms`), `#crosshairCanvas` se dimensiona al tamaño CSS 1× y el bucle principal se pausa automáticamente cuando la pestaña está oculta (`document.hidden`).
- **Iluminación limpia y partículas sin fugas de VRAM:** Se eliminaron 2 luces direccionales extra de cámara que triplicaban el shader PBR por píxel; las partículas (`CrystalShard3D`, `DebrisParticle3D`, `SparkParticle3D`, `SmokeParticle3D`, `MuzzleFlashStar3D`) comparten geometrías unitarias y liberan sus materiales (`.dispose()`) al terminar.
- **HUD, controles móviles y cámara sin overhead:** `updateHUD()` y `Player3D.update()` cachean las referencias DOM (incluidos `#sniper-scope-overlay` y `#fps-crosshair`) y solo actualizan `camera.updateProjectionMatrix()` cuando cambia el FOV; se eliminó `backdrop-filter: blur(...)` de `.hud-chip`, `#joystick-base`, `.mobile-action-btn` y `.debug-panel` sobre el canvas WebGL, y `audio.js` evita advertencias de `AudioContext` antes del primer gesto del usuario.
- **Capa 2D ligera (`armas-2d.js`):** Resolución `dpr = 1`, tamaño cacheado por `resize`/`fullscreenchange` (sin `getBoundingClientRect()` por frame), gradientes del reloj cacheados y sin `shadowBlur` por frame.
- **Texturas Base64 WebGL-safe (`armas_2d_world_bundle.js` y `armas_glb_bundle.js`):** Carga instantánea sin errores CORS en `file://` y con `LinearFilter` sin mipmaps para texturas NPOT.
- **Materiales y Batching:** Conmuta PBR pesado a `MeshLambertMaterial` en modo móvil y fusiona mallas estáticas con material compartido (`optimizeWeaponMeshes`), protegiendo piezas dinámicas y compartidas (`isGLBMesh` / `isSharedGLBAsset`).
- **Monitor de Rendimiento:** Panel accesible con `STATS` o tecla `F3` (FPS, draw calls, triángulos, pixel ratio, modo PC/Móvil, Pistola 2D/3D y Bloom Post-FX).

---

## 6. Hoja de Ruta Ordenada (1 Objetivo Principal a la Vez)

### Regla diaria de trabajo
- Al iniciar cada sesión definimos **1 solo Objetivo Principal** con sus subtareas y dependencias.
- Cualquier idea nueva que aparezca durante el día se anota en el **Buzón de Ideas Futuras** (abajo) y solo se evalúa cuando el objetivo actual esté 100 % terminado y probado.

### Completado hoy (15/12/2026)
- [x] **Vida en porcentaje (`100%`)**: Salud del jugador en `100%` con barra táctica animada + estela de daño + colores por estado (verde/ámbar/rojo), botiquines de `+40%`, daño realista por arma (pistola, subfusil, fusil, escopeta, francotirador, plasma, puños y arma lanzada) y barra porcentual 3D optimizada sobre enemigos (`100 HP` Soldado Negro / `120 HP` Soldado Gris).
- [x] **Campaña de 8 Salas + Selector de Dificultad + Jefe Final + Modo Infinito por Sectores**:
  - **4 Dificultades** (`FÁCIL / NORMAL / DIFÍCIL / EXTREMO`) en el Menú Principal (ajustan botiquines, velocidad/HP/daño enemigo y multiplicador de monedas `×0.85` a `×1.80`).
  - **8 Salas arquitectónicas únicas** de 2 niveles con puerta Norte bloqueada por combate: `1. Patio Carmesí`, `2. Pasarela Cobalto`, `3. Cámara Ámbar`, `4. Núcleo Obsidiana`, `5. Bastión Esmeralda`, `6. Nexus Violeta`, `7. Forja Titán`, `8. Trono del Comandante`.
  - **Jefe Final (`COMANDANTE CRONAL`)** en Sala 8 (`1.28×` escala, `420 HP` base, armadura dorada, ráfagas en abanico + orbes de plasma, barra superior de Jefe `#boss-hud-bar`, suelta Cañón de Plasma y otorga `+120 🪙` escalados).
  - **Modo Infinito (`Sector 2, 3, 4...`)** al terminar la Sala 8 conservando arma/munición, restaurando `100%` vida + `+1` botiquín y subiendo dificultad y multiplicador de monedas (`×1.5`, `×2.0`, `×2.5`…).
- [x] **Economía de Recompensas Balanceada + Botón de Recargar `[F]`**: Monedas por cada baja (`+5` Soldado Negro / `+8` Soldado Gris Heavy / `+120` Jefe), cofre abierto (`+12`), sala despejada (`+20` a `+120`) y bono final de Sector, todo escalado por Dificultad × Sector con contador sincronizado `🪙` + aviso `+X 🪙` en vivo, más botón interactivo `RECARGAR [F]` y tecla `F` en PC.
- [x] **Escopeta de Combate (`shotgun`) — Sistema 2D Completo (FPS + ADS + Mundo 6 Caras)**:
  - Sprites FPS 2D con ambos brazos del protagonista y reloj cronal integrado (`imagenes/armas_2d/escopeta_idle_fps.png`, `escopeta_ads_fps.png`) + retroceso con acción de bombeo y cartuchos calibre 12 rojos en `armas-2d.js`.
  - Malla rígida 3D/2D de 6 caras en `game.js` (`escopeta_suelo.png`, `escopeta_suelo_der.png`, `escopeta_frente.png`, `escopeta_arriba.png`, `escopeta_abajo.png`) con gatillo 3D único centrado (cero doble gatillo) y empaquetada en Base64 (`armas_2d_world_bundle.js`, `0` errores CORS).
- [x] **Orientación exacta de armas en enemigos (`Enemy3D`)**: Calibración automática por cuaternión desde la pose real de `mixamorig:RightHand` en `idle` para `soldadoNegro` y `soldadoGris` (compatible con armas 2D `+Z` y armas 3D `.glb` `-Z`), dejando todas las armas derechas y apuntando hacia adelante.
- [x] **Subfusil Automático (`smg` — Subfusil Vector) — Sistema 2D Completo + Activo en Campaña**:
  - Añadido al botín de cofres (`CyberChest3D`), a soldados enemigos en Salas 1, 2, 3, 5 y 7, con ráfagas rápidas de 4 balas en `Enemy3D.shoot()` y soltado en `dropEnemyWeapon3D()`.
  - Sprites FPS 2D con ambos brazos del protagonista y reloj cronal integrado (`subfusil_idle_fps.png`, `subfusil_ads_fps.png`) con retroceso rápido en `armas-2d.js`.
  - Malla rígida 3D/2D de 6 caras en `game.js` (`subfusil_suelo.png`, `subfusil_suelo_der.png`, `subfusil_frente.png`, `subfusil_arriba.png`, `subfusil_abajo.png`) con gatillo único 3D centrado y empaquetada en Base64 (`armas_2d_world_bundle.js`, `0` errores CORS).

### Pendientes en orden
- [ ] **Sistema de armas 2D definitivo (una por una con ambos brazos + 6 caras + gatillo único 3D):**
  - [x] Pistola Táctica (`pistol`)
  - [x] Escopeta de Combate (`shotgun`)
  - [x] Subfusil Automático (`smg`)
  - [ ] Fusil de Asalto (`rifle`)
  - [ ] Francotirador (`sniper`)
  - [ ] Cañón de Plasma (`plasma`)
- [ ] **Monedas / economía completa:**
  - [x] Confirmar y balancear cómo se ganan monedas (enemigos, completar salas, cofres).
  - [ ] Terminar la tienda para gastar monedas en skins y armas.
  - [ ] Proteger el guardado del modo Invitado contra edición de `localStorage`.
  - [x] Revisar que los contadores de monedas (menú, mapa, tienda) siempre estén sincronizados.
- [ ] **Shop con skins para armas y personajes.**
- [ ] **Zona segura (Safe Zone).**
- [ ] **Compra de balas / munición** *(dejar para el final)*.

### Buzón de Ideas Futuras *(no implementar hasta cerrar lo anterior)*
- [ ] Editor de colores por bloques para personalización de armas.
- [ ] Armas legendarias con transformaciones mágicas / visuales.
- [ ] Tercer soldado animado (`enemigos/soldado_normal/soldado_mixamo.fbx`).
