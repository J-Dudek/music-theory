import { describe, expect, it } from 'vitest';
import { lireNote } from '../notes/hauteur';
import { NOIRE } from '../rythme/duree';
import { evenementDe } from '../rythme/figures';
import { chiffrage } from '../rythme/mesure';
import { exerciceDe, illustrationDe, lireChiffrage } from './convertir';

describe('lireChiffrage', () => {
  it('lit « 3/4 »', () => {
    expect(lireChiffrage('3/4')).toEqual(chiffrage(3, 4));
  });

  it('refuse un texte qui n’est pas un chiffrage', () => {
    expect(() => lireChiffrage('quatre')).toThrow('Chiffrage illisible : « quatre ».');
  });
});

describe('exerciceDe', () => {
  it('lit les notes des exercices de lecture', () => {
    expect(
      exerciceDe({
        type: 'placer-note',
        nombre: 1,
        params: { cle: 'sol', notes: ['sol3'], positions: { min: 0, max: 4 } },
      }),
    ).toEqual({
      type: 'placer-note',
      params: { cle: 'sol', notes: [lireNote('sol3')], positions: { min: 0, max: 4 } },
    });
  });

  it('reprend tels quels les paramètres sans note ni chiffrage', () => {
    expect(
      exerciceDe({ type: 'toucher-ligne', nombre: 2, params: { genres: ['ligne'] } }),
    ).toMatchObject({ type: 'toucher-ligne', params: { genres: ['ligne'] } });
    expect(
      exerciceDe({ type: 'pulsation', nombre: 2, params: { tempos: [60], temps: 8 } }),
    ).toMatchObject({ type: 'pulsation', params: { tempos: [60], temps: 8 } });
  });

  it('lit le chiffrage des exercices de rythme', () => {
    const rythme = { chiffrage: '4/4', mesures: 1, figures: ['noire' as const], tempos: [60] };
    expect(exerciceDe({ type: 'frapper-rythme', nombre: 1, params: rythme })).toEqual({
      type: 'frapper-rythme',
      params: { ...rythme, chiffrage: chiffrage(4, 4) },
    });
    expect(
      exerciceDe({ type: 'choisir-rythme', nombre: 1, params: { ...rythme, choix: 2 } }),
    ).toEqual({
      type: 'choisir-rythme',
      params: { ...rythme, chiffrage: chiffrage(4, 4), choix: 2 },
    });
  });
});

describe('illustrationDe', () => {
  it('lit des notes ou un rythme', () => {
    expect(illustrationDe({ type: 'notes', cle: 'sol', notes: ['mi3'] })).toEqual({
      type: 'notes',
      cle: 'sol',
      notes: [lireNote('mi3')],
    });
    expect(
      illustrationDe({ type: 'rythme', chiffrage: '2/4', figures: ['noire', 'soupir'] }),
    ).toEqual({
      type: 'rythme',
      chiffrage: chiffrage(2, 4),
      evenements: [evenementDe('noire'), { type: 'silence', duree: NOIRE }],
    });
  });
});
