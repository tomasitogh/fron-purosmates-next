/**
 * Geometría de la virola y constantes compartidas entre el canvas (Konva)
 * y el generador de SVG. Ambos dibujan en el mismo "espacio de diseño":
 * un cuadrado de DESIGN_SIZE x DESIGN_SIZE con el centro del anillo en (0, 0).
 */

/** Tamaño del espacio de diseño en unidades abstractas */
export const DESIGN_SIZE = 400;

/** Radio exterior de la virola (borde físico del grabado) */
export const OUTER_RADIUS = 180;

/** Radio interior de la virola (el hueco del anillo) */
export const INNER_RADIUS = 130;

/** Radio sobre el que "camina" la línea base del texto curvo */
export const TEXT_RADIUS = (OUTER_RADIUS + INNER_RADIUS) / 2; // 155

/** Tamaño base de las formas geométricas (antes de aplicar scale) */
export const SHAPE_BASE_SIZE = 40;

/** Color único de grabado: negro puro (es grabado láser, no impresión) */
export const ENGRAVE_COLOR = '#1a1a1a';

/** Clave de localStorage para el autoguardado */
export const DESIGN_STORAGE_KEY = 'virola-design';

/**
 * Claves viejas: antes se adjuntaba un solo SVG al pedido y cada diseño nuevo
 * pisaba al anterior. Ahora la lista vive en lib/customize/saved-designs.ts;
 * estas solo se usan para borrar lo que haya quedado guardado.
 */
export const ATTACHED_SVG_STORAGE_KEY = 'purosmates_attached_svg';
export const ATTACHED_SVG_NAME_KEY = 'purosmates_attached_svg_name';

/** Debounce del autoguardado en ms */
export const AUTOSAVE_DEBOUNCE_MS = 800;

/**
 * Devuelve el path SVG de una circunferencia completa de radio `r`
 * centrada en (0, 0), empezando arriba y en sentido horario.
 *
 * Se usa tanto en el <TextPath> de Konva como en el <textPath> del SVG
 * exportado, garantizando que el texto se curva idéntico en ambos.
 *
 * Al ser sentido horario y arrancar arriba, el texto fluye hacia la derecha
 * y los glifos "miran" hacia afuera del anillo.
 */
export function ringTextPathData(radius: number): string {
  return `M 0 ${-radius} A ${radius} ${radius} 0 1 1 0 ${radius} A ${radius} ${radius} 0 1 1 0 ${-radius}`;
}

/**
 * Igual que `ringTextPathData` pero para texto INVERTIDO: arranca abajo y
 * recorre la circunferencia en sentido ANTI-horario. Así el texto también
 * fluye hacia la derecha pero los glifos "miran" hacia el centro del anillo,
 * y en la parte de abajo de la virola se lee derecho (no cabeza abajo).
 */
export function ringTextPathDataInverted(radius: number): string {
  return `M 0 ${radius} A ${radius} ${radius} 0 1 0 0 ${-radius} A ${radius} ${radius} 0 1 0 0 ${radius}`;
}

/**
 * Rotación (grados) que hay que aplicarle al <TextPath> de Konva para que el
 * centro del texto quede en `centerDeg` (0° = arriba, horario).
 *
 * - Normal: el path arranca arriba (0°) y avanza horario → se retrocede medio
 *   texto (`- halfAngleDeg`).
 * - Invertido: el path arranca abajo (180°) y avanza ANTI-horario → se resta
 *   180° y se adelanta medio texto (`+ halfAngleDeg`).
 */
export function virolaTextNodeRotation(
  centerDeg: number,
  halfAngleDeg: number,
  flipped = false
): number {
  return flipped ? centerDeg - 180 + halfAngleDeg : centerDeg - halfAngleDeg;
}

/**
 * Paths de la circunferencia guía del SVG exportado. Se usan con
 * startOffset="50%" + text-anchor="middle", así que el 50% del recorrido tiene
 * que caer en el punto donde se centra el texto antes de rotar el grupo:
 * - Normal: arranca abajo, horario → el 50% cae ARRIBA (0°).
 * - Invertido: arranca arriba, anti-horario → el 50% cae ABAJO (180°).
 */
export function svgTextCirclePathData(radius: number, flipped = false): string {
  return flipped
    ? `M 0 ${-radius} A ${radius} ${radius} 0 1 0 0 ${radius} A ${radius} ${radius} 0 1 0 0 ${-radius}`
    : `M 0 ${radius} A ${radius} ${radius} 0 1 1 0 ${-radius} A ${radius} ${radius} 0 1 1 0 ${radius}`;
}

/**
 * Rotación del grupo <g> que envuelve un texto de virola en el SVG exportado.
 * El texto invertido ya queda centrado abajo (180°), por eso se le resta 180.
 */
export function svgVirolaTextRotation(centerDeg: number, flipped = false): number {
  return flipped ? centerDeg - 180 : centerDeg;
}

/** Las 10 tipografías disponibles para el grabado (Google Fonts) */
export const AVAILABLE_FONTS = [
  { family: 'Bebas Neue', label: 'Bebas Neue' },
  { family: 'Montserrat', label: 'Montserrat' },
  { family: 'Oswald', label: 'Oswald' },
  { family: 'Playfair Display', label: 'Playfair' },
  { family: 'Cinzel', label: 'Cinzel' },
  { family: 'Dancing Script', label: 'Dancing' },
  { family: 'Pacifico', label: 'Pacifico' },
  { family: 'Lobster', label: 'Lobster' },
  { family: 'Caveat', label: 'Caveat' },
  { family: 'Roboto Mono', label: 'Mono' },
] as const;

export const DEFAULT_FONT_FAMILY: string = AVAILABLE_FONTS[0].family;

/**
 * Path SVG del anillo (círculo exterior horario + círculo interior ANTI-horario).
 * Al tener los subpaths con sentidos opuestos, la regla de relleno "nonzero"
 * (default en canvas y SVG) produce el hueco del medio. Se usa para recortar
 * el diseño al área de la virola, tanto en el canvas como en el SVG exportado.
 */
export function ringClipPathData(): string {
  const outer = `M 0 ${-OUTER_RADIUS} A ${OUTER_RADIUS} ${OUTER_RADIUS} 0 1 1 0 ${OUTER_RADIUS} A ${OUTER_RADIUS} ${OUTER_RADIUS} 0 1 1 0 ${-OUTER_RADIUS}`;
  const inner = `M 0 ${-INNER_RADIUS} A ${INNER_RADIUS} ${INNER_RADIUS} 0 1 0 0 ${INNER_RADIUS} A ${INNER_RADIUS} ${INNER_RADIUS} 0 1 0 0 ${-INNER_RADIUS}`;
  return `${outer} ${inner}`;
}

/**
 * Puntos (array plano x,y) de cada forma geométrica, centrados en (0, 0).
 * El mismo array alimenta el <Line closed> de Konva y el <polygon> del SVG,
 * así las dos representaciones quedan idénticas.
 * 'circle' y 'line' se manejan aparte (círculo real / trazo con stroke).
 */
export function shapePoints(
  kind: 'triangle' | 'square' | 'star',
  size = SHAPE_BASE_SIZE
): number[] {
  const h = size / 2;
  switch (kind) {
    case 'triangle':
      return [0, -h, h, h, -h, h];
    case 'square':
      return [-h, -h, h, -h, h, h, -h, h];
    case 'star': {
      const points: number[] = [];
      const innerR = size / 4;
      for (let i = 0; i < 10; i++) {
        const radius = i % 2 === 0 ? h : innerR;
        const angle = (Math.PI / 5) * i - Math.PI / 2;
        points.push(radius * Math.cos(angle), radius * Math.sin(angle));
      }
      return points;
    }
  }
}

/**
 * Path SVG del corazón centrado en (0, 0), con proporciones armónicas
 * acordes al tamaño base de las formas (SHAPE_BASE_SIZE = 40).
 */
export const HEART_PATH =
  'M 0,-7 C -1,-12 -6,-16 -12,-16 C -18,-16 -21,-11 -21,-5 C -21,3 -13,9 0,19 C 13,9 21,3 21,-5 C 21,-11 18,-16 12,-16 C 6,-16 1,-12 0,-7 Z';

/** Ancho de trazo por defecto de la línea grabada (bien finita para grabado láser) */
export const DEFAULT_LINE_STROKE_WIDTH = 2.5;
export const LINE_STROKE_WIDTH = DEFAULT_LINE_STROKE_WIDTH;

/**
 * Path SVG de un arco curvo concéntrico con la virola (radio TEXT_RADIUS = 155).
 * El ápice está en (0, 0) y el centro de curvatura en (0, -155).
 * Con span de 38°, abarca un arco decorativo que sigue fielmente la curva de la virola.
 */
export function virolaArcPath(spanDeg = 38, radius = TEXT_RADIUS): string {
  const halfRad = ((spanDeg / 2) * Math.PI) / 180;
  const x1 = Number((-radius * Math.sin(halfRad)).toFixed(2));
  const y1 = Number((-radius * (1 - Math.cos(halfRad))).toFixed(2));
  const x2 = Number((radius * Math.sin(halfRad)).toFixed(2));
  const y2 = y1;
  return `M ${x1} ${y1} A ${radius} ${radius} 0 0 0 ${x2} ${y2}`;
}

export const VIROLA_LINE_ARC_PATH = virolaArcPath(38, TEXT_RADIUS);

/** Query de Google Fonts que carga las 10 familias de una sola vez */
export const GOOGLE_FONTS_HREF =
  'https://fonts.googleapis.com/css2?' +
  AVAILABLE_FONTS.map(
    (f) => `family=${encodeURIComponent(f.family).replace(/%20/g, '+')}:wght@400;700`
  ).join('&') +
  '&display=swap';

/** --- Constantes para la Base de Cuero (Suela) --- */
export const LEATHER_WIDTH = 560;
export const LEATHER_HEIGHT = 180;
export const SEAM_WIDTH = 28;
export const LEATHER_BG_COLOR = '#C1854D'; // Color suela cálido
export const LEATHER_BORDER_COLOR = '#8D5627';
export const SEAM_BORDER_COLOR = '#4A2610';
export const SEAM_THREAD_COLOR = '#2A1308';
export const LEATHER_ENGRAVE_COLOR = '#1E0F07'; // Quemado láser sobre cuero
export const LEATHER_STORAGE_KEY = 'leather-design';

/** --- Constantes para la Calabaza del Criollo --- */
export const CRIOLLO_WIDTH = 340;
export const CRIOLLO_HEIGHT = 380;
export const CRIOLLO_STORAGE_KEY = 'criollo-design';

// Colores de los materiales
export const CRIOLLO_CALABAZA_BG = '#B86F36';
export const CRIOLLO_CALABAZA_BORDER = '#7D431B';
export const CRIOLLO_VIROLA_BG = '#E2E8F0';
export const CRIOLLO_VIROLA_BORDER = '#94A3B8';
export const CRIOLLO_ENGRAVE_COLOR = '#1A1A1A';

// Path del contorno exterior completo de la Calabaza del Criollo (silueta estilizada acampanada sin muescas)
export const CRIOLLO_OUTLINE_PATH =
  'M -115 -150 C -115 -158.28, -63.52 -165, 0 -165 C 63.52 -165, 115 -158.28, 115 -150 C 105 -110, 82 -80, 75 -55 C 75 -25, 100 10, 100 40 C 100 85, 80 130, 45 150 C 25 158, -25 158, -45 150 C -80 130, -100 85, -100 40 C -100 10, -75 -25, -75 -55 C -82 -80, -105 -110, -115 -150 Z';

// Path de la virola / boca metálica
export const CRIOLLO_VIROLA_PATH =
  'M -115 -150 C -60 -158, 60 -158, 115 -150 C 112 -138, 105 -132, 105 -132 C 50 -140, -50 -140, -105 -132 C -105 -132, -112 -138, -115 -150 Z';
