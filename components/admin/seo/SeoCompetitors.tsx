'use client';

import React, { useMemo, useState } from 'react';
import { Pencil, Plus, Trash2, Wand2 } from 'lucide-react';
import toast from 'react-hot-toast';
import { competitorMentions, sourceDomains } from '@/lib/seo/analysis';
import { readableError, seoApi } from '@/lib/seo/api';
import { DEFAULT_COMPETITORS } from '@/lib/seo/defaults';
import type { SeoCompetitor, SeoCompetitorPayload } from '@/lib/seo/types';
import type { SeoContext } from './AdminSeo';
import { Card, Modal, Pill, btnGhost, btnPrimary, btnSecondary, inputClass } from './ui';

const EMPTY: SeoCompetitorPayload = { name: '', domain: null, instagram: null, notes: null };

const CHECKLIST = [
  '¿Qué responde su home en la primera pantalla? (qué venden, envío, confianza)',
  '¿Tienen Perfil de Empresa de Google? ¿Cuántas reseñas y qué dicen?',
  '¿Tienen blog o guías? ¿Sobre qué temas que nosotros no cubrimos?',
  '¿En qué listas, notas o foros aparecen? (mirá las fuentes que citan las IAs)',
  '¿Muestran a las personas detrás de la marca?',
  '¿Qué hacen en Instagram que funciona? (formato, frecuencia, llamados a comprar)',
  'Precio, cuotas, envío gratis desde cuánto, tiempos de entrega.',
];

export default function SeoCompetitors({ ctx }: { ctx: SeoContext }) {
  const { data, getToken, reload } = ctx;
  const { competitors, checks } = data;
  const [editing, setEditing] = useState<{ id: number | null; form: SeoCompetitorPayload } | null>(
    null
  );
  const [busy, setBusy] = useState(false);

  const mentions = useMemo(() => competitorMentions(checks, competitors), [checks, competitors]);
  const domains = useMemo(() => sourceDomains(checks, competitors), [checks, competitors]);
  const mentionCount = (c: SeoCompetitor) =>
    mentions.find((m) => m.name.toLowerCase() === c.name.toLowerCase())?.count ?? 0;

  const save = async () => {
    if (!editing) return;
    setBusy(true);
    try {
      if (editing.id == null) await seoApi.createCompetitor(getToken, editing.form);
      else await seoApi.updateCompetitor(getToken, editing.id, editing.form);
      toast.success('Guardado');
      setEditing(null);
      await reload();
    } catch (e) {
      toast.error(readableError(e));
    } finally {
      setBusy(false);
    }
  };

  const loadDefaults = async () => {
    setBusy(true);
    try {
      const existing = new Set(competitors.map((c) => c.name.toLowerCase()));
      for (const c of DEFAULT_COMPETITORS.filter((d) => !existing.has(d.name.toLowerCase()))) {
        await seoApi.createCompetitor(getToken, c);
      }
      await reload();
    } catch (e) {
      toast.error(readableError(e));
    } finally {
      setBusy(false);
    }
  };

  const setField = (k: keyof SeoCompetitorPayload, v: string) =>
    setEditing((prev) => (prev ? { ...prev, form: { ...prev.form, [k]: v || null } } : prev));

  return (
    <div className="space-y-4">
      <div className="grid gap-4 lg:grid-cols-2">
        <Card
          title="A quién recomiendan las IAs"
          subtitle="Tiendas y marcas nombradas en los últimos resultados"
        >
          {mentions.length ? (
            <ul className="space-y-1.5 text-sm">
              {mentions.slice(0, 15).map((m) => (
                <li key={m.name} className="flex items-center gap-2">
                  <span className="w-8 text-right font-semibold text-[#254642]">{m.count}</span>
                  <span className="text-gray-800">{m.name}</span>
                  {!m.tracked && (
                    <button
                      type="button"
                      className={btnGhost}
                      onClick={() => setEditing({ id: null, form: { ...EMPTY, name: m.name } })}
                    >
                      <Plus className="h-3.5 w-3.5" /> Seguir
                    </button>
                  )}
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-gray-500">
              Aparece cuando anotes qué tiendas recomienda cada IA.
            </p>
          )}
        </Card>

        <Card
          title="Fuentes que citan las IAs"
          subtitle="Si un sitio aparece seguido, conviene estar ahí (o ser una mejor fuente)"
        >
          {domains.length ? (
            <ul className="space-y-1.5 text-sm">
              {domains.slice(0, 15).map((d) => (
                <li key={d.domain} className="flex items-center gap-2">
                  <span className="w-8 text-right font-semibold text-[#254642]">{d.count}</span>
                  <span className="truncate text-gray-800">{d.domain}</span>
                  {d.own && <Pill className="bg-emerald-50 text-emerald-700">nuestro</Pill>}
                  {d.competitor && <Pill className="bg-red-50 text-red-700">{d.competitor}</Pill>}
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-gray-500">Aparece cuando anotes las fuentes citadas.</p>
          )}
        </Card>
      </div>

      <Card
        title="Competidores que seguimos"
        actions={
          <div className="flex gap-2">
            <button
              type="button"
              className={btnSecondary}
              disabled={busy}
              onClick={() => void loadDefaults()}
            >
              <Wand2 className="h-4 w-4" /> Cargar los de /comparar
            </button>
            <button
              type="button"
              className={btnPrimary}
              onClick={() => setEditing({ id: null, form: EMPTY })}
            >
              <Plus className="h-4 w-4" /> Agregar
            </button>
          </div>
        }
      >
        {competitors.length ? (
          <ul className="divide-y divide-gray-100">
            {competitors.map((c) => (
              <li key={c.id} className="py-3 text-sm">
                <div className="flex flex-wrap items-center gap-2">
                  <b className="text-gray-800">{c.name}</b>
                  {c.domain && (
                    <a
                      href={`https://${c.domain}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-xs text-[#254642] underline hover:text-[#254642]"
                    >
                      {c.domain}
                    </a>
                  )}
                  {c.instagram && <span className="text-xs text-gray-500">{c.instagram}</span>}
                  <Pill>{mentionCount(c)} menciones en IA</Pill>
                  <span className="ml-auto flex gap-1">
                    <button
                      type="button"
                      className={btnGhost}
                      onClick={() =>
                        setEditing({
                          id: c.id,
                          form: {
                            name: c.name,
                            domain: c.domain,
                            instagram: c.instagram,
                            notes: c.notes,
                          },
                        })
                      }
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      className={`${btnGhost} hover:text-red-600`}
                      onClick={() =>
                        void seoApi
                          .deleteCompetitor(getToken, c.id)
                          .then(() => reload())
                          .catch((e: unknown) => toast.error(readableError(e)))
                      }
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </span>
                </div>
                {c.notes && <p className="mt-1 whitespace-pre-line text-gray-600">{c.notes}</p>}
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-gray-500">Sin competidores cargados.</p>
        )}
      </Card>

      <Card title="Qué mirar de cada competidor" subtitle="Anotá lo que encuentres en sus notas">
        <ul className="list-disc space-y-1 pl-5 text-sm text-gray-700">
          {CHECKLIST.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
      </Card>

      {editing && (
        <Modal
          title={editing.id == null ? 'Nuevo competidor' : 'Editar competidor'}
          onClose={() => setEditing(null)}
          footer={
            <>
              <button type="button" className={btnSecondary} onClick={() => setEditing(null)}>
                Cancelar
              </button>
              <button
                type="button"
                className={btnPrimary}
                disabled={busy || !editing.form.name.trim()}
                onClick={() => void save()}
              >
                Guardar
              </button>
            </>
          }
        >
          <div className="space-y-3 text-sm">
            <label className="block">
              <span className="mb-1 block font-medium text-gray-700">Nombre</span>
              <input
                className={inputClass}
                value={editing.form.name}
                onChange={(e) =>
                  setEditing({ ...editing, form: { ...editing.form, name: e.target.value } })
                }
              />
            </label>
            <label className="block">
              <span className="mb-1 block font-medium text-gray-700">Web</span>
              <input
                className={inputClass}
                placeholder="ejemplo.com.ar"
                value={editing.form.domain ?? ''}
                onChange={(e) => setField('domain', e.target.value)}
              />
            </label>
            <label className="block">
              <span className="mb-1 block font-medium text-gray-700">Instagram</span>
              <input
                className={inputClass}
                placeholder="@usuario"
                value={editing.form.instagram ?? ''}
                onChange={(e) => setField('instagram', e.target.value)}
              />
            </label>
            <label className="block">
              <span className="mb-1 block font-medium text-gray-700">
                Notas: qué hace bien, por qué sale arriba nuestro
              </span>
              <textarea
                rows={5}
                className={inputClass}
                value={editing.form.notes ?? ''}
                onChange={(e) => setField('notes', e.target.value)}
              />
            </label>
          </div>
        </Modal>
      )}
    </div>
  );
}
