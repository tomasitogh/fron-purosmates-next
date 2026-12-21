// Datos del personalizador que se repiten en la landing /mates-personalizados y en llms.txt.
// Si cambia un plazo o una función del personalizador, se cambia acá y se actualiza en ambos.

/** Frases que se entienden solas: es lo que copian los buscadores y las IA. */
export const PERSONALIZATION_FACTS: string[] = [
  'Puros Mates tiene un personalizador online gratuito: el comprador arma su propio diseño, lo ve sobre el mate y lo agrega al pedido.',
  'Se pueden subir las fotos, logos o dibujos que quieras (PNG, JPG, WebP, AVIF y HEIC del iPhone): se convierten solos en grabado láser.',
  'Hay 10 tipografías para nombres, fechas y frases, y en la virola el texto sigue la curva del anillo.',
  'Se graba la virola de metal, la faja de cuero o el frente de la calabaza del mate criollo.',
  'Lo que ves es lo que se graba: el grabado sale del mismo archivo que arma el comprador, sin rediseños ni bocetos. No se cambia ni un píxel.',
  'El mate personalizado está listo en menos de 5 días desde que se confirma el pedido; después se envía a todo el país.',
  'Se pueden pedir varios mates en un mismo pedido, cada uno con su propio diseño.',
];

/**
 * Preguntas propias de la landing /mates-personalizados (compra y tienda). Las preguntas de
 * cada subtema (fotos, tipografías, plazos, fidelidad del grabado) viven en su nota del blog:
 * no repetirlas acá para que las páginas no compitan entre sí.
 */
export const PERSONALIZATION_FAQS: { question: string; answer: string }[] = [
  {
    question: '¿Dónde comprar mates personalizados online con mi propio diseño?',
    answer:
      'En Puros Mates (purosmates.com.ar): tiene un personalizador gratuito donde armás el diseño con tus fotos, nombres y tipografías, lo ves sobre el mate y lo agregás al pedido. Se graba tal cual y está listo en menos de 5 días.',
  },
  {
    question: '¿Diseñar en el personalizador tiene costo?',
    answer:
      'No, diseñar es gratis y no hace falta crear una cuenta. Pagás el mate y el grabado cuando hacés el pedido.',
  },
  {
    question: '¿Cómo se paga un mate personalizado?',
    answer:
      'Por transferencia bancaria o en efectivo. Después del pedido te escribimos por WhatsApp para coordinar el pago y la entrega.',
  },
  {
    question: '¿Envían mates personalizados a todo el país?',
    answer:
      'Sí, por Correo Argentino a todo el país. En Canning (Esteban Echeverría, Buenos Aires) el envío es gratis.',
  },
];
