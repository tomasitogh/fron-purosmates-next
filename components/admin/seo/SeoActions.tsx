'use client';

import React, { useMemo, useState } from 'react';
import { useDispatch } from 'react-redux';
import { CalendarPlus, Plus, Sparkles, Trash2 } from 'lucide-react';
import toast from 'react-hot-toast';
import type { AppDispatch } from '@/redux/store';
import { createTask } from '@/redux/taskSlice';
import { suggestActions } from '@/lib/seo/analysis';
import { readableError, seoApi } from '@/lib/seo/api';
import { BASE_PLAYBOOK } from '@/lib/seo/defaults';
import type {
  SeoAction,
  SeoActionCategory,
  SeoActionImpact,
  SeoActionStatus,
  SuggestedAction,
} from '@/lib/seo/types';
import type { SeoContext } from './AdminSeo';
import { Card, Pill, btnGhost, btnPrimary, btnSecondary, inputClass } from './ui';

const STATUS_LABEL: Record<SeoActionStatus, string> = {
  PENDIENTE: 'Pendiente',
  EN_CURSO: 'En curso',
  HECHA: 'Hecha',
  DESCARTADA: 'Descartada',
};
const CATEGORY_LABEL: Record<SeoActionCategory, string> = {
  CONTENIDO: 'Contenido',
  TECNICO: 'Técnico',
  LOCAL: 'Local',
  CONFIANZA: 'Confianza',
  REDES: 'Redes',
  COMPETENCIA: 'Competencia',
};
const IMPACT_CLASS: Record<SeoActionImpact, string> = {
  ALTO: 'bg-red-50 text-red-700',
  MEDIO: 'bg-amber-50 text-amber-700',
  BAJO: 'bg-gray-100 text-gray-600',
};

function inDays(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function SuggestionItem({
  s,
  onAdd,
  disabled,
}: {
  s: SuggestedAction;
  onAdd: () => void;
  disabled: boolean;
}) {
  return (
    <li className="rounded-xl border border-dashed border-gray-300 p-3">
      <div className="flex flex-wrap items-start gap-2">
        <Pill className={IMPACT_CLASS[s.impact]}>{s.impact}</Pill>
        <Pill>{CATEGORY_LABEL[s.category]}</Pill>
        <span className="min-w-0 flex-1 text-sm font-medium text-gray-800">{s.title}</span>
        <button type="button" className={btnSecondary} disabled={disabled} onClick={onAdd}>
          <Plus className="h-4 w-4" /> Agregar
        </button>
      </div>
      <p className="mt-1.5 text-xs leading-relaxed text-gray-600">{s.description}</p>
    </li>
  );
}

export default function SeoActions({ ctx }: { ctx: SeoContext }) {
  const { data, getToken, reload, gscQueries, gscPages } = ctx;
  const dispatch = useDispatch<AppDispatch>();
  const [busy, setBusy] = useState(false);
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<SeoActionCategory>('CONTENIDO');
  const [showClosed, setShowClosed] = useState(false);

  const existingSources = useMemo(
    () => new Set(data.actions.map((a) => a.source).filter((s): s is string => !!s)),
    [data.actions]
  );
  const suggestions = useMemo(
    () =>
      suggestActions({
        prompts: data.prompts,
        checks: data.checks,
        competitors: data.competitors,
        gscQueries,
        gscPages,
        existingSources,
      }),
    [data, gscQueries, gscPages, existingSources]
  );
  const playbook = BASE_PLAYBOOK.filter((b) => !existingSources.has(b.source));

  const run = async (fn: () => Promise<unknown>, ok?: string) => {
    setBusy(true);
    try {
      await fn();
      if (ok) toast.success(ok);
      await reload();
    } catch (e) {
      toast.error(readableError(e));
    } finally {
      setBusy(false);
    }
  };

  const addSuggestion = (s: SuggestedAction) =>
    void run(() => seoApi.createAction(getToken, { ...s }), 'Agregado a accionables');

  const setStatus = (a: SeoAction, status: SeoActionStatus) =>
    void run(() =>
      seoApi.updateAction(getToken, a.id, {
        title: a.title,
        description: a.description,
        category: a.category,
        impact: a.impact,
        status,
      })
    );

  const schedule = (a: SeoAction) =>
    void dispatch(
      createTask({
        getToken,
        payload: {
          title: `SEO: ${a.title}`.slice(0, 250),
          description: a.description ?? undefined,
          dueDate: inDays(7),
          priority: a.impact === 'ALTO' ? 'URGENTE' : 'NORMAL',
          assignee: 'AMBOS',
        },
      })
    )
      .unwrap()
      .then(() => toast.success('Agendado en el Calendario para dentro de 7 días'))
      .catch((e: { message?: string }) => toast.error(e.message ?? 'No se pudo agendar'));

  const visible = data.actions.filter(
    (a) => showClosed || a.status === 'PENDIENTE' || a.status === 'EN_CURSO'
  );

  return (
    <div className="space-y-4">
      <Card
        title="Nuestros accionables"
        subtitle="Lo que decidimos hacer. Se pueden agendar en el Calendario del admin."
        actions={
          <label className="flex items-center gap-1.5 text-xs text-gray-500">
            <input
              type="checkbox"
              checked={showClosed}
              onChange={(e) => setShowClosed(e.target.checked)}
            />
            Ver hechas y descartadas
          </label>
        }
      >
        <div className="mb-3 grid gap-2 sm:grid-cols-[1fr_160px_auto]">
          <input
            className={inputClass}
            placeholder="Nuevo accionable (ej. Escribir nota sobre yerbas suaves)"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
          />
          <select
            className={inputClass}
            value={category}
            onChange={(e) => setCategory(e.target.value as SeoActionCategory)}
          >
            {(Object.keys(CATEGORY_LABEL) as SeoActionCategory[]).map((c) => (
              <option key={c} value={c}>
                {CATEGORY_LABEL[c]}
              </option>
            ))}
          </select>
          <button
            type="button"
            className={btnPrimary}
            disabled={busy || !title.trim()}
            onClick={() =>
              void run(async () => {
                await seoApi.createAction(getToken, {
                  title: title.trim(),
                  category,
                  impact: 'MEDIO',
                  source: null,
                });
                setTitle('');
              }, 'Agregado')
            }
          >
            <Plus className="h-4 w-4" /> Agregar
          </button>
        </div>

        {visible.length ? (
          <ul className="divide-y divide-gray-100">
            {visible.map((a) => (
              <li key={a.id} className="py-3">
                <div className="flex flex-wrap items-center gap-2">
                  {a.impact && <Pill className={IMPACT_CLASS[a.impact]}>{a.impact}</Pill>}
                  {a.category && <Pill>{CATEGORY_LABEL[a.category]}</Pill>}
                  <span
                    className={`min-w-0 flex-1 text-sm font-medium ${a.status === 'HECHA' ? 'text-gray-400 line-through' : 'text-gray-800'}`}
                  >
                    {a.title}
                  </span>
                  <select
                    className="rounded-lg border border-gray-300 px-2 py-1 text-xs"
                    value={a.status}
                    disabled={busy}
                    onChange={(e) => setStatus(a, e.target.value as SeoActionStatus)}
                  >
                    {(Object.keys(STATUS_LABEL) as SeoActionStatus[]).map((s) => (
                      <option key={s} value={s}>
                        {STATUS_LABEL[s]}
                      </option>
                    ))}
                  </select>
                  <button type="button" className={btnGhost} onClick={() => schedule(a)}>
                    <CalendarPlus className="h-3.5 w-3.5" /> Agendar
                  </button>
                  <button
                    type="button"
                    className={`${btnGhost} hover:text-red-600`}
                    disabled={busy}
                    onClick={() => void run(() => seoApi.deleteAction(getToken, a.id))}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
                {a.description && (
                  <p className="mt-1 text-xs leading-relaxed text-gray-600">{a.description}</p>
                )}
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-gray-500">No hay accionables abiertos.</p>
        )}
      </Card>

      <Card
        title={
          <span className="flex items-center gap-1.5">
            <Sparkles className="h-4 w-4 text-[#D4AF37]" /> Sugeridos por los datos
          </span>
        }
        subtitle="Salen de los resultados de IA, la competencia y Search Console. Se actualizan solos."
      >
        {suggestions.length ? (
          <ul className="space-y-2">
            {suggestions.map((s) => (
              <SuggestionItem key={s.source} s={s} disabled={busy} onAdd={() => addSuggestion(s)} />
            ))}
          </ul>
        ) : (
          <p className="text-sm text-gray-500">
            Nada nuevo por ahora. Anotá resultados de IA o importá Search Console.
          </p>
        )}
      </Card>

      {playbook.length > 0 && (
        <Card
          title="Plan base (una sola vez)"
          subtitle="Lo que más pesa para aparecer en búsquedas locales y que las IAs confíen en nosotros"
        >
          <ul className="space-y-2">
            {playbook.map((s) => (
              <SuggestionItem key={s.source} s={s} disabled={busy} onAdd={() => addSuggestion(s)} />
            ))}
          </ul>
        </Card>
      )}
    </div>
  );
}
