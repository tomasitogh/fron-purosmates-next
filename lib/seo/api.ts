import axios from 'axios';
import { type TokenGetter, withAuthRetry } from '@/lib/apiClient';
import type {
  GscSnapshotPayload,
  SeoAction,
  SeoActionPayload,
  SeoCheck,
  SeoCheckPayload,
  SeoCompetitor,
  SeoCompetitorPayload,
  SeoGscSnapshot,
  SeoPrompt,
  SeoPromptPayload,
} from './types';

const SEO_API_URL = process.env.NEXT_PUBLIC_API_BASE_URL
  ? `${process.env.NEXT_PUBLIC_API_BASE_URL}/api/v1/seo`
  : 'http://localhost:8080/api/v1/seo';

/** El backend devuelve { error, message } en los errores (GlobalExceptionHandler). */
export function readableError(e: unknown): string {
  if (axios.isAxiosError(e)) {
    const body = e.response?.data as { message?: string; error?: string } | undefined;
    const msg = body?.message ?? body?.error;
    if (typeof msg === 'string' && msg.trim()) return msg;
    if (e.response?.status === 403) return 'No tenés permisos de administrador.';
  }
  return e instanceof Error ? e.message : 'Error inesperado';
}

async function call<T>(
  getToken: TokenGetter,
  method: 'get' | 'post' | 'put' | 'delete',
  path: string,
  body?: unknown
): Promise<T> {
  const { data } = await withAuthRetry(getToken, (token) =>
    axios.request<T>({
      method,
      url: `${SEO_API_URL}${path}`,
      data: body,
      headers: { Authorization: `Bearer ${token}` },
    })
  );
  return data;
}

export interface SeoData {
  prompts: SeoPrompt[];
  checks: SeoCheck[];
  competitors: SeoCompetitor[];
  actions: SeoAction[];
  snapshots: SeoGscSnapshot[];
}

export async function fetchSeoData(getToken: TokenGetter): Promise<SeoData> {
  const [prompts, checks, competitors, actions, snapshots] = await Promise.all([
    call<SeoPrompt[]>(getToken, 'get', '/prompts'),
    call<SeoCheck[]>(getToken, 'get', '/checks'),
    call<SeoCompetitor[]>(getToken, 'get', '/competitors'),
    call<SeoAction[]>(getToken, 'get', '/actions'),
    call<SeoGscSnapshot[]>(getToken, 'get', '/gsc'),
  ]);
  return { prompts, checks, competitors, actions, snapshots };
}

export const seoApi = {
  createPrompt: (g: TokenGetter, p: SeoPromptPayload) => call<SeoPrompt>(g, 'post', '/prompts', p),
  createPromptsBulk: (g: TokenGetter, p: SeoPromptPayload[]) =>
    call<SeoPrompt[]>(g, 'post', '/prompts/bulk', p),
  updatePrompt: (g: TokenGetter, id: number, p: SeoPromptPayload) =>
    call<SeoPrompt>(g, 'put', `/prompts/${id}`, p),
  deletePrompt: (g: TokenGetter, id: number) => call<void>(g, 'delete', `/prompts/${id}`),

  createCheck: (g: TokenGetter, c: SeoCheckPayload) => call<SeoCheck>(g, 'post', '/checks', c),
  updateCheck: (g: TokenGetter, id: number, c: SeoCheckPayload) =>
    call<SeoCheck>(g, 'put', `/checks/${id}`, c),
  deleteCheck: (g: TokenGetter, id: number) => call<void>(g, 'delete', `/checks/${id}`),

  createCompetitor: (g: TokenGetter, c: SeoCompetitorPayload) =>
    call<SeoCompetitor>(g, 'post', '/competitors', c),
  updateCompetitor: (g: TokenGetter, id: number, c: SeoCompetitorPayload) =>
    call<SeoCompetitor>(g, 'put', `/competitors/${id}`, c),
  deleteCompetitor: (g: TokenGetter, id: number) => call<void>(g, 'delete', `/competitors/${id}`),

  createAction: (g: TokenGetter, a: SeoActionPayload) => call<SeoAction>(g, 'post', '/actions', a),
  updateAction: (g: TokenGetter, id: number, a: SeoActionPayload) =>
    call<SeoAction>(g, 'put', `/actions/${id}`, a),
  deleteAction: (g: TokenGetter, id: number) => call<void>(g, 'delete', `/actions/${id}`),

  createSnapshot: (g: TokenGetter, s: GscSnapshotPayload) =>
    call<SeoGscSnapshot>(g, 'post', '/gsc', s),
  deleteSnapshot: (g: TokenGetter, id: number) => call<void>(g, 'delete', `/gsc/${id}`),
};
