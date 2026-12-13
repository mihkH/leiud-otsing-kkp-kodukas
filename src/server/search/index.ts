import MiniSearch, { type Query } from 'minisearch';
import type { Finding, FindingType, NormalizeResult } from '../data/types.js';
import { foldText } from './fold.js';
import { computeHighlights, type Highlights } from './highlight.js';
import { expandTerm } from './synonyms.js';
import { indexTokens, isCompound, words } from './tokenize.js';
import { TYPE_NAMES } from './typeNames.js';

export interface SearchParams {
  q?: string;
  types?: FindingType[];
  caseId?: string;
  /** Inclusive lower bound for observedAt (anything Date can parse). */
  from?: string;
  /** Inclusive upper bound for observedAt. */
  to?: string;
  limit?: number;
  offset?: number;
}

export interface SearchHit {
  finding: Finding;
  score: number;
  highlights: Highlights;
}

export interface SearchResult {
  total: number;
  items: SearchHit[];
}

export interface CaseSummary {
  caseId: string;
  count: number;
  types: Partial<Record<FindingType, number>>;
}

const MAX_QUERY_LENGTH = 500;
const MIN_SUBSTRING_LENGTH = 3;
const NO_HIGHLIGHTS: Highlights = { entity: [], notes: [] };

export class FindingsIndex {
  readonly findings: Finding[];
  private readonly byId = new Map<string, Finding>();
  private readonly aliases = new Map<string, string>();
  private readonly mini: MiniSearch<{
    id: string;
    entity: string;
    notes: string;
    type: string;
    cases: string;
    findingId: string;
  }>;

  constructor(result: NormalizeResult) {
    this.findings = result.findings;

    for (const f of this.findings) {
      this.byId.set(f.id.toUpperCase(), f);
    }

    for (const [from, to] of result.aliases) {
      this.aliases.set(from.toUpperCase(), to.toUpperCase());
    }

    this.mini = new MiniSearch({
      fields: ['entity', 'notes', 'type', 'cases', 'findingId'],
      tokenize: (text) => indexTokens(text),
      processTerm: (term) => foldText(term) || null,
      searchOptions: {
        // Query leaves are built by buildQuery(); keep them whole.
        tokenize: (text) => [text],
        processTerm: (term) => term,
        // Type names match many findings, so they weigh least.
        boost: { entity: 3, notes: 1, type: 0.5, cases: 1, findingId: 5 },
        prefix: true,
        fuzzy: (term) => (term.length >= 5 && !/\d/.test(term) ? 0.2 : false),
        combineWith: 'AND',
      },
    });
    this.mini.addAll(
      this.findings.map((f) => ({
        id: f.id,
        entity: f.entity,
        notes: f.notes,
        type: TYPE_NAMES[f.type].join(' '),
        cases: f.caseIds.join(' '),
        findingId: [f.id, ...f.duplicateIds].join(' '),
      })),
    );
  }

  search(params: SearchParams): SearchResult {
    const q = foldText((params.q ?? '').slice(0, MAX_QUERY_LENGTH)).trim();
    const filter = this.makeFilter(params);
    let hits: SearchHit[];

    if (!q) {
      hits = this.findings.filter(filter).map((finding) => ({ finding, score: 0, highlights: NO_HIGHLIGHTS }));
    } else {
      const scored = new Map<string, { score: number; terms: Set<string> }>();
      const query = buildQuery(q);
      const prefixes = words(q).filter(isCompound);

      if (query) {
        for (const r of this.mini.search(query)) {
          scored.set(r.id as string, { score: r.score, terms: new Set(Object.keys(r.match)) });
        }
      }

      // Fragments of an entity (middle of a wallet, part of an IP) that token prefixes can't reach.
      const substring = !/\s/.test(q) && q.length >= MIN_SUBSTRING_LENGTH ? q : null;

      if (substring) {
        const top = Math.max(0, ...[...scored.values()].map((s) => s.score));

        for (const f of this.findings) {
          if (!foldText(f.entity).includes(substring)) {
            continue;
          }

          const hit = scored.get(f.id);

          if (hit) {
            hit.score += 1;
          } else {
            scored.set(f.id, { score: top + 1, terms: new Set() });
          }
        }
      }

      hits = [];

      for (const [id, { score, terms }] of scored) {
        const finding = this.byId.get(id.toUpperCase())!;

        if (!filter(finding)) {
          continue;
        }

        hits.push({
          finding,
          score,
          highlights: computeHighlights(finding, { terms: [...terms], prefixes, substring }),
        });
      }
    }

    hits.sort((a, b) => b.score - a.score || (b.finding.observedAt ?? '').localeCompare(a.finding.observedAt ?? ''));
    const offset = Math.max(0, params.offset ?? 0);
    const limit = Math.max(1, params.limit ?? 50);

    return { total: hits.length, items: hits.slice(offset, offset + limit) };
  }

  get(id: string): Finding | undefined {
    const key = id.trim().toUpperCase();

    return this.byId.get(key) ?? this.byId.get(this.aliases.get(key) ?? '');
  }

  byEntity(entity: string): Finding[] {
    const key = foldText(entity.trim());

    return this.findings.filter((f) => foldText(f.entity) === key);
  }

  listCases(): CaseSummary[] {
    const cases = new Map<string, CaseSummary>();

    for (const f of this.findings) {
      for (const caseId of f.caseIds) {
        const c = cases.get(caseId) ?? { caseId, count: 0, types: {} };

        c.count++;
        c.types[f.type] = (c.types[f.type] ?? 0) + 1;
        cases.set(caseId, c);
      }
    }

    return [...cases.values()].sort((a, b) => a.caseId.localeCompare(b.caseId));
  }

  listTypes(): { type: FindingType; count: number }[] {
    const counts = new Map<FindingType, number>();

    for (const f of this.findings) {
      counts.set(f.type, (counts.get(f.type) ?? 0) + 1);
    }

    return [...counts].map(([type, count]) => ({ type, count })).sort((a, b) => b.count - a.count);
  }

  private makeFilter(params: SearchParams): (f: Finding) => boolean {
    const types = params.types?.length ? new Set(params.types) : null;
    const caseId = params.caseId?.trim().toUpperCase() || null;
    const from = params.from ? new Date(params.from).toISOString() : null;
    const to = params.to ? new Date(params.to).toISOString() : null;

    return (f) => {
      if (types && !types.has(f.type)) {
        return false;
      }

      if (caseId && !f.caseIds.includes(caseId)) {
        return false;
      }

      if ((from || to) && !f.observedAt) {
        return false;
      }

      if (from && f.observedAt! < from) {
        return false;
      }

      if (to && f.observedAt! > to) {
        return false;
      }

      return true;
    };
  }
}

/**
 * Every word must match (AND). A compound word (IP, email, domain…) is matched as a
 * whole-token prefix; a plain word also matches its English/Estonian synonyms (OR).
 */
function buildQuery(foldedQuery: string): Query | null {
  const groups: Query[] = words(foldedQuery).map((w) =>
    isCompound(w) ? w : { combineWith: 'OR', queries: expandTerm(w) },
  );

  return groups.length ? { combineWith: 'AND', queries: groups } : null;
}
