import { describe, expect, it } from 'vitest';
import { libelleNote } from '../notes/hauteur';
import { etatAccord, lireFrequence, mediane, midiExact, nomsDuMidi } from './accordage';

describe('accordage', () => {
  it('donne la hauteur exacte, entre deux notes s’il le faut', () => {
    expect(midiExact(440)).toBe(69);
    expect(midiExact(440 * 2 ** (150 / 1200))).toBeCloseTo(70.5);
    expect(midiExact(0)).toBeNull();
  });

  it('le la 440 est un la3 juste', () => {
    expect(lireFrequence(440)).toEqual({ midi: 69, cents: 0 });
  });

  it('mesure l’écart en cents vers la note la plus proche', () => {
    // Un quart de ton au-dessus du la : 440 × 2^(25/1200).
    expect(lireFrequence(440 * 2 ** (25 / 1200))).toEqual({ midi: 69, cents: 25 });
    expect(lireFrequence(440 * 2 ** (-30 / 1200))).toEqual({ midi: 69, cents: -30 });
    // Au-delà d'un demi-quart de ton, c'est la note voisine.
    expect(lireFrequence(440 * 2 ** (70 / 1200))).toEqual({ midi: 70, cents: -30 });
  });

  it('suit le diapason choisi', () => {
    expect(lireFrequence(442, 442)).toEqual({ midi: 69, cents: 0 });
    expect(lireFrequence(440, 442)?.cents).toBe(-8);
  });

  it('do3 = MIDI 60 ≈ 261,63 Hz', () => {
    expect(lireFrequence(261.63)?.midi).toBe(60);
  });

  it('ignore ce qui n’est pas une note jouable', () => {
    expect(lireFrequence(0)).toBeNull();
    expect(lireFrequence(Number.NaN)).toBeNull();
    expect(lireFrequence(20)).toBeNull();
    expect(lireFrequence(5000)).toBeNull();
  });

  it('nomme une touche noire des deux façons', () => {
    expect(nomsDuMidi(60).map(libelleNote)).toEqual(['do3']);
    expect(nomsDuMidi(61).map(libelleNote)).toEqual(['do♯3', 'ré♭3']);
    expect(nomsDuMidi(70).map(libelleNote)).toEqual(['la♯3', 'si♭3']);
    expect(nomsDuMidi(59).map(libelleNote)).toEqual(['si2']);
  });

  it('dit si c’est trop bas, juste ou trop haut', () => {
    expect(etatAccord(-6)).toBe('bas');
    expect(etatAccord(-5)).toBe('juste');
    expect(etatAccord(5)).toBe('juste');
    expect(etatAccord(6)).toBe('haut');
    expect(etatAccord(12, 15)).toBe('juste');
  });

  it('la médiane écarte une mesure aberrante', () => {
    expect(mediane([440, 441, 880, 439, 440])).toBe(440);
    expect(mediane([1, 2, 3, 4])).toBe(2.5);
    expect(mediane([])).toBeNull();
  });
});
