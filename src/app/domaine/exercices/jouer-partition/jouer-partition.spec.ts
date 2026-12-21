import { describe, expect, it } from 'vitest';
import { lireNote } from '../../notes/hauteur';
import { lireMelodie } from '../../rythme/melodie';
import {
  corrigerPartition,
  DEPART,
  EtatSuivi,
  passer,
  questionsDe,
  suivre,
} from './jouer-partition';

const PARAMS = { transposition: -2, toleranceCents: 50, octaveLibre: false };
const questions = questionsDe(
  lireMelodie('sol3:1/4 sol3:1/4 -:1/4 la3:1/4~ la3:1/2 si3:1/2'),
  PARAMS,
);

/** Joue des sons réels, lus toutes les 40 ms ; « ! » : une attaque s'entend au début. */
function jouer(etat: EtatSuivi, ...sons: [midi: number | null, ms: number, attaque?: '!'][]) {
  let instant = 0;
  for (const [midiExact, ms, attaque] of sons) {
    for (let t = 0; t < ms; t += 40, instant += 40) {
      const entendu = { midiExact, attaque: attaque === '!' && t === 0, maintenantMs: instant };
      etat = suivre(etat, entendu, questions[etat.rang] ?? null);
    }
  }
  return etat;
}
const SOL = 65;
const LA = 67;
const SI = 69;

describe('questionsDe', () => {
  it('une question par note attaquée, au son réel, avec sa place dans la partition', () => {
    expect(questions.map((q) => [q.place, q.midiReel])).toEqual([
      [0, SOL],
      [1, SOL],
      [3, LA],
      [5, SI],
    ]);
    expect(questions[0]?.note).toEqual(lireNote('sol3'));
  });
});

describe('suivre', () => {
  it('avance quand la note est juste, sans exiger de silence entre deux notes différentes', () => {
    const etat = jouer(DEPART, [SOL, 200, '!'], [SOL, 200, '!'], [LA, 200], [SI, 200]);
    expect(etat.rang).toBe(4);
    expect(etat.ratees).toEqual([]);
  });

  it('un son trop bref ne compte pas', () => {
    expect(jouer(DEPART, [SOL, 80], [null, 80], [SOL, 80]).rang).toBe(0);
  });

  it('une note tenue ne vaut pas deux fois : il faut la rejouer', () => {
    const tenue = jouer(DEPART, [SOL, 3_000]);
    expect(tenue.rang).toBe(1);
    expect(tenue.ratees).toEqual([]);
    expect(jouer(tenue, [null, 80], [SOL, 200]).rang).toBe(2);
    expect(jouer(tenue, [SOL, 200, '!']).rang).toBe(2);
  });

  it('la note précédente qui dure n’est pas une faute', () => {
    const etat = jouer(DEPART, [SOL, 200], [SOL, 2_000, '!'], [LA, 200]);
    expect(etat.rang).toBe(3);
    expect(etat.ratees).toEqual([]);
  });

  it('une autre note tenue marque la note, qu’on peut encore réussir', () => {
    const fausse = jouer(DEPART, [LA, 600]);
    expect(fausse).toMatchObject({ rang: 0, ratees: [0] });
    expect(jouer(fausse, [SI, 600], [SOL, 200])).toMatchObject({ rang: 1, ratees: [0] });
  });

  it('un passage rapide par une autre note, ou une note un peu basse, ne coûte rien', () => {
    expect(jouer(DEPART, [LA, 200], [SOL - 0.6, 900], [SOL, 200])).toMatchObject({
      rang: 1,
      ratees: [],
    });
  });

  it('s’arrête à la fin', () => {
    const fin = { ...DEPART, rang: 4 };
    expect(suivre(fin, { midiExact: SOL, attaque: true, maintenantMs: 0 }, null)).toBe(fin);
  });
});

describe('passer', () => {
  it('avance en comptant la note comme manquée, une seule fois', () => {
    expect(passer(DEPART)).toMatchObject({ rang: 1, ratees: [0] });
    expect(passer({ ...DEPART, ratees: [0] })).toMatchObject({ rang: 1, ratees: [0] });
  });
});

describe('corrigerPartition', () => {
  it('compte les notes réussies du premier coup', () => {
    expect(corrigerPartition(questions, [1])).toEqual({
      score: 0.75,
      competences: [
        { id: 'jouer:sol:67', reussi: true },
        { id: 'jouer:sol:67', reussi: false },
        { id: 'jouer:la:69', reussi: true },
        { id: 'jouer:si:71', reussi: true },
      ],
    });
  });
});
