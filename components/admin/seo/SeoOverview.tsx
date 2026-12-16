'use client';

import React, { useMemo } from 'react';
import { ArrowRight, ClipboardCopy, Sparkles } from 'lucide-react';
import {
  brandSplit,
  buildClaudeReport,
  engineVisibility,
  gscTotals,
  overallScore,
  stalePrompts,
  suggestActions,
} from '@/lib/seo/analysis';
import { engineInfo } from '@/lib/seo/engines';
import type { SeoContext } from './AdminSeo';
import { Bar, Card, Pill, Stat, btnPrimary, btnSecondary, copyToClipboard, pct } from './ui';

export default function SeoOverview({ ctx }: { ctx: SeoContext }) {
  const { data, gscQueries, gscPages, gscLabel, goTo } = ctx;
  const { prompts, checks, competitors, actions } = data;

  const score = overallScore(prompts, checks);
  const visibility = engineVisibility(prompts, checks);
  const stale = useMemo(() => stalePrompts(prompts, checks, new Date()), [prompts, checks]);
  const suggestions = useMemo(
    () =>
      suggestActions({
        prompts,
        checks,
        competitors,
        gscQueries,
        gscPages,
        existingSources: new Set(actions.map((a) => a.source).filter((s): s is string => !!s)),
      }),
    [prompts, checks, competitors, gscQueries, gscPages, actions]
  );
  const openActions = actions.filter((a) => a.status === 'PENDIENTE' || a.status === 'EN_CURSO');
  const totals = gscQueries.length ? gscTotals(gscQueries) : null;
  const split = gscQueries.length ? brandSplit(gscQueries) : null;

  const copyReport = () =>
    copyToClipboard(
      buildClaudeReport({
        prompts,
        checks,
        competitors,
        gscQueries,
        gscPages,
        gscLabel,
        openActions: openActions.map((a) => ({ title: a.title, status: a.status })),
        today: new Date(),
      }),
      'Informe copiado: pegalo en Claude'
    );

  if (!prompts.length) {
    return (
      <Card title="Empecemos">
        <p className="text-sm text-gray-600">
          Todavía no hay preguntas cargadas. Andá a <b>Preguntas en IA</b> y tocá{' '}
          <b>Cargar preguntas sugeridas</b>: son las búsquedas en las que queremos aparecer (dónde
          comprar un mate, en Canning, personalizados, regalos, yerba…). Después, una vez por
          semana, las corrés en incógnito y anotás qué respondió cada IA.
        </p>
        <button type="button" className={`${btnPrimary} mt-3`} onClick={() => goTo('prompts')}>
          Ir a Preguntas en IA <ArrowRight className="h-4 w-4" />
        </button>
      </Card>
    );
  }

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat
          label="Puntaje IA"
          value={score == null ? '—' : `${score}/100`}
          tone={score == null ? 'default' : score >= 50 ? 'good' : score >= 25 ? 'warn' : 'bad'}
          hint="Aparecer 60 · enlace 25 · 1º lugar 15"
        />
        <Stat
          label="Preguntas seguidas"
          value={prompts.filter((p) => p.active).length}
          hint={`${stale.length} con chequeos pendientes`}
          tone={stale.length ? 'warn' : 'good'}
        />
        <Stat
          label="Accionables abiertos"
          value={openActions.length}
          hint={`${suggestions.length} sugerencias nuevas`}
        />
        <Stat
          label="Google (export)"
          value={totals ? `${totals.clicks} clics` : '—'}
          hint={
            totals
              ? `${totals.impressions.toLocaleString('es-AR')} impresiones · CTR ${pct(totals.ctr)}`
              : 'Importá un export de Search Console'
          }
        />
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card
          title="¿Nos recomiendan las IAs?"
          subtitle="Último resultado de cada pregunta activa, por motor"
        >
          <ul className="space-y-3">
            {visibility.map((v) => {
              const info = engineInfo(v.engine);
              return (
                <li key={v.engine}>
                  <div className="mb-1 flex items-center justify-between text-sm">
                    <span className="font-medium text-gray-700">{info.label}</span>
                    <span className="text-xs text-gray-500">
                      {v.checked
                        ? `${v.appeared}/${v.checked} preguntas · ${v.linked} con link${
                            v.avgPosition != null ? ` · lugar ${v.avgPosition.toFixed(1)}` : ''
                          }`
                        : 'sin chequear'}
                    </span>
                  </div>
                  <Bar value={v.rate} color={info.color} />
                </li>
              );
            })}
          </ul>
        </Card>

        <Card
          title="Qué hacer ahora"
          subtitle="Sugerencias a partir de los datos"
          actions={
            <button type="button" className={btnSecondary} onClick={() => goTo('actions')}>
              Ver todo
            </button>
          }
        >
          {suggestions.length || openActions.length ? (
            <ul className="space-y-2">
              {openActions.slice(0, 3).map((a) => (
                <li key={`a${a.id}`} className="rounded-lg bg-[#f5f5f0] p-2.5 text-sm">
                  <Pill className="mr-1.5 bg-[#254642] text-white">
                    {a.status.replace('_', ' ')}
                  </Pill>
                  {a.title}
                </li>
              ))}
              {suggestions.slice(0, 5).map((s) => (
                <li
                  key={s.source}
                  className="rounded-lg border border-dashed border-gray-300 p-2.5 text-sm"
                >
                  <Pill
                    className={`mr-1.5 ${s.impact === 'ALTO' ? 'bg-red-50 text-red-700' : 'bg-amber-50 text-amber-700'}`}
                  >
                    <Sparkles className="h-3 w-3" /> {s.impact}
                  </Pill>
                  {s.title}
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-gray-500">
              Cargá resultados de las IAs o un export de Search Console para ver sugerencias.
            </p>
          )}
        </Card>
      </div>

      {split && (
        <Card
          title="Google: ¿nos buscan por nombre o nos encuentran?"
          subtitle={gscLabel ?? undefined}
        >
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <p className="text-sm font-medium text-gray-700">Búsquedas de marca (puros mates…)</p>
              <p className="text-xs text-gray-500">
                {split.branded.clicks} clics · {split.branded.impressions} impresiones
              </p>
              <p className="mt-1 text-xs text-gray-500">
                Gente que ya nos conoce (Instagram, boca en boca).
              </p>
            </div>
            <div>
              <p className="text-sm font-medium text-gray-700">Búsquedas genéricas</p>
              <p className="text-xs text-gray-500">
                {split.generic.clicks} clics · {split.generic.impressions} impresiones
              </p>
              <p className="mt-1 text-xs text-gray-500">
                Gente que no nos conocía: es lo que queremos hacer crecer.
              </p>
            </div>
          </div>
          <div className="mt-3">
            <Bar
              value={
                split.generic.clicks + split.branded.clicks
                  ? split.generic.clicks / (split.generic.clicks + split.branded.clicks)
                  : 0
              }
              color="#D4AF37"
            />
            <p className="mt-1 text-xs text-gray-500">
              Porción de clics que vienen de gente que no nos buscaba por nombre.
            </p>
          </div>
        </Card>
      )}

      <Card
        title="Análisis profundo con Claude"
        subtitle="Copia un informe con todo lo cargado, listo para pegar en Claude y pedir el plan de la semana."
      >
        <button type="button" className={btnPrimary} onClick={copyReport}>
          <ClipboardCopy className="h-4 w-4" /> Copiar informe para Claude
        </button>
      </Card>
    </div>
  );
}
