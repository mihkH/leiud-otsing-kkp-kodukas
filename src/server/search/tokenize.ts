/** Characters that separate sub-tokens: whitespace, punctuation and the separators inside entities. */
export const SEPARATOR = /[\s,;:!?()"'<>[\]{}.@_\-/=&|*+\\#%^~`$]/u;
const SEPARATORS = new RegExp(`${SEPARATOR.source}+`, 'gu');
const EDGE_PUNCTUATION = /^[\s,;:!?()"'<>[\]{}.*\\]+|[\s,;:!?()"'<>[\]{}.*\\]+$/gu;

/** Whitespace-separated words with surrounding punctuation stripped. */
export function words(text: string): string[] {
  return text
    .split(/\s+/u)
    .map((w) => w.replace(EDGE_PUNCTUATION, ''))
    .filter(Boolean);
}

/** True when a word has separators inside it (an IP, email, domain, handle, …). */
export function isCompound(word: string): boolean {
  return SEPARATOR.test(word);
}

/**
 * Index tokens: every sub-token, plus each compound word as a whole, so
 * `198.51.100.237` is findable both as a unit/prefix and by its parts.
 */
export function indexTokens(text: string): string[] {
  const tokens = text.split(SEPARATORS).filter(Boolean);

  for (const w of words(text)) {
    if (isCompound(w)) {
      tokens.push(w);
    }
  }

  return tokens;
}
