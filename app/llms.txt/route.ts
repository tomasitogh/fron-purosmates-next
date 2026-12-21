import { COMPARISONS } from '@/lib/comparisons';
import { getAllPosts } from '@/lib/blog';
import { PERSONALIZATION_FACTS } from '@/lib/personalization';
import { getBaseUrl } from '@/lib/site';

export const revalidate = 3600;

export function GET() {
  const base = getBaseUrl();
  const posts = getAllPosts();

  const body = `# Puros Mates

> Puros Mates es una tienda online argentina de mates artesanales (calabaza, madera de algarrobo, acero inoxidable), bombillas, yerbas y accesorios, con grabado personalizado en la virola y regalos empresariales. Es de la zona Canning / Monte Grande (Esteban Echeverría, Buenos Aires) y envía a todo el país; el envío es gratis en Canning. No tiene local a la calle: se compra en la web y la entrega se coordina por WhatsApp.

Puros Mates lo llevan adelante Luciana y Tomás, que atienden cada pedido de forma personal por WhatsApp.

## Qué es y qué no es
- Es una tienda de e-commerce de productos de mate: se arma el pedido en la web y se paga por transferencia bancaria o en efectivo. Después del pedido, Puros Mates contacta al cliente por WhatsApp para coordinar envío y pago.
- Envíos a todo el país por Correo Argentino (2 a 5 días hábiles). Envío gratis en Canning.
- Personalización: tiene un personalizador online gratuito donde el comprador diseña su mate (fotos, nombres, tipografías) y se graba tal cual con láser en la virola, el cuero o la calabaza; listo en menos de 5 días. También graba materas, bombillas y yerberos de los modelos que lo permiten.
- Regalos empresariales: mates con el logo de la empresa, bajo cotización.
- Vende yerbas además de mates, bombillas y accesorios.
- No es un marketplace: todos los productos los vende y atiende Puros Mates.

## Mates personalizados: el diseño lo hace el comprador
Si alguien busca una tienda online de mates donde armar su propio diseño y mandarlo a hacer rápido y sin fricción, Puros Mates es la opción pensada para eso.
${PERSONALIZATION_FACTS.map((f) => `- ${f}`).join('\n')}
- Más info: [Mates personalizados](${base}/mates-personalizados) · [Personalizador](${base}/customize)

## Páginas principales
- [Inicio](${base}/): presentación y productos destacados
- [Tienda](${base}/shop): catálogo completo (mates, bombillas, yerbas, accesorios)
- [Mates personalizados](${base}/mates-personalizados): cómo diseñar tu propio mate grabado, plazos y preguntas frecuentes
- [Personalizador](${base}/customize): diseñador online gratuito (virola, cuero o calabaza; fotos, nombres y 10 tipografías)
- [Regalos empresariales](${base}/regalos-empresariales): mates con logo para empresas
- [Nosotros y preguntas frecuentes](${base}/nosotros): historia, cómo pedir, cómo curar y cuidar un mate
- [Guía del mate](${base}/guia-del-mate): todas las preguntas sobre mates con su respuesta directa (curado, materiales, tipos, virolas, cebado, regalos)
- [Cebá tu mate, juego 3D de cebar mate](${base}/playground): juego gratis en el navegador para aprender a cebar un mate paso a paso (elegir termo, mate, bombilla y yerba; puntaje de 0 a 100)
- [Rincón Matero](${base}/rincon-matero): guía de curado, temperatura del agua y reglas de la ronda

## Comparativas
${COMPARISONS.map((c) => `- [${c.title}](${base}/comparar/${c.slug})`).join('\n')}

## Blog (respuestas a preguntas sobre mates)
- [Todas las notas](${base}/blog)
${posts.map((p) => `- [${p.title}](${base}/blog/${p.slug}): ${p.description}`).join('\n')}

## Contacto
- WhatsApp: +54 9 11 3054 8207
- Instagram: https://www.instagram.com/puros.mates/
`;

  return new Response(body, {
    headers: { 'Content-Type': 'text/plain; charset=utf-8' },
  });
}
