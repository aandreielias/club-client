import { describe, expect, it } from 'vitest';
import { Formatter } from './Formatter';

const format = new Formatter('de-AT', 'Europe/Vienna');
const now = new Date('2026-12-01T10:00:00Z');

describe('Formatter', () => {
  it('writes list dates without the current year and with other years', () => {
    expect(format.dateTime('2026-12-21T16:30:00Z', now)).toBe('Mo., 21.12. · 17:30');
    expect(format.dateTime('2027-01-04T16:30:00Z', now)).toBe('Mo., 04.01.2027 · 17:30');
  });

  it('writes a detail range in full on one day and in list form across days', () => {
    expect(format.detailRange('2026-12-21T16:30:00Z', '2026-12-21T18:00:00Z', true)).toBe('Montag, 21. Dezember 2026, 17:30 – 19:00');
    expect(format.detailRange('2026-12-21T16:30:00Z', '2026-12-22T18:00:00Z', false)).toMatch(
      /^Mo\., 21\.12\.(2026)? · 17:30 – Di\., 22\.12\.(2026)? · 19:00$/,
    );
  });
});
