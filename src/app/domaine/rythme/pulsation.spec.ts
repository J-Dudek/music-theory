import { describe, expect, it } from 'vitest';
import { instantsReguliers, periodeMs } from './pulsation';

describe('periodeMs', () => {
  it('convertit un tempo en durée d’un temps', () => {
    expect(periodeMs(60)).toBe(1000);
    expect(periodeMs(80)).toBe(750);
  });

  it('refuse un tempo nul ou négatif', () => {
    expect(() => periodeMs(0)).toThrow(RangeError);
    expect(() => periodeMs(-10)).toThrow(RangeError);
  });
});

describe('instantsReguliers', () => {
  it('produit des instants espacés d’une période à partir du début', () => {
    expect(instantsReguliers({ debutMs: 500, bpm: 120, nombre: 4 })).toEqual([
      500, 1000, 1500, 2000,
    ]);
  });

  it('produit une liste vide pour zéro temps', () => {
    expect(instantsReguliers({ debutMs: 0, bpm: 90, nombre: 0 })).toEqual([]);
  });

  it('refuse un nombre de temps négatif ou fractionnaire', () => {
    expect(() => instantsReguliers({ debutMs: 0, bpm: 90, nombre: -1 })).toThrow(RangeError);
    expect(() => instantsReguliers({ debutMs: 0, bpm: 90, nombre: 2.5 })).toThrow(RangeError);
  });
});
