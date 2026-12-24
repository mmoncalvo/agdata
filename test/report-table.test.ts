import { describe, expect, it } from 'vitest';
import { toTable } from '../src/lib/report-table';

describe('toTable', () => {
  it('reads a plain list and flattens nested objects', () => {
    expect(toTable([{ id: 1, position: { lat: -34 } }, { id: 2, speed: 5 }])).toEqual({
      columns: ['id', 'position.lat', 'speed'],
      rows: [{ id: 1, 'position.lat': -34 }, { id: 2, speed: 5 }],
    });
  });

  it('finds the list inside a wrapper', () => {
    expect(toTable({ count: 1, results: [{ id: 1 }] }).rows).toEqual([{ id: 1 }]);
    expect(toTable({ data: { items: [{ id: 1 }] } }).rows).toEqual([{ id: 1 }]);
  });

  it('reads an object keyed by vehicle id', () => {
    expect(toTable({ 1: { speed: 5 } }).rows).toEqual([{ vehicle: '1', speed: 5 }]);
  });

  it('is empty without reports', () => {
    expect(toTable([]).rows).toEqual([]);
    expect(toTable(undefined).rows).toEqual([]);
  });
});
