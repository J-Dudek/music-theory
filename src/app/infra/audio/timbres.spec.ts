import { describe, expect, it } from 'vitest';
import { INSTRUMENTS } from '../../domaine/instruments/instruments';
import { ecouteDe, timbreTenu } from './timbres';

describe('ecouteDe', () => {
  it('fait entendre le timbre choisi, à la hauteur écrite, même avec un instrument', () => {
    expect(ecouteDe('flute', 'aucun')).toEqual({ timbre: 'flute', transposition: 0 });
    expect(ecouteDe('clarinette', 'trompette-sib')).toEqual({
      timbre: 'clarinette',
      transposition: 0,
    });
  });

  it('« mon instrument » donne son timbre et sa hauteur réelle', () => {
    expect(ecouteDe('instrument', 'trompette-sib')).toEqual({
      timbre: 'trompette',
      transposition: -2,
    });
    expect(ecouteDe('instrument', 'trombone')).toEqual({ timbre: 'trombone', transposition: 0 });
  });

  it('revient au piano sans instrument, ou pour un timbre inconnu de cette version', () => {
    const piano = { timbre: 'piano', transposition: 0 };
    expect(ecouteDe('instrument', 'aucun')).toEqual(piano);
    expect(ecouteDe('ocarina', 'aucun')).toEqual(piano);
    expect(ecouteDe('toString', 'aucun')).toEqual(piano);
  });

  it('chaque instrument proposé a un timbre qui tient ses notes', () => {
    for (const id of Object.keys(INSTRUMENTS)) {
      const { timbre } = ecouteDe('instrument', id);
      expect(timbreTenu(timbre)).toBe(timbre);
    }
  });
});

describe('timbreTenu', () => {
  it('remplace le piano, qui s’éteint, et garde les autres', () => {
    expect(timbreTenu('piano')).toBe('trompette');
    expect(timbreTenu('violon')).toBe('violon');
  });
});
