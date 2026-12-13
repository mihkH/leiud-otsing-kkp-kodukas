import type { Finding, FindingType } from '../server/data/types';
import type { CaseSummary, SearchResult } from '../server/search/index';

export type { CaseSummary, Finding, FindingType, SearchResult };

export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
  }
}

async function getJson<T>(url: string, signal?: AbortSignal): Promise<T> {
  const res = await fetch(url, { signal });
  const body = await res.json().catch(() => null);

  if (!res.ok) {
    throw new ApiError((body as { error?: string } | null)?.error ?? `Päring ebaõnnestus (${res.status})`, res.status);
  }

  return body as T;
}

export const api = {
  search: (query: URLSearchParams, signal?: AbortSignal) => getJson<SearchResult>(`/api/findings?${query}`, signal),
  finding: (id: string, signal?: AbortSignal) =>
    getJson<{ finding: Finding; related: Finding[] }>(`/api/findings/${encodeURIComponent(id)}`, signal),
  types: () => getJson<{ type: FindingType; count: number }[]>('/api/types'),
  cases: () => getJson<CaseSummary[]>('/api/cases'),
};
