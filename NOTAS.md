# Chrono Bullet - Notas del Proyecto

## 1. Descripción del Juego
**Chrono Bullet** es un shooter en primera persona (FPS) en 3D desarrollado sobre la web con estética limpia y estilizada (look sci-fi premium / acabado realista de motor 3D tipo Fortnite / Valorant como la pantalla de inicio) y mecánicas centrales basadas en el control y la dilatación del tiempo.

> **Decisión definitiva de armas (100 % 3D `.glb`):** Todas las 6 armas del juego (`pistol`, `smg`, `rifle`, `shotgun`, `sniper`, `plasma`) usan ahora sus modelos **3D `.glb`** por defecto en todo el juego (Tienda, Skins, Suelo, Enemigos y Primera Persona) con iluminación de estudio local, brazos/puños duales 3D, apuntado ADS calibrado por arma y compatibilidad completa con las Skins PBR. *(El modo 2D opcional sigue disponible como respaldo reversible en `F3` / `STATS` -> `Armas 2D/3D`).*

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
- **`modelos/pistola.glb`**, **`subfusil.glb`**, **`fusil.glb`**, **`escopeta.glb`**, **`francotirador.glb`**, **`canon_plasma.glb`**, **`cuchillo.glb`** (+ **`cuchillo.b64.js`**): Modelos 3D `.glb` optimizados (18k–22k triángulos para armas de fuego, ~578 polígonos para el Cuchillo Táctico extraído de `cuchilloGranada.blend`) con respaldo Base64 para carga sin errores CORS en `file://`.
- **`modelos/armas_glb_bundle.js`**: Paquete JS Base64 con los 6 modelos `.glb` para carga directa con `gltfLoader.parse()` sin errores de CORS en `file://`.
- **`armas/pistola.js`**, **`subfusil.js`**, **`fusil.js`**, **`francotirador.js`**, **`escopeta.js`**, **`canon_plasma.js`**: Módulos 3D procedurales de respaldo para las 6 armas del juego.
- **`firebase-auth.js`**: Módulo de conexión con Firebase (proyecto `chrono-bullet`): Auth (Google, Cuenta Chrono `<usuario>@chrono.local`) y Cloud Firestore (`users/{uid}`) para sincronización en la nube.
- **`br-buildings.js`**: Módulo arquitectónico híbrido 2D+3D v3 (`window.ChronoBRBuildingPack`): fachadas 2D HD `512×512` realistas para casas (con ventanas pintadas, cortinas, contraventanas, maceteros, ladrillo y cimiento de piedra) y edificios urbanos (*Hospital +*, *Policía*, *Chrono Market*, *Hotel Cronal*, Torre de Cristal, Reloj gigante), **puertas 3D interactivas** de doble hoja con manijas doradas que se abren al pasar, y **muebles 3D reales en batch** (sillas, mesas, escritorios, sofás, camas, mostradores, estanterías y bancos de parque).
- **`map-battle-royale.js`**: Gran Isla Battle Royale de `480 m × 480 m` estilo Free Fire (`window.ChronoBattleRoyaleMap`) con una **Gran Ciudad Cronal de 9 manzanas** en el centro (~`160×160 m` con Plaza del Reloj Cronal, Hospital con helipuerto, Estación de Policía, Chrono Market, Hotel Cronal, Distrito Financiero y Parque Central), 8 biomas alrededor, 3 lagos naturales, 64 spawns y **malla de navegación 2D + pathfinder A\*** (`navGrid` 2 m) con puertas talladas abiertas para que los bots rodeen paredes y crucen puertas sin atascarse.
- **`map-chrono.js`**: Módulo independiente de arquitectura híbrida 2D+3D (`window.ChronoMapEngine`): texturas 2D HD con relieve horneado (paredes metálicas remachadas, piso con circuitos cian y reloj romano, cajas tácticas Chrono, barreras amarillo/negro, barriles energéticos, reloj de pared con engranajes giratorios, tragaluz), escaleras metálicas reales 3D con colisión suave, plataforma central con escalones, sistema de portales luminosos por oleadas (piso y pasarelas altas) y Cofre Legendario central con recompensas (arma + 2 botiquines + munición).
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

### Completado (21/12/2026)
- [x] **Pulido visual completo de Battle Royale: UVs de edificios alineadas, carreteras limpias, piso interior cálido, pasto HD y 650 arbustos 3D (`v=20261221_br10`)**:
  - **UVs alineadas por altura real (`applyBuildingUV`):** los dinteles de puertas y antepechos de ventanas ya continúan exactamente la textura de piedra/zócalo/estuco/ladrillo del edificio sin aplastar ni duplicar franjas ni ventanas; letreros urbanos (`HOSPITAL +`, `CHRONO MARKET`, `POLICIA`, `HOTEL CRONAL`) centrados automáticamente en sus fachadas; hastiales triangulares rellenos y techos elevados `+0.22 m` para que las tejas no se asomen dentro del cielo raso.
  - **Carreteras 100 % libres de edificios:** ajustados los finales de las carreteras hacia Puerto, Ruinas, Base Militar y Barrio para que terminen en la entrada del POI y jamás crucen por dentro de una casa.
  - **Piso interior realista:** baldosas cerámicas en tonos piedra cálida con boquilla oscura (sin blanco quemado).
  - **Pasto HD (`512×512`) y `650` arbustos frondosos 3D:** nueva textura de césped con miles de briznas direccionales, micro-sombras y tierra, más arbustos compuestos de 5 lóbulos frondosos (con brotes/flores) en praderas, bordes de caminos y Parque Central. Verificado visualmente por fuera y por dentro en `http://localhost:8088/` con `0` errores de consola.
- [x] **Gran Ciudad Central estilo Free Fire (`480×480 m`), Casas 2D + Puertas y Muebles 3D, Pathfinding A\* y Muerte en Tormenta para Bots (`v=20261221_br8`)**:
  - **Gran Ciudad Cronal en el centro (`~160×160 m`, 9 manzanas con cuadrícula de calles 3×3):** Plaza del Reloj Cronal (torre central de 3 pisos con 4 relojes gigantes y anillos giratorios), Hospital Cronal con helipuerto `H`, Estación de Policía, *Chrono Market*, *Hotel Cronal*, Distrito Financiero (rascacielos de cristal), Barrio Ladrillo, Mercado Central y Parque Central con fuente y bancos 3D (~26 edificios/casas transitables solo en la ciudad + 8 biomas alrededor + 3 lagos).
  - **Híbrido Casas en 2D HD + Puertas y Muebles en 3D (`br-buildings.js` v3):** fachadas ligeras en 2D `512×512` (ventanas pintadas, contraventanas, cortinas, maceteros, ladrillo y letreros urbanos), **puertas 3D reales de doble hoja con manijas** que se abren suavemente al acercarse jugador o bots (con culling a `95 m`), y **muebles 3D interiores en batch** (sillas, mesas de comedor/café, escritorios de oficina, sofás, camas, mostradores, estanterías y bancos de parque).
  - **IA de Bots sin choques ni vueltas en círculos (`navGrid` 2 m + A\* acotado):** `map-battle-royale.js` hornea un mapa de obstáculos/paredes con todas las puertas, puentes y hangares abiertos; `game.js` (`brResolvePathWaypoint`) enruta a los bots alrededor de edificios y a través de las puertas tanto al huir de la tormenta como al saquear cofres o combatir.
  - **Bots mueren de verdad con la zona:** daño letal real cada segundo en `updateBattleRoyale()` para todo bot fuera de la tormenta (sin aturdirlos para que sigan corriendo, escalando con la distancia y actualizando al instante `VIVOS` y `checkVictory()`).
  - **Rendimiento verificado en vivo:** `67` draw calls, `341k` triángulos, `30 FPS` en renderizado software (`60+ FPS` en GPU real) y **`0` errores de consola**.
- [x] **Mega-Expansión Battle Royale: Gran Isla `420×420 m` (9 secciones), Casas Realistas HD, Cofres Rediseñados y 38 Bots Inteligentes (`v=20261221_br7`)**:
  - **Gran Isla de `420 m × 420 m` con 9 secciones estilo Fortnite / Free Fire:** *Ciudad Cronal* expandida al centro (torre de cristal, edificio corporativo, Chrono Market, apartamentos, casas, aceras, faroles, carros y Monolito), *Aldea Rural* (4 cabañas de troncos + torre), *Granja El Molino* (granero rojo, silo, molino giratorio, maizal y tractor), *Colina Observatorio* (búnker 2 pisos + radar 3D), *Villa del Lago* (casas vacacionales junto al Lago Esmeralda), *Complejo Ruinas* (Arco Cronal + 3 casas Pochinok), *Barrio Residencial* (8 casas de colores, cercas blancas, buzones y fuente), *Puerto Contenedores* (muelle, 9 contenedores y 2 grúas) y *Base Militar* (2 hangares metálicos enormes transitables + torre), más 3 lagos naturales.
  - **Casas mucho más realistas (`br-buildings.js` v2):** fachadas 2D `512×512` con estuco, grietas, ladrillo residencial, esquineros de piedra, manchas de lluvia, medidores, contraventanas con lamas, jardineras con plantas bajo las ventanas, faroles cálidos en las puertas, marquesinas, chimeneas de ladrillo y equipos AC en azoteas.
  - **Cofres 3D mejorados (`CyberChest3D`):** texturas ornamentales grabadas con remaches y filigrana Chrono, diferenciación visual completa entre Estándar (azul marino/marfil/cian) y Legendario (oro 24K/carmesí/corona + aura dorada vertical y anillo luminoso en el suelo).
  - **38 Bots inteligentes en PC (`39 VIVOS` / 22 bots en móvil):** buscan y abren cofres físicamente (`chest.open(bot)`), recogen mejores armas/rarezas del suelo, cargan hasta 2 armas y **cambian de arma dinámicamente** según la distancia de combate (`Enemy3D.equipWeapon()`), disparan también con Cañón de Plasma, se curan con botiquines y sueltan su rareza real al caer.
  - **Optimización de rendimiento en isla grande:** culling por distancia en Battle Royale para armas del suelo (`85 m`), cofres (`120 m`) y bots lejanos (`165 m`) + LOD de animaciones/LOS (> `85 m`), bajando los draw calls de `251` a `72` (`-71%`) y triángulos en `-58%` con `0` errores de consola.
- [x] **Colisiones corregidas + Biomas diferenciados (Aldea Rural de cabañas, Ciudad Cronal urbana y 2 Lagos naturales) (`v=20261221_br4`)**:
  - **Escaleras abiertas por debajo (`openUnder: true` en `game.js`):** ya se puede caminar y disparar libremente por debajo de la parte alta de las escaleras (sin pared invisible), y ninguna escalera cruza calles.
  - **Puertas y ventanas 100 % sólidas:** los dinteles superiores de puertas y ventanas tienen colisión sólida (`solid = true`), y las ventanas llevan antepecho alto (`1.25 m`) + parteluz sólido central (puedes disparar por ellas pero ni jugador ni balas atraviesan el marco ni los dinteles).
  - **2 Lagos naturales interiores:** *Lago del Bosque* (NO, con muelle pesquero de madera y cofre) y *Lago Esmeralda* (SE, con puente de madera transitable y juncos).
  - **Aldea Rural (Norte, cero asfalto):** 3 cabañas de troncos de madera con cimiento de piedra, porche, techo a dos aguas de tejas, cercas rústicas, torre de madera, cabaña aislada en el bosque NE y caminos de tierra.
  - **Ciudad Cronal (Centro):** zona urbana con 3 edificios transitables (2 de 2 pisos con azotea + 1 comercial), calles asfaltadas limitadas al eje urbano (Ciudad ↔ Puerto/Sur), plaza del Monolito Cronal y vehículos.
- [x] **Isla Battle Royale mejorada a nivel Blood Strike / Free Fire (`map-battle-royale.js`, `v=20261221_br3`)**:
  - **Cielo degradado con Sol y nubes (`SkyDome`)**, océano turquesa animado y terreno suave con textura de grano 2D (sin facetado poligonal).
  - **Red de carreteras asfaltadas en cinta 3D nítida (1 solo draw call):** cruz + anillo perimetral conectando los 5 POIs con bordes blancos y línea amarilla discontinua real, puestos de control viales, barreras amarillo/negro y camionetas/camiones militares como cobertura.
  - **5 POIs tácticos con edificios transitables, ventanas abiertas y escaleras reales (cero rampas planas):** *Base Cronal* (edificio de mando 2 pisos + escalera real + Monolito Cronal giratorio), *Hangar Militar* (hangar corrugado abierto + torre de vigía con escalera), *Colina Observatorio* (búnker de concreto 2 pisos + escalera + radar 3D giratorio), *Puerto Contenedores* (muelle + patio CQB de contenedores corrugados `CB-01`/`CB-04`/`PORT-7`/`MIL-9` + grúa pórtico amarilla) y *Complejo Ruinas* (2 casas tácticas transitables con ventanas + escalera a azotea + arco cronal dorado).
  - **Árboles con texturas de follaje frondoso y corteza** + **batching estático** por material para rendimiento estable en PC y móvil (`0` errores de consola).

### Completado (20/12/2026)
- [x] **Salas híbridas 2D+3D (Bóveda Cronal), Escaleras reales, Portales de oleadas y Cofre Legendario central (`map-chrono.js`, `v=20261220_2`)**:
  - **Arquitectura 2D+3D optimizada:** paredes azul-acero remachadas con columnas LED cian, piso industrial con circuitos cian y reloj romano incrustado, techo con tragaluz de vidrio y vigas iluminadas, reloj gigante con manecillas y engranajes giratorios sincronizados a `timeScale` sobre la puerta Norte verde con flechas `>>>`, plataforma central con 4 escalones, cajas tácticas Chrono, barreras amarillo/negro y barriles energéticos cian (fusionados por batching + `MeshLambertMaterial` para 60 FPS).
  - **Escaleras reales en lugar de rampas:** 13 peldaños 3D metálicos por tramo con zancas y barandas tubulares + superficie inclinada continua invisible para caminar e IA sin trabarse.
  - **Oleadas desde portales luminosos:** portales cian giratorios en muros de piso y pasarelas altas; los enemigos emergen escalonadamente con chispas cronales y en Salas 3–7 se dividen en 2 oleadas.
  - **Cofre Legendario al terminar la ola:** al eliminar al último enemigo, los portales se cierran, aparece el Cofre Legendario dorado en la plataforma central con haz de luz (suelta arma + 2 botiquines verdes + caja de munición dorada) y se abre la puerta verde hacia la Zona Segura.
- [x] **Disparo continuo al mantener clic izquierdo + Inventario de 5 casillas + Cuchillo 3D + Rueda del ratón (`v=20261220_1`)**:
  - **Disparo continuo mantenido:** mantener presionado clic izquierdo (y botón táctil de disparo en móvil) dispara de forma automática según la cadencia de cada arma (`smg 0.095s`, `rifle 0.135s`, `pistol 0.22s`, `shotgun 0.58s`, `plasma 0.62s`, `sniper 0.85s`, `knife 0.34s`), deteniéndose limpiamente al soltar, pausar o salir de Pointer Lock.
  - **Inventario táctico de 5 casillas (`#hud-hotbar`):** 5 casillas Chrono dorado/cian en la parte inferior central (Casilla 1: Cuchillo Táctico, Casilla 2: Arma inicial, Casillas 3–4: libres para armas recogidas del suelo/cofres, Casilla 5: Botiquín sincronizado con `[Q]` y Zona Segura). Se conserva entre salas, Zona Segura y Sectores.
  - **Cuchillo 3D (`modelos/cuchillo.glb` + `modelos/cuchillo.b64.js`):** extraído de `cuchilloGranada.blend`, sostenido con el guante Chrono derecho (`pose_pistol` a una mano), con animación de corte diagonal alternado (`75` de daño cuerpo a cuerpo, alcance `3.25 m`, aturdimiento y chispas) y sonido metálico `playKnifeSlash()` en `audio.js`.
  - **Botiquín 3D equipable y cambio rápido:** rueda del ratón (`wheel`) cicla entre casillas ocupadas, teclas `1`–`5` o toque/clic seleccionan cualquier casilla directamente; clic izquierdo con Botiquín equipado cura `+40` de vida.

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
- [x] **Comportamiento realista sin munición (`0 / 0`)**: Al agotarse las balas, el arma permanece visible en las manos (tanto en armas 2D como 3D), al intentar disparar suena el clic vacío y sale humo visible por la boca del cañón (`onDryFire` en `armas-2d.js` + `SmokeParticle3D` en `game.js`), y aparece el aviso táctico **`SIN MUNICIÓN`** en pantalla (`#hud-no-ammo-alert` + placa de munición en rojo). Solo pasas a puños si lanzas el arma (`G`/`E`) o la cambias por otra con balas.
- [x] **Fusil de Asalto M4 (`rifle`) — Sistema 2D Completo (FPS + Mira Reflex Holográfica ADS + Mundo 6 Caras)**:
  - Sprites FPS 2D con ambos brazos del protagonista y reloj cronal con manecillas cian (`fusil_idle_fps.png`, `fusil_ads_fps.png`) + retícula holográfica dinámica proyectada dentro de la ventana transparente de la mira reflex en `armas-2d.js`.
  - Malla rígida 3D/2D de 6 caras en `game.js` (`fusil_suelo.png`, `fusil_suelo_der.png`, `fusil_frente.png`, `fusil_arriba.png`, `fusil_abajo.png`) con ventana reflex abierta, gatillo único 3D centrado y empaquetada en Base64 (`armas_2d_world_bundle.js`, `0` errores CORS).
- [x] **Rifle Francotirador Pesado (`sniper`) — Sistema 2D Completo + Acabado Mate Estilo Motor 3D**:
  - Sprites FPS 2D estilo Valorant/Fortnite con ambos brazos del protagonista y mira telescópica circular transparente (`franco_idle_fps.png`, `franco_ads_fps.png`) con retícula Mil-Dot dinámica en violeta/cian, viñeta óptica y zoom real en `armas-2d.js`.
  - Malla rígida 3D/2D de 6 caras en `game.js` (`franco_suelo.png`, `franco_suelo_der.png`, `franco_frente.png`, `franco_arriba.png`, `franco_abajo.png`) con guardamonte limpio, gatillo único 3D centrado y empaquetada en Base64 (`armas_2d_world_bundle.js`, `0` errores CORS).
  - **Calibración mate de motor 3D (`bakeEngineSprite`):** horneado al cargar para todas las armas 2D en primera persona (suaviza el exceso de brillo/contraste IA y armoniza con la luz diurna de la arena sin costo de FPS).

- [x] **Decisión Definitiva: Sistema 100 % Armas 3D (`.glb`) en Todo el Juego (`v=20261216_7`)**:
  - **Modo 3D activado por defecto** (`window.CHRONO_2D_WEAPONS.enabled = false` en `armas-2d.js`; botón `Armas 2D/3D: 3D` en `F3` / `STATS`) para coherencia total 360° entre Tienda, Skins, Suelo, Enemigos y Primera Persona (cero caras traseras planas y compatibilidad real con todas las Skins PBR).
  - **Iluminación de estudio FPS local (`cameraPitchObject`):** luz principal cálida (`viewmodelKeyLight`) + luz de contorno reactiva a la skin activa (`viewmodelRimLight`) de rango corto (~1.5 m) para que las 6 armas 3D luzcan en tus manos igual de nítidas que en el pedestal de la Tienda.
  - **Brazos y puños duales 3D esculpidos (`getSharedHandMaterials` / `addPlayerHandsToWeapon`):** guantes y puños duales redondeados con agarre táctico a dos manos en las 6 armas y golpes izquierdo/derecho alternados al ir desarmado.
  - **Apuntado ADS 3D suave calibrado por arma (`FPSPlayer.WEAPON_3D_PROFILES`) + Animaciones de recarga/equipado:** transición suave `adsBlend` con inclinación táctica al recargar, centrado exacto de `fusil.glb` (`+22 mm`) y `subfusil.glb` (`-6 mm`), retícula holográfica cian/roja despejada sobre las miras del SCAR y Vector, y nueva mira óptica telescópica Mil-Dot limpia para el Francotirador 3D sin clipping del tubo.
  - **Reloj Cronal 3D en el Fusil SCAR (`modelos/fusil.glb` + `modelos/armas_glb_bundle.js`):** modelado en Blender 5.2 (bisel de 14 dientes en bronce, esfera oscura, anillo cian emisivo, 12 marcadores dorados y manecillas 10:10) reemplazando el molde borroso original del flanco izquierdo.
  - **Ajuste exacto en enemigos y suelo:** offsets por arma en la palma de `soldadoNegro` y `soldadoGris` + centrado simétrico de las 6 armas `.glb` sobre el aro luminoso de `GroundWeapon3D`.
- [x] **Auditoría y corrección anti-atasco de las 8 salas (`v=20261217_2`)**: Corregidos los 2 enemigos de Sala 5 que nacían atrapados dentro de las cuñas de las rampas gemelas (reubicados a campo abierto), más solapamientos con bloques/barandas en Salas 5, 6 y 8 (`0` solapamientos en las 8 salas), y red de seguridad en tiempo real `ejectFromRampUnderWedge` para que ningún enemigo pueda quedar atrapado bajo una rampa tras empujones o combate.

- [x] **Tienda 3D Pulida + Protección de Guardado Local de Invitado (`v=20261217_3`)**:
  - **Bóveda firmada anti-trampa (`chrono_guest_vault_v1` + copia sombra `chrono_guest_shadow_v1`):** reemplaza las claves editables en texto plano (`chrono_coins`, `chrono_unlocked_weapons`, etc.) con migración transparente sin perder monedas previas, firma de integridad de 64 bits ligada al dispositivo y defensa activa ante edición en DevTools / `storage`.
  - **Reloj cronal 3D siempre nítido bajo cualquier Skin (`applySkinTintToClonedMaterial`):** excluye `reloj_esfera`, `reloj_cristal` y `reloj_aguja` del teñido emisivo de `Gold Legend`, `Vortex Void`, `Matrix Hacker` e `Inferno Crimson` para que las manecillas jamás se quemen ni desaparezcan.
  - **UI de Tienda más limpia:** eliminada la doble caja redundante de `ADQUIRIDO` en artículos ya comprados y verificadas las 3 pestañas (`ARSENAL`, `SKINS`, `SUMINISTROS`) con rotación 360° y `0` errores.
- [x] **Sistema de Skins Independientes por Arma (`weaponSkins`) + Shader PBR por Zonas + Soporte para Modelos 3D Legendarios (`v=20261217_4`)**:
  - **Skin individual por arma:** cada una de las 6 armas guarda su propia skin independiente dentro de la bóveda firmada (`ws` en `chrono_guest_vault_v1`) y Firestore, con selector de 6 armas arriba en la pestaña `SKINS` (`#shop-skin-weapon-bar`) + botón opcional `APLICAR A TODAS LAS ARMAS`.
  - **Enemigos y suelo limpios:** los enemigos y armas en el suelo llevan siempre el acabado base (`skin_default`); al recoger un arma en partida adopta automáticamente la skin equipada para esa arma (con balas, luz de contorno y HUD sincronizados).
  - **Shader PBR inteligente por zonas (`fortniteShaderPatch` `fnSkinMode 1..4`):** reemplaza el antiguo teñido plano por separación real entre cuerpo oscuro/obsidiana, filos metálicos y venas de energía emisiva manteniendo siempre nítido el reloj cronal 3D.
  - **Cargador bajo demanda (`loadCustomSkinGLB`):** preparado para enchufar futuras skins 3D legendarias con su propio archivo `.glb` (`modelUrl` / `modelUrls` y `weaponOnly` en `SKINS_DATA`) sin sobrecargar el arranque.
- [x] **Sistema Unificado de 6 Miras Ópticas ADS por Arma + Paquete Turbo de Optimización FPS (`v=20261217_m4`)**:
  - **6 ópticas Chrono reales al apuntar (`#weapon-optic-overlay`):** mirando *a través* del lente real de cada arma (eliminando por completo el problema de mirar por encima de cajas sólidas 3D) sin tocar `WEAPON_GLB_CONFIG` ni las manos 3D de Claude: **Pistola** (*Mira Reflex Compacta*), **Subfusil** (*Mira Holográfica Rapid-Fire*), **Fusil** (*Mira Óptica 4X / Telemetría* con chevrón y escala BDC), **Escopeta** (*Mira de Dispersión Temporal* con arcos reactivos al retroceso), **Francotirador** (*Mira Telescópica 8X* con esfera de reloj en **números romanos `I–XII`** y estadiametría) y **Cañón de Plasma** (*Óptica de Carga Magnética* con 5 pares de barras sincronizadas en vivo con las balas). Incluye paralaje óptico por ratón, retroceso y cambio de color cian → carmesí al fijar enemigo.
  - **Optimización profunda anti-tirones y 60 FPS:**
    - Reducción de `8` luces `PointLight` dinámicas → **`1` luz constante en cámara** (eliminando `PointLight` de cofres y armas caídas para erradicar los freezes por recompilación WebGL al matar enemigos o soltar armas).
    - **Sombras estáticas horneadas 1 vez por sala** (`renderer.shadowMap.autoUpdate = false`) + **sombras de contacto ligeras** bajo los pies de los soldados (cero skinning doble en el shadowMap cada frame).
    - **Fusión estática (batching)** de bloques de la arena (`~75 → ~10` draw calls) y sub-mallas `.glb` por material (`~25 → ~6` draw calls; omitiendo micro-piezas del reloj en armas lejanas de enemigos), materiales `MeshLambertMaterial` cacheados para muros/puerta/soldados normales, omisión de 23 PNG 2D inactivos al arrancar, sondeo de IA enemiga escalonado (~9 Hz) sin costo en Bullet-Time, congelado de render WebGL en Pausa y resolución dinámica ágil (`0.65..1.0`).
  - **Arranque ultra-rápido al pulsar `JUGAR` (`v=20261217_m8`, ~5 s → ~0.28 s):** carga prioritaria (`loadSingleWeaponGLB` solo pistola + arma equipada al iniciar y resto diferido en segundo plano), decodificación Base64 nativa asíncrona (`decodeBase64Fast`), `renderer.setSize` al tamaño real desde el arranque (cero reasignación de swapchain), `scene.fog` inicializada desde el arranque y **pre-calentamiento completo de shaders y texturas GPU en el menú** (`scheduleBackgroundGPUWarmup`).

- [x] **Zona Segura 3D + Terminal de Suministros + Escudo + Economía Rebalanceada + Nuevo HUD Chrono Dorado/Cian (`v=20261217_m10`)**:
  - **Zona Segura 3D (`ZONA SEGURA · REFUGIO CRONAL`, `loadSafeZone`):** refugio intermedio de 18 m × 22 m sin enemigos y en tiempo real (`timeScale = 1.0`) entre las salas de combate (Salas 1→2 hasta 7→8), con **Terminal de Suministros 3D** interactiva (`[E]` de cerca, `[B]` en cualquier punto del refugio o clic en el aviso) y puerta Norte abierta para desplegar a la siguiente sala conservando compras, arma, munición, vida y escudo.
  - **Terminal de Suministros (`#safe-zone-shop-modal`):** permite comprar **Caja de Munición** (`65 🪙` estándar / `110 🪙` Francotirador y Cañón de Plasma: rellena cargador + `+2` cargadores a reserva), **Botiquín Táctico** (`120 🪙`, `+1` a la mochila hasta 5), **Célula de Escudo** (`95 🪙`, `+50` Escudo) y **Recarga Integral** (`180 🪙`, restaura `100/100` Escudo y `100/100` Vida).
  - **Sistema de Escudo (`ESCUDO: 100 / 100`):** barra energética azul-cian sobre la vida (`VIDA: 100 / 100`); absorbe el daño antes de tocar la salud (con destello azul eléctrico en pantalla), se conserva entre salas/Zona Segura y arranca según dificultad (`100 / 100 / 75 / 50`).
  - **Economía rebalanceada:** precios de Tienda subidos (`Escopeta 450`, `Subfusil 650`, `Fusil 950`, `Francotirador 1,500`, `Cañón de Plasma 2,600`; Skins `600 / 850 / 950 / 1,800`; Botiquín extra `220`) y recompensas en partida reducidas (bajas `+2` Negro / `+4` Gris / `+45` Jefe, cofres `+5`, salas `+8..+50`, bono de sector `+25..+105`, multiplicadores `×0.75..×1.55` y `+0.25`/sector) con formato de miles (`1,647`).
  - **Nuevo HUD de Combate Chrono Dorado/Cian:** rediseñado fielmente según la referencia de Eliecer con marcos biselados en oro antiguo (`.chrono-gold-frame`), placa superior izquierda con engranaje/calavera/reloj/monedas y píldora circular de Bullet-Time, banner superior ornado con engranajes (`#room-banner`), bloque inferior izquierdo de `ESCUDO` + `VIDA` + tira de `MOCHILA [Q]`/`ESC`, y tarjeta dorada inferior derecha del arma equipada con siluetas SVG dinámicas para las 6 armas + puños.

- [x] **Skins 3D exclusivas de la Escopeta (4 modelos `.glb` de Claude + mejora 4K PBR en Blender 5.2 `v=20261218_s3` + cargador optimizado `v=20261218_m1`)**:
  - **4 modelos `.glb` en `modelos/skins/`:** `escopeta_gold.glb`, `escopeta_vortex.glb`, `escopeta_matrix.glb` y `escopeta_inferno.glb` (fuera de `armas_glb_bundle.js`, con origen/escala/gatillo intactos para `pose_shotgun` y relojes 3D intactos `reloj_bisel_*`, `reloj_esfera_*`, `reloj_aguja_*`, `reloj_anillo_*`).
  - **Mejora de textura y color en Blender 5.2 (18 dic):** re-empacado UV dedicado por escopeta (`~4×` más densidad real de píxeles frente al atlas compartido de 6 armas), horneado desde las texturas originales **4K (`4096×4096`)** de `skinsArmas/skins escopeta.glb`, mapa PBR `Metallic/Roughness` rescatado (separando empuñaduras mate de metales pulidos), **Oclusión Ambiental (AO)** horneada en Cycles, **Normal Map** de relieve táctil, limpieza de manchas de color de Tripo3D y gradación de color + emisivos dedicados por skin (`Gold Legend` oro 24k + marfil + nogal, `Vortex Void` obsidiana cósmica + violeta/cian, `Matrix Hacker` grafito táctico + circuitos verde neón, `Inferno Crimson` hierro volcánico + carmesí metálico + magma incandescente).
  - **Cargador `loadCustomSkinGLB` optimizado:** reutiliza `getSharedGLBLoader()`, lee `KHR_materials_emissive_strength` (que Three.js r128 ignora por defecto) para iluminar las agujas y anillos emisivos de `Vortex`, `Matrix` e `Inferno`, aplica `LinearEncoding` + anisotropía en `map` y `emissiveMap`, fusiona sub-mallas por material (`15 → 5` draw calls), precarga automáticamente la skin 3D equipada al arrancar/equipar, actualiza `player.updateViewWeaponModel()` y la Tienda al instante, y usa respaldos `.b64.js` inyectados solo bajo demanda si el juego se abre vía `file://` (cero errores CORS y cero peso extra en `http://`).
  - **Tienda (`SKINS`):** la insignia dorada `MODELO 3D EXCLUSIVO` ahora se muestra exactamente cuando el arma seleccionada tiene modelo `.glb` propio (Escopeta), y `SHADER PBR POR ZONAS` para el resto.

- [x] **Skins 3D exclusivas de la Pistola Táctica (4 modelos `.glb` + relojes 3D con agujas animadas y FX vivos `v=20261218_p2`)**:
  - **4 modelos `.glb` en `modelos/skins/`:** `pistola_vortex.glb`, `pistola_matrix.glb`, `pistola_inferno.glb` y `pistola_gold.glb` (+ respaldos `.b64.js` bajo demanda para `file://`), extraídos de `skinsArmas/skinPistola.glb`, enderezados (yaw/pitch/roll), optimizados a ~26k triángulos y alineados al gatillo y empuñadura de `modelos/pistola.glb` para encaje exacto con `pose_pistol`.
  - **Repintado PBR por zonas 3D fiel a la lámina de referencia:** corregidos los errores de mezcla de Tripo3D (empuñadura verde en `Vortex` → rayos violeta eléctrico; corredera dorada y empuñadura morada en `Matrix` → acero titanio cepillado + armazón carbono mate + trazos PCB verde neón; mira reflex de `Matrix`/`Inferno` con carcasa oscura y solo cristal interior iluminado; `Gold Legend` oro 24k filigrana + armazón inferior marfil nacarado), horneando atlas dedicados `1536×1536` desde 4K con AO de Cycles, `Metallic/Roughness`, Normal Map y emisivos.
  - **4 relojes 3D fieles a la referencia empotrados al ras en ambos costados + efectos vivos (`updateSkinFX`):** bisel de estrella en 4 picos en `Vortex`, bisel táctico con anillo verde neón en `Matrix`, biseles ornamentados de 4 asas en `Inferno` y `Gold`, cada uno con **2 mini-engranajes 3D traseros enlazados**, esferas `512×512` dedicadas, agujas pivoteadas en el centro del reloj (giran al tiempo cronal real) y anclas `fx_<tipo>_{boca,reloj_izq,reloj_der}`.

- [x] **Pulido Final Limpio Opción 1 en las 20 skins (Pistola `p4`, Vector `v3`, Escopeta `s8`, Francotirador `f6` y Cañón de Plasma `c3` + vitrina calibrada `game.js?v=20261218_m12`)**:
  - **Diseño limpio estilizado (cero ruido arrugado y cero blanco quemado):** restauradas las texturas limpias horneadas desde 4K (`Normal Map` nítido `0.50` solo con grabados reales), calibradas las luces de la vitrina en `ensureShopShowcase3D()` y los aros/esferas de relojes para que nunca se quemen a blanco, y refinado `Gold Legend` a oro 24k satinado limpio (`roughness 0.28–0.74`, champán dorado suave sin manchas blancas).

- [x] **Skins 3D exclusivas del Subfusil Vector (`smg`, `v=20261218_v1`), Mejora PBR+FX del Francotirador (`sniper`, `v=20261218_f4`) y Mejora Final PBR+FX de las 4 Escopetas (`shotgun`, `v=20261218_s6`)**:
  - **Subfusil Vector (`modelos/skins/subfusil_{vortex,matrix,inferno,gold}.glb` + `.b64.js`):** extraídos de `skinsArmas/skinsVector.glb`, enderezados (giro 3/4 de ~35° corregido y alineados a `modelos/subfusil.glb` para `pose_smg`), repintados PBR desde 4K con AO de Cycles + Normal Map + emisivos fieles a la lámina de referencia (`Vortex` cristales obsidiana-violeta + reloj estrella 4 picos, `Matrix` titanio gris + circuitos PCB verde neón + reloj digital, `Inferno` carmesí forjado + grietas de magma + 2 mini-engranajes, `Gold Legend` oro 24k + marfil + nogal + gema cian + 2 mini-engranajes), todos con agujas cronales animadas y anclas `fx_` (`rayo`, `datos`, `fuego`, `brillo`).
  - **Francotirador Pesado (`modelos/skins/francotirador_{vortex,matrix,inferno,gold}.glb` + `.b64.js`):** mejorados en Blender 5.2 manteniendo intacto el encaje `pose_sniper` y las anclas `fx_`, con texturas PBR + AO + Normal Map, lentes frontales de mira iluminados por skin, zonas fieles a la lámina (incluyendo campana de mira y guardamanos en marfil + nogal en `Gold Legend`, y magma en cargador + 2 mini-engranajes en `Inferno`) y relojes 3D empotrados al ras con agujas cronales animadas.
  - **Escopeta Pesada (`modelos/skins/escopeta_{vortex,matrix,inferno,gold}.glb` + `.b64.js` — solo las 4 skins principales):** actualizadas a la lámina de referencia con reloj estrella 4 picos en `Vortex`, circuitos PCB y reloj digital en `Matrix`, bisel + 2 mini-engranajes traseros en `Inferno` y `Gold` (más destello cian en culata de `Gold Legend`), agujas cronales animadas (`reloj_aguja_h/m/s_izq/der`) y anclas de partículas vivas `fx_`.

- [x] **Skins 3D exclusivas del Cañón de Plasma (4 modelos `.glb` + bobinas espirales PBR + relojes portal con agujas cronales y FX vivos `v=20261218_c3`)**:
  - **4 modelos `.glb` en `modelos/skins/`:** `canon_plasma_vortex.glb`, `canon_plasma_matrix.glb`, `canon_plasma_inferno.glb` y `canon_plasma_gold.glb` (+ respaldos `.b64.js` bajo demanda para `file://`), extraídos de `skinsArmas/skinsDeCañonDePlasma.glb`, enderezados (~-39° yaw corregido), decimados a 26k triángulos y alineados a `modelos/canon_plasma.glb` (`X=[-0.50,+0.50]`) para encaje exacto con `pose_plasma`.
  - **Repintado PBR por zonas 3D fiel a la lámina de referencia:** bobinas helicoidales emisivas con anillos metálicos de contención separados (`Vortex` obsidiana-amatista + plasma violeta eléctrico, `Matrix` titanio gris cepillado + plasma verde esmeralda, `Inferno` armadura carmesí forjada + hierro volcánico + plasma magma naranja-ámbar, `Gold Legend` oro 24k satinado + inserto champán dorado + empuñadura/culata en nogal oscuro + plasma dorado solar), con texturas dedicadas `1536×1536` horneadas desde 4K + AO de Cycles + `Metallic/Roughness` + Normal Map limpio (`Opción 1`).
  - **Relojes portal 3D al ras + 2 mini-engranajes traseros + efectos vivos (`updateSkinFX`):** esferas portal luminosas en ambos flancos con agujas cronales pivoteadas en su centro (avanzan/frenan con Bullet-Time), 2 mini-engranajes asentados sobre la superficie local curva y 4 anclas de partículas (`fx_<tipo>_{boca,cargador,reloj_izq,reloj_der}`).
- [x] **Skins 3D exclusivas del Fusil de Asalto (`rifle`, 4 modelos `.glb` + relojes cronales animados + FX vivos `v=20261218_r1`) — ¡6 DE 6 ARMAS / 24 DE 24 SKINS COMPLETAS!**:
  - **4 modelos `.glb` en `modelos/skins/`:** `fusil_vortex.glb`, `fusil_matrix.glb`, `fusil_inferno.glb` y `fusil_gold.glb` (+ respaldos `.b64.js` bajo demanda para `file://`), extraídos de `skinsArmas/skinsRifleDeAsalto.glb`, enderezados (~22°–31° yaw y pitch del riel corregidos), decimados a 26k triángulos y alineados al riel y eje central de `modelos/fusil.glb` (`X=[-0.50,+0.50]`, `railZ=+0.317`) para encaje limpio con `pose_rifle`.
  - **Acabado Opción 1 (satinado limpio, sin ruido artificial ni blancos quemados):** `Vortex Void` (cristales obsidiana-violeta facetados + rayos en cargador curvo + reloj estrella de 4 puntas), `Matrix Hacker` (grafito-titanio mate + circuitos PCB verde esmeralda en guardamanos, cargador y boca + reloj digital verde), `Inferno Crimson` (carmesí forjado + cargador de hierro volcánico con grietas de magma + respiraderos y tubería naranja fundido + reloj 4 asas + 2 mini-engranajes dorados) y `Gold Legend` (oro 24k satinado grabado + incrustaciones champán dorado + empuñadura/carrillera en cuero nogal + gema cronal cian + reloj 4 asas + 2 mini-engranajes dorados).
  - **Conectado en `SKINS_DATA` (`rifle`) y `index.html` (`game.js?v=20261218_m13`), junto con el pulido Opción 1 de las 20 skins previas (Pistola `p4`, Vector `v3`, Escopeta `s8`, Francotirador `f6`, Plasma `c3`).**

### Pendientes en orden
- [x] **Sistema de armas definitivo (6 / 6 armas en 3D `.glb` con reloj cronal, brazos 3D, iluminación FPS y apuntado ADS):**
  - [x] Pistola Táctica (`pistol` — versión Pro de Claude: corredera negro brillante, armazón negro grafito, bronce avivado a dorado, circuitos cian vivos emisivos, líneas 3D cian + dorada a lo largo de la corredera y reloj en cápsula en ambos lados; la versión marfil anterior quedó en `_pruebas_claude/respaldo_antes_armas_nuevas/pistola.glb`)
  - [x] Escopeta de Combate (`shotgun` — actualizada con `escopeta_mejorada.glb` de Claude: negro reluciente original, bronce avivado a dorado, líneas cian emisivas y reloj cronal 3D en ambos lados)
  - [x] Subfusil Automático Vector (`smg` — actualizado con `subfusil_mejorado.glb` de Claude: grabados dorados, curvas cian emisivas y reloj cronal 3D en ambos lados)
  - [x] Fusil de Asalto SCAR (`rifle` — versión negra Pro de Claude (`fusil_mejorado.glb`): cuerpo arena pasado a negro brillante, líneas cian emisivas y filos dorados en 3D a ambos lados, anillos dorados en el cañón y reloj en cápsula (el mismo de las demás armas: aro dorado, esfera marfil, cristal y carcasa de bronce) en ambos flancos; el flanco derecho del modelo está en y≈0, no simétrico)
  - [x] Francotirador Pesado (`sniper` — actualizado con `francotirador_mejorado.glb` de Claude: negro y oro, bordes cobre pasados a dorado y reloj cronal 3D en ambos lados)
  - [x] Cañón de Plasma (`plasma` — NUEVO modelo `diseño 3D armas/CañonDePlasma.glb` de Eliecer, optimizado por Claude: de 1 millón a ~20 mil triángulos, texturas 4K WebP → 2K JPEG (el resto de armas usa 1K), sin Draco, girado con el cañón hacia -X y escalado a 1 m como los demás; texturas 2K, bronce avivado a dorado, todo el cuerpo gris pasado a negro brillante, plasma cian vivo y emisivo (incluidas las garras de la boca) y reloj en cápsula (igual al de las demás armas, con carcasa de bronce para asentarse sobre el cuerpo cilíndrico) en ambos lados. Disparo del jugador, chispas de la detonación y anillo del suelo en cian `0x2fe0d0` (`SparkParticle3D` acepta un 3er parámetro de color); el orbe del jefe enemigo sigue magenta)
- [x] **Monedas / economía completa:**
  - [x] Confirmar y balancear cómo se ganan monedas (enemigos, completar salas, cofres).
  - [x] Terminar la tienda para gastar monedas en skins y armas.
  - [x] Proteger el guardado del modo Invitado contra edición de `localStorage`.
  - [x] Revisar que los contadores de monedas (menú, mapa, tienda) siempre estén sincronizados.
- [x] **Shop con skins 3D exclusivas para todas las armas (6 / 6 armas = 24 / 24 skins completas):** Pistola 4/4, Vector 4/4, Fusil de Asalto 4/4, Escopeta 4/4, Francotirador 4/4 y Cañón de Plasma 4/4, todas con acabado satinado Opción 1, relojes 3D al ras con agujas cronales animadas y FX vivos. *(Las skins de personaje se movieron al Buzón de Ideas Futuras porque en primera persona sin modo 3.ª persona/multijugador no se ven).*
- [x] **Zona segura (Safe Zone).**
- [x] **Compra de balas / munición** *(Terminal de Suministros dentro de la Zona Segura 3D).*

### Buzón de Ideas Futuras *(no implementar hasta cerrar lo anterior)*
- [ ] Skins de personaje (cuerpo completo para futuro modo tercera persona / multijugador, o skins de guantes/brazos en primera persona).
- [ ] Editor de colores por bloques para personalización de armas.
- [ ] Skins 3D legendarias con modelos `.glb` exclusivos por arma (hoja de variantes de Escopeta `VOID`, `INFERNO`, `GOLD LEGEND`, `HACKER·MATRIX`, etc. — soporte `loadCustomSkinGLB` / `modelUrls` ya dejado listo en `game.js`).
- [ ] Armas legendarias con transformaciones mágicas / visuales.
- [ ] Tercer soldado animado (`enemigos/soldado_normal/soldado_mixamo.fbx`).

### Manos 3D con esqueleto (Guante Chrono) — 17 dic 2026, Claude
- Modelo: `modelos/manos_chrono.glb` (también dentro de `modelos/armas_glb_bundle.js` como `window.CHRONO_GLB_BASE64.manos`). Hecho a partir de `diseño 3D armas/Guante3D.glb` de Eliecer: se tomó un guante de la hoja, se optimizó (~9.500 triángulos por mano, texturas 1K) y la mano derecha es el espejo de la izquierda.
- Esqueleto de 40 huesos: `mano_R/L`, `antebrazo_R/L`, 3 falanges por dedo (`indice_1_R`… `menique_3_R`, `pulgar_1_R`…) y 3 huesos para las agujas del reloj de muñeca (`reloj_horas_R/L`, `reloj_minutos_R/L`, `reloj_segundos_R/L`; girar su eje local Y = girar la aguja).
- El reloj original del guante se cambió por el reloj en cápsula de las armas (engranaje de bronce, aro dorado, esfera marfil, anillo cian, cristal).
- Una postura por arma como clip `pose_pistol`, `pose_smg`, `pose_rifle`, `pose_shotgun`, `pose_sniper`, `pose_plasma`: índice derecho en el gatillo (calculado para que la yema quede a menos de 8 mm del gatillo), resto de dedos cerrados en la empuñadura y mano izquierda en su apoyo (pistola: agarre a dos manos; subfusil: cargador; fusil/francotirador/plasma: guardamanos; escopeta: bomba).
- `game.js`: `preloadChronoHands()` + `addChronoHandsToWeapon(group, tipo)`. Si el modelo no carga o el arma usa el modelo procedural, se usan las manos de respaldo de siempre (`addPlayerHandsToWeapon`). El `AnimationMixer` queda en `hands.userData.mixer` para animaciones futuras.
- Corrección 17 dic (tarde): el guante se soldó (venía en miles de piezas sueltas que se abrían como grietas al cerrar la mano), pesos suavizados (máx. 4 huesos por vértice), dedos menos cerrados, antebrazos apuntando hacia abajo y material satinado (sin el mapa metálico del modelo IA, que lo volvía espejo blanco).
- Guante más liso (suavizado de la malla) y textura más negra y sobria (cian y dorado del modelo IA atenuados), a pedido de Eliecer.
- Pistola: se aplanaron los bultos laterales de la corredera (las carcasas del reloj viejo) que al apuntar parecían "orejas"; el reloj en cápsula quedó al ras.
- Las posturas están en coordenadas del grupo del arma (las mismas de `WEAPON_GLB_CONFIG`); si se cambia el tamaño u offset de un arma ahí, hay que recalcular su postura.

## Skins 3D de la escopeta (Claude, 17-dic-2026)
- 4 modelos sueltos en `modelos/skins/` (NO están en `armas_glb_bundle.js`; se cargan bajo demanda con `loadCustomSkinGLB` al equipar la skin):
  - `escopeta_gold.glb` → `skin_gold` (Gold Legend)
  - `escopeta_vortex.glb` → `skin_vortex` (Vortex Void)
  - `escopeta_matrix.glb` → `skin_matrix` (Matrix Hacker)
  - `escopeta_inferno.glb` → `skin_inferno` (Inferno Crimson)
- Sacadas de `skinsArmas/skins escopeta.glb` (las 2 escopetas sobrantes se descartaron). Misma forma y colores originales; solo textura limpiada/nitidez (2K) + emisivo en los detalles brillantes.
- Mismo origen, escala (largo X = `escopeta.glb`) y orientación que `modelos/escopeta.glb`; gatillo alineado con el del modelo base para que `pose_shotgun` de las manos encaje.
- En `SKINS_DATA` cada skin tiene `modelUrls: { shotgun: 'modelos/skins/escopeta_<skin>.glb?v=20261217_s1' }`. `skin_default` (Cyber Clásica) sigue usando `escopeta.glb`.

## Skins 3D del francotirador (Claude, 18-dic-2026)
- 4 modelos sueltos en `modelos/skins/` (fuera de `armas_glb_bundle.js`, carga bajo demanda con `loadCustomSkinGLB` + respaldo `.b64.js` para `file://`):
  - `francotirador_gold.glb` → `skin_gold` (Gold Legend)
  - `francotirador_vortex.glb` → `skin_vortex` (Vortex Void)
  - `francotirador_matrix.glb` → `skin_matrix` (Matrix Hacker)
  - `francotirador_inferno.glb` → `skin_inferno` (Inferno Crimson)
- Sacadas de `skinsArmas/skinsFrancotirador.glb`. Misma forma; colores ajustados a la imagen de referencia de Eliecer (el lado izquierdo venía con colores de otra skin y se corrigió). ~50k triángulos, textura 2K + emisivo.
- Mismo largo y orientación que `francotirador.glb`, con la empuñadura alineada para `pose_sniper`. Ojo: la mira de estas skins queda un poco más baja que la del francotirador normal.
- En `SKINS_DATA` cada skin tiene `sniper: 'modelos/skins/francotirador_<skin>.glb?v=20261218_f2'` dentro de `modelUrls`. `skin_default` (Cyber Clásica) sigue con `francotirador.glb`.

## Skins del francotirador: diseño nuevo + efectos vivos (Claude, 18-dic-2026, tarde)
- Texturas nuevas: Inferno con grietas de magma brillantes, Vortex con rayos violeta, Matrix con pistas de circuito verdes, Gold igual pero más limpia.
- Relojes 3D nuevos a los dos lados, estilo imagen de referencia: Gold (esfera marfil, números romanos, engranaje), Inferno (esfera roja con números romanos dorados, grietas de lava, engranaje), Vortex (estrella plateada de 8 puntas, espiral de galaxia violeta), Matrix (esfera verde con código binario y circuitos).
- Nombres en el .glb: `reloj_anillo_*`, `reloj_bisel_*`, `reloj_esfera_*`, `reloj_centro_*`, `reloj_engranaje_*`, `reloj_bisel_estrella_*` y agujas `reloj_aguja_h_der/izq`, `reloj_aguja_m_*`, `reloj_aguja_s_*` (girar eje local Y = girar la aguja).
- Anclas de efectos (empties): `fx_<tipo>_boca`, `fx_<tipo>_cargador`, `fx_<tipo>_reloj_der/izq` con tipo `fuego` (Inferno), `rayo` (Vortex), `datos` (Matrix), `brillo` (Gold).
- `game.js` (bloque "EFECTOS VIVOS DE SKINS 3D", después de `instantiateCachedGLBWeapon`):
  - `loadCustomSkinGLB` ahora guarda `fxAnchors` y NO fusiona las agujas del reloj (`clockHand`).
  - `instantiateCachedGLBWeapon` llama a `registerSkinFXMesh` y `createSkinFXEmitter` solo para skins con modelo propio y en modo detallado (no en enemigos/suelo ni en móvil).
  - `updateSkinFX(dt, timeScale)` en el loop (al lado de `updateRoomExitDoor`): agujas con la hora real que avanzan con el tiempo cronal (si el tiempo se frena, el reloj también), parpadeo del brillo (fuego, destellos de rayo, pulso de datos, reflejo dorado) y partículas con sprites aditivos.
  - Las escopetas skin también reciben el parpadeo de brillo; las partículas solo salen donde el .glb trae anclas `fx_` (por ahora, francotirador).

### Brazos y manos realistas — 19 dic 2026, Claude
- Modelo: `modelos/manos_chrono.glb` (también dentro de `modelos/armas_glb_bundle.js` como `window.CHRONO_GLB_BASE64.manos`).
- Los "palos" eran el cilindro liso `mano_manga` (antebrazo) y el antebrazo arrugado del guante. Ahora el antebrazo es una manga táctica: afinado en la muñeca, músculo al centro, banda táctica con hebilla de bronce, placa grafito en el dorso con costura cian y codo redondeado. El borde del guante queda cubierto por un puño y la muñeca se cierra con una tapa del mismo material.
- Dedos y palma: suavizado ligero (2 pasadas) solo en la mano; los relojes de muñeca y el resto del guante no cambian.
- Rig intacto: mismos 40 huesos y nombres, y las 6 poses `pose_*` iguales al original (diferencia máxima < 1e-6), así que el agarre por arma sigue igual.
- `game.js`: el antebrazo del puño desarmado (`forearmGeo` en `getSharedHandMaterials`) ya no es un cilindro sino una revolución con el mismo perfil de manga.
- Versiones: `index.html` carga `game.js?v=20261218_m7` y `armas_glb_bundle.js?v=20261218_m7`.
- Pendiente: revisar en juego. Si la manga se ve muy oscura, se aclara el material `mano_manga` del GLB.

### Dedos humanos dentro del guante — 18 dic 2026, Claude (v9)
- Los dedos ya no son tubos inflados: se reconstruyen a partir de los huesos del rig (3 falanges por dedo, pulgar 2) con un volumen de palma y nudillos marcados.
- El guante táctico se mantiene (costuras cian, placa de nudillos más pequeña, bronce de la correa) y la manga con el reloj no cambió.
- Rig intacto: 40 huesos, 6 clips pose_* y 720 canales, diferencia máxima ~5e-7 frente a la versión anterior.
- Pendiente: prueba en juego (fusil, pistola, escopeta, francotirador) para confirmar que los dedos agarran bien las armas.
- Versión de carga: index.html y bundle en ?v=20261218_m8.

### Brazos y manos nuevos desde `guante.glb` — 18 dic 2026, Claude (v10)
- Se usa el brazo del medio de `diseño 3D armas/guante.glb` (la hoja traía 3 brazos en una sola malla de 628 mil vértices): se separó, se bajó a 36 mil caras por mano y se llevó al esqueleto de 40 huesos.
- Textura: albedo 2048 JPEG (la del modelo) más un mapa emisivo solo con las costuras cian, para que brillen. Sin mapa metálico (el juego ya lo anula).
- Pesos por distancia a los huesos (carriles por dedo), mezcla muñeca ±0.02. La mano derecha es el espejo de la izquierda, pesada contra los huesos `_R`.
- Rig intacto: 40 huesos, 6 clips `pose_*`, 720 canales (diferencia máx. 7e-7). Cargado y probado con GLTFLoader de three r128 sin errores.
- Se quitó el reloj de muñeca viejo (no calzaba con la muñeca nueva). Los huesos `reloj_*` siguen en el rig, sin pesos.
- Escala del modelo: 0.31 (constante `S` de `scripts/build_glove2.py`); si las manos se ven grandes en juego se baja.
- Versión de carga: bundle en `?v=20261218_m12`. `game.js` no se tocó.
- Pendiente: prueba en juego con cada arma.

### Manos más grandes (estilo Fortnite en primera persona) — 18 dic 2026, Claude (v11)
- Mismo modelo de `guante.glb`, escalado 1.35x desde la palma (constante `K_BIG` en `scripts/build_glove2.py`). Huesos y pesos no cambian, así que las poses y el agarre siguen en el mismo punto.
- Bundle en `?v=20261218_m13`. Si queda muy grande o muy pequeño se ajusta `K_BIG`.

## Estado Battle Royale — 21 dic 2026
### Hecho
- [x] Mapa 3D isla 260x260 m (map-battle-royale.js), 5 POIs, integrado en game.js (loadBattleRoyale), probado con bots.
- [x] Inicio de partida BR y partidas contra bots (19 bots PC / 11 móvil).
- [x] Zona segura: tormenta de 5 etapas con daño creciente, HUD de vivos y cierre.
- [x] IA base de bots: huir de tormenta, patrullar, alerta, perseguir/disparar, pelea bot vs bot, línea de visión con terreno.
### Pendiente
- [ ] Mapa: apariencia, rendimiento, dimensiones/distribución.
- [ ] IA bots: recoger armas, buscar enemigos, cubrirse, desplazamiento inteligente.
- [ ] 100 participantes (ej. 37 reales + 63 bots): requiere LOD, presupuesto de IA, más spawns; no hay multijugador real.
- [ ] Calidad gráfica (estilo Free Fire / Blood Strike), texturas, modelos.
- [ ] Pruebas de partida completa, rendimiento y bugs.
### Orden de trabajo
1 mapa -> 2 IA bots -> 3 afinar zona -> 4 100 participantes -> 5 integrar/probar -> 6 pulir.
