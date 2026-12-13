import {
  DATA_ISSUES,
  FINDING_TYPES,
  type DataIssue,
  type Finding,
  type FindingType,
  type NormalizeResult,
} from './types.js';

const SHAPES: [FindingType, (e: string) => boolean][] = [
  ['ip', (e) => /^\d{1,3}(\.\d{1,3}){3}$/.test(e) && e.split('.').every((o) => Number(o) <= 255)],
  ['email', (e) => /^[^@\s]+@[^@\s]+\.[a-z]{2,}$/i.test(e)],
  ['wallet', (e) => /^0x[0-9a-f]{40}$/i.test(e)],
  ['domain', (e) => /^([a-z0-9-]+\.)+[a-z]{2,}$/i.test(e)],
  ['handle', (e) => /^[a-z]+_[a-z]+\d+$/i.test(e)],
];

const TYPE_SYNONYMS: Record<string, FindingType> = { ipv4: 'ip', ipv6: 'ip', 'e-mail': 'email' };

/** Infers the type from the entity's shape. Anything without a recognisable shape is an alias. */
export function inferType(entity: string): FindingType {
  return SHAPES.find(([, test]) => test(entity))?.[0] ?? 'alias';
}

function fitsType(entity: string, type: FindingType): boolean {
  if (type === 'alias') {
    return true;
  } // an alias/pseudonym can look like anything

  return SHAPES.find(([t]) => t === type)![1](entity);
}

function isFindingType(t: string): t is FindingType {
  return (FINDING_TYPES as readonly string[]).includes(t);
}

function normalizeType(rawType: unknown, entity: string, issues: DataIssue[]): FindingType {
  const raw = typeof rawType === 'string' ? rawType : '';
  const cleaned = raw.trim().toLowerCase();
  const mapped = TYPE_SYNONYMS[cleaned] ?? cleaned;

  if (mapped !== raw && isFindingType(mapped)) {
    issues.push('type_normalized');
  }

  if (isFindingType(mapped) && fitsType(entity, mapped)) {
    return mapped;
  }

  issues.push('type_corrected');

  return inferType(entity);
}

function normalizeCaseIds(raw: unknown, issues: DataIssue[]): string[] {
  const list = Array.isArray(raw) ? raw : raw == null ? [] : [raw];

  if (Array.isArray(raw) && raw.length > 1) {
    issues.push('multiple_cases');
  }

  const ids = list
    .filter((c): c is string => typeof c === 'string')
    .map((c) => c.trim().toUpperCase())
    .filter(Boolean);

  if (ids.length === 0) {
    issues.push('missing_case');
  } else if (list.some((c, i) => c !== ids[i])) {
    issues.push('case_id_normalized');
  }

  return [...new Set(ids)];
}

function normalizeTimestamp(raw: unknown, issues: DataIssue[]): string | null {
  const date = typeof raw === 'number' || typeof raw === 'string' ? new Date(raw) : new Date(Number.NaN);

  if (typeof raw === 'number') {
    issues.push('timestamp_epoch');
  }

  if (Number.isNaN(date.getTime())) {
    issues.push('timestamp_invalid');

    return null;
  }

  return date.toISOString();
}

function normalizeUrl(raw: string, issues: DataIssue[]): string | null {
  let url = raw.trim();

  if (!url) {
    issues.push('url_missing');

    return null;
  }

  if (/^[\w.-]+\.[a-z]{2,}(\/|$)/i.test(url)) {
    url = `https://${url}`;
    issues.push('url_scheme_assumed');
  }

  try {
    const parsed = new URL(url);

    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return parsed.href;
    }
  } catch {
    // fall through: not a parseable URL
  }

  issues.push('url_unsafe');

  return null;
}

/** URL form used only for duplicate detection: no tracking params, no trailing slash, lowercase host. */
function dedupUrl(url: string | null, raw: string): string {
  if (!url) {
    return raw.trim().toLowerCase();
  }

  const u = new URL(url);

  // Snapshot the keys: deleting while iterating the live iterator would skip entries.
  for (const key of Array.from(u.searchParams.keys())) {
    if (key.toLowerCase().startsWith('utm_')) {
      u.searchParams.delete(key);
    }
  }

  u.hash = '';

  return `${u.protocol}//${u.host.toLowerCase()}${u.pathname.replace(/\/+$/, '')}${u.search}`;
}

function normalizeOne(r: Record<string, unknown>): Finding {
  const issues: DataIssue[] = [];
  // Raw input is untrusted; coercing odd values to a string is intended and flagged later.
  // oxlint-disable-next-line typescript/no-base-to-string
  const rawEntity = typeof r.entity === 'string' ? r.entity : String(r.entity ?? '');
  const entity = rawEntity.trim();

  if (entity !== rawEntity) {
    issues.push('entity_trimmed');
  }

  const type = normalizeType(r.type, entity, issues);
  const caseIds = normalizeCaseIds(r.caseId, issues);
  const observedAt = normalizeTimestamp(r.observedAt, issues);
  const rawSourceUrl = typeof r.sourceUrl === 'string' ? r.sourceUrl : '';
  const sourceUrl = normalizeUrl(rawSourceUrl, issues);
  const notes = typeof r.notes === 'string' ? r.notes : '';

  if (!notes.trim()) {
    issues.push('missing_notes');
  }

  // oxlint-disable-next-line typescript/no-base-to-string -- raw input is untrusted, coercion is intended
  const rawId = String(r.id ?? '').trim();

  return {
    id: rawId,
    rawId,
    caseIds,
    rawCaseId: r.caseId ?? null,
    entity,
    type,
    rawType: typeof r.type === 'string' ? r.type : '',
    sourceUrl,
    rawSourceUrl,
    observedAt,
    rawObservedAt: typeof r.observedAt === 'number' || typeof r.observedAt === 'string' ? r.observedAt : null,
    notes,
    duplicateIds: [],
    dataIssues: issues,
  };
}

function dedupKey(f: Finding): string {
  return [
    f.type,
    f.entity.toLowerCase(),
    [...f.caseIds].sort().join(','),
    dedupUrl(f.sourceUrl, f.rawSourceUrl),
    f.observedAt,
  ].join('|');
}

export function normalizeFindings(raw: unknown[]): NormalizeResult {
  const records = raw.filter(
    (r): r is Record<string, unknown> => typeof r === 'object' && r !== null && !Array.isArray(r),
  );
  const normalized = records.map(normalizeOne);

  // 1. Merge near-duplicates (same thing, same case, same source, same moment) into the lowest id.
  const groups = new Map<string, Finding[]>();

  for (const f of normalized) {
    const key = dedupKey(f);
    const group = groups.get(key);

    if (group) {
      group.push(f);
    } else {
      groups.set(key, [f]);
    }
  }

  const aliases = new Map<string, string>();
  const canonical = new Set<Finding>();

  for (const group of groups.values()) {
    const [keep, ...rest] = [...group].sort((a, b) => a.rawId.localeCompare(b.rawId));

    canonical.add(keep!);

    if (rest.length === 0) {
      continue;
    }

    keep!.duplicateIds = rest.map((d) => d.rawId);
    keep!.dataIssues.push('merged_duplicates');

    for (const d of rest) {
      aliases.set(d.rawId, keep!.rawId);
    }
  }

  const findings = normalized.filter((f) => canonical.has(f));

  // 2. Ids reused by unrelated records: first one keeps the id, later ones get a suffix.
  const seen = new Map<string, number>();

  for (const f of findings) {
    const n = (seen.get(f.rawId) ?? 0) + 1;

    seen.set(f.rawId, n);

    if (n > 1) {
      f.id = `${f.rawId}~${n}`;
      f.dataIssues.push('duplicate_id');
    }
  }

  const issueCounts = Object.fromEntries(DATA_ISSUES.map((i) => [i, 0])) as Record<DataIssue, number>;

  for (const f of findings) {
    for (const i of f.dataIssues) {
      issueCounts[i]++;
    }
  }

  return {
    findings,
    aliases,
    stats: {
      rawCount: raw.length,
      skippedCount: raw.length - records.length,
      findingCount: findings.length,
      mergedCount: aliases.size,
      issueCounts,
    },
  };
}
