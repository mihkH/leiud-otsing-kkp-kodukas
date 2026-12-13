import { beforeAll, describe, expect, it } from 'vitest';
import { loadFindings } from '../../../src/server/data/load.js';
import { foldText } from '../../../src/server/search/fold.js';
import { expandTerm } from '../../../src/server/search/synonyms.js';
import { FindingsIndex } from '../../../src/server/search/index.js';

let index: FindingsIndex;

beforeAll(async () => {
  index = new FindingsIndex(await loadFindings('findings.json'));
});

const slice = (text: string, [s, e]: [number, number]) => text.slice(s, e);

describe('foldText', () => {
  it('folds Estonian letters and keeps length', () => {
    const s = 'Öökull Šifreeritud Žurnaal Õunavaras Mürgimadu Jääkaru';

    expect(foldText(s)).toBe('ookull sifreeritud zurnaal ounavaras murgimadu jaakaru');
    expect(foldText(s)).toHaveLength(s.length);
  });
});

describe('expandTerm', () => {
  it('maps between English and Estonian stems', () => {
    expect(expandTerm('phishing')).toContain('ongitsus');
    expect(expandTerm('ongitsuskampaanias')).toContain('phishing');
    expect(expandTerm('xyz')).toEqual(['xyz']);
  });
});

describe('FindingsIndex.search', () => {
  it('finds alias without diacritics', () => {
    const r = index.search({ q: 'ookull', limit: 200 });

    expect(r.total).toBe(17);
    expect(r.items.every((h) => h.finding.entity === 'Öökull')).toBe(true);
  });

  it('finds alias with diacritics', () => {
    expect(index.search({ q: 'Öökull' }).total).toBe(17);
  });

  it('matches Estonian inflection by prefix', () => {
    const r = index.search({ q: 'sisselogimine', limit: 200 });

    expect(r.total).toBeGreaterThan(0);
    expect(r.items.some((h) => h.finding.notes.includes('sisselogimisi'))).toBe(true);
  });

  it('English query finds Estonian notes', () => {
    const r = index.search({ q: 'phishing', limit: 200 });

    expect(r.items.some((h) => h.finding.notes === 'Kasutaja märgiti õngitsuskampaanias.')).toBe(true);
    expect(r.items.some((h) => h.finding.notes.startsWith('Seen in phishing kit config'))).toBe(true);
  });

  it('Estonian query finds English notes', () => {
    const r = index.search({ q: 'õngitsus', limit: 200 });

    expect(r.items.some((h) => h.finding.notes.startsWith('Seen in phishing kit config'))).toBe(true);
  });

  it('finds IP by prefix', () => {
    const r = index.search({ q: '198.51.100', limit: 200 });

    expect(r.total).toBeGreaterThan(0);
    expect(
      r.items.every((h) => h.finding.entity.startsWith('198.51.100.') || h.finding.notes.includes('198.51.100.')),
    ).toBe(true);
  });

  it('finds wallet by infix', () => {
    const r = index.search({ q: '8d20bab4972' });

    expect(r.items.map((h) => h.finding.id)).toContain('F-10255');
    const hit = r.items.find((h) => h.finding.id === 'F-10255')!;

    expect(slice(hit.finding.entity, hit.highlights.entity[0]!)).toBe('8d20bab4972');
  });

  it('combines terms with AND', () => {
    const r = index.search({ q: 'beaconing 300s', limit: 200 });

    expect(r.total).toBeGreaterThan(50);
    expect(r.items.every((h) => h.finding.notes.includes('beaconing'))).toBe(true);
  });

  it('filters by type', () => {
    const r = index.search({ types: ['ip'], limit: 200 });

    expect(r.total).toBeGreaterThan(100);
    expect(r.items.every((h) => h.finding.type === 'ip')).toBe(true);
  });

  it('filters by case, including multi-case findings', () => {
    const r = index.search({ caseId: 'c-104', limit: 200 });

    expect(r.items.map((h) => h.finding.id)).toContain('F-10906');
    expect(r.items.every((h) => h.finding.caseIds.includes('C-104'))).toBe(true);
  });

  it('filters by date range', () => {
    const r = index.search({ from: '2026-10-01T00:00:00Z', to: '2026-10-02T00:00:00Z', limit: 200 });

    expect(r.total).toBeGreaterThan(0);

    for (const h of r.items) {
      expect(h.finding.observedAt! >= '2026-10-01T00:00:00.000Z').toBe(true);
      expect(h.finding.observedAt! <= '2026-10-02T00:00:00.000Z').toBe(true);
    }
  });

  it('pages with limit and offset', () => {
    const all = index.search({ q: 'beaconing', limit: 200 });
    const page = index.search({ q: 'beaconing', limit: 5, offset: 5 });

    expect(page.total).toBe(all.total);
    expect(page.items.map((h) => h.finding.id)).toEqual(all.items.slice(5, 10).map((h) => h.finding.id));
  });

  it('highlight ranges point at original text', () => {
    const r = index.search({ q: 'ookull' });

    expect(r.items[0]!.highlights.entity).toEqual([[0, 6]]);
    const p = index.search({ q: 'phishing', limit: 200 }).items.find((h) => h.finding.id === 'F-10255')!;

    expect(p.highlights.notes.map((rg) => slice(p.finding.notes, rg))).toEqual(['phishing']);
    const et = index
      .search({ q: 'phishing', limit: 200 })
      .items.find((h) => h.finding.notes === 'Kasutaja märgiti õngitsuskampaanias.')!;

    expect(et.highlights.notes.map((rg) => slice(et.finding.notes, rg))).toEqual(['õngitsuskampaanias']);
  });

  it('highlights only the typed part of an entity prefix', () => {
    const r = index.search({ q: '198.51.100' });
    const h = r.items[0]!;

    expect(h.highlights.entity.map((rg) => slice(h.finding.entity, rg))).toEqual(['198.51.100']);
  });

  it('knows Estonian synonyms for encrypted', () => {
    const r = index.search({ q: 'krüpteeritud', limit: 200 });

    expect(r.items.some((h) => h.finding.notes.startsWith('Šifreeritud fail'))).toBe(true);
  });

  describe('finds findings by type name in English and Estonian', () => {
    const count = (type: string) => index.listTypes().find((t) => t.type === type)!.count;
    const cases: [string, string][] = [
      ['wallet', 'wallet'],
      ['rahakott', 'wallet'],
      ['krüptorahakott', 'wallet'],
      ['domeen', 'domain'],
      ['e-post', 'email'],
      ['email', 'email'],
      ['kasutajanimi', 'handle'],
      ['username', 'handle'],
      ['pseudonüüm', 'alias'],
      ['pseudonym', 'alias'],
    ];

    for (const [q, type] of cases) {
      it(`${q} → all ${type} findings`, () => {
        const r = index.search({ q, limit: 200 });

        expect(r.items.filter((h) => h.finding.type === type)).toHaveLength(Math.min(200, count(type)));
      });
    }

    it('wallet finds only wallets', () => {
      const r = index.search({ q: 'wallet', limit: 200 });

      expect(r.total).toBe(count('wallet'));
      expect(r.items.every((h) => h.finding.type === 'wallet')).toBe(true);
    });

    it('combines a type word with other words', () => {
      const r = index.search({ q: 'rahakott phishing', limit: 200 });

      expect(r.total).toBeGreaterThan(0);
      expect(r.items.every((h) => h.finding.type === 'wallet' && /phishing|õngitsus/i.test(h.finding.notes))).toBe(
        true,
      );
    });
  });

  describe('finds findings by case id and finding id', () => {
    const caseCount = (id: string) => index.listCases().find((c) => c.caseId === id)!.count;

    it('C-116 → every finding of that case', () => {
      const r = index.search({ q: 'C-116', limit: 200 });

      expect(r.total).toBe(caseCount('C-116'));
      expect(r.items.every((h) => h.finding.caseIds.includes('C-116'))).toBe(true);
    });

    it('is case-insensitive and finds multi-case findings', () => {
      expect(index.search({ q: 'c-116' }).total).toBe(caseCount('C-116'));
      expect(index.search({ q: 'C-122', limit: 200 }).items.map((h) => h.finding.id)).toContain('F-10906');
    });

    it('combines a case id with other words', () => {
      const r = index.search({ q: 'C-116 phishing', limit: 200 });

      expect(r.total).toBeGreaterThan(0);
      expect(
        r.items.every((h) => h.finding.caseIds.includes('C-116') && /phishing|õngitsus/i.test(h.finding.notes)),
      ).toBe(true);
    });

    it('finds a finding by its id, first', () => {
      expect(index.search({ q: 'F-10048' }).items[0]!.finding.id).toBe('F-10048');
      expect(index.search({ q: 'f-10048' }).items[0]!.finding.id).toBe('F-10048');
    });

    it('a merged duplicate id finds the kept finding', () => {
      expect(index.search({ q: 'F-20005' }).items[0]!.finding.id).toBe('F-10048');
    });

    it('finds both records of a reused id', () => {
      const ids = index.search({ q: 'F-10401' }).items.map((h) => h.finding.id);

      expect(ids).toEqual(expect.arrayContaining(['F-10401', 'F-10401~2']));
    });
  });

  it('empty query returns everything, newest first', () => {
    for (const q of [undefined, '', '   ']) {
      const r = index.search({ q, limit: 3 });

      expect(r.total).toBe(1002);
      expect(r.items[0]!.highlights).toEqual({ entity: [], notes: [] });
      expect(r.items[0]!.finding.observedAt! >= r.items[1]!.finding.observedAt!).toBe(true);
    }
  });

  it('survives odd queries', () => {
    for (const q of ['(*[', 'x'.repeat(600), '̈', '<script>', '"', '\\', '.*', '...']) {
      expect(() => index.search({ q })).not.toThrow();
    }

    expect(index.search({ q: 'zzzzqqqq' }).total).toBe(0);
  });
});

describe('FindingsIndex lookups', () => {
  it('get resolves aliases and is case-insensitive', () => {
    expect(index.get('F-10048')!.id).toBe('F-10048');
    expect(index.get('f-10048')!.id).toBe('F-10048');
    expect(index.get('F-20005')!.id).toBe('F-10048');
    expect(index.get('F-10401~2')!.rawId).toBe('F-10401');
    expect(index.get('nope')).toBeUndefined();
  });

  it('byEntity finds the same entity in other findings', () => {
    const others = index.byEntity('öökull');

    expect(others).toHaveLength(17);
  });

  it('listCases counts multi-case findings in both', () => {
    const cases = index.listCases();

    expect(cases.map((c) => c.caseId)).toEqual(cases.map((c) => c.caseId).sort());
    const c104 = cases.find((c) => c.caseId === 'C-104')!;
    const c122 = cases.find((c) => c.caseId === 'C-122')!;

    expect(index.search({ caseId: 'C-104', limit: 200 }).total).toBe(c104.count);
    expect(index.search({ caseId: 'C-122', limit: 200 }).items.map((h) => h.finding.id)).toContain('F-10906');
    expect(c122.count).toBeGreaterThan(0);
    expect(cases.some((c) => c.caseId === 'C-117')).toBe(true);
    expect(cases.some((c) => c.caseId.startsWith(' '))).toBe(false);
  });

  it('listTypes counts all findings', () => {
    const types = index.listTypes();

    expect(types.reduce((s, t) => s + t.count, 0)).toBe(1002);
    expect(types.map((t) => t.type).sort()).toEqual(['alias', 'domain', 'email', 'handle', 'ip', 'wallet']);
  });
});
