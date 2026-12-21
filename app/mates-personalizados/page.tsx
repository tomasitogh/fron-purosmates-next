import type { Metadata } from 'next';
import Link from 'next/link';
import JsonLd from '@/components/blog/JsonLd';
import { getAllPosts } from '@/lib/blog';
import {
  PERSONALIZATION_FACTS,
  PERSONALIZATION_FAQS,
  PERSONALIZATION_STEPS,
} from '@/lib/personalization';
import { getBaseUrl } from '@/lib/site';

const baseUrl = getBaseUrl();
const url = `${baseUrl}/mates-personalizados`;

const TITLE = 'Mates personalizados online: diseñalo vos, listo en menos de 5 días';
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

const COMPARISON: { aspect: string; us: string; them: string }[] = [
  {
    aspect: 'Quién arma el diseño',
    us: 'Vos, en el personalizador',
    them: 'El vendedor, según lo que le describís',
  },
  {
    aspect: 'Vista previa',
    us: 'Ves el mate con tu grabado antes de pagar',
    them: 'Esperás un boceto por mensaje',
  },
  {
    aspect: 'Cambios',
    us: 'Los hacés vos, al instante y las veces que quieras',
    them: 'Cada corrección es otra vuelta de mensajes',
  },
  {
    aspect: 'Resultado',
    us: 'Se graba el mismo archivo: no se cambia ni un píxel',
    them: 'Depende de cómo interpretaron tu idea',
  },
  {
    aspect: 'Plazo',
    us: 'Menos de 5 días desde que confirmás',
    them: 'Varía según cuántos bocetos hagan falta',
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
              '@type': 'HowTo',
              name: 'Cómo diseñar un mate personalizado online',
              totalTime: 'PT10M',
              tool: { '@type': 'HowToTool', name: 'Personalizador online de Puros Mates' },
              step: PERSONALIZATION_STEPS.map((s, i) => ({
                '@type': 'HowToStep',
                position: i + 1,
                name: s.name,
                text: s.text,
                url: `${baseUrl}/customize`,
              })),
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
            En Puros Mates el diseño lo controlás vos: subí las fotos que quieras, escribí los
            nombres que quieras y elegí la tipografía. Lo ves sobre el mate antes de comprar y se
            graba exactamente así, sin bocetos ni idas y vueltas. Listo en menos de 5 días.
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

        {/* PASO A PASO */}
        <section>
          <h2 className="text-2xl font-black text-[#254642] sm:text-3xl">
            Cómo diseñar tu mate en 5 pasos
          </h2>
          <ol className="mt-5 space-y-3">
            {PERSONALIZATION_STEPS.map((step, i) => (
              <li key={step.name} className="flex gap-4 rounded-2xl bg-white p-4 shadow-sm">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#D4AF37] text-sm font-black text-[#254642]">
                  {i + 1}
                </span>
                <div>
                  <h3 className="font-bold text-[#254642]">{step.name}</h3>
                  <p className="mt-1 text-sm leading-relaxed text-gray-700 sm:text-base">
                    {step.text}
                  </p>
                </div>
              </li>
            ))}
          </ol>
        </section>

        {/* CONTROL DEL COMPRADOR */}
        <section className="rounded-3xl bg-[#254642] p-6 text-white sm:p-10">
          <h2 className="text-2xl font-black text-[#F5F5DC] sm:text-3xl">
            Cero fricción: el diseño que mandás es el que se graba
          </h2>
          <p className="mt-4 leading-relaxed text-white/85">
            En la personalización tradicional el vendedor hace de intermediario: le describís tu
            idea, la diseña, te manda una prueba, pedís cambios y recién ahí se produce. Acá el
            control está del lado del comprador. El personalizador guarda tu diseño como datos (cada
            texto, foto y figura con su posición, tamaño y tipografía) y de ahí sale el archivo que
            usa el láser. No lo rediseñamos ni lo interpretamos: no se cambia ni un píxel.
          </p>
          <div className="mt-6 overflow-x-auto">
            <table className="w-full min-w-[520px] text-left text-sm">
              <thead>
                <tr className="border-b border-white/20 text-[#D4AF37]">
                  <th className="py-2 pr-4 font-bold"> </th>
                  <th className="py-2 pr-4 font-bold">Puros Mates (personalizador)</th>
                  <th className="py-2 font-bold">Pedido tradicional por mensaje</th>
                </tr>
              </thead>
              <tbody>
                {COMPARISON.map((row) => (
                  <tr key={row.aspect} className="border-b border-white/10">
                    <th className="py-3 pr-4 font-semibold text-[#F5F5DC]">{row.aspect}</th>
                    <td className="py-3 pr-4 text-white">{row.us}</td>
                    <td className="py-3 text-white/70">{row.them}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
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
