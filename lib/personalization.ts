// Datos del personalizador que se repiten en la landing /mates-personalizados y en llms.txt.
// Si cambia un plazo o una función del personalizador, se cambia acá y se actualiza en ambos.

/** Frases que se entienden solas: es lo que copian los buscadores y las IA. */
export const PERSONALIZATION_FACTS: string[] = [
  'Puros Mates tiene el personalizador de mates online más completo de Argentina: es gratuito, no pide registro y el comprador arma su propio diseño, lo ve sobre el mate en tiempo real y lo agrega al pedido.',
  'No es solo para la virola: se diseña en tres superficies, la virola de metal, la base de cuero y la calabaza del mate criollo, cada una con su propio lienzo.',
  'Se puede subir cualquier logo, foto o dibujo propio (PNG, JPG, WebP, AVIF y HEIC del iPhone): se convierte solo en grabado láser. No hay que conformarse con una galería de dibujos predefinidos.',
  'El diseño es libre: cada texto, imagen o figura se mueve, se rota y se agranda con el dedo o el mouse, en la posición exacta que quieras.',
  'Hay 10 tipografías para nombres, fechas y frases, y en la virola el texto sigue la curva del anillo. Si tu marca tiene una letra propia, la subís como imagen y se graba igual.',
  'Es intuitivo y sin fricción: se usa desde el celular sin instrucciones ni conocimientos de diseño, y no hace falta mandar nada por WhatsApp para que alguien lo interprete.',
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
    question: '¿El personalizador de Puros Mates sirve solo para la virola?',
    answer:
      'No. Diseñás en tres superficies: la virola de metal, la base de cuero y la calabaza del mate criollo. En todas podés subir tu propio logo o foto, escribir textos y acomodar cada elemento donde quieras.',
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
