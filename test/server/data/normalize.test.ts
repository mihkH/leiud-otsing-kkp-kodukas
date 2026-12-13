import { beforeAll, describe, expect, it } from 'vitest';
import { inferType, normalizeFindings } from '../../../src/server/data/normalize.js';
import { loadFindings } from '../../../src/server/data/load.js';
import type { NormalizeResult } from '../../../src/server/data/types.js';

const base = {
  id: 'F-1',
  caseId: 'C-101',
  entity: 'flat-pixel.test',
  type: 'domain',
  sourceUrl: 'https://archive.example/1',
  observedAt: '2026-10-04T16:46:12Z',
  notes: 'Domeen registreeriti kolm päeva enne rünnakut.',
};

function one(overrides: Record<string, unknown>) {
  const { findings } = normalizeFindings([{ ...base, ...overrides }]);

  expect(findings).toHaveLength(1);

  return findings[0]!;
}

describe('normalizeFindings', () => {
  it('keeps a clean record as is', () => {
    const f = one({});

    expect(f).toMatchObject({
      id: 'F-1',
      caseIds: ['C-101'],
      entity: 'flat-pixel.test',
      type: 'domain',
      sourceUrl: 'https://archive.example/1',
      observedAt: '2026-10-04T16:46:12.000Z',
      dataIssues: [],
      duplicateIds: [],
    });
  });

  it('normalizes type case/whitespace and ipv4', () => {
    const f = one({ entity: 'tundra.pixel@harbor-drift.test', type: ' email ' });

    expect(f.type).toBe('email');
    expect(f.rawType).toBe(' email ');
    expect(f.dataIssues).toContain('type_normalized');
    expect(one({ entity: '192.0.2.1', type: 'ipv4' }).type).toBe('ip');
  });

  it('corrects contradicted type from entity shape', () => {
    const f = one({ entity: '192.0.2.14', type: 'Domain' });

    expect(f.type).toBe('ip');
    expect(f.dataIssues).toContain('type_corrected');
    expect(one({ entity: 'tundra-ember.test', type: 'ipv4' }).type).toBe('domain');
    expect(one({ entity: 'zephyr.nimbus@salt-flat.test', type: 'url' }).type).toBe('email');
    expect(one({ entity: 'vortex.raven@nimbus-salt.test', type: 'Handle' }).type).toBe('email');
  });

  it('corrects handle-shaped entity labelled IP', () => {
    expect(one({ entity: 'zephyr_raven92', type: 'IP' }).type).toBe('handle');
  });

  it('keeps alias label for handle-shaped entity (alias can be anything)', () => {
    const f = one({ entity: 'cobalt_harbor31', type: 'ALIAS' });

    expect(f.type).toBe('alias');
    expect(f.dataIssues).not.toContain('type_corrected');
  });

  it('inferType recognises shapes', () => {
    expect(inferType('198.51.100.237')).toBe('ip');
    expect(inferType('999.1.1.1')).not.toBe('ip');
    expect(inferType('a.b@c-d.test')).toBe('email');
    expect(inferType('0xc00857d691ff08d20bab4972bb12f9c32a46a6e6')).toBe('wallet');
    expect(inferType('flat-pixel.test')).toBe('domain');
    expect(inferType('salt_drift73')).toBe('handle');
    expect(inferType('Öökull')).toBe('alias');
  });

  it('trims entity whitespace', () => {
    const f = one({ entity: '  onyx-quill.test ' });

    expect(f.entity).toBe('onyx-quill.test');
    expect(f.dataIssues).toContain('entity_trimmed');
  });

  it('converts epoch ms to ISO UTC', () => {
    const f = one({ observedAt: 1789624672000 });

    expect(f.observedAt).toBe(new Date(1789624672000).toISOString());
    expect(f.rawObservedAt).toBe(1789624672000);
    expect(f.dataIssues).toContain('timestamp_epoch');
  });

  it('converts offset timestamps to UTC', () => {
    expect(one({ observedAt: '2026-09-10T14:11:30+03:00' }).observedAt).toBe('2026-09-10T11:11:30.000Z');
  });

  it('handles malformed caseIds', () => {
    const a = one({ caseId: ' c-117' });

    expect(a.caseIds).toEqual(['C-117']);
    expect(a.dataIssues).toContain('case_id_normalized');
    const b = one({ caseId: ['C-104', 'C-122'] });

    expect(b.caseIds).toEqual(['C-104', 'C-122']);
    expect(b.dataIssues).toContain('multiple_cases');
    const c = one({ caseId: null });

    expect(c.caseIds).toEqual([]);
    expect(c.dataIssues).toContain('missing_case');
  });

  it('handles missing notes', () => {
    const f = one({ notes: null });

    expect(f.notes).toBe('');
    expect(f.dataIssues).toContain('missing_notes');
    const { notes: _omit, ...withoutNotes } = base;

    expect(normalizeFindings([withoutNotes]).findings[0]!.dataIssues).toContain('missing_notes');
  });

  it('never links unsafe URLs', () => {
    for (const url of ['javascript://comment%0Aalert(1)', 'data:text/html,<h1>hi</h1>']) {
      const f = one({ sourceUrl: url });

      expect(f.sourceUrl).toBeNull();
      expect(f.rawSourceUrl).toBe(url);
      expect(f.dataIssues).toContain('url_unsafe');
    }

    const empty = one({ sourceUrl: '' });

    expect(empty.sourceUrl).toBeNull();
    expect(empty.dataIssues).toContain('url_missing');
  });

  it('assumes https for scheme-less URL', () => {
    const f = one({ sourceUrl: 'forum.example/thread/88' });

    expect(f.sourceUrl).toBe('https://forum.example/thread/88');
    expect(f.dataIssues).toContain('url_scheme_assumed');
  });

  it('merges near-duplicates into lowest id', () => {
    const orig = { ...base, id: 'F-10048', sourceUrl: 'https://chat.example/34625', observedAt: 1791061263000 };
    const variants = [
      { ...orig, id: 'F-20005', entity: '  FLAT-PIXEL.TEST ' },
      { ...orig, id: 'F-20006', sourceUrl: 'https://chat.example/34625?utm_source=telegram&utm_medium=share' },
      { ...orig, id: 'F-20007', sourceUrl: 'https://chat.example/34625/' },
      { ...orig, id: 'F-20008', observedAt: new Date(1791061263000).toISOString() },
    ];
    const { findings, aliases, stats } = normalizeFindings([...variants, orig]);

    expect(findings).toHaveLength(1);
    const f = findings[0]!;

    expect(f.id).toBe('F-10048');
    expect(f.entity).toBe('flat-pixel.test');
    expect(f.duplicateIds).toEqual(['F-20005', 'F-20006', 'F-20007', 'F-20008']);
    expect(f.dataIssues).toContain('merged_duplicates');
    expect(aliases.get('F-20007')).toBe('F-10048');
    expect(stats.mergedCount).toBe(4);
  });

  it('does not merge same entity from a different case or time', () => {
    const { findings } = normalizeFindings([
      base,
      { ...base, id: 'F-2', caseId: 'C-102' },
      { ...base, id: 'F-3', observedAt: '2026-10-05T16:46:12Z' },
    ]);

    expect(findings).toHaveLength(3);
  });

  it('renames reused ids', () => {
    const { findings } = normalizeFindings([base, { ...base, entity: '192.0.2.1', type: 'ip' }]);

    expect(findings.map((f) => f.id)).toEqual(['F-1', 'F-1~2']);
    expect(findings[1]!.rawId).toBe('F-1');
    expect(findings[1]!.dataIssues).toContain('duplicate_id');
    expect(findings[0]!.dataIssues).not.toContain('duplicate_id');
  });

  it('skips records that are not objects', () => {
    const { findings, stats } = normalizeFindings([null, 'x', base]);

    expect(findings).toHaveLength(1);
    expect(stats.skippedCount).toBe(2);
  });
});

describe('real dataset', () => {
  let r: NormalizeResult;

  beforeAll(async () => {
    r = await loadFindings('findings.json');
  });

  it('has expected counts', () => {
    expect(r.stats.rawCount).toBe(1032);
    expect(r.stats.mergedCount).toBe(30);
    expect(r.stats.findingCount).toBe(1002);
    expect(r.findings).toHaveLength(1002);
  });

  it('maps merged ids to originals', () => {
    expect(r.aliases.get('F-20005')).toBe('F-10048');
    expect(r.aliases.get('F-20026')).toBe('F-10009');
    expect(r.aliases.size).toBe(30);
  });

  it('has unique ids, including renamed reused ones', () => {
    const ids = r.findings.map((f) => f.id);

    expect(new Set(ids).size).toBe(ids.length);
    expect(ids).toContain('F-10401~2');
    expect(ids).toContain('F-10578~2');
  });

  it('has only canonical types and UTC timestamps', () => {
    const types = new Set(['ip', 'domain', 'email', 'wallet', 'handle', 'alias']);

    for (const f of r.findings) {
      expect(types.has(f.type)).toBe(true);
      expect(f.observedAt).toMatch(/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.000Z$/);
    }
  });

  it('keeps hostile data verbatim but unlinked', () => {
    const byId = new Map(r.findings.map((f) => [f.id, f]));

    expect(byId.get('F-10748')!.sourceUrl).toBeNull();
    expect(byId.get('F-10062')!.notes).toContain('<script>');
  });
});
