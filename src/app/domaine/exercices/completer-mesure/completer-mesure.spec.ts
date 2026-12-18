import { describe, expect, it } from 'vitest';
import { egales } from '../../rythme/duree';
import { figureDe, FIGURES } from '../../rythme/figures';
import { chiffrage } from '../../rythme/mesure';
import { completerMesure, ParamsCompleterMesure } from './completer-mesure';

const params: ParamsCompleterMesure = {
  chiffrage: chiffrage(4, 4),
  figures: ['ronde', 'blanche', 'noire', 'soupir', 'demi-pause'],
  choix: 3,
};

describe('completerMesure', () => {
  it('propose une seule figure de la durée du trou, sur 500 graines', () => {
    for (let graine = 0; graine < 500; graine++) {
      const q = completerMesure.generer(params, graine);
      const trou = q.evenements[q.trou];
      expect(trou && q.choix[q.bonne]).toBe(trou && figureDe(trou));
      const memeDuree = q.choix.filter((f) => trou && egales(FIGURES[f].duree, trou.duree));
      expect(memeDuree).toHaveLength(1);
      expect(q.choix).toHaveLength(3);
    }
  });

  it('valide la bonne figure', () => {
    const q = completerMesure.generer(params, 8);
    expect(completerMesure.corriger(q, { choix: q.bonne, tempsMs: 2000 })).toEqual({
      score: 1,
      competences: [{ id: `rythme:${q.choix[q.bonne]}`, reussi: true, tempsMs: 2000 }],
    });
    expect(completerMesure.corriger(q, { choix: (q.bonne + 1) % 3 }).score).toBe(0);
  });

  it('refuse des figures d’une seule durée', () => {
    expect(() =>
      completerMesure.generer({ ...params, figures: ['noire', 'soupir'], choix: 2 }, 1),
    ).toThrow(RangeError);
  });
});
