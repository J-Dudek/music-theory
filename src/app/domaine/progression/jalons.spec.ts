import { describe, expect, it } from 'vitest';
import { jalons } from './jalons';
import { SeanceDatee } from './statistiques';

const seance = (
  type: 'nommer-note' | 'lire-melodie',
  score: number,
  temps: number[] = [],
): SeanceDatee => ({
  jour: 1,
  dureeS: 60,
  resultats: [
    {
      type,
      resultat: {
        score,
        competences: temps.map((tempsMs) => ({ id: 'note:do:60', reussi: true, tempsMs })),
      },
    },
  ],
});

const maitrisees = (n: number) =>
  new Map([
    ...Array.from({ length: n }, (_, i): [string, number] => [`note:x:${60 + i}`, 0.9]),
    ['note:y:50', 0.2],
    ['rythme:noire', 1],
  ]);

describe('jalons', () => {
  it('rien n’est atteint au départ', () => {
    expect(jalons([], new Map())).toEqual([
      { id: 'huit-notes', atteint: false, valeur: 0, cible: 8 },
      { id: 'premiere-melodie', atteint: false, valeur: 0, cible: 1 },
      { id: 'deux-secondes', atteint: false, valeur: null, cible: 2000 },
    ]);
  });

  it('compte les notes maîtrisées, pas les autres compétences', () => {
    expect(jalons([], maitrisees(8))[0]).toEqual({
      id: 'huit-notes',
      atteint: true,
      valeur: 8,
      cible: 8,
    });
  });

  it('une mélodie compte quand elle est jouée à 80 % au moins', () => {
    expect(jalons([seance('lire-melodie', 0.7)], new Map())[1]?.atteint).toBe(false);
    expect(jalons([seance('lire-melodie', 0.8)], new Map())[1]?.atteint).toBe(true);
  });

  it('retient le meilleur temps médian d’une séance d’au moins dix notes', () => {
    const lente = seance('nommer-note', 1, Array(10).fill(2500));
    const rapide = seance('nommer-note', 1, Array(10).fill(1800));
    const courte = seance('nommer-note', 1, Array(9).fill(500));
    expect(jalons([lente], new Map())[2]).toMatchObject({ atteint: false, valeur: 2500 });
    expect(jalons([lente, rapide, courte], new Map())[2]).toMatchObject({
      atteint: true,
      valeur: 1800,
    });
  });
});
