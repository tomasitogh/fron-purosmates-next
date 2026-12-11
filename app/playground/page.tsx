import type { Metadata } from 'next';
import Link from 'next/link';
import JsonLd from '@/components/blog/JsonLd';
import MateGame from '@/components/playground/MateGame';
import { parseChallenge } from '@/components/playground/share';
import { getBaseUrl } from '@/lib/site';

const baseUrl = getBaseUrl();
const url = `${baseUrl}/playground`;

type Props = { searchParams: Promise<{ p?: string | string[] }> };

/**
 * Con `?p=94` (link compartido desde el final del juego) la vista previa muestra
 * el puntaje a superar. La URL canónica sigue siendo /playground.
 */
export async function generateMetadata({ searchParams }: Props): Promise<Metadata> {
  const score = parseChallenge((await searchParams).p);
  const ogTitle =
    score != null
      ? `Saqué ${score}/100 cebando un mate en 3D. ¿Me ganás?`
      : 'Cebá tu mate en 3D | Puros Mates';
  const ogDescription =
    score != null
      ? 'Elegí tu equipo, cebá un mate paso a paso y tratá de superar mi puntaje. Es gratis y se juega desde el celu.'
      : 'Sentate a la mesa, elegí tu equipo y cebá un mate paso a paso. ¿Cuánto sacás vos?';
  const image = {
    url: score != null ? `/playground/og?p=${score}` : '/playground/og',
    width: 1200,
    height: 630,
    alt: 'Cebá tu mate: juego 3D de Puros Mates',
  };
  return {
    title: 'Juego de cebar mate en 3D gratis: Cebá tu mate',
    description:
      'Juego de cebar mate en 3D, gratis y sin descargas: elegí termo, mate, bombilla y yerba, y cebá un mate paso a paso. Poné a prueba tu pulso matero y compartí tu puntaje.',
    alternates: { canonical: '/playground' },
    openGraph: {
      title: ogTitle,
      description: ogDescription,
      url: '/playground',
      type: 'website',
      locale: 'es_AR',
      siteName: 'Puros Mates',
      images: [image],
    },
    twitter: {
      card: 'summary_large_image',
      title: ogTitle,
      description: ogDescription,
      images: [image.url],
    },
  };
}

/**
 * Playground 3D. Esta ruta es la ÚNICA que descarga Three.js: el motor se carga
 * con import() dinámico dentro de <MateGame/>, así que el resto del e-commerce
 * no suma ni un byte de JavaScript por este juego.
 */
export default async function PlaygroundPage({ searchParams }: Props) {
  const challenge = parseChallenge((await searchParams).p);
  return (
    <>
      <JsonLd
        data={{
          '@context': 'https://schema.org',
          '@graph': [
            {
              '@type': 'VideoGame',
              name: 'Cebá tu mate',
              alternateName: ['Juego de cebar mate', 'Juego del mate 3D'],
              keywords: 'juego de cebar mate, cebar un mate, juego del mate, juego de mate 3D',
              url,
              inLanguage: 'es-AR',
              description:
                'Juego 3D en el navegador para aprender a cebar un mate: elegir termo, mate, bombilla y yerba, y prepararlo paso a paso.',
              genre: ['Educativo', 'Simulación'],
              gamePlatform: 'Web browser',
              applicationCategory: 'Game',
              operatingSystem: 'Any',
              isAccessibleForFree: true,
              offers: { '@type': 'Offer', price: 0, priceCurrency: 'ARS' },
              publisher: { '@type': 'Organization', name: 'Puros Mates', url: baseUrl },
            },
            {
              '@type': 'HowTo',
              name: 'Cómo cebar un mate',
              url,
              step: [
                'Agarrá el mate.',
                'Llenalo con yerba entre dos tercios y tres cuartos.',
                'Inclinalo para formar una pendiente de yerba.',
                'Tirá un chorrito de agua tibia en el hueco.',
                'Esperá 5 segundos a que la yerba absorba el agua.',
                'Tirá agua de nuevo para terminar de humedecer.',
                'Colocá la bombilla en el hueco, sin moverla después.',
                'Cebá con agua a 70–80 °C sobre la pared, sin mojar la montañita.',
                '¡Tomalo hasta el ruidito!',
              ].map((text, i) => ({ '@type': 'HowToStep', position: i + 1, text })),
            },
          ],
        }}
      />
      <MateGame challenge={challenge} />
      <noscript>
        <p style={{ padding: 24 }}>
          Este juego necesita JavaScript. Mientras tanto, leé{' '}
          <Link href="/blog/como-cebar-un-mate-paso-a-paso">cómo cebar un mate paso a paso</Link>,{' '}
          <Link href="/blog/juego-de-cebar-mate-online-gratis">cómo es el juego de cebar mate</Link>{' '}
          y{' '}
          <Link href="/blog/como-sacar-100-puntos-en-el-juego-de-cebar-mate">
            cómo sacar 100 puntos
          </Link>
          .
        </p>
      </noscript>
    </>
  );
}
