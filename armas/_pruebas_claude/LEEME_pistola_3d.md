# Pistola táctica Chrono 3D (prueba de Claude)

Carpeta: `_pruebas_claude/`. **El juego todavía no usa nada de esto.**

## Archivos
| Archivo | Qué es |
|---|---|
| `pistola_chrono.glb` | Modelo final con texturas incluidas (4 MB). Es el que se mete al juego. |
| `visor_pistola_3d.html` | Visor para ver la pistola (doble clic, necesita internet para Three.js). |
| `pistola_final.blend` | Archivo de Blender con todo empaquetado, por si se quiere retocar. |
| `pistola_3d_prueba.js` | Versión vieja hecha con bloques de código. Ya no se usa. |

## Datos del modelo (para Antigravity)
- Medidas reales en metros: unos 20 cm de largo. El cañón apunta hacia **+X**, arriba es **+Y** (estándar glTF).
- Estructura (nombres de nodos):
  - `pistola_chrono` (raíz, escala 0.001)
    - `corredera` → mover en **X negativo** (~0.028 m) para la animación de disparo/recarga.
      - `reloj_izq`, `reloj_der`, `reloj_esfera_izq/der`, `reloj_burbuja_izq/der` (vidrio), `reloj_aro_izq/der`, `luces_corredera`
      - Agujas: `reloj_aguja_horas_izq/der`, `reloj_aguja_minutos_izq/der`, `reloj_aguja_segundos_izq/der` → girar en su **eje Z local** (izq positivo, der negativo).
      - Engranajes del mecanismo: `reloj_engranaje_a_izq/der` y `reloj_engranaje_b_izq/der` → también giran en Z local (el `b` al revés que el `a`).
    - `armazon` (incluye botón de recarga y palancas de latón, tornillos y martillo)
    - `medallon_izq/der` y `medallon_nucleo_izq/der` (engranaje de latón en la empuñadura)
    - `canon` (latón, se ve por la ventana y la boca)
    - `gatillo`
    - `luces_armazon` (franjas turquesa)
- Materiales con texturas horneadas (color, metal/rugosidad, normales): `corredera_pbr`, `armazon_pbr`, `canon_pbr`, `gatillo_pbr`. Las skins se pueden hacer tiñendo `material.color` de `corredera_pbr` y `armazon_pbr`.
- El vidrio (`cristal`) se ve mejor así: `color 0x000000`, `blending: THREE.AdditiveBlending`, `roughness 0.04`, `envMapIntensity ~2.4`, `depthWrite false` (así brilla la burbuja sin tapar la esfera). Así está en el visor.
- No usa Draco, se carga directo con `GLTFLoader.parse()` o `load()`.

## Ojo con el color
El visor usa `renderer.outputEncoding = THREE.sRGBEncoding`. `game.js` no lo usa, así que dentro del juego la pistola se verá **más oscura** que en el visor. Opciones: activar `sRGBEncoding` en el renderer (afecta todo el juego, hay que revisar el resto) o subir la luz/exposición del arma.

## Celular
Las texturas de corredera y armazón son de 2048 px. Si en el Redmi va lento, se pueden bajar a 1024 (pedírselo a Claude).
