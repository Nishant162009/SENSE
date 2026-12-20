import { API_BASE } from './api';
import { askConsent } from './consent';
import { getAccessToken } from './supabase';
import type { ExplainMode, Length } from '../context/SettingsContext';

export interface AnswerPart {
  kind: 'document' | 'added' | 'unlabeled';
  text: string;
}

export interface AiAnswer {
  parts: AnswerPart[];
  sources: number[];
  truncated: boolean;
  cached: boolean;
}

export interface PassageIn {
  id: number;
  label: string;
  text: string;
}

export type ImagePartKind = 'seen' | 'labels' | 'meaning' | 'unsure' | 'answer' | 'unlabeled';

export interface ImageAnswer {
  parts: { kind: ImagePartKind; text: string }[];
  truncated: boolean;
  cached: boolean;
}

export type TransformAction = 'simplify' | 'summarize' | 'terms' | 'overview' | 'example';

export interface Usage {
  date: string;
  calls: number;
  cap: number;
  cacheHits: number;
  estimatedCredits: number | null;
  model: string;
}

export class AiRequestError extends Error {}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const token = await getAccessToken();
  const headers = new Headers(init?.headers);
  if (token) headers.set('Authorization', `Bearer ${token}`);
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 90_000);
  let res: Response;
  try {
    res = await fetch(`${API_BASE}${path}`, { ...init, headers, signal: ctrl.signal });
  } catch (e) {
    const timedOut = e instanceof DOMException && e.name === 'AbortError';
    throw new AiRequestError(
      timedOut
        ? 'The request took too long. Try again.'
        : 'Could not reach the SENSE server. Make sure it is running (npm run dev in the server folder).',
    );
  } finally {
    clearTimeout(timer);
  }
  let body: unknown;
  try {
    body = await res.json();
  } catch {
    body = undefined;
  }
  if (!res.ok) {
    const msg = (body as { error?: { message?: string } } | undefined)?.error?.message;
    throw new AiRequestError(msg ?? `The server returned an error (HTTP ${res.status}).`);
  }
  return body as T;
}

const post = async <T>(path: string, data: unknown): Promise<T> => {
  if (!(await askConsent('ai'))) throw new AiRequestError('Nothing was sent, because you chose not to send this to the AI. You can change that in Settings, under Privacy and permissions.');
  return request<T>(path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data) });
};

interface Common {
  docName: string;
  mode: ExplainMode;
  length: Length;
  chunks: PassageIn[];
}

export const askDocument = (p: Common & { question: string; history?: { q: string; a: string }[] }) => post<AiAnswer>('/api/ask', p);
export const transformText = (p: Common & { action: TransformAction }) => post<AiAnswer>('/api/transform', p);
export const describeImage = (p: {
  docName: string;
  image: string;
  task: 'describe' | 'ask';
  question?: string;
  history?: { q: string; a: string }[];
  mode: ExplainMode;
  length: Length;
}) => post<ImageAnswer>('/api/describe-image', p);
export const fetchUsage = () => request<Usage>('/api/usage');
