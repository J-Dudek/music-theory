import { describe, expect, it } from 'vitest';
import { figureDe } from '../../rythme/figures';
import { chiffrage, decouperEnMesures, sonsTenus } from '../../rythme/mesure';
import { memeRythme } from '../rythmes';
import { choisirRythme, ParamsChoisirRythme } from './choisir-rythme';

const params: ParamsChoisirRythme = {
  chiffrage: chiffrage(4, 4),
  mesures: 1,
  figures: ['blanche', 'noire', 'soupir'],
  tempos: [60],
  choix: 3,
};

describe('choisirRythme.generer', () => {
  it('propose des écritures valides et toutes différentes, sur 1 000 graines', () => {
    const places = new Set<number>();
    for (let graine = 0; graine < 1000; graine++) {
      const q = choisirRythme.generer(params, graine);
      expect(q.choix).toHaveLength(3);
      for (const rythme of q.choix) expect(decouperEnMesures(rythme, q.chiffrage).ok).toBe(true);
      for (let i = 0; i < q.choix.length; i++) {
        for (let j = i + 1; j < q.choix.length; j++) {
          expect(memeRythme(q.choix[i] ?? [], q.choix[j] ?? [])).toBe(false);
        }
      }
      places.add(q.bonne);
    }
    expect([...places].sort()).toEqual([0, 1, 2]);
  });

  it('ne propose jamais deux écritures qui sonnent pareil, sur 1 000 graines', () => {
    // Deux soupirs ou une demi-pause : l'oreille ne peut pas les départager.
    const silences: ParamsChoisirRythme = {
      ...params,
      figures: ['blanche', 'noire', 'soupir', 'demi-pause'],
    };
    for (let graine = 0; graine < 1000; graine++) {
      const q = choisirRythme.generer(silences, graine);
      const sons = q.choix.map((r) => JSON.stringify(sonsTenus(r, q)));
      expect(new Set(sons).size).toBe(q.choix.length);
    }
  });

  it('rejoue la même question pour la même graine', () => {
    expect(choisirRythme.generer(params, 3)).toEqual(choisirRythme.generer(params, 3));
  });

  it('refuse un nombre de choix hors de 2 à 4, ou des figures trop pauvres', () => {
    expect(() => choisirRythme.generer({ ...params, choix: 1 }, 1)).toThrow(RangeError);
    expect(() => choisirRythme.generer({ ...params, choix: 5 }, 1)).toThrow(RangeError);
    expect(() => choisirRythme.generer({ ...params, figures: ['ronde'], choix: 2 }, 1)).toThrow(
      RangeError,
    );
  });
});

describe('choisirRythme.corriger', () => {
  const q = choisirRythme.generer(params, 11);
  const figuresBonnes = [
    ...new Set((q.choix[q.bonne] ?? []).map((e) => `rythme:${figureDe(e) ?? ''}`)),
  ];

  it('réussit les figures de la bonne écriture', () => {
    const resultat = choisirRythme.corriger(q, { choix: q.bonne, tempsMs: 3000 });
    expect(resultat.score).toBe(1);
    expect(resultat.competences).toEqual(
      figuresBonnes.map((id) => ({ id, reussi: true, tempsMs: 3000 })),
    );
  });

  it('refuse une question dont la bonne réponse n’existe pas', () => {
    expect(() => choisirRythme.corriger({ ...q, bonne: 7 }, { choix: 7 })).toThrow(RangeError);
  });

  it('les fait échouer sur une autre écriture', () => {
    const resultat = choisirRythme.corriger(q, { choix: (q.bonne + 1) % 3 });
    expect(resultat.score).toBe(0);
    expect(resultat.competences.every((c) => !c.reussi)).toBe(true);
  });
});
