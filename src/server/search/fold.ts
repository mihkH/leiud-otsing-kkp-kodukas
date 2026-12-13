/**
 * Folds one character for matching: lowercase, without diacritics (ö→o, š→s, õ→o).
 * Always returns exactly one UTF-16 unit for a BMP character, so offsets in folded
 * text map 1:1 to the original text (needed for highlighting).
 */
export function foldChar(ch: string): string {
  const folded = ch.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

  if (folded.length === ch.length) {
    return folded;
  }

  const lower = ch.toLowerCase();

  return lower.length === ch.length ? lower : ch;
}

export function foldText(s: string): string {
  let out = '';

  for (const ch of s) {
    out += foldChar(ch);
  }

  return out;
}
