import { describe, expect, it } from 'vitest';
import { toleranceNiveau } from './tolerance';

describe('toleranceNiveau', () => {
  it('laisse 150 ms aux niveaux 0 et 1', () => {
    expect(toleranceNiveau(0)).toBe(150);
    expect(toleranceNiveau(1)).toBe(150);
  });

  it('resserre à 120 ms des niveaux 2 à 4', () => {
    expect(toleranceNiveau(2)).toBe(120);
    expect(toleranceNiveau(4)).toBe(120);
  });

  it('resserre à 90 ms à partir du niveau 5', () => {
    expect(toleranceNiveau(5)).toBe(90);
    expect(toleranceNiveau(8)).toBe(90);
  });

  it('refuse un niveau négatif ou fractionnaire', () => {
    expect(() => toleranceNiveau(-1)).toThrow(RangeError);
    expect(() => toleranceNiveau(1.5)).toThrow(RangeError);
  });
});
