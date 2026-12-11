import type { Finding } from '../../src/server/data/types';

export function finding(overrides: Partial<Finding> = {}): Finding {
  return {
    id: 'F-10315',
    rawId: 'F-10315',
    caseIds: ['C-137'],
    rawCaseId: 'C-137',
    entity: 'Öökull',
    type: 'alias',
    rawType: 'alias',
    sourceUrl: 'https://paste.example/47626',
    rawSourceUrl: 'https://paste.example/47626',
    observedAt: '2026-09-25T08:41:11.000Z',
    rawObservedAt: '2026-09-25T08:41:11Z',
    notes: 'Mentioned twice in leaked chat export.',
    duplicateIds: [],
    dataIssues: [],
    ...overrides,
  };
}
