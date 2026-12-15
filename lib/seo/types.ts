/** Tipos del panel SEO / GEO (Admin → SEO e IA). Espejan las entidades seo_* del backend. */

export type SeoEngine =
  'CHATGPT' | 'GEMINI' | 'AI_OVERVIEW' | 'AI_MODE' | 'GOOGLE' | 'PERPLEXITY' | 'COPILOT' | 'OTRO';

export type SeoIntent = 'COMPRA' | 'LOCAL' | 'REGALO' | 'INFORMATIVA' | 'MARCA';

export type SeoActionStatus = 'PENDIENTE' | 'EN_CURSO' | 'HECHA' | 'DESCARTADA';
export type SeoActionImpact = 'ALTO' | 'MEDIO' | 'BAJO';
export type SeoActionCategory =
  'CONTENIDO' | 'TECNICO' | 'LOCAL' | 'CONFIANZA' | 'REDES' | 'COMPETENCIA';

export interface SeoPrompt {
  id: number;
  text: string;
  cluster: string | null;
  intent: SeoIntent | null;
  active: boolean;
  createdAt?: string;
}

export interface SeoPromptPayload {
  text: string;
  cluster?: string | null;
  intent?: SeoIntent | null;
  active: boolean;
}

export interface SeoCheck {
  id: number;
  promptId: number;
  engine: SeoEngine;
  /** YYYY-MM-DD */
  checkedOn: string;
  appeared: boolean;
  position: number | null;
  linkedToSite: boolean;
  competitors: string[];
  sources: string[];
  answerExcerpt: string | null;
  notes: string | null;
  createdAt?: string;
}

export type SeoCheckPayload = Omit<SeoCheck, 'id' | 'createdAt'>;

export interface SeoCompetitor {
  id: number;
  name: string;
  domain: string | null;
  instagram: string | null;
  notes: string | null;
}

export type SeoCompetitorPayload = Omit<SeoCompetitor, 'id'>;

export interface SeoAction {
  id: number;
  title: string;
  description: string | null;
  category: SeoActionCategory | null;
  impact: SeoActionImpact | null;
  status: SeoActionStatus;
  source: string | null;
  createdAt?: string;
  doneAt?: string | null;
}

export interface SeoActionPayload {
  title: string;
  description?: string | null;
  category?: SeoActionCategory | null;
  impact?: SeoActionImpact | null;
  status?: SeoActionStatus;
  source?: string | null;
}

/** Una fila de un export de Search Console (consulta o página). */
export interface GscRow {
  key: string;
  clicks: number;
  impressions: number;
  /** 0..1 */
  ctr: number;
  position: number;
}

export interface GscTotals {
  clicks: number;
  impressions: number;
  ctr: number;
  position: number;
}

export interface SeoGscSnapshot {
  id: number;
  label: string;
  capturedOn: string;
  totalsJson: string | null;
  queriesJson: string | null;
  pagesJson: string | null;
}

export interface GscSnapshotPayload {
  label: string;
  capturedOn: string;
  totalsJson: string;
  queriesJson: string;
  pagesJson: string;
}

/** Accionable que el panel sugiere a partir de los datos (todavía no guardado). */
export interface SuggestedAction {
  /** Identificador estable: evita sugerir dos veces lo mismo. */
  source: string;
  title: string;
  description: string;
  category: SeoActionCategory;
  impact: SeoActionImpact;
}
