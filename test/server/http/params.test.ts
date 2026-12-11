import { describe, expect, it } from 'vitest';
import { BadRequestError, parseDate } from '../../../src/server/http/params.js';

describe('parseDate (bare dates are Europe/Tallinn calendar days)', () => {
  it('lower bound is Tallinn midnight in summer time (UTC+3)', () => {
    expect(parseDate('2026-10-01', 'from')).toBe('2026-09-30T21:00:00.000Z');
  });

  it('upper bound is the end of the Tallinn day', () => {
    expect(parseDate('2026-10-01', 'to', true)).toBe('2026-10-01T20:59:59.999Z');
  });

  it('follows the switch to winter time (UTC+2)', () => {
    expect(parseDate('2026-11-01', 'from')).toBe('2026-10-31T22:00:00.000Z');
  });

  it('keeps explicit date-times as given', () => {
    expect(parseDate('2026-10-01T00:00:00Z', 'from')).toBe('2026-10-01T00:00:00.000Z');
  });

  it('rejects impossible and malformed dates', () => {
    expect(() => parseDate('garbage', 'from')).toThrow(BadRequestError);
    expect(() => parseDate('2026-02-30', 'from')).toThrow(BadRequestError);
  });
});
