import { describe, expect, it } from 'vitest';
import { egales } from '../../rythme/duree';
import { decouperEnMesures } from '../../rythme/mesure';
import { dessinDe, ParamsValeurs, rapport, Valeur, valeurs, VALEURS } from './valeurs';

const equivalence: ParamsValeurs = {
  variante: 'equivalence',
  figures: ['ronde', 'blanche', 'noire', 'deux-croches', 'pause', 'soupir'],
  choix: 4,
};
const temps: ParamsValeurs = {
  variante: 'temps',
  figures: ['ronde', 'blanche', 'blanche-pointee', 'noire', 'demi-pause'],
  choix: 3,
};

describe('valeurs', () => {
  it('donne le rapport entier entre deux valeurs', () => {
    expect(rapport('ronde', 'noire')).toBe(4);
    expect(rapport('noire', 'croche')).toBe(2);
    expect(rapport('blanche-pointee', 'noire')).toBe(3);
    expect(rapport('noire', 'blanche')).toBeNull();
  });

  it('équivalence : une seule bonne réponse, juste, sur 1 000 graines', () => {
    for (let graine = 0; graine < 1000; graine++) {
      const q = valeurs.generer(equivalence, graine);
      expect(q.choix).toHaveLength(4);
      expect(new Set(q.choix).size).toBe(4);
      const unite = q.unite;
      expect(unite).not.toBeNull();
      if (!unite) return;
      // On compare des notes à des notes, des silences à des silences.
      expect(VALEURS[q.valeur].silence).toBe(VALEURS[unite].silence);
      expect(q.choix[q.bonne]).toBe(rapport(q.valeur, unite));
      expect(q.choix[q.bonne]).toBeGreaterThanOrEqual(2);
    }
  });

  it('la croche n’est proposée que si les deux croches sont connues', () => {
    for (let graine = 0; graine < 300; graine++) {
      const q = valeurs.generer({ ...equivalence, figures: ['ronde', 'blanche', 'noire'] }, graine);
      expect([q.valeur, q.unite]).not.toContain('croche');
    }
  });

  it('temps : compte les temps d’une figure, entre 1 et 4', () => {
    for (let graine = 0; graine < 1000; graine++) {
      const q = valeurs.generer(temps, graine);
      expect(q.unite).toBeNull();
      expect(q.choix).toHaveLength(3);
      expect(q.choix[q.bonne]).toBe(rapport(q.valeur, 'noire'));
      for (const c of q.choix) expect(c).toBeGreaterThanOrEqual(1);
      for (const c of q.choix) expect(c).toBeLessThanOrEqual(4);
    }
  });

  it('dessine chaque valeur seule, dans une mesure qui la contient tout juste', () => {
    for (const v of Object.keys(VALEURS) as Valeur[]) {
      const { chiffrage, evenements } = dessinDe(v);
      expect(evenements).toHaveLength(1);
      expect(egales(evenements[0]?.duree ?? VALEURS.noire.duree, VALEURS[v].duree)).toBe(true);
      expect(evenements[0]?.type).toBe(VALEURS[v].silence ? 'silence' : 'note');
      const decoupage = decouperEnMesures(evenements, chiffrage);
      expect(decoupage.ok && decoupage.mesures).toHaveLength(1);
    }
  });

  it('se rejoue à l’identique avec la même graine', () => {
    expect(valeurs.generer(equivalence, 42)).toEqual(valeurs.generer(equivalence, 42));
  });

  it('corrige et nomme la compétence de la figure', () => {
    const q = valeurs.generer(temps, 7);
    expect(valeurs.corriger(q, { choix: q.bonne, tempsMs: 1500 })).toEqual({
      score: 1,
      competences: [{ id: `rythme:${VALEURS[q.valeur].figure}`, reussi: true, tempsMs: 1500 }],
    });
    expect(valeurs.corriger(q, { choix: (q.bonne + 1) % 3 }).score).toBe(0);
  });

  it('refuse des figures sans aucune équivalence possible', () => {
    expect(() =>
      valeurs.generer({ ...equivalence, figures: ['noire', 'pause'], choix: 2 }, 1),
    ).toThrow(RangeError);
    expect(() => valeurs.generer({ ...equivalence, choix: 5 }, 1)).toThrow(RangeError);
  });
});
