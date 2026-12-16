import React from 'react';
import { Card } from './ui';

/** Cómo usar el panel: rutina semanal y por qué funciona cada cosa. */
export default function SeoGuide() {
  return (
    <div className="space-y-4 text-sm leading-relaxed text-gray-700">
      <Card title="Rutina semanal (30-40 minutos)">
        <ol className="list-decimal space-y-2 pl-5">
          <li>
            <b>Preguntas en IA:</b> abrí una ventana de incógnito. Para cada pregunta tocá el
            casillero del motor, usá <i>Copiar pregunta</i> o <i>Abrir en…</i> y anotá: si nos
            nombra, en qué lugar, si enlaza la web, qué tiendas recomienda y las fuentes que cita.
            No hace falta hacerlas todas cada semana: priorizá las de <b>Compra</b> y <b>Local</b>,
            y rotá el resto.
          </li>
          <li>
            <b>Search Console (cada 2-4 semanas):</b> Rendimiento → 3 meses → Exportar → CSV. Subí
            Consultas.csv y Páginas.csv. Repetí con el informe de <i>IA generativa</i> poniéndole
            ese nombre.
          </li>
          <li>
            <b>Accionables:</b> pasá las 2-3 sugerencias de impacto ALTO a accionables y agendalas
            en el Calendario. Mejor pocas y terminadas que muchas abiertas.
          </li>
          <li>
            <b>Resumen → Copiar informe para Claude:</b> pegalo en Claude (o en una rutina
            programada de Claude Code) y pedile el plan de la semana. Tiene todo lo cargado y no
            cuesta nada extra.
          </li>
        </ol>
      </Card>

      <Card title="Cómo correr las preguntas sin sesgo">
        <ul className="list-disc space-y-1.5 pl-5">
          <li>
            Incógnito y sin sesión iniciada en Google. En ChatGPT usá <i>chat temporal</i> (el link
            “Abrir en ChatGPT” ya lo abre así) para que no use la memoria de lo que ya le contaste
            de Puros Mates.
          </li>
          <li>Escribí la pregunta tal cual está, sin agregar “Puros Mates”.</li>
          <li>
            Una misma IA puede responder distinto cada vez: lo que importa es la tendencia de varias
            semanas, no un resultado suelto.
          </li>
          <li>
            Si la IA dice algo incorrecto de nosotros (precios, métodos de pago, zona), anotalo en
            Notas: es una señal de que falta esa información clara en la web.
          </li>
        </ul>
      </Card>

      <Card title="Qué hace que las IAs y Google nos recomienden">
        <ul className="list-disc space-y-1.5 pl-5">
          <li>
            <b>Respuestas directas y citables:</b> el primer párrafo de cada página/nota tiene que
            responder la pregunta en 2 líneas. Las IAs copian pasajes cortos.
          </li>
          <li>
            <b>Confianza verificable:</b> reseñas en Google, personas reales detrás (Luciana y
            Tomás), fotos propias, datos de contacto y envío claros. Es lo que separa una tienda
            real de una “trucha”.
          </li>
          <li>
            <b>Menciones en otros sitios:</b> las IAs recomiendan lo que ven nombrado en varias
            fuentes (listas, notas, foros, Instagram). La pestaña Competencia muestra qué fuentes
            citan.
          </li>
          <li>
            <b>Local sin local:</b> para “dónde comprar un mate en Canning / Monte Grande” manda el
            Perfil de Empresa de Google como negocio con zona de servicio (sin dirección visible),
            las reseñas que nombran la zona y las menciones en la comunidad de zona sur.
          </li>
          <li>
            <b>Instagram → ventas:</b> cada reel que funciona tiene que llevar a un lugar concreto
            de la web (link en bio con UTM, historia destacada, comentario fijado). Si la gente
            busca “puros mates” en Google después de verlos, eso se ve en Search Console como
            búsquedas de marca.
          </li>
        </ul>
      </Card>
    </div>
  );
}
