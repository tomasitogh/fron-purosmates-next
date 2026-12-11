# Playground 3D: "Cebá tu mate"

Juego 3D en `https://www.purosmates.com.ar/playground`. El usuario se sienta a una mesa de día,
frente a una ventana, elige **yerba, bombilla, mate y termo** y ceba el mate paso a paso. El objetivo
es atraer tráfico (es compartible, tiene puntaje) y llevarlo a la tienda y al blog.

## Por qué `/playground` y no `playground.purosmates.com.ar`

- **SEO**: una ruta dentro del dominio principal hereda la autoridad de `www.purosmates.com.ar`. Un
  subdominio Google lo trata casi como un sitio aparte: los links y el tráfico que consiga no suman
  al e-commerce.
- **Cero infraestructura nueva**: se despliega con el mismo proyecto de Vercel, sin DNS, sin otro
  proyecto ni otro dominio en Clerk.
- **Conversión**: desde el resultado final hay links directos a la tienda.

## Cómo se aísla del e-commerce (rendimiento)

- `three` (~136 KB gzip) se descarga **solo** al entrar a `/playground`: `MateGame.tsx` hace
  `import('./engine')` adentro de un `useEffect`. Next.js parte el JS por ruta, así que la home, la
  tienda, el producto y el checkout no cargan nada del juego. Se verificó con `next build`: el chunk
  de Three.js solo lo referencia `playground/page`.
- No se tocó el layout raíz, ni Redux, ni ningún componente compartido (salvo un link de texto en
  el footer y una tarjeta en Rincón Matero).
- No hay modelos 3D, texturas ni sonidos para descargar: todo se dibuja por código (geometrías de
  Three.js, texturas pintadas en `<canvas>` y el mapa de entorno calculado al iniciar).
- El backend no cambia.

## Archivos

| Archivo                              | Qué hace                                                                |
| ------------------------------------ | ----------------------------------------------------------------------- |
| `app/playground/page.tsx`            | Ruta, metadata SEO, JSON-LD (`VideoGame` + `HowTo`).                    |
| `components/playground/MateGame.tsx` | UI en React: intro, hotspots, panel de opciones, pasos, medidor, final. |
| `components/playground/engine.ts`    | Motor Three.js: escena, cámara, clicks 3D y la lógica de cada paso.     |
| `components/playground/catalog.ts`   | Opciones elegibles (nombre, descripción, colores, link) y los 9 pasos.  |
| `components/playground/fx.ts`        | Efectos: yerba en relieve según la marca, agua con espuma y vapor.      |
| `components/playground/share.ts`     | Compartir: link con puntaje (`?p=94`), texto de WhatsApp e imagen.      |
| `components/playground/sound.ts`     | Sonidos por código (agua, yerba, ruidito final, mordidas).              |
| `app/playground/og/route.tsx`        | Imagen de vista previa del link (con el puntaje si viene `?p=`).        |

### Cómo funciona Three.js acá (resumen)

1. **Escena**: un `THREE.Scene` con el cuarto (paredes con un hueco de ventana, piso, mesa), un
   paisaje pintado en un `<canvas>` detrás de la ventana y luces: una `DirectionalLight` (el sol)
   que entra por la ventana y proyecta sombras suaves, un `HemisphereLight` suave y un **mapa de
   entorno HDR del cuarto** (`roomEnvironment()` en `engine.ts`) generado por código: la ventana vale
   varias veces más que una pared, así que se refleja nítida en virolas, termos y bombillas.
2. **Objetos**: cada mate es una `LatheGeometry` (un perfil 2D que se gira 360°, como en un torno).
   Los termos son cilindros, los paquetes de yerba son cajas con una etiqueta dibujada en un canvas y
   las bombillas son tubos (`TubeGeometry`).
3. **Cámara**: una `PerspectiveCamera` fija a la altura de los ojos de alguien sentado. Arrastrar con
   el mouse/dedo cambia hacia dónde mira (yaw/pitch). En celulares se puede activar el giroscopio
   para mirar moviendo el teléfono.
4. **Clicks en 3D**: un `Raycaster` tira un "rayo" desde el punto tocado y devuelve qué objeto tocó.
5. **Animaciones**: cada objeto tiene una posición/rotación "objetivo"; en cada frame se acerca
   suavemente a ella. Para volcar yerba se mueve el paquete encima del mate, se inclina y se emiten
   partículas; para el agua se inclina el termo y se dibuja un chorrito.
6. **React ↔ motor**: el motor no sabe nada de React. Avisa cambios con `onChange(snapshot)` y React
   llama métodos como `select()`, `startPrepare()`, `setHolding()` o `action()`.

### Renderer: WebGPU con respaldo WebGL 2

- Se usa `WebGPURenderer` (`import * as THREE from 'three/webgpu'` en todos los archivos del juego;
  no mezclar con `'three'`, son dos copias distintas de la librería). Si el navegador no tiene
  WebGPU, el mismo renderer cae solo a WebGL 2. Para probar el respaldo: `/playground?webgl`.
- Los efectos se escriben en **TSL** (los nodos de `three/tsl`), que se compila a WGSL o GLSL según
  el backend. No usar `onBeforeCompile` ni `ShaderMaterial`: no existen en WebGPU.
- **Oclusión ambiental (GTAO)** en `buildPipeline()`: una pasada previa de normales y profundidad,
  GTAO a media resolución, denoise y se aplica solo a la luz indirecta (`builtinAOContext`). Lo
  transparente no entra en esa pasada (`prePass.transparent = false`). En celulares se omite.
- **Partículas**: en WebGPU `THREE.Points` dibuja puntos de 1 px; por eso `pointSprites()` usa un
  `Sprite` instanciado con `PointsNodeMaterial`.
- Tono: `NeutralToneMapping`, que respeta los colores de los productos.

### El chorro de agua (`WaterStream` en `fx.ts`)

Tubo que sigue el tiro parabólico real: `WaterStream.aim()` calcula con qué velocidad tiene que salir
el agua del pico, en la dirección del pico, para caer justo en el punto de vertido. El chorro se
afina al acelerar (caudal constante: radio ∝ 1/√v), tiene ondas que bajan y, al empezar, el frente
cae desde el pico; al soltar, la cola se despega y termina de caer. Material de agua en TSL:
transparente de frente y más opaco en los bordes (Fresnel). Con la bombilla puesta el termo llega
más alto y girado para no chocarla.

## Pasos del juego

Agarrar el mate → poner la yerba (2/3 a 3/4) → inclinar (30°–50°) → chorrito de agua tibia →
esperar 5 segundos → agua de nuevo → poner la bombilla → cebar con agua caliente → tomar. Cada paso
con medidor tiene una "zona ideal" y suma puntaje; al final se muestra un puntaje sobre 100.

## Puntaje

Cinco rubros que suman 100: yerba (20), pendiente (20), humedecido (20, promedio de los dos chorritos),
paciencia (10, baja si se quiere tirar agua durante la espera) y cebada (30, promedio si se toman
varios mates). Dentro de la zona ideal un paso vale entre 80 y 100: el 100 solo se consigue cerca
del centro. El final muestra el desglose y guarda el récord personal en el dispositivo.

## Compartir y desafíos

El final ofrece WhatsApp, compartir nativo (con imagen si el dispositivo lo permite) y guardar la
imagen. El link compartido es `/playground?p=<puntaje>`: quien lo abre ve "Te desafiaron: superá los
N puntos" y al terminar se le dice si ganó. La vista previa del link (`/playground/og`) muestra ese
puntaje. La URL canónica sigue siendo `/playground`.

## Celular

- El giroscopio se activa solo al empezar (en iOS pide permiso): el celular funciona como una ventana
  a la mesa. El botón de la barra superior lo apaga, lo prende y vuelve a centrar.
- Con el celular acostado los paneles pasan a un modo compacto, a la izquierda.
- Si el equipo no llega a ~40 cuadros por segundo, el motor baja la resolución de a pasos.
- Hay vibración en aciertos y avisos (Android) y un botón para silenciar el sonido.

## Analítica

Se empujan eventos a `window.dataLayer` (GTM ya está en el sitio): `playground_start`,
`playground_select`, `playground_prepare_start`, `playground_step`, `playground_complete`,
`playground_share`, `playground_shop_click`, `playground_replay`, `playground_reset`.

## Cómo agregar o cambiar opciones

Editar `components/playground/catalog.ts`. Cada categoría admite hasta 5 opciones: con más de 3, la
mesa las acomoda en dos filas (3 atrás y 2 adelante). `shopHref` define a qué parte de la tienda
lleva el botón "Ver en la tienda".

Los modelos están en `components/playground/models.ts`:

- **Yerbas** (`PACKS`): cada marca define si es bolsa o caja, sus medidas y dos funciones que pintan
  el frente y el costado en un `<canvas>` (colores, textos y dibujos de la etiqueta).
- **Mates** (`MATES`): cada mate define su altura, una función `radius(t)` con el perfil (de la base
  a la boca), la textura del cuerpo y, opcionalmente, una banda de cuero en relieve y una virola de
  alpaca con su perfil y su cincelado.

## Referencia: cómo se ve el mate cebado (para las texturas de yerba)

Tomado de fotos reales de un criollo premium con yerba y bombilla:

- La yerba llena el mate hasta la boca y forma una **montañita**: la mitad del fondo (lejos de
  quien toma) queda cubierta de pared a pared hasta arriba y baja en pendiente hacia el **hueco**,
  la mitad de adelante, del lado de la persona. Ahí van la bombilla (con la boquilla hacia la
  persona) y el agua, que se junta en el pozo y no sube más que la yerba.
- La superficie (`shapeYerba` en `fx.ts`) se acomoda a la pared del mate a cada altura, así llena
  también mates que se abren hacia la boca, como la campana del criollo.
- Color: verde oliva grisáceo (`#8a8f4e` a `#6f7a3a`), con muchos **palitos** amarillo pálido
  (`#d9cf9a`) y hojitas trituradas de distintos tamaños; no es una superficie lisa.
- Las yerbas **sin palo** (Taragüi, Kalena) casi no tienen palitos y se ven más verdes y finas;
  las **con palo** (Playadito, Rosamonte, Cósmico) muestran palitos claros bien visibles; las
  **barbacuá** (La Merced, Sol y Lluvia) son más pardas/ahumadas; las **compuestas con hierbas**
  (CBSé, Piporé) suman trocitos de hierbas de otro verde.
- Mojada se oscurece mucho (verde musgo) y pierde los palitos claros a la vista.
- La bombilla entra en el hueco con una inclinación de ~30°, apoyada contra el borde de la virola.
