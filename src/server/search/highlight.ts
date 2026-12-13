import { foldText } from './fold.js';
import { SEPARATOR } from './tokenize.js';

/** [start, end) UTF-16 offsets into the original text. */
export type Range = [start: number, end: number];

export interface Highlights {
  entity: Range[];
  notes: Range[];
}

const isBoundary = (ch: string | undefined) => ch === undefined || SEPARATOR.test(ch);

/** Ranges where a whole token equal to one of `terms` (already folded) occurs. */
export function tokenRanges(text: string, terms: Iterable<string>): Range[] {
  const folded = foldText(text);
  const ranges: Range[] = [];

  for (const term of terms) {
    if (!term) {
      continue;
    }

    let from = 0;

    for (;;) {
      const i = folded.indexOf(term, from);

      if (i < 0) {
        break;
      }

      const end = i + term.length;

      if (isBoundary(folded[i - 1]) && isBoundary(folded[end])) {
        ranges.push([i, end]);
      }

      from = i + 1;
    }
  }

  return mergeRanges(ranges);
}

/** Every occurrence of `needle` (already folded) anywhere in the text. */
export function substringRanges(text: string, needle: string): Range[] {
  if (!needle) {
    return [];
  }

  const folded = foldText(text);
  const ranges: Range[] = [];

  for (let i = folded.indexOf(needle); i >= 0; i = folded.indexOf(needle, i + 1)) {
    ranges.push([i, i + needle.length]);
  }

  return mergeRanges(ranges);
}

export function mergeRanges(ranges: Range[]): Range[] {
  const sorted = [...ranges].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const out: Range[] = [];

  for (const r of sorted) {
    const last = out.at(-1);

    if (last && r[0] <= last[1]) {
      last[1] = Math.max(last[1], r[1]);
    } else {
      out.push([r[0], r[1]]);
    }
  }

  return out;
}

/** Occurrences of `prefix` (already folded) that start at a token boundary. */
export function prefixRanges(text: string, prefix: string): Range[] {
  const folded = foldText(text);

  return substringRanges(text, prefix).filter(([s]) => isBoundary(folded[s - 1]));
}

export interface HighlightQuery {
  /** Index terms the search engine matched (whole tokens, folded). */
  terms: string[];
  /** Compound query words (IP/email fragments…): highlight just the typed prefix. */
  prefixes: string[];
  /** Entity substring that matched anywhere inside the entity. */
  substring: string | null;
}

export function computeHighlights(fields: { entity: string; notes: string }, q: HighlightQuery): Highlights {
  const terms = q.terms.filter((t) => !q.prefixes.some((p) => t.startsWith(p)));
  const rangesFor = (text: string) => [
    ...tokenRanges(text, terms),
    ...q.prefixes.flatMap((p) => prefixRanges(text, p)),
  ];
  const entity = rangesFor(fields.entity);

  if (q.substring) {
    entity.push(...substringRanges(fields.entity, q.substring));
  }

  return { entity: mergeRanges(entity), notes: mergeRanges(rangesFor(fields.notes)) };
}
