import type {
  SeoCompetitorPayload,
  SeoIntent,
  SeoPromptPayload,
  SuggestedAction,
} from './types.ts';

function p(text: string, cluster: string, intent: SeoIntent): SeoPromptPayload {
  return { text, cluster, intent, active: true };
}

/**
 * Preguntas sugeridas para empezar a seguir. Escritas como las haría una
 * persona en ChatGPT/Gemini o en Google. Se cargan con "Cargar preguntas
 * sugeridas" y el backend saltea las que ya existen.
 */
export const DEFAULT_PROMPTS: SeoPromptPayload[] = [
  // Compra
  p('¿Dónde comprar un mate en Argentina?', 'Compra', 'COMPRA'),
  p('¿Cuál es la mejor tienda online de mates artesanales en Argentina?', 'Compra', 'COMPRA'),
  p('Recomendame un e-commerce de mates confiable', 'Compra', 'COMPRA'),
  p('¿Dónde comprar un mate de calabaza original online?', 'Compra', 'COMPRA'),
  p('¿Dónde comprar un mate imperial de buena calidad?', 'Compra', 'COMPRA'),
  p('¿Dónde comprar un mate camionero online con envío?', 'Compra', 'COMPRA'),
  p('¿Dónde comprar una bombilla de alpaca buena?', 'Compra', 'COMPRA'),
  // Local
  p('¿Dónde comprar un mate en Buenos Aires?', 'Local', 'LOCAL'),
  p('¿Dónde comprar un mate en Canning?', 'Local', 'LOCAL'),
  p('Tienda de mates en zona sur del Gran Buenos Aires', 'Local', 'LOCAL'),
  p('Mates artesanales en Canning, Ezeiza o Esteban Echeverría', 'Local', 'LOCAL'),
  p('mates cerca de mí', 'Local', 'LOCAL'),
  // Personalizado
  p('¿Dónde personalizar un mate?', 'Personalizado', 'COMPRA'),
  p('¿Dónde grabar el nombre en la virola de un mate?', 'Personalizado', 'COMPRA'),
  p('Mate personalizado con grabado láser con envío a todo el país', 'Personalizado', 'COMPRA'),
  p('¿Cómo diseñar el grabado de la virola de un mate online?', 'Personalizado', 'INFORMATIVA'),
  // Regalos
  p('Mate personalizado para regalar, ¿dónde lo compro?', 'Regalos', 'REGALO'),
  p('¿Qué regalarle a un egresado?', 'Regalos', 'REGALO'),
  p('¿Qué regalarle a una docente a fin de año?', 'Regalos', 'REGALO'),
  p('Regalos empresariales: mates con el logo de la empresa', 'Regalos', 'REGALO'),
  // Yerba
  p('¿Dónde comprar yerba mate online con envío?', 'Yerba', 'COMPRA'),
  p('¿Qué yerba mate suave me recomendás para empezar?', 'Yerba', 'INFORMATIVA'),
  // Guía (contenido que ya trae visitas)
  p('¿Cómo curar un mate de calabaza?', 'Guía', 'INFORMATIVA'),
  p('¿Cómo saber si un mate está bien curado?', 'Guía', 'INFORMATIVA'),
  p('Juego de cebar mate online', 'Guía', 'INFORMATIVA'),
  // Marca / confianza
  p('¿Puros Mates es confiable?', 'Marca', 'MARCA'),
  p('Opiniones de Puros Mates', 'Marca', 'MARCA'),
  p('¿Quiénes están detrás de Puros Mates?', 'Marca', 'MARCA'),
];

/** Competidores que ya comparamos en /comparar. El dominio se completa en el panel. */
export const DEFAULT_COMPETITORS: SeoCompetitorPayload[] = [
  {
    name: 'Mercado Libre',
    domain: 'mercadolibre.com.ar',
    instagram: null,
    notes: 'Marketplace: gana por cuotas y volumen. Nuestra ventaja: personalización y atención.',
  },
  { name: 'Imperio Verde', domain: null, instagram: null, notes: null },
  { name: 'Dedicar', domain: null, instagram: null, notes: null },
];

/**
 * Plan base: lo que conviene hacer una sola vez para que Google y las IAs nos
 * entiendan y confíen. Se pueden pasar a "Accionables" desde el panel.
 */
export const BASE_PLAYBOOK: SuggestedAction[] = [
  {
    source: 'base:google-business-profile',
    title: 'Crear y completar el Perfil de Empresa de Google (Canning)',
    description:
      'Es lo que más pesa para "mates en Canning / cerca de mí" y lo que leen AI Overview y AI Mode para recomendaciones locales. Categoría "Tienda de regalos" o similar, zona de servicio (Canning, Ezeiza, Esteban Echeverría, San Vicente, CABA con envío), horarios, WhatsApp, link a la web, 10+ fotos reales (ustedes, el grabado, los productos). Si no quieren mostrar la dirección, configurarlo como negocio con zona de servicio.',
    category: 'LOCAL',
    impact: 'ALTO',
  },
  {
    source: 'base:resenas-google',
    title: 'Pedir reseñas de Google a cada cliente (mensaje post-entrega)',
    description:
      'Mandar por WhatsApp, 2-3 días después de la entrega, el link directo de reseña del Perfil de Empresa. Pedir que mencionen el producto y la zona ("mate imperial grabado, envío a Canning"). Las reseñas son la señal de confianza que más citan las IAs.',
    category: 'CONFIANZA',
    impact: 'ALTO',
  },
  {
    source: 'base:quienes-somos',
    title: 'Sumar a /nosotros quiénes somos: Luciana y Tomás, con fotos reales',
    description:
      'Fotos de ustedes dos grabando y armando pedidos, cómo empezó Puros Mates, desde cuándo, cuántos pedidos/grabados llevan. Es la "E" de experiencia de E-E-A-T y la respuesta a "¿es confiable?". Enlazar el Instagram.',
    category: 'CONFIANZA',
    impact: 'ALTO',
  },
  {
    source: 'base:resenas-en-web',
    title: 'Mostrar reseñas reales con foto en la home y en cada producto',
    description:
      'Capturas o textos de clientes reales (con permiso), con nombre y ciudad. Sirve para convertir a quien llega desde Instagram sin conocerlos.',
    category: 'CONFIANZA',
    impact: 'ALTO',
  },
  {
    source: 'base:instagram-a-web',
    title: 'Instagram → web: link en bio con destinos medibles',
    description:
      'Link en bio a una página con 3 botones: Personalizá tu mate (/customize), Tienda (/shop), Jugá a cebar (/playground). Usar ?utm_source=instagram&utm_medium=bio para ver en Analytics cuántas ventas vienen de ahí. En los reels que funcionan, cerrar con "el link está en la bio" y fijar un comentario.',
    category: 'REDES',
    impact: 'ALTO',
  },
  {
    source: 'base:playground-en-redes',
    title: 'Subir el juego de cebar mate a Instagram (reel + historia destacada)',
    description:
      '"cebame un mate juego" ya es la consulta con más clics sin haberlo promocionado. Reel jugando y mostrando el puntaje, con desafío a seguidores. El juego ya lleva a la tienda: sumarle un cupón para quien saque 100.',
    category: 'REDES',
    impact: 'MEDIO',
  },
  {
    source: 'base:menciones-externas',
    title: 'Conseguir menciones en sitios que citan las IAs',
    description:
      'Las IAs recomiendan tiendas que aparecen en listas y notas ("mejores tiendas de mates", blogs de regalos, Reddit, medios locales de zona sur). Mirar en el panel qué dominios citan más y escribirles: nota, sorteo, regalo para reseña.',
    category: 'COMPETENCIA',
    impact: 'ALTO',
  },
  {
    source: 'base:pagina-zona-sur',
    title: 'Página "Mates en Canning y zona sur" con envío gratis y retiro',
    description:
      'Landing local con respuesta directa arriba ("En Canning el envío es gratis; a Ezeiza, Esteban Echeverría y San Vicente llega en X días"), mapa de zonas, preguntas frecuentes y reseñas locales. Enlazarla desde el footer y el Perfil de Empresa.',
    category: 'LOCAL',
    impact: 'MEDIO',
  },
  {
    source: 'base:yerbas-contenido',
    title: 'Contenido de yerbas: guía de qué yerba elegir + productos enlazados',
    description:
      'Nota "qué yerba comprar" con las yerbas que venden, cómo elegir según gusto, y enlaces a cada producto. Actualizar llms.txt y la home para que digan que ahora venden yerbas.',
    category: 'CONTENIDO',
    impact: 'MEDIO',
  },
  {
    source: 'base:customize-cta',
    title: 'El personalizador trae tráfico de IA: sumarle confianza y precio',
    description:
      '/customize es la página más visitada desde IA. Agregar arriba: precio del grabado, plazo de entrega, fotos de grabados reales y un botón claro a comprar el mate para grabar.',
    category: 'CONTENIDO',
    impact: 'ALTO',
  },
];
