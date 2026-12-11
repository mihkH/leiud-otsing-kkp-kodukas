import { FINDING_TYPES, type FindingType } from '../data/types.js';
import type { SearchParams } from '../search/index.js';

export const MAX_LIMIT = 200;
export const DEFAULT_LIMIT = 50;

export class BadRequestError extends Error {}

type Raw = Record<string, string | string[] | undefined>;

const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

function list(v: string | string[] | undefined): string[] {
  const values = Array.isArray(v) ? v : v === undefined ? [] : [v];
  return values.flatMap((s) => s.split(',')).map((s) => s.trim().toLowerCase()).filter(Boolean);
}

/** Parses a date filter. A bare date (YYYY-MM-DD) as upper bound means the end of that day (UTC). */
export function parseDate(value: string | undefined, name: string, endOfDay = false): string | undefined {
  if (!value?.trim()) return undefined;
  const v = value.trim();
  const date = new Date(endOfDay && /^\d{4}-\d{2}-\d{2}$/.test(v) ? `${v}T23:59:59.999Z` : v);
  if (Number.isNaN(date.getTime())) throw new BadRequestError(`Vigane kuupäev parameetris "${name}": ${v}`);
  return date.toISOString();
}

export function parseTypes(v: string | string[] | undefined): FindingType[] | undefined {
  const types = list(v);
  const unknown = types.filter((t) => !(FINDING_TYPES as readonly string[]).includes(t));
  if (unknown.length) throw new BadRequestError(`Tundmatu tüüp: ${unknown.join(', ')}. Lubatud: ${FINDING_TYPES.join(', ')}`);
  return types.length ? (types as FindingType[]) : undefined;
}

function int(v: string | undefined, fallback: number): number {
  const n = Number.parseInt(v ?? '', 10);
  return Number.isFinite(n) ? n : fallback;
}

export function parseSearchParams(raw: Raw): SearchParams {
  return {
    q: first(raw.q),
    types: parseTypes(raw.type),
    caseId: first(raw.caseId)?.trim() || undefined,
    from: parseDate(first(raw.from), 'from'),
    to: parseDate(first(raw.to), 'to', true),
    limit: Math.min(MAX_LIMIT, Math.max(1, int(first(raw.limit), DEFAULT_LIMIT))),
    offset: Math.max(0, int(first(raw.offset), 0)),
  };
}
