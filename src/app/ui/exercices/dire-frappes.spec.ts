import { describe, expect, it } from 'vitest';
import { jugerFrappes } from '../../domaine/exercices/frappes';
import { direFrappes } from './dire-frappes';

const attendus = Array.from({ length: 16 }, (_, i) => 4000 + i * 1000);
const dire = (frappesMs: number[]) =>
  direFrappes(jugerFrappes(attendus, 4000, { frappesMs, compensationMs: 0, toleranceMs: 150 }));

describe('direFrappes', () => {
  it('reste court quand tout est juste', () => {
    expect(dire(attendus)).toBe('16 frappes justes sur 16.');
  });

  it('distingue ce qui est à côté, oublié et en trop', () => {
    const frappes = attendus.flatMap((t, i) =>
      i === 2 ? [t + 300] : i === 5 || i === 6 ? [] : [t],
    );
    expect(dire([...frappes, 15_500])).toBe(
      '13 frappes justes sur 16. 1 à côté, 2 oubliées, 1 en trop.',
    );
  });

  it('signale une avance ou un retard constant, sans en faire une faute', () => {
    expect(dire(attendus.map((t) => t - 90))).toBe(
      '16 frappes justes sur 16. Tu frappes un peu avant le clic.',
    );
    expect(dire(attendus.map((t) => t + 90))).toContain('un peu après le clic');
  });

  it('se lit aussi sans frappe', () => {
    expect(dire([])).toBe('0 frappe juste sur 16. 16 oubliées.');
  });
});
