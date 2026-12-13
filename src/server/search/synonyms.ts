/**
 * A small, deliberate English ↔ Estonian vocabulary for terms that occur in the
 * analysts' notes. Entries are folded stems (no diacritics); a query term matches
 * a group when it starts with a member, or a member starts with it (≥4 chars).
 * This is a stand-in for real stemming/translation, not a replacement.
 */
export const SYNONYM_GROUPS: string[][] = [
  ['phishing', 'ongitsus'],
  ['domain', 'domeen'],
  ['encrypt', 'sifreeri', 'krupteeri'],
  ['file', 'fail'],
  ['login', 'logged', 'sisselogimi'],
  ['user', 'kasutaja'],
  ['message', 'sonum'],
  ['source', 'allikas'],
  ['registered', 'registreeri'],
  ['incident', 'attack', 'runnak', 'intsident'],
  ['night', 'oosel', 'ooti'],
  ['journal', 'zurnaal'],
  ['uncertain', 'unverified', 'confidence', 'ebakindel'],
  ['verify', 'verification', 'kontroll'],
  ['address', 'aadress'],
  ['wallet', 'rahakott'],
  ['alias', 'pseudonuum'],
  ['handle', 'kasutajanimi'],
  ['server', 'serveri'],
  ['same', 'sama'],
  ['three', 'kolm'],
  ['days', 'paev'],
  ['repeated', 'korduv'],
];

export function expandTerm(foldedTerm: string): string[] {
  const out = new Set([foldedTerm]);

  for (const group of SYNONYM_GROUPS) {
    const hit = group.some((m) => foldedTerm.startsWith(m) || (foldedTerm.length >= 4 && m.startsWith(foldedTerm)));

    if (hit) {
      for (const m of group) {
        out.add(m);
      }
    }
  }

  return [...out];
}
