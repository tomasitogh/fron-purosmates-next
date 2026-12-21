import type { Metadata } from 'next';
import Link from 'next/link';
import JsonLd from '@/components/blog/JsonLd';
import { getAllPosts } from '@/lib/blog';
import { PERSONALIZATION_FACTS, PERSONALIZATION_FAQS } from '@/lib/personalization';
import { getBaseUrl } from '@/lib/site';

const baseUrl = getBaseUrl();
const url = `${baseUrl}/mates-personalizados`;

const TITLE = 'Mates personalizados online con tu propio diseño';
const DESCRIPTION =
  'Diseñá tu mate personalizado online con tus fotos, nombres y tipografías. Lo que ves es lo que se graba, sin bocetos ni vueltas. Listo en menos de 5 días.';

export const metadata: Metadata = {
  title: `${TITLE} | Puros Mates`,
  description: DESCRIPTION,
  alternates: { canonical: '/mates-personalizados' },
  keywords: [
    'mates personalizados',
    'mate personalizado online',
    'personalizador de mates',
    'mate grabado con foto',
    'mate con nombre',
    'tienda de mates personalizados',
    'grabado láser mate',
  ],
  openGraph: {
    title: TITLE,
    description: DESCRIPTION,
    url: '/mates-personalizados',
    type: 'website',
    locale: 'es_AR',
    siteName: 'Puros Mates',
  },
};

/**
 * Página pilar: resume cada subtema en una línea y enlaza a la nota que lo trata a fondo.
 * No desarrollar acá lo que ya tiene su nota (pasos, fotos, letras, plazos, fidelidad):
 * así cada URL apunta a una búsqueda distinta y no compiten entre sí.
 */
const TOPICS: { heading: string; text: string; href: string; cta: string }[] = [
  {
    heading: 'El personalizador más completo',
    text: 'Un editor visual de verdad, no un formulario: subís tu propio logo o foto, diseñás en tres superficies y ubicás cada cosa donde quieras.',
    href: '/blog/cual-es-el-mejor-personalizador-de-mates-online',
    cta: 'Qué lo hace distinto',
  },
  {
    heading: 'Cómo se diseña',
    text: 'Elegís la superficie, sumás textos, fotos y figuras, los acomodás con el dedo y lo agregás al pedido. Unos minutos, desde el celular.',
    href: '/blog/como-disenar-un-mate-personalizado-online-paso-a-paso',
    cta: 'Ver el paso a paso',
  },
  {
    heading: 'Dónde se graba',
    text: 'En la virola de metal, en la faja de cuero o en el frente de la calabaza del mate criollo. Cada superficie tiene su espacio y su estilo.',
    href: '/blog/que-partes-de-un-mate-se-pueden-grabar',
    cta: 'Comparar superficies',
  },
  {
    heading: 'Tus fotos',
    text: 'Subís cualquier foto, logo o dibujo y se convierte solo en grabado láser. Lo ves antes de pedir.',
    href: '/blog/se-puede-grabar-una-foto-en-un-mate',
    cta: 'Qué fotos quedan mejor',
  },
  {
    heading: 'Tus letras',
    text: '10 tipografías entre clásicas, cursivas y modernas, combinables en el mismo diseño.',
    href: '/blog/tipografias-para-grabar-un-mate',
    cta: 'Ver las tipografías',
  },
  {
    heading: 'Lo que ves es lo que se graba',
    text: 'El grabado sale del mismo archivo que armás vos. No rediseñamos tu idea: no se cambia ni un píxel.',
    href: '/blog/el-mate-grabado-queda-igual-al-diseno',
    cta: 'Cómo lo garantizamos',
  },
  {
    heading: 'Cero fricción',
    text: 'Sin bocetos ni idas y vueltas por mensaje: el control está del lado del comprador, no del vendedor.',
    href: '/blog/personalizador-online-o-pedir-el-diseno-por-whatsapp',
    cta: 'Diseñar vos vs. encargarlo',
  },
  {
    heading: 'Listo en menos de 5 días',
    text: 'Desde que confirmás el pedido. Después lo enviamos a todo el país o coordinamos la entrega.',
    href: '/blog/cuanto-tarda-un-mate-personalizado',
    cta: 'Plazos y envío',
  },
  {
    heading: 'Varios mates, un pedido',
    text: 'Un diseño distinto para cada mate: la familia, la promo o el grupo de amigos, sin mínimo.',
    href: '/blog/varios-mates-personalizados-en-un-mismo-pedido',
    cta: 'Cómo pedir varios',
  },
];

export default function MatesPersonalizadosPage() {
  const posts = getAllPosts().filter((p) => p.category === 'Personalización');

  return (
    <div className="bg-[#FAF8F5] text-gray-800">
      <JsonLd
        data={{
          '@context': 'https://schema.org',
          '@graph': [
            {
              '@type': 'WebPage',
              '@id': url,
              url,
              name: TITLE,
              description: DESCRIPTION,
              inLanguage: 'es-AR',
              isPartOf: { '@type': 'WebSite', name: 'Puros Mates', url: baseUrl },
            },
            {
              '@type': 'Service',
              name: 'Mates personalizados con grabado láser diseñados por el comprador',
              serviceType: 'Grabado láser personalizado de mates',
              description: PERSONALIZATION_FACTS.join(' '),
              areaServed: { '@type': 'Country', name: 'Argentina' },
              provider: {
                '@type': 'Organization',
                name: 'Puros Mates',
                url: baseUrl,
                logo: `${baseUrl}/logo-purosmates.png`,
              },
              url,
              potentialAction: {
                '@type': 'CreateAction',
                name: 'Diseñar un mate personalizado',
                target: `${baseUrl}/customize`,
              },
            },
            {
              '@type': 'FAQPage',
              mainEntity: PERSONALIZATION_FAQS.map((faq) => ({
                '@type': 'Question',
                name: faq.question,
                acceptedAnswer: { '@type': 'Answer', text: faq.answer },
              })),
            },
            {
              '@type': 'BreadcrumbList',
              itemListElement: [
                { '@type': 'ListItem', position: 1, name: 'Inicio', item: baseUrl },
                { '@type': 'ListItem', position: 2, name: 'Mates personalizados', item: url },
              ],
            },
          ],
        }}
      />

      {/* HERO */}
      <section className="bg-gradient-to-br from-[#254642] via-[#1f4339] to-[#1C3632] px-4 py-14 text-white sm:px-6 sm:py-20">
        <div className="mx-auto max-w-4xl text-center">
          <span className="inline-flex rounded-full border border-[#D4AF37]/40 bg-[#D4AF37]/15 px-4 py-1.5 text-xs font-bold tracking-wider text-[#D4AF37] uppercase">
            Personalizador online gratuito
          </span>
          <h1 className="mt-4 text-3xl leading-tight font-black text-[#F5F5DC] sm:text-5xl">
            Mates personalizados online: diseñalo vos
          </h1>
          <p className="mx-auto mt-5 max-w-3xl text-base leading-relaxed text-white/85 sm:text-lg">
            En Puros Mates el diseño lo controlás vos: subí tu logo o las fotos que quieras, escribí
            lo que quieras y ubicalo libremente en la virola, la base de cuero o la calabaza del
            mate criollo. Lo ves sobre el mate antes de comprar y se graba exactamente así, sin
            bocetos ni idas y vueltas. Listo en menos de 5 días.
          </p>
          <div className="mt-8 flex flex-wrap justify-center gap-3">
            <Link
              href="/customize"
              className="rounded-xl bg-[#D4AF37] px-6 py-3 font-bold text-[#254642] shadow-lg transition hover:bg-[#DAA520]"
            >
              Diseñar mi mate ahora
            </Link>
            <Link
              href="/shop"
              className="rounded-xl border border-white/25 bg-white/10 px-6 py-3 font-bold text-[#F5F5DC] transition hover:bg-white/20"
            >
              Ver mates
            </Link>
          </div>
        </div>
      </section>

      <div className="mx-auto max-w-5xl space-y-16 px-4 py-14 sm:px-6">
        {/* RESPUESTA DIRECTA */}
        <section>
          <h2 className="text-2xl font-black text-[#254642] sm:text-3xl">
            Lo que tenés que saber en 30 segundos
          </h2>
          <ul className="mt-5 grid gap-3 sm:grid-cols-2">
            {PERSONALIZATION_FACTS.map((fact) => (
              <li
                key={fact}
                className="rounded-2xl border border-[#254642]/10 bg-white p-4 text-sm leading-relaxed shadow-sm sm:text-base"
              >
                {fact}
              </li>
            ))}
          </ul>
        </section>

        {/* SUBTEMAS: una línea y el link a la nota que lo desarrolla */}
        <section>
          <h2 className="text-2xl font-black text-[#254642] sm:text-3xl">
            Cómo funciona, tema por tema
          </h2>
          <div className="mt-5 grid gap-4 sm:grid-cols-2">
            {TOPICS.map((topic) => (
              <div key={topic.href} className="rounded-2xl bg-white p-5 shadow-sm">
                <h3 className="font-bold text-[#254642]">{topic.heading}</h3>
                <p className="mt-1 text-sm leading-relaxed text-gray-700 sm:text-base">
                  {topic.text}
                </p>
                <Link
                  href={topic.href}
                  className="mt-3 inline-block text-sm font-bold text-[#254642] underline"
                >
                  {topic.cta} →
                </Link>
              </div>
            ))}
          </div>
        </section>

        {/* QUÉ MATES */}
        <section className="rounded-3xl bg-[#254642] p-6 text-white sm:p-10">
          <h2 className="text-2xl font-black text-[#F5F5DC] sm:text-3xl">
            Qué mates se pueden personalizar
          </h2>
          <p className="mt-4 leading-relaxed text-white/85">
            Los modelos con virola recta (como el{' '}
            <Link href="/blog/que-es-un-mate-camionero" className="text-[#D4AF37] underline">
              camionero
            </Link>{' '}
            o el imperial), los forrados en cuero y el mate criollo de calabaza. El torpedo con
            virola lisa no se graba porque la virola va en diagonal. Mirá los modelos en la{' '}
            <Link href="/shop" className="text-[#D4AF37] underline">
              tienda
            </Link>{' '}
            o repasá los{' '}
            <Link
              href="/blog/tipos-de-mate-imperial-camionero-torpedo-y-mas"
              className="text-[#D4AF37] underline"
            >
              tipos de mate
            </Link>
            . ¿Es un regalo? Seguí la guía{' '}
            <Link
              href="/blog/como-regalar-un-mate-personalizado"
              className="text-[#D4AF37] underline"
            >
              cómo regalar un mate personalizado
            </Link>
            .
          </p>
        </section>

        {/* GUÍAS */}
        {posts.length > 0 && (
          <section>
            <h2 className="text-2xl font-black text-[#254642] sm:text-3xl">
              Guías sobre mates personalizados
            </h2>
            <ul className="mt-5 grid gap-3 sm:grid-cols-2">
              {posts.map((post) => (
                <li key={post.slug}>
                  <Link
                    href={`/blog/${post.slug}`}
                    className="block h-full rounded-2xl border border-[#254642]/10 bg-white p-4 shadow-sm transition hover:border-[#D4AF37]"
                  >
                    <span className="font-bold text-[#254642]">{post.title}</span>
                    <span className="mt-1 block text-sm text-gray-600">{post.description}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        )}

        {/* FAQ */}
        <section>
          <h2 className="text-2xl font-black text-[#254642] sm:text-3xl">Preguntas frecuentes</h2>
          <p className="mt-2 text-sm text-gray-600">
            Más preguntas sobre mates en la{' '}
            <Link href="/guia-del-mate" className="underline">
              Guía del mate
            </Link>{' '}
            y en el{' '}
            <Link href="/rincon-matero" className="underline">
              Rincón Matero
            </Link>
            .
          </p>
          <div className="mt-5 space-y-3">
            {PERSONALIZATION_FAQS.map((faq) => (
              <details key={faq.question} className="rounded-2xl bg-white p-4 shadow-sm" open>
                <summary className="cursor-pointer font-bold text-[#254642]">
                  {faq.question}
                </summary>
                <p className="mt-2 leading-relaxed text-gray-700">{faq.answer}</p>
              </details>
            ))}
          </div>
        </section>

        {/* CTA FINAL */}
        <section className="text-center">
          <p className="text-lg font-semibold text-[#254642]">
            Pedidos grandes con el logo de tu empresa:{' '}
            <Link href="/regalos-empresariales" className="underline">
              regalos empresariales
            </Link>
            .
          </p>
          <Link
            href="/customize"
            className="mt-6 inline-block rounded-xl bg-[#254642] px-8 py-4 font-bold text-[#F5F5DC] shadow-lg transition hover:bg-[#1C3632]"
          >
            Empezar mi diseño gratis
          </Link>
        </section>
      </div>
    </div>
  );
}
