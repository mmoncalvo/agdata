import { describe, expect, it } from 'vitest';
import { compareValues, formatAgo, freshnessOf, matches } from '../src/lib/format';

describe('matches', () => {
  it('ignores case, accents and word order', () => {
    expect(matches('Camino Perimetral, Río Negro', 'negro rio')).toBe(true);
    expect(matches('Judia-Soja', 'avena')).toBe(false);
    expect(matches('Avena', '  ')).toBe(true);
  });
});

describe('compareValues', () => {
  it('orders values by number, not by text', () => {
    expect(['52 %', '9.5 %', '-3 %', '100 %'].sort(compareValues)).toEqual(['-3 %', '9.5 %', '52 %', '100 %']);
  });

  it('orders text alphabetically', () => {
    expect(['Colza', 'Avena'].sort(compareValues)).toEqual(['Avena', 'Colza']);
  });
});

describe('message age', () => {
  const now = Date.parse('2026-12-23T12:00:00Z');
  const ago = (seconds: number) => new Date(now - seconds * 1000).toISOString();

  it('shows the age in the largest unit and never in the future', () => {
    expect([-5, 12, 300, 7200, 6 * 86_400].map((s) => formatAgo(ago(s), now))).toEqual(['hace 0 s', 'hace 12 s', 'hace 5 min', 'hace 2 h', 'hace 6 d']);
  });

  it('classifies by hour and day', () => {
    expect([ago(3600), ago(3601), ago(86_400), ago(86_401), null].map((iso) => freshnessOf(iso, now))).toEqual(['recent', 'today', 'today', 'old', 'old']);
  });
});
