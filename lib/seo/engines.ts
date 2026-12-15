import type { SeoEngine, SeoIntent } from './types.ts';

export interface EngineInfo {
  id: SeoEngine;
  label: string;
  short: string;
  /** Cómo correrlo sin que influya el historial. */
  howTo: string;
  /** Color del chip en el panel. */
  color: string;
}

export const ENGINES: EngineInfo[] = [
  {
    id: 'CHATGPT',
    label: 'ChatGPT',
    short: 'GPT',
    howTo: 'Chat temporal (sin memoria), con búsqueda activada si no la usa sola.',
    color: '#10a37f',
  },
  {
    id: 'GEMINI',
    label: 'Gemini',
    short: 'Gem',
    howTo: 'Ventana incógnito o sin la actividad de apps guardada. Pegá la pregunta tal cual.',
    color: '#4285f4',
  },
  {
    id: 'AI_OVERVIEW',
    label: 'Google AI Overview',
    short: 'AIO',
    howTo: 'Google en incógnito. Mirá el bloque "Vista creada con IA" arriba de los resultados.',
    color: '#ea4335',
  },
  {
    id: 'AI_MODE',
    label: 'Google AI Mode',
    short: 'AIM',
    howTo: 'Google en incógnito, pestaña "Modo IA".',
    color: '#fbbc05',
  },
  {
    id: 'GOOGLE',
    label: 'Google (orgánico)',
    short: 'SEO',
    howTo: 'Misma búsqueda en incógnito: anotá en qué lugar salimos entre los resultados normales.',
    color: '#254642',
  },
  {
    id: 'PERPLEXITY',
    label: 'Perplexity',
    short: 'Ppx',
    howTo: 'Sin iniciar sesión.',
    color: '#20808d',
  },
  {
    id: 'COPILOT',
    label: 'Copilot / Bing',
    short: 'Cop',
    howTo: 'Bing en incógnito o copilot.microsoft.com.',
    color: '#7b61ff',
  },
  { id: 'OTRO', label: 'Otro', short: 'Otro', howTo: 'Anotá en notas cuál.', color: '#6b7280' },
];

/** Motores que conviene chequear todas las semanas (los demás, de vez en cuando). */
export const CORE_ENGINES: SeoEngine[] = ['CHATGPT', 'GEMINI', 'AI_OVERVIEW', 'AI_MODE', 'GOOGLE'];

export function engineInfo(id: SeoEngine): EngineInfo {
  return ENGINES.find((e) => e.id === id) ?? ENGINES[ENGINES.length - 1];
}

/**
 * Link para abrir la pregunta directo en el motor. Gemini no acepta la
 * pregunta por URL: devuelve la página para pegarla a mano.
 */
export function engineSearchUrl(engine: SeoEngine, text: string): string | null {
  const q = encodeURIComponent(text);
  switch (engine) {
    case 'CHATGPT':
      return `https://chatgpt.com/?temporary-chat=true&hints=search&q=${q}`;
    case 'GEMINI':
      return 'https://gemini.google.com/app';
    case 'AI_OVERVIEW':
    case 'GOOGLE':
      return `https://www.google.com/search?q=${q}&hl=es-419&gl=ar`;
    case 'AI_MODE':
      return `https://www.google.com/search?udm=50&q=${q}&hl=es-419&gl=ar`;
    case 'PERPLEXITY':
      return `https://www.perplexity.ai/search?q=${q}`;
    case 'COPILOT':
      return `https://www.bing.com/search?q=${q}&setlang=es&cc=AR`;
    case 'OTRO':
      return null;
  }
}

export const INTENT_LABELS: Record<SeoIntent, string> = {
  COMPRA: 'Compra',
  LOCAL: 'Local',
  REGALO: 'Regalo',
  INFORMATIVA: 'Informativa',
  MARCA: 'Marca / confianza',
};
