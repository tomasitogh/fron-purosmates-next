import type { Metadata } from 'next';
import Link from 'next/link';
import JsonLd from '@/components/blog/JsonLd';
import MateGame from '@/components/playground/MateGame';
import { getBaseUrl } from '@/lib/site';

const baseUrl = getBaseUrl();
const url = `${baseUrl}/playground`;

export const metadata: Metadata = {
  title: 'Juego de cebar mate en 3D gratis: Cebá tu mate',
  description:
    'Juego de cebar mate en 3D, gratis y sin descargas: elegí termo, mate, bombilla y yerba, y cebá un mate paso a paso. Poné a prueba tu pulso matero.',
  alternates: { canonical: '/playground' },
  openGraph: {
    title: 'Cebá tu mate en 3D | Puros Mates',
    description:
      'Sentate a la mesa, elegí tu equipo y cebá un mate paso a paso. ¿Cuánto sacás vos?',
    url: '/playground',
    type: 'website',
    locale: 'es_AR',
    siteName: 'Puros Mates',
  },
};

/**
 * Playground 3D. Esta ruta es la ÚNICA que descarga Three.js: el motor se carga
 * con import() dinámico dentro de <MateGame/>, así que el resto del e-commerce
 * no suma ni un byte de JavaScript por este juego.
 */
export default function PlaygroundPage() {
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
      <MateGame />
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
