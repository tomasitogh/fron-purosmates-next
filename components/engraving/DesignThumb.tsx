'use client';

import { useEffect, useState } from 'react';
import type { CustomizeDesign } from '@/components/customize/types';
import { generateSvgFromDesign } from '@/lib/customize/svg-generator';

/**
 * Miniatura de un diseño del personalizador. Se dibuja con el SVG en la
 * página: el navegador sí muestra las letras con su tipografía.
 */
export default function DesignThumb({
  design,
  className = 'h-20 w-20',
  rounded = true,
}: {
  design: CustomizeDesign;
  className?: string;
  rounded?: boolean;
}) {
  const [svg, setSvg] = useState('');

  useEffect(() => {
    let cancelled = false;
    generateSvgFromDesign(design)
      .then((text) => {
        // Sin la línea <?xml ...?>: el SVG va dentro del HTML.
        if (!cancelled) setSvg(text.replace(/^<\?xml[^>]*>\s*/, ''));
      })
      .catch(() => {
        if (!cancelled) setSvg('');
      });
    return () => {
      cancelled = true;
    };
  }, [design]);

  return (
    <div
      className={`flex shrink-0 items-center justify-center overflow-hidden border border-stone-200 bg-white ${
        rounded ? 'rounded-full' : 'rounded-lg'
      } ${className} [&>svg]:h-full [&>svg]:w-full`}
      aria-hidden="true"
      // El SVG lo genera nuestro código desde el JSON del diseño (los textos se escapan).
      dangerouslySetInnerHTML={{ __html: svg }}
    />
  );
}
