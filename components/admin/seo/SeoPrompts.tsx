'use client';

import React, { useMemo, useState } from 'react';
import {
  ChevronDown,
  ChevronRight,
  ClipboardCopy,
  Pause,
  Play,
  Plus,
  Trash2,
  Wand2,
} from 'lucide-react';
import toast from 'react-hot-toast';
import { latestChecks } from '@/lib/seo/analysis';
import { readableError, seoApi } from '@/lib/seo/api';
import { DEFAULT_PROMPTS } from '@/lib/seo/defaults';
import { CORE_ENGINES, engineInfo, INTENT_LABELS } from '@/lib/seo/engines';
import type { SeoCheck, SeoEngine, SeoIntent, SeoPrompt } from '@/lib/seo/types';
import type { SeoContext } from './AdminSeo';
import CheckFormModal from './CheckFormModal';
import { Card, Pill, btnGhost, btnPrimary, btnSecondary, copyToClipboard, inputClass } from './ui';

const STALE_DAYS = 14;

function ageDays(iso: string): number {
  const [y, m, d] = iso.split('-').map(Number);
  return Math.floor((Date.now() - new Date(y, m - 1, d).getTime()) / 86_400_000);
}

function EngineChip({
  engine,
  check,
  onClick,
}: {
  engine: SeoEngine;
  check: SeoCheck | undefined;
  onClick: () => void;
}) {
  const info = engineInfo(engine);
  const stale = check != null && ageDays(check.checkedOn) > STALE_DAYS;
  let cls = 'border-gray-200 bg-white text-gray-400';
  let label = '—';
  if (check?.appeared) {
    cls = 'border-emerald-200 bg-emerald-50 text-emerald-700';
    label = `✓${check.position ? ` #${check.position}` : ''}${check.linkedToSite ? ' 🔗' : ''}`;
  } else if (check) {
    cls = 'border-red-200 bg-red-50 text-red-600';
    label = '✗';
  }
  return (
    <button
      type="button"
      onClick={onClick}
      title={
        check
          ? `${info.label}: ${check.appeared ? 'nos nombra' : 'no aparecemos'} (${check.checkedOn}). Tocá para anotar uno nuevo.`
          : `${info.label}: sin chequear. Tocá para anotar.`
      }
      className={`flex min-w-[58px] flex-col items-center rounded-lg border px-1.5 py-1 text-[11px] leading-tight transition hover:shadow-sm ${cls} ${stale ? 'opacity-50' : ''}`}
    >
      <span className="font-semibold">{info.short}</span>
      <span>{label}</span>
    </button>
  );
}

export default function SeoPrompts({ ctx }: { ctx: SeoContext }) {
  const { data, getToken, reload } = ctx;
  const { prompts, checks } = data;
  const [text, setText] = useState('');
  const [cluster, setCluster] = useState('');
  const [intent, setIntent] = useState<SeoIntent>('COMPRA');
  const [busy, setBusy] = useState(false);
  const [recording, setRecording] = useState<{ prompt: SeoPrompt; engine: SeoEngine } | null>(null);
  const [openHistory, setOpenHistory] = useState<number | null>(null);
  const [showPaused, setShowPaused] = useState(false);

  const latest = useMemo(() => latestChecks(checks), [checks]);
  const clusters = useMemo(() => {
    const groups = new Map<string, SeoPrompt[]>();
    for (const p of prompts) {
      if (!showPaused && !p.active) continue;
      const key = p.cluster ?? 'Sin grupo';
      groups.set(key, [...(groups.get(key) ?? []), p]);
    }
    return [...groups.entries()];
  }, [prompts, showPaused]);

  const run = async (fn: () => Promise<unknown>, ok: string) => {
    setBusy(true);
    try {
      await fn();
      toast.success(ok);
      await reload();
    } catch (e) {
      toast.error(readableError(e));
    } finally {
      setBusy(false);
    }
  };

  const addPrompt = () => {
    if (!text.trim()) return;
    void run(async () => {
      await seoApi.createPrompt(getToken, {
        text: text.trim(),
        cluster: cluster.trim() || null,
        intent,
        active: true,
      });
      setText('');
    }, 'Pregunta agregada');
  };

  const loadDefaults = () =>
    void run(async () => {
      const created = await seoApi.createPromptsBulk(getToken, DEFAULT_PROMPTS);
      toast(`${created.length} preguntas nuevas`, { icon: '✨' });
    }, 'Listo');

  return (
    <div className="space-y-4">
      <Card
        title="Preguntas que seguimos"
        subtitle="Una vez por semana, corré cada pregunta en incógnito y anotá qué respondió cada IA. Tocá un casillero para anotar."
        actions={
          <button type="button" className={btnSecondary} disabled={busy} onClick={loadDefaults}>
            <Wand2 className="h-4 w-4" /> Cargar preguntas sugeridas
          </button>
        }
      >
        <div className="grid gap-2 sm:grid-cols-[1fr_160px_150px_auto]">
          <input
            className={inputClass}
            placeholder="Nueva pregunta, como la escribiría un cliente"
            value={text}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') addPrompt();
            }}
          />
          <input
            className={inputClass}
            placeholder="Grupo (ej. Local)"
            value={cluster}
            onChange={(e) => setCluster(e.target.value)}
          />
          <select
            className={inputClass}
            value={intent}
            onChange={(e) => setIntent(e.target.value as SeoIntent)}
          >
            {(Object.keys(INTENT_LABELS) as SeoIntent[]).map((i) => (
              <option key={i} value={i}>
                {INTENT_LABELS[i]}
              </option>
            ))}
          </select>
          <button type="button" className={btnPrimary} disabled={busy} onClick={addPrompt}>
            <Plus className="h-4 w-4" /> Agregar
          </button>
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-3 text-xs text-gray-500">
          <span>
            <b className="text-emerald-700">✓ #2</b> nos nombra 2º ·{' '}
            <b className="text-red-600">✗</b> no aparecemos · 🔗 enlaza la web · gris: sin chequear
            · transparente: más de {STALE_DAYS} días
          </span>
          <label className="ml-auto flex items-center gap-1.5">
            <input
              type="checkbox"
              checked={showPaused}
              onChange={(e) => setShowPaused(e.target.checked)}
            />
            Ver pausadas
          </label>
        </div>
      </Card>

      {clusters.map(([name, list]) => (
        <Card key={name} title={name}>
          <ul className="divide-y divide-gray-100">
            {list.map((p) => {
              const extraEngines = [
                ...new Set(
                  checks
                    .filter((c) => c.promptId === p.id && !CORE_ENGINES.includes(c.engine))
                    .map((c) => c.engine)
                ),
              ];
              const history = checks.filter((c) => c.promptId === p.id);
              const isOpen = openHistory === p.id;
              return (
                <li key={p.id} className={`py-3 ${p.active ? '' : 'opacity-60'}`}>
                  <div className="flex flex-col gap-2 lg:flex-row lg:items-center">
                    <div className="min-w-0 flex-1">
                      <button
                        type="button"
                        className="flex items-start gap-1 border-0 p-0 text-left text-sm font-medium text-gray-800 hover:text-[#254642]"
                        onClick={() => setOpenHistory(isOpen ? null : p.id)}
                      >
                        {isOpen ? (
                          <ChevronDown className="mt-0.5 h-4 w-4 shrink-0 text-gray-400" />
                        ) : (
                          <ChevronRight className="mt-0.5 h-4 w-4 shrink-0 text-gray-400" />
                        )}
                        {p.text}
                      </button>
                      <div className="mt-1 ml-5 flex flex-wrap items-center gap-1">
                        {p.intent && <Pill>{INTENT_LABELS[p.intent]}</Pill>}
                        <span className="text-[11px] text-gray-400">
                          {history.length} resultados
                        </span>
                        <button
                          type="button"
                          className={btnGhost}
                          onClick={() => copyToClipboard(p.text, 'Pregunta copiada')}
                        >
                          <ClipboardCopy className="h-3.5 w-3.5" /> Copiar
                        </button>
                        <button
                          type="button"
                          className={btnGhost}
                          disabled={busy}
                          onClick={() =>
                            void run(
                              () =>
                                seoApi.updatePrompt(getToken, p.id, {
                                  text: p.text,
                                  cluster: p.cluster,
                                  intent: p.intent,
                                  active: !p.active,
                                }),
                              p.active ? 'Pregunta pausada' : 'Pregunta activada'
                            )
                          }
                        >
                          {p.active ? (
                            <>
                              <Pause className="h-3.5 w-3.5" /> Pausar
                            </>
                          ) : (
                            <>
                              <Play className="h-3.5 w-3.5" /> Activar
                            </>
                          )}
                        </button>
                        <button
                          type="button"
                          className={`${btnGhost} hover:text-red-600`}
                          disabled={busy}
                          onClick={() => {
                            if (
                              // eslint-disable-next-line no-alert -- confirmación simple antes de borrar datos
                              window.confirm('¿Borrar la pregunta y todos sus resultados?')
                            ) {
                              void run(() => seoApi.deletePrompt(getToken, p.id), 'Borrada');
                            }
                          }}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                    <div className="ml-5 flex flex-wrap gap-1.5 lg:ml-0">
                      {[...CORE_ENGINES, ...extraEngines].map((engine) => (
                        <EngineChip
                          key={engine}
                          engine={engine}
                          check={latest.get(`${p.id}|${engine}`)}
                          onClick={() => setRecording({ prompt: p, engine })}
                        />
                      ))}
                    </div>
                  </div>

                  {isOpen && (
                    <div className="mt-3 ml-5 space-y-2">
                      {history.length === 0 && (
                        <p className="text-xs text-gray-500">Todavía no hay resultados.</p>
                      )}
                      {history.map((c) => (
                        <div key={c.id} className="rounded-lg bg-[#f5f5f0] p-2.5 text-xs">
                          <div className="flex flex-wrap items-center gap-2">
                            <b className="text-gray-700">{engineInfo(c.engine).label}</b>
                            <span className="text-gray-500">{c.checkedOn}</span>
                            <span className={c.appeared ? 'text-emerald-700' : 'text-red-600'}>
                              {c.appeared
                                ? `Nos nombra${c.position ? ` (#${c.position})` : ''}`
                                : 'No aparecemos'}
                              {c.linkedToSite ? ' · enlaza la web' : ''}
                            </span>
                            <button
                              type="button"
                              className={`${btnGhost} ml-auto hover:text-red-600`}
                              onClick={() =>
                                void run(() => seoApi.deleteCheck(getToken, c.id), 'Borrado')
                              }
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                          {c.competitors.length > 0 && (
                            <p className="mt-1 text-gray-600">
                              Recomienda: {c.competitors.join(', ')}
                            </p>
                          )}
                          {c.sources.length > 0 && (
                            <ul className="mt-1 space-y-0.5">
                              {c.sources.map((s) => (
                                <li key={s} className="truncate">
                                  <a
                                    href={s.startsWith('http') ? s : `https://${s}`}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="text-[#254642] underline hover:text-[#254642]"
                                  >
                                    {s}
                                  </a>
                                </li>
                              ))}
                            </ul>
                          )}
                          {c.answerExcerpt && (
                            <p className="mt-1 whitespace-pre-line text-gray-600 italic">
                              “{c.answerExcerpt}”
                            </p>
                          )}
                          {c.notes && <p className="mt-1 text-gray-500">Nota: {c.notes}</p>}
                        </div>
                      ))}
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        </Card>
      ))}

      {recording && (
        <CheckFormModal
          prompt={recording.prompt}
          engine={recording.engine}
          getToken={getToken}
          onClose={() => setRecording(null)}
          onSaved={() => void reload()}
        />
      )}
    </div>
  );
}
