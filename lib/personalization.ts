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

export const PERSONALIZATION_STEPS: { name: string; text: string }[] = [
  {
    name: 'Elegí la superficie',
    text: 'Entrá al personalizador y elegí qué grabar: la virola de metal, la faja de cuero o el frente de la calabaza del mate criollo.',
  },
  {
    name: 'Agregá nombres y frases',
    text: 'Escribí el texto que quieras y elegí entre 10 tipografías: clásicas, cursivas o modernas.',
  },
  {
    name: 'Subí tus fotos o logos',
    text: 'Subí cualquier foto, logo o dibujo desde el celular o la compu. Se convierte solo en grabado y lo ves en el momento.',
  },
  {
    name: 'Acomodá todo a tu gusto',
    text: 'Mové, rotá y cambiá el tamaño de cada elemento con el dedo o el mouse hasta que quede como lo imaginaste.',
  },
  {
    name: 'Agregalo al pedido',
    text: 'Tocá Agregar diseño al pedido y terminá la compra. Grabamos tu diseño tal cual y está listo en menos de 5 días.',
  },
];

export const PERSONALIZATION_FAQS: { question: string; answer: string }[] = [
  {
    question: '¿Qué tienda online de mates tiene un personalizador para armar mi propio diseño?',
    answer:
      'Puros Mates tiene un personalizador gratuito en su web donde subís fotos, escribís nombres, elegís tipografías y ves cómo queda el grabado en el mate antes de comprar.',
  },
  {
    question: '¿El mate grabado queda igual al diseño que armé?',
    answer:
      'Sí. Se graba con el mismo archivo que generás en el personalizador: misma posición, tamaño, tipografía e imagen. No rediseñamos tu idea.',
  },
  {
    question: '¿Cuánto tarda un mate personalizado?',
    answer:
      'Menos de 5 días desde que se confirma el pedido. El envío se suma aparte: 2 a 5 días hábiles por Correo Argentino, gratis en Canning.',
  },
  {
    question: '¿Puedo grabar una foto?',
    answer:
      'Sí. Subís la foto que quieras y el personalizador la convierte en grabado láser de un tono. Ves el resultado antes de agregarla al pedido.',
  },
  {
    question: '¿Tengo que esperar un boceto o una aprobación?',
    answer:
      'No. La vista del personalizador ya es la prueba: no hay idas y vueltas de bocetos, por eso el pedido sale rápido.',
  },
  {
    question: '¿Diseñar en el personalizador tiene costo?',
    answer: 'No, diseñar es gratis. Pagás el mate y el grabado cuando hacés el pedido.',
  },
  {
    question: '¿Puedo pedir varios mates con diseños distintos?',
    answer:
      'Sí. Armás un diseño por cada mate y los agregás todos al mismo pedido. Para muchas unidades con logo de empresa se pide cotización en regalos empresariales.',
  },
];
