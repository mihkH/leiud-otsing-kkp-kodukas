import { FINDING_TYPES, type FindingType } from '../data/types.js';
import type { SearchParams } from '../search/index.js';

export const MAX_LIMIT = 200;
export const DEFAULT_LIMIT = 50;

export class BadRequestError extends Error {}

type Raw = Record<string, string | string[] | undefined>;

const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

function list(v: string | string[] | undefined): string[] {
  const values = Array.isArray(v) ? v : v === undefined ? [] : [v];

  return values
    .flatMap((s) => s.split(','))
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean);
}

/** Time zone the analysts (and the UI) work in; bare dates are calendar days in this zone. */
export const LOCAL_TIME_ZONE = 'Europe/Tallinn';

const offsetFormat = new Intl.DateTimeFormat('en-US', { timeZone: LOCAL_TIME_ZONE, timeZoneName: 'longOffset' });

/** UTC offset of LOCAL_TIME_ZONE at the given instant, in milliseconds (e.g. +3h in summer). */
function zoneOffsetMs(utcMs: number): number {
  const name = offsetFormat.formatToParts(utcMs).find((p) => p.type === 'timeZoneName')?.value ?? 'GMT';
  const m = /GMT([+-])(\d{2}):(\d{2})/.exec(name);

  return m ? (m[1] === '-' ? -1 : 1) * (Number(m[2]) * 60 + Number(m[3])) * 60_000 : 0;
}

/** The UTC instant of a wall-clock time in LOCAL_TIME_ZONE (DST-aware). */
function localToUtc(y: number, mo: number, d: number, h: number, mi: number, s: number, ms: number): number {
  const wall = Date.UTC(y, mo - 1, d, h, mi, s, ms);
  const first = wall - zoneOffsetMs(wall);

  return wall - zoneOffsetMs(first);
}

/**
 * Parses a date filter. A bare date (YYYY-MM-DD) is a calendar day in Europe/Tallinn:
 * as a lower bound its start, as an upper bound (endOfDay) its end. Anything else must
 * be a date-time Date can parse (e.g. ISO 8601 with an offset).
 */
export function parseDate(value: string | undefined, name: string, endOfDay = false): string | undefined {
  if (!value?.trim()) {
    return undefined;
  }

  const v = value.trim();
  const bad = () => new BadRequestError(`Vigane kuupäev parameetris "${name}": ${v}`);
  const bare = /^(\d{4})-(\d{2})-(\d{2})$/.exec(v);

  if (bare) {
    const [y, mo, d] = [Number(bare[1]), Number(bare[2]), Number(bare[3])];
    const check = new Date(Date.UTC(y, mo - 1, d));

    if (check.getUTCFullYear() !== y || check.getUTCMonth() !== mo - 1 || check.getUTCDate() !== d) {
      throw bad();
    }

    const utc = endOfDay ? localToUtc(y, mo, d, 23, 59, 59, 999) : localToUtc(y, mo, d, 0, 0, 0, 0);

    return new Date(utc).toISOString();
  }

  const date = new Date(v);

  if (Number.isNaN(date.getTime())) {
    throw bad();
  }

  return date.toISOString();
}

export function parseTypes(v: string | string[] | undefined): FindingType[] | undefined {
  const types = list(v);
  const unknown = types.filter((t) => !(FINDING_TYPES as readonly string[]).includes(t));

  if (unknown.length) {
    throw new BadRequestError(`Tundmatu tüüp: ${unknown.join(', ')}. Lubatud: ${FINDING_TYPES.join(', ')}`);
  }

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
