'use client';

import React, { useMemo, useState } from 'react';
import { FileUp, Trash2 } from 'lucide-react';
import toast from 'react-hot-toast';
import {
  brandSplit,
  gscOpportunities,
  gscTotals,
  isBrandedQuery,
  parseGscCsv,
  type GscOpportunityKind,
} from '@/lib/seo/analysis';
import { readableError, seoApi } from '@/lib/seo/api';
import type { GscRow, GscTotals } from '@/lib/seo/types';
import type { SeoContext } from './AdminSeo';
import { Card, Pill, Stat, btnGhost, btnPrimary, inputClass, pct, todayIso } from './ui';

const OPP_TEXT: Record<GscOpportunityKind, { label: string; todo: string; cls: string }> = {
  CTR_BAJO: {
    label: 'CTR bajo',
    todo: 'Reescribir title y description',
    cls: 'bg-red-50 text-red-700',
  },
  CASI_PAGINA_1: {
    label: 'Casi página 1',
    todo: 'Ampliar contenido y enlazar desde otras páginas',
    cls: 'bg-amber-50 text-amber-700',
  },
  SIN_CLICS: {
    label: 'Sin clics',
    todo: 'Ver si la página responde lo que se busca',
    cls: 'bg-gray-100 text-gray-700',
  },
};

type Kind = 'queries' | 'pages';

/** Decide si un CSV/hoja es de Consultas o de Páginas mirando el encabezado o el nombre. */
function detectKind(name: string, firstCell: string): Kind | null {
  const s = `${name} ${firstCell}`.toLowerCase();
  if (/p[aá]gina|page|url/.test(s)) return 'pages';
  if (/consulta|quer/.test(s)) return 'queries';
  return null;
}

function parseTotals(json: string | null): GscTotals | null {
  if (!json) return null;
  try {
    return JSON.parse(json) as GscTotals;
  } catch {
    return null;
  }
}

function RowsTable({ rows, branded }: { rows: GscRow[]; branded?: boolean }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <thead>
          <tr className="border-b border-gray-200 text-left text-xs text-gray-500">
            <th className="py-2 pr-2 font-medium">Búsqueda / página</th>
            <th className="px-2 py-2 text-right font-medium">Clics</th>
            <th className="px-2 py-2 text-right font-medium">Impr.</th>
            <th className="px-2 py-2 text-right font-medium">CTR</th>
            <th className="py-2 pl-2 text-right font-medium">Pos.</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.key} className="border-b border-gray-100">
              <td className="max-w-[340px] truncate py-1.5 pr-2 text-gray-800" title={r.key}>
                {r.key.replace(/^https?:\/\/(www\.)?purosmates\.com\.ar/, '') || '/'}
                {branded && isBrandedQuery(r.key) && (
                  <Pill className="ml-1.5 bg-[#254642]/10 text-[#254642]">marca</Pill>
                )}
              </td>
              <td className="px-2 py-1.5 text-right">{r.clicks}</td>
              <td className="px-2 py-1.5 text-right">{r.impressions}</td>
              <td className="px-2 py-1.5 text-right">{pct(r.ctr)}</td>
              <td className="py-1.5 pl-2 text-right">{r.position.toFixed(1)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export default function SeoGsc({ ctx }: { ctx: SeoContext }) {
  const { data, getToken, reload, gscQueries, gscPages, gscLabel } = ctx;
  const [label, setLabel] = useState('Últimos 3 meses');
  const [capturedOn, setCapturedOn] = useState(todayIso());
  const [pending, setPending] = useState<{ queries: GscRow[]; pages: GscRow[] }>({
    queries: [],
    pages: [],
  });
  const [busy, setBusy] = useState(false);

  const readFiles = async (files: FileList) => {
    const next = { ...pending };
    for (const file of Array.from(files)) {
      if (/\.xlsx?$/i.test(file.name)) {
        // El Excel de Search Console trae una hoja por pestaña (Consultas, Páginas…).
        const XLSX = await import('xlsx');
        const wb = XLSX.read(await file.arrayBuffer(), { type: 'array' });
        for (const sheetName of wb.SheetNames) {
          const sheet = wb.Sheets[sheetName];
          if (!sheet) continue;
          const rows = parseGscCsv(XLSX.utils.sheet_to_csv(sheet));
          const kind = detectKind(sheetName, '');
          if (kind && rows.length) next[kind] = rows;
        }
      } else {
        const text = await file.text();
        const rows = parseGscCsv(text);
        const kind = detectKind(file.name, text.split(/\r?\n/)[0] ?? '');
        if (!rows.length || !kind) {
          toast.error(`No reconocí ${file.name}. Subí Consultas.csv o Páginas.csv.`);
          continue;
        }
        next[kind] = rows;
      }
    }
    setPending(next);
    if (!next.queries.length && !next.pages.length) {
      toast.error('No encontré datos de Consultas ni de Páginas');
    }
  };

  const save = async () => {
    setBusy(true);
    try {
      const base = pending.queries.length ? pending.queries : pending.pages;
      await seoApi.createSnapshot(getToken, {
        label,
        capturedOn,
        totalsJson: JSON.stringify(gscTotals(base)),
        queriesJson: JSON.stringify(pending.queries),
        pagesJson: JSON.stringify(pending.pages),
      });
      toast.success('Export guardado');
      setPending({ queries: [], pages: [] });
      await reload();
    } catch (e) {
      toast.error(readableError(e));
    } finally {
      setBusy(false);
    }
  };

  const totals = gscQueries.length
    ? gscTotals(gscQueries)
    : gscPages.length
      ? gscTotals(gscPages)
      : null;
  // Solo se compara contra un export anterior del mismo tipo (mismo nombre).
  const current = data.snapshots[0];
  const previous = parseTotals(
    data.snapshots.slice(1).find((s) => s.label === current?.label)?.totalsJson ?? null
  );
  const split = gscQueries.length ? brandSplit(gscQueries) : null;
  const queryOpps = useMemo(() => gscOpportunities(gscQueries).slice(0, 15), [gscQueries]);
  const pageOpps = useMemo(() => gscOpportunities(gscPages).slice(0, 10), [gscPages]);
  const topQueries = useMemo(
    () =>
      [...gscQueries]
        .sort((a, b) => b.clicks - a.clicks || b.impressions - a.impressions)
        .slice(0, 20),
    [gscQueries]
  );
  const topPages = useMemo(
    () => [...gscPages].sort((a, b) => b.clicks - a.clicks).slice(0, 15),
    [gscPages]
  );

  const delta = (now: number, before: number | undefined) =>
    before == null || before === 0
      ? undefined
      : `${now >= before ? '+' : ''}${Math.round(((now - before) / before) * 100)}% vs export anterior`;

  return (
    <div className="space-y-4">
      <Card
        title="Importar export de Search Console"
        subtitle="Search Console → Rendimiento → elegí el período → Exportar → Descargar CSV (o Excel). Del .zip subí Consultas.csv y Páginas.csv. También sirve el export de IA generativa."
      >
        <div className="grid gap-2 sm:grid-cols-[1fr_160px]">
          <input
            className={inputClass}
            value={label}
            onChange={(e) => setLabel(e.target.value)}
            placeholder="Nombre (ej. Últimos 3 meses, IA generativa)"
          />
          <input
            type="date"
            className={inputClass}
            value={capturedOn}
            onChange={(e) => setCapturedOn(e.target.value)}
          />
        </div>
        <label className="mt-3 flex cursor-pointer flex-col items-center justify-center gap-1 rounded-xl border-2 border-dashed border-gray-300 p-5 text-sm text-gray-500 hover:border-[#254642]">
          <FileUp className="h-6 w-6 text-[#254642]" />
          Elegí Consultas.csv, Páginas.csv o el Excel
          <input
            type="file"
            multiple
            accept=".csv,.xlsx,.xls,text/csv"
            className="hidden"
            onChange={(e) => {
              if (e.target.files) void readFiles(e.target.files);
              e.target.value = '';
            }}
          />
        </label>
        {(pending.queries.length > 0 || pending.pages.length > 0) && (
          <div className="mt-3 flex flex-wrap items-center gap-3 text-sm">
            <span>
              Listo para guardar: <b>{pending.queries.length}</b> consultas ·{' '}
              <b>{pending.pages.length}</b> páginas
            </span>
            <button
              type="button"
              className={btnPrimary}
              disabled={busy}
              onClick={() => void save()}
            >
              Guardar
            </button>
          </div>
        )}
      </Card>

      {totals ? (
        <>
          <p className="text-xs text-gray-500">Analizando: {gscLabel}</p>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <Stat
              label="Clics"
              value={totals.clicks}
              hint={delta(totals.clicks, previous?.clicks)}
            />
            <Stat
              label="Impresiones"
              value={totals.impressions.toLocaleString('es-AR')}
              hint={delta(totals.impressions, previous?.impressions)}
            />
            <Stat label="CTR" value={pct(totals.ctr)} />
            <Stat
              label="Clics de gente que no nos buscaba"
              value={split ? split.generic.clicks : '—'}
              hint={split ? `vs ${split.branded.clicks} de búsquedas de marca` : undefined}
              tone="good"
            />
          </div>
          <p className="text-xs text-gray-400">
            Los totales salen de las filas del export (Search Console oculta algunas consultas por
            privacidad), por eso pueden dar menos que el total del panel de Google.
          </p>

          <Card
            title="Oportunidades"
            subtitle="Búsquedas donde un cambio chico puede traer más clics"
          >
            {queryOpps.length + pageOpps.length === 0 ? (
              <p className="text-sm text-gray-500">No hay oportunidades claras en este export.</p>
            ) : (
              <ul className="divide-y divide-gray-100 text-sm">
                {[...queryOpps, ...pageOpps].map((o) => (
                  <li
                    key={`${o.kind}${o.row.key}`}
                    className="flex flex-wrap items-center gap-2 py-2"
                  >
                    <Pill className={OPP_TEXT[o.kind].cls}>{OPP_TEXT[o.kind].label}</Pill>
                    <span className="font-medium text-gray-800">
                      {o.row.key.replace(/^https?:\/\/(www\.)?purosmates\.com\.ar/, '') || '/'}
                    </span>
                    <span className="text-xs text-gray-500">
                      {o.row.impressions} impr · {o.row.clicks} clics · pos{' '}
                      {o.row.position.toFixed(1)}
                    </span>
                    <span className="ml-auto text-xs text-gray-600">
                      {OPP_TEXT[o.kind].todo} · ~{o.potential} clics más
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </Card>

          <div className="grid gap-4 xl:grid-cols-2">
            <Card title="Consultas con más clics">
              <RowsTable rows={topQueries} branded />
            </Card>
            {topPages.length > 0 && (
              <Card title="Páginas con más clics">
                <RowsTable rows={topPages} />
              </Card>
            )}
          </div>
        </>
      ) : (
        <Card>
          <p className="text-sm text-gray-500">
            Todavía no hay exports guardados. Importá uno arriba.
          </p>
        </Card>
      )}

      {data.snapshots.length > 0 && (
        <Card title="Exports guardados" subtitle="Se analiza el más reciente">
          <ul className="divide-y divide-gray-100 text-sm">
            {data.snapshots.map((s) => {
              const t = parseTotals(s.totalsJson);
              return (
                <li key={s.id} className="flex items-center gap-2 py-2">
                  <span className="font-medium text-gray-800">{s.label}</span>
                  <span className="text-xs text-gray-500">{s.capturedOn}</span>
                  {t && (
                    <span className="text-xs text-gray-500">
                      {t.clicks} clics · {t.impressions} impr.
                    </span>
                  )}
                  <button
                    type="button"
                    className={`${btnGhost} ml-auto hover:text-red-600`}
                    onClick={() =>
                      void seoApi
                        .deleteSnapshot(getToken, s.id)
                        .then(() => reload())
                        .catch((e: unknown) => toast.error(readableError(e)))
                    }
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </li>
              );
            })}
          </ul>
        </Card>
      )}
    </div>
  );
}
