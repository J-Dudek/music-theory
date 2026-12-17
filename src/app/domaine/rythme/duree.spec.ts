import { describe, expect, it } from 'vitest';
import {
  additionner,
  BLANCHE,
  comparer,
  CROCHE,
  duree,
  dureeEnMs,
  egales,
  NOIRE,
  pointee,
  RONDE,
  somme,
} from './duree';

describe('duree', () => {
  it('réduit la fraction', () => {
    expect(duree(2, 8)).toEqual({ num: 1, den: 4 });
    expect(duree(0, 4)).toEqual({ num: 0, den: 1 });
  });

  it('refuse les valeurs invalides', () => {
    expect(() => duree(1, 0)).toThrow(RangeError);
    expect(() => duree(-1, 4)).toThrow(RangeError);
    expect(() => duree(0.5, 4)).toThrow(RangeError);
    expect(() => duree(1, 2.5)).toThrow(RangeError);
  });

  it('nomme les figures usuelles', () => {
    expect(RONDE).toEqual({ num: 1, den: 1 });
    expect(BLANCHE).toEqual({ num: 1, den: 2 });
    expect(NOIRE).toEqual({ num: 1, den: 4 });
    expect(CROCHE).toEqual({ num: 1, den: 8 });
  });
});

describe('opérations', () => {
  it('additionne sans perte', () => {
    expect(additionner(NOIRE, CROCHE)).toEqual({ num: 3, den: 8 });
    expect(somme([CROCHE, CROCHE, NOIRE, BLANCHE])).toEqual(RONDE);
    expect(somme([])).toEqual({ num: 0, den: 1 });
  });

  it('allonge de moitié une figure pointée', () => {
    expect(pointee(BLANCHE)).toEqual({ num: 3, den: 4 });
    expect(pointee(NOIRE)).toEqual({ num: 3, den: 8 });
  });

  it('compare deux durées', () => {
    expect(comparer(NOIRE, BLANCHE)).toBe(-1);
    expect(comparer(BLANCHE, NOIRE)).toBe(1);
    expect(comparer(duree(2, 4), BLANCHE)).toBe(0);
    expect(egales(duree(3, 6), BLANCHE)).toBe(true);
    expect(egales(NOIRE, CROCHE)).toBe(false);
  });

  it('reste exacte là où les flottants dérivent', () => {
    const dixFois = somme(Array.from({ length: 10 }, () => duree(1, 10)));
    expect(egales(dixFois, RONDE)).toBe(true);
  });
});

describe('dureeEnMs', () => {
  it('convertit selon le tempo et l’unité de temps', () => {
    expect(dureeEnMs(NOIRE, { bpm: 60, unite: NOIRE })).toBe(1000);
    expect(dureeEnMs(BLANCHE, { bpm: 120, unite: NOIRE })).toBe(1000);
    expect(dureeEnMs(pointee(NOIRE), { bpm: 120, unite: pointee(NOIRE) })).toBe(500);
  });

  it('refuse un tempo ou une unité nuls', () => {
    expect(() => dureeEnMs(NOIRE, { bpm: 0, unite: NOIRE })).toThrow(RangeError);
    expect(() => dureeEnMs(NOIRE, { bpm: 60, unite: duree(0, 1) })).toThrow(RangeError);
  });
});
