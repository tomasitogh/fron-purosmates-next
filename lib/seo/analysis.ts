/**
 * Análisis del panel SEO / GEO. Funciones puras (sin React ni red) para poder
 * testearlas en tests/seo-analysis.test.ts.
 */
import { CORE_ENGINES, engineInfo, INTENT_LABELS } from './engines.ts';
import type {
  GscRow,
  GscTotals,
  SeoCheck,
  SeoCompetitor,
  SeoEngine,
  SeoIntent,
  SeoPrompt,
  SuggestedAction,
} from './types.ts';

export const OWN_DOMAIN = 'purosmates.com.ar';
const BRAND_PATTERNS = [/puros?\s*mates?/i, /purosmates/i];

// ─── Utilidades ──────────────────────────────────────────────────────────────

/** "https://www.Ejemplo.com.ar/x?y" → "ejemplo.com.ar". Null si no parece una URL/dominio. */
export function domainOf(value: string): string | null {
  const raw = value.trim().toLowerCase();
  if (!raw) return null;
  const noProto = raw.replace(/^[a-z]+:\/\//, '').replace(/^www\./, '');
  const host = noProto.split(/[/?#\s]/)[0] ?? '';
  return /^[a-z0-9-]+(\.[a-z0-9-]+)+$/.test(host) ? host : null;
}

export function isOwnDomain(domain: string | null): boolean {
  return domain != null && (domain === OWN_DOMAIN || domain.endsWith(`.${OWN_DOMAIN}`));
}

export function isBrandedQuery(query: string): boolean {
  return BRAND_PATTERNS.some((re) => re.test(query));
}

function daysBetween(fromIso: string, to: Date): number {
  const [y, m, d] = fromIso.split('-').map(Number);
  const from = Date.UTC(y, m - 1, d);
  const toUtc = Date.UTC(to.getFullYear(), to.getMonth(), to.getDate());
  return Math.round((toUtc - from) / 86_400_000);
}

// ─── Resultados de IA ───────────────────────────────────────────────────────

/** Último resultado de cada pregunta en cada motor (clave `${promptId}|${engine}`). */
export function latestChecks(checks: SeoCheck[]): Map<string, SeoCheck> {
  const latest = new Map<string, SeoCheck>();
  for (const c of checks) {
    const key = `${c.promptId}|${c.engine}`;
    const prev = latest.get(key);
    if (
      !prev ||
      c.checkedOn > prev.checkedOn ||
      (c.checkedOn === prev.checkedOn && c.id > prev.id)
    ) {
      latest.set(key, c);
    }
  }
  return latest;
}

/**
 * Puntaje de un resultado (0-100): aparecer vale 60, que nos enlacen 25 y el
 * lugar suma hasta 15 (1º = 15, 2º = 10, 3º = 5).
 */
export function checkScore(check: Pick<SeoCheck, 'appeared' | 'linkedToSite' | 'position'>) {
  if (!check.appeared) return check.linkedToSite ? 25 : 0;
  const pos = check.position;
  const posBonus = pos == null ? 0 : pos === 1 ? 15 : pos === 2 ? 10 : pos === 3 ? 5 : 0;
  return 60 + (check.linkedToSite ? 25 : 0) + posBonus;
}

export interface EngineVisibility {
  engine: SeoEngine;
  checked: number;
  appeared: number;
  linked: number;
  /** 0..1 */
  rate: number;
  avgPosition: number | null;
  score: number;
}

/** Visibilidad por motor usando solo el último resultado de cada pregunta activa. */
export function engineVisibility(prompts: SeoPrompt[], checks: SeoCheck[]): EngineVisibility[] {
  const active = new Set(prompts.filter((p) => p.active).map((p) => p.id));
  const latest = [...latestChecks(checks).values()].filter((c) => active.has(c.promptId));
  const engines = new Set<SeoEngine>([...CORE_ENGINES, ...latest.map((c) => c.engine)]);
  return [...engines].map((engine) => {
    const rows = latest.filter((c) => c.engine === engine);
    const appeared = rows.filter((c) => c.appeared);
    const positions = appeared.map((c) => c.position).filter((x): x is number => x != null);
    return {
      engine,
      checked: rows.length,
      appeared: appeared.length,
      linked: rows.filter((c) => c.linkedToSite).length,
      rate: rows.length ? appeared.length / rows.length : 0,
      avgPosition: positions.length
        ? positions.reduce((a, b) => a + b, 0) / positions.length
        : null,
      score: rows.length
        ? Math.round(rows.reduce((a, c) => a + checkScore(c), 0) / rows.length)
        : 0,
    };
  });
}

/** Puntaje GEO general (0-100): promedio de los últimos resultados de las preguntas activas. */
export function overallScore(prompts: SeoPrompt[], checks: SeoCheck[]): number | null {
  const active = new Set(prompts.filter((p) => p.active).map((p) => p.id));
  const latest = [...latestChecks(checks).values()].filter((c) => active.has(c.promptId));
  if (!latest.length) return null;
  return Math.round(latest.reduce((a, c) => a + checkScore(c), 0) / latest.length);
}

/** Preguntas activas a las que les falta un motor principal o cuyo último chequeo es viejo. */
export function stalePrompts(
  prompts: SeoPrompt[],
  checks: SeoCheck[],
  today: Date,
  maxAgeDays = 14
): { prompt: SeoPrompt; missing: SeoEngine[] }[] {
  const latest = latestChecks(checks);
  return prompts
    .filter((p) => p.active)
    .map((prompt) => ({
      prompt,
      missing: CORE_ENGINES.filter((engine) => {
        const c = latest.get(`${prompt.id}|${engine}`);
        return !c || daysBetween(c.checkedOn, today) > maxAgeDays;
      }),
    }))
    .filter((r) => r.missing.length > 0);
}

export interface MentionCount {
  name: string;
  count: number;
  /** Preguntas en las que aparece. */
  prompts: number[];
  /** Si está cargado como competidor en el panel. */
  tracked: boolean;
}

/**
 * Competidores que nombran las IAs (últimos resultados). Une nombres escritos
 * distinto ("Imperio verde" / "imperio Verde") y marca los ya seguidos.
 */
export function competitorMentions(
  checks: SeoCheck[],
  competitors: SeoCompetitor[]
): MentionCount[] {
  const tracked = new Map(competitors.map((c) => [c.name.trim().toLowerCase(), c.name]));
  const counts = new Map<string, MentionCount>();
  for (const c of latestChecks(checks).values()) {
    for (const raw of c.competitors) {
      const key = raw.trim().toLowerCase();
      if (!key || isBrandedQuery(key)) continue;
      const entry = counts.get(key) ?? {
        name: tracked.get(key) ?? raw.trim(),
        count: 0,
        prompts: [],
        tracked: tracked.has(key),
      };
      entry.count += 1;
      if (!entry.prompts.includes(c.promptId)) entry.prompts.push(c.promptId);
      counts.set(key, entry);
    }
  }
  return [...counts.values()].sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));
}

export interface SourceDomainCount {
  domain: string;
  count: number;
  own: boolean;
  /** Nombre del competidor si el dominio es de uno seguido. */
  competitor: string | null;
}

/** Dominios que citan las IAs como fuente (últimos resultados). */
export function sourceDomains(
  checks: SeoCheck[],
  competitors: SeoCompetitor[]
): SourceDomainCount[] {
  const byDomain = new Map(
    competitors.filter((c) => c.domain).map((c) => [String(c.domain).toLowerCase(), c.name])
  );
  const counts = new Map<string, number>();
  for (const c of latestChecks(checks).values()) {
    const seen = new Set<string>();
    for (const s of c.sources) {
      const d = domainOf(s);
      if (d && !seen.has(d)) {
        seen.add(d);
        counts.set(d, (counts.get(d) ?? 0) + 1);
      }
    }
  }
  return [...counts.entries()]
    .map(([domain, count]) => ({
      domain,
      count,
      own: isOwnDomain(domain),
      competitor: byDomain.get(domain) ?? null,
    }))
    .sort((a, b) => b.count - a.count || a.domain.localeCompare(b.domain));
}

// ─── Search Console ─────────────────────────────────────────────────────────

/** Separa una línea CSV respetando comillas ("a,b" queda junto). */
export function splitCsvLine(line: string, sep: string): string[] {
  const out: string[] = [];
  let cur = '';
  let quoted = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (quoted) {
      if (ch === '"' && line[i + 1] === '"') {
        cur += '"';
        i++;
      } else if (ch === '"') {
        quoted = false;
      } else {
        cur += ch;
      }
    } else if (ch === '"') {
      quoted = true;
    } else if (ch === sep) {
      out.push(cur);
      cur = '';
    } else {
      cur += ch;
    }
  }
  out.push(cur);
  return out.map((s) => s.trim());
}

/** Número de un export de GSC: "1.234", "1,2 %", "12.5%", "6,8". */
export function parseGscNumber(raw: string, kind: 'int' | 'decimal' | 'percent'): number {
  let s = raw.replace(/[%\s ]/g, '');
  if (!s) return 0;
  if (kind === 'int') {
    s = s.replace(/[.,]/g, '');
  } else if (s.includes(',') && s.includes('.')) {
    // El último separador es el decimal.
    s =
      s.lastIndexOf(',') > s.lastIndexOf('.')
        ? s.replace(/\./g, '').replace(',', '.')
        : s.replace(/,/g, '');
  } else {
    s = s.replace(',', '.');
  }
  const n = Number(s);
  if (!Number.isFinite(n)) return 0;
  return kind === 'percent' ? n / 100 : n;
}

/**
 * Lee el CSV de "Consultas" o "Páginas" que baja Search Console (Exportar →
 * CSV, viene en un .zip) o una copia de Google Sheets. Detecta las columnas por
 * nombre (en español o inglés) y el separador (coma, punto y coma o tab).
 */
export function parseGscCsv(text: string): GscRow[] {
  const lines = text
    .replace(/^﻿/, '')
    .split(/\r?\n/)
    .filter((l) => l.trim());
  if (lines.length < 2) return [];
  const header = lines[0];
  const sep = header.includes('\t')
    ? '\t'
    : header.split(';').length > header.split(',').length
      ? ';'
      : ',';
  const cols = splitCsvLine(header, sep).map((h) => h.toLowerCase());
  const find = (re: RegExp) => cols.findIndex((h) => re.test(h));
  const iClicks = find(/clic|click/);
  const iImpr = find(/impres|impression/);
  const iCtr = find(/ctr/);
  const iPos = find(/posici|position/);
  if (iClicks < 0 || iImpr < 0) return [];
  return lines
    .slice(1)
    .map((line) => splitCsvLine(line, sep))
    .filter((cells) => cells[0])
    .map((cells) => {
      const clicks = parseGscNumber(cells[iClicks] ?? '', 'int');
      const impressions = parseGscNumber(cells[iImpr] ?? '', 'int');
      return {
        key: cells[0],
        clicks,
        impressions,
        ctr:
          iCtr >= 0
            ? parseGscNumber(cells[iCtr] ?? '', 'percent')
            : impressions
              ? clicks / impressions
              : 0,
        position: iPos >= 0 ? parseGscNumber(cells[iPos] ?? '', 'decimal') : 0,
      };
    });
}

/** Totales a partir de las filas (posición promedio ponderada por impresiones). */
export function gscTotals(rows: GscRow[]): GscTotals {
  const clicks = rows.reduce((a, r) => a + r.clicks, 0);
  const impressions = rows.reduce((a, r) => a + r.impressions, 0);
  const weighted = rows.reduce((a, r) => a + r.position * r.impressions, 0);
  return {
    clicks,
    impressions,
    ctr: impressions ? clicks / impressions : 0,
    position: impressions ? weighted / impressions : 0,
  };
}

export function brandSplit(rows: GscRow[]) {
  const branded = rows.filter((r) => isBrandedQuery(r.key));
  const generic = rows.filter((r) => !isBrandedQuery(r.key));
  return { branded: gscTotals(branded), generic: gscTotals(generic) };
}

/** CTR esperado aproximado según la posición en Google (referencia, no exacta). */
export function expectedCtr(position: number): number {
  if (position <= 1.5) return 0.25;
  if (position <= 2.5) return 0.15;
  if (position <= 3.5) return 0.1;
  if (position <= 5.5) return 0.06;
  if (position <= 10.5) return 0.03;
  return 0.01;
}

export type GscOpportunityKind = 'CTR_BAJO' | 'CASI_PAGINA_1' | 'SIN_CLICS';

export interface GscOpportunity {
  kind: GscOpportunityKind;
  row: GscRow;
  /** Clics extra estimados si se resuelve. */
  potential: number;
}

/**
 * Oportunidades de Search Console:
 * - CTR_BAJO: ya estamos en página 1 pero nos clickean menos de la mitad de lo esperable → mejorar title/description.
 * - CASI_PAGINA_1: posición 8-20 con impresiones → reforzar contenido y enlaces internos.
 * - SIN_CLICS: muchas impresiones y 0 clics fuera de página 1.
 */
export function gscOpportunities(rows: GscRow[], minImpressions = 30): GscOpportunity[] {
  const out: GscOpportunity[] = [];
  for (const row of rows) {
    if (row.impressions < minImpressions || row.position <= 0) continue;
    const exp = expectedCtr(row.position);
    if (row.position <= 10.5 && row.ctr < exp * 0.5) {
      out.push({
        kind: 'CTR_BAJO',
        row,
        potential: Math.round(row.impressions * exp - row.clicks),
      });
    } else if (row.position > 7.5 && row.position <= 20) {
      out.push({
        kind: 'CASI_PAGINA_1',
        row,
        potential: Math.round(row.impressions * expectedCtr(5) - row.clicks),
      });
    } else if (row.position > 20 && row.clicks === 0 && row.impressions >= minImpressions * 3) {
      out.push({ kind: 'SIN_CLICS', row, potential: Math.round(row.impressions * 0.02) });
    }
  }
  return out.sort((a, b) => b.potential - a.potential);
}

// ─── Accionables automáticos ────────────────────────────────────────────────

const INTENT_ADVICE: Record<SeoIntent, { category: SuggestedAction['category']; text: string }> = {
  COMPRA: {
    category: 'CONTENIDO',
    text: 'Hacer que la home o /shop responda esto en la primera línea (qué vendemos, envío a todo el país, personalización, cómo se paga) y conseguir que nos nombren en listas de "dónde comprar mates" que las IAs citan.',
  },
  LOCAL: {
    category: 'LOCAL',
    text: 'Para preguntas locales pesan el Perfil de Empresa de Google (como negocio con zona de servicio, sin local), las reseñas con la zona en el texto y una página local (Canning / Monte Grande) con cómo se coordina la entrega.',
  },
  REGALO: {
    category: 'CONTENIDO',
    text: 'Escribir o mejorar una nota del blog que responda directo arriba, con ideas concretas, precios y enlaces a productos personalizables.',
  },
  INFORMATIVA: {
    category: 'CONTENIDO',
    text: 'Nota del blog con la respuesta en las primeras 2 líneas (formato "answer" de content/blog), pasos numerados y 3+ preguntas frecuentes. Las IAs citan pasajes cortos y autocontenidos.',
  },
  MARCA: {
    category: 'CONFIANZA',
    text: 'Las IAs no tienen de dónde sacar quiénes somos ni opiniones. Sumar /nosotros con Luciana y Tomás, reseñas de Google y menciones en otros sitios.',
  },
};

const OPP_LABEL: Record<GscOpportunityKind, string> = {
  CTR_BAJO: 'Salimos en página 1 pero casi no nos clickean',
  CASI_PAGINA_1: 'Casi en la página 1 de Google',
  SIN_CLICS: 'Muchas impresiones y ningún clic',
};

export function suggestActions(input: {
  prompts: SeoPrompt[];
  checks: SeoCheck[];
  competitors: SeoCompetitor[];
  gscQueries: GscRow[];
  gscPages: GscRow[];
  /** `source` de los accionables ya guardados, para no repetirlos. */
  existingSources: Set<string>;
}): SuggestedAction[] {
  const { prompts, checks, competitors, gscQueries, gscPages, existingSources } = input;
  const out: SuggestedAction[] = [];
  const latest = [...latestChecks(checks).values()];

  // 1. Preguntas donde no aparecemos en ningún motor chequeado.
  for (const prompt of prompts.filter((p) => p.active)) {
    const rows = latest.filter((c) => c.promptId === prompt.id);
    if (!rows.length) continue;
    const missingIn = rows.filter((c) => !c.appeared);
    const intent = prompt.intent ?? 'INFORMATIVA';
    const advice = INTENT_ADVICE[intent];
    if (missingIn.length === rows.length) {
      const named = [...new Set(rows.flatMap((c) => c.competitors))].slice(0, 4);
      out.push({
        source: `auto:no-aparecemos:${prompt.id}`,
        title: `No aparecemos en "${prompt.text}"`,
        description: `${advice.text}${
          named.length ? ` En su lugar nombran a: ${named.join(', ')}.` : ''
        } Motores: ${rows.map((c) => engineInfo(c.engine).label).join(', ')}.`,
        category: advice.category,
        impact: intent === 'COMPRA' || intent === 'LOCAL' ? 'ALTO' : 'MEDIO',
      });
    } else {
      const unlinked = rows.filter((c) => c.appeared && !c.linkedToSite);
      if (unlinked.length && unlinked.length === rows.filter((c) => c.appeared).length) {
        out.push({
          source: `auto:sin-enlace:${prompt.id}`,
          title: `Nos nombran pero no enlazan la web en "${prompt.text}"`,
          description:
            'La IA nos conoce pero cita otras fuentes. Conviene tener una página que responda exactamente esa pregunta (para que sea la fuente) y revisar qué URLs cita.',
          category: 'CONTENIDO',
          impact: 'MEDIO',
        });
      }
    }
  }

  // 2. Dominios que las IAs citan seguido y no son nuestros.
  for (const s of sourceDomains(checks, competitors)) {
    if (s.own || s.count < 2) continue;
    out.push({
      source: `auto:fuente:${s.domain}`,
      title: `Las IAs citan ${s.domain} (${s.count} respuestas)`,
      description: s.competitor
        ? `Es de ${s.competitor}. Ver qué página citan y armar una mejor (más completa, con respuesta directa, precios y fotos reales).`
        : `Ver qué página citan. Si es una lista, blog o foro, buscar cómo aparecer ahí (escribirles, ofrecer un producto para reseñar, responder en el foro).`,
      category: 'COMPETENCIA',
      impact: s.count >= 4 ? 'ALTO' : 'MEDIO',
    });
  }

  // 3. Competidores que nombran seguido y no seguimos.
  for (const m of competitorMentions(checks, competitors)) {
    if (m.tracked || m.count < 2) continue;
    out.push({
      source: `auto:competidor:${m.name.toLowerCase()}`,
      title: `Analizar a ${m.name}: lo nombran en ${m.count} respuestas`,
      description:
        'Sumarlo a Competencia con su web e Instagram. Mirar: qué páginas tiene, reseñas, en qué listas aparece y qué dice su "sobre nosotros".',
      category: 'COMPETENCIA',
      impact: 'MEDIO',
    });
  }

  // 4. Search Console.
  for (const o of gscOpportunities(gscQueries).slice(0, 6)) {
    out.push({
      source: `auto:gsc-consulta:${o.kind}:${o.row.key.toLowerCase()}`,
      title: `${OPP_LABEL[o.kind]}: "${o.row.key}"`,
      description: `${o.row.impressions} impresiones, ${o.row.clicks} clics, posición ${o.row.position.toFixed(1)}. ${
        o.kind === 'CTR_BAJO'
          ? 'Reescribir el title y la description de la página que sale para esa búsqueda: que prometa exactamente lo que se busca.'
          : 'Reforzar la página que sale: responder la búsqueda arriba, ampliar, y enlazarla desde la home y notas relacionadas.'
      } Potencial: ~${o.potential} clics más.`,
      category: 'CONTENIDO',
      impact: o.potential >= 20 ? 'ALTO' : 'MEDIO',
    });
  }
  for (const o of gscOpportunities(gscPages).slice(0, 4)) {
    out.push({
      source: `auto:gsc-pagina:${o.kind}:${o.row.key.toLowerCase()}`,
      title: `${OPP_LABEL[o.kind]}: ${o.row.key.replace(/^https?:\/\/(www\.)?purosmates\.com\.ar/, '') || '/'}`,
      description: `${o.row.impressions} impresiones, ${o.row.clicks} clics, posición ${o.row.position.toFixed(1)}. Potencial: ~${o.potential} clics más.`,
      category: 'CONTENIDO',
      impact: o.potential >= 20 ? 'ALTO' : 'MEDIO',
    });
  }

  const impactOrder = { ALTO: 0, MEDIO: 1, BAJO: 2 } as const;
  return out
    .filter((a) => !existingSources.has(a.source))
    .sort((a, b) => impactOrder[a.impact] - impactOrder[b.impact]);
}

// ─── Informe para Claude ────────────────────────────────────────────────────

/**
 * Arma un informe en Markdown con todo el panel para pegarlo en Claude (o en
 * una rutina programada) y pedir un análisis más profundo y un plan semanal.
 */
export function buildClaudeReport(input: {
  prompts: SeoPrompt[];
  checks: SeoCheck[];
  competitors: SeoCompetitor[];
  gscQueries: GscRow[];
  gscPages: GscRow[];
  gscLabel: string | null;
  openActions: { title: string; status: string }[];
  today: Date;
}): string {
  const { prompts, checks, competitors, gscQueries, gscPages, gscLabel, openActions, today } =
    input;
  const latest = latestChecks(checks);
  const lines: string[] = [];
  lines.push(`# Informe SEO / GEO de Puros Mates (${today.toISOString().slice(0, 10)})`);
  lines.push('');
  lines.push(
    'Puros Mates (purosmates.com.ar) es una tienda online de mates artesanales, bombillas, yerbas y accesorios con grabado láser personalizado, de la zona Canning / Monte Grande (Buenos Aires), llevada por Luciana y Tomás. No tiene local a la calle: venden online y coordinan la entrega por WhatsApp. Envíos a todo el país, gratis en Canning. Pago por transferencia o efectivo.'
  );
  lines.push('');
  const score = overallScore(prompts, checks);
  lines.push(`## Visibilidad en IA (puntaje general: ${score ?? 'sin datos'}/100)`);
  for (const v of engineVisibility(prompts, checks)) {
    if (!v.checked) continue;
    lines.push(
      `- ${engineInfo(v.engine).label}: aparecemos en ${v.appeared}/${v.checked} preguntas, nos enlazan en ${v.linked}, posición media ${v.avgPosition?.toFixed(1) ?? '-'}`
    );
  }
  lines.push('');
  lines.push('## Preguntas y últimos resultados');
  for (const p of prompts.filter((x) => x.active)) {
    const cells = [...latest.values()]
      .filter((c) => c.promptId === p.id)
      .map(
        (c) =>
          `${engineInfo(c.engine).short}: ${c.appeared ? `sí${c.position ? ` #${c.position}` : ''}${c.linkedToSite ? ' +link' : ''}` : 'no'}${c.competitors.length ? ` (nombra: ${c.competitors.join(', ')})` : ''}`
      );
    const intent = p.intent ? INTENT_LABELS[p.intent] : '-';
    lines.push(`- "${p.text}" [${intent}] → ${cells.length ? cells.join(' | ') : 'sin chequear'}`);
  }
  lines.push('');
  const comp = competitorMentions(checks, competitors).slice(0, 10);
  if (comp.length) {
    lines.push('## Competidores que nombran las IAs');
    for (const c of comp) lines.push(`- ${c.name}: ${c.count}`);
    lines.push('');
  }
  const src = sourceDomains(checks, competitors).slice(0, 15);
  if (src.length) {
    lines.push('## Fuentes que citan las IAs');
    for (const s of src) lines.push(`- ${s.domain}: ${s.count}${s.own ? ' (nuestro)' : ''}`);
    lines.push('');
  }
  if (gscQueries.length) {
    const t = gscTotals(gscQueries);
    const split = brandSplit(gscQueries);
    lines.push(`## Google Search Console${gscLabel ? ` (${gscLabel})` : ''}`);
    lines.push(
      `- Total consultas exportadas: ${t.clicks} clics, ${t.impressions} impresiones, CTR ${(t.ctr * 100).toFixed(1)}%`
    );
    lines.push(
      `- Marca: ${split.branded.clicks} clics / ${split.branded.impressions} impr. — Genéricas: ${split.generic.clicks} clics / ${split.generic.impressions} impr.`
    );
    lines.push('- Top consultas por clics:');
    for (const r of [...gscQueries].sort((a, b) => b.clicks - a.clicks).slice(0, 15)) {
      lines.push(
        `  - "${r.key}": ${r.clicks} clics, ${r.impressions} impr., pos ${r.position.toFixed(1)}`
      );
    }
    if (gscPages.length) {
      lines.push('- Top páginas por clics:');
      for (const r of [...gscPages].sort((a, b) => b.clicks - a.clicks).slice(0, 10)) {
        lines.push(`  - ${r.key}: ${r.clicks} clics, ${r.impressions} impr.`);
      }
    }
    lines.push('');
  }
  if (openActions.length) {
    lines.push('## Accionables abiertos');
    for (const a of openActions) lines.push(`- [${a.status}] ${a.title}`);
    lines.push('');
  }
  lines.push('## Qué necesito');
  lines.push(
    'Analizá estos datos y dame: 1) los 5 accionables de mayor impacto para esta semana (concretos, con la página o el post a tocar), 2) qué preguntas nuevas conviene empezar a seguir, 3) qué está funcionando y conviene repetir en Instagram para llevar gente a la web.'
  );
  return lines.join('\n');
}
