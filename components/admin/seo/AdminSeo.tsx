'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Bot,
  BookOpen,
  ClipboardList,
  LineChart,
  RefreshCw,
  Swords,
  Gauge,
  AlertTriangle,
} from 'lucide-react';
import type { TokenGetter } from '@/lib/apiClient';
import { fetchSeoData, readableError, type SeoData } from '@/lib/seo/api';
import type { GscRow } from '@/lib/seo/types';
import SeoOverview from './SeoOverview';
import SeoPrompts from './SeoPrompts';
import SeoGsc from './SeoGsc';
import SeoCompetitors from './SeoCompetitors';
import SeoActions from './SeoActions';
import SeoGuide from './SeoGuide';

type SubTab = 'overview' | 'prompts' | 'gsc' | 'competitors' | 'actions' | 'guide';

const SUBTABS: { id: SubTab; label: string; icon: typeof Bot }[] = [
  { id: 'overview', label: 'Resumen', icon: Gauge },
  { id: 'prompts', label: 'Preguntas en IA', icon: Bot },
  { id: 'gsc', label: 'Search Console', icon: LineChart },
  { id: 'competitors', label: 'Competencia', icon: Swords },
  { id: 'actions', label: 'Accionables', icon: ClipboardList },
  { id: 'guide', label: 'Cómo usarlo', icon: BookOpen },
];

const EMPTY: SeoData = { prompts: [], checks: [], competitors: [], actions: [], snapshots: [] };

function parseRows(json: string | null | undefined): GscRow[] {
  if (!json) return [];
  try {
    const rows = JSON.parse(json) as unknown;
    return Array.isArray(rows) ? (rows as GscRow[]) : [];
  } catch {
    return [];
  }
}

export interface SeoContext {
  data: SeoData;
  getToken: TokenGetter;
  reload: () => Promise<void>;
  gscQueries: GscRow[];
  gscPages: GscRow[];
  gscLabel: string | null;
  goTo: (tab: SubTab) => void;
}

export default function AdminSeo({ getToken }: { getToken: TokenGetter }) {
  const [tab, setTab] = useState<SubTab>('overview');
  const [data, setData] = useState<SeoData>(EMPTY);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const reload = useCallback(async () => {
    try {
      const fresh = await fetchSeoData(getToken);
      setData(fresh);
      setError(null);
    } catch (e) {
      setError(readableError(e));
    } finally {
      setLoading(false);
    }
  }, [getToken]);

  useEffect(() => {
    let cancelled = false;
    fetchSeoData(getToken)
      .then((fresh) => {
        if (!cancelled) {
          setData(fresh);
          setError(null);
        }
      })
      .catch((e: unknown) => {
        if (!cancelled) setError(readableError(e));
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [getToken]);

  // La foto de Search Console más reciente es la que se analiza.
  const latestSnapshot = data.snapshots[0] ?? null;
  const gscQueries = useMemo(() => parseRows(latestSnapshot?.queriesJson), [latestSnapshot]);
  const gscPages = useMemo(() => parseRows(latestSnapshot?.pagesJson), [latestSnapshot]);

  const ctx: SeoContext = {
    data,
    getToken,
    reload,
    gscQueries,
    gscPages,
    gscLabel: latestSnapshot ? `${latestSnapshot.label} · ${latestSnapshot.capturedOn}` : null,
    goTo: setTab,
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-[#254642]">SEO e IA</h2>
          <p className="text-sm text-gray-500">
            Cómo nos encuentran en Google, ChatGPT, Gemini, AI Overview y AI Mode, y qué hacer para
            aparecer más.
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            setLoading(true);
            void reload();
          }}
          className="inline-flex items-center gap-1.5 rounded-lg border border-gray-300 px-3 py-2 text-sm text-[#254642] hover:border-gray-400 hover:bg-gray-50"
        >
          <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
          Actualizar
        </button>
      </div>

      <div className="flex gap-1 overflow-x-auto rounded-xl bg-[#f5f5f0] p-1" role="tablist">
        {SUBTABS.map((t) => {
          const Icon = t.icon;
          const active = t.id === tab;
          return (
            <button
              key={t.id}
              role="tab"
              aria-selected={active}
              onClick={() => setTab(t.id)}
              className={`flex shrink-0 items-center gap-1.5 rounded-lg border-0 px-3 py-2 text-sm font-medium whitespace-nowrap transition ${
                active ? 'bg-white text-[#254642] shadow-sm' : 'text-gray-500 hover:text-[#254642]'
              }`}
            >
              <Icon className={`h-4 w-4 ${active ? 'text-[#D4AF37]' : ''}`} />
              {t.label}
            </button>
          );
        })}
      </div>

      {error && (
        <div className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          <div>
            No se pudieron cargar los datos del panel: {error}. Si el backend todavía no tiene el
            panel SEO desplegado, mergeá primero el PR del backend.
          </div>
        </div>
      )}

      {loading && !data.prompts.length ? (
        <div className="flex justify-center py-16">
          <div className="h-8 w-8 animate-spin rounded-full border-2 border-[#254642] border-t-transparent" />
        </div>
      ) : (
        <>
          {tab === 'overview' && <SeoOverview ctx={ctx} />}
          {tab === 'prompts' && <SeoPrompts ctx={ctx} />}
          {tab === 'gsc' && <SeoGsc ctx={ctx} />}
          {tab === 'competitors' && <SeoCompetitors ctx={ctx} />}
          {tab === 'actions' && <SeoActions ctx={ctx} />}
          {tab === 'guide' && <SeoGuide />}
        </>
      )}
    </div>
  );
}
