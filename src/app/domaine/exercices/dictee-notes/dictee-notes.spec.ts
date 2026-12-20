import { describe, expect, it } from 'vitest';
import { positionSurPortee } from '../../notes/cle';
import { hauteur, lireNote } from '../../notes/hauteur';
import { dicteeNotes, ParamsDicteeNotes } from './dictee-notes';

const params: ParamsDicteeNotes = {
  cle: 'sol',
  notes: ['do3', 're3', 'mi3', 'fa3', 'sol3'].map(lireNote),
  longueur: 3,
  sautMax: 2,
  positions: { min: -2, max: 4 },
};

describe('dicteeNotes', () => {
  it('une suite de notes apprises, par petits pas, jamais deux fois la même de suite', () => {
    for (let graine = 0; graine < 1000; graine++) {
      const q = dicteeNotes.generer(params, graine);
      expect(q.notes).toHaveLength(3);
      for (const n of q.notes) expect(params.notes).toContainEqual(n);
      const places = q.notes.map((n) => positionSurPortee(n, 'sol'));
      for (let i = 1; i < places.length; i++) {
        const ecart = Math.abs((places[i] ?? 0) - (places[i - 1] ?? 0));
        expect(ecart).toBeGreaterThanOrEqual(1);
        expect(ecart).toBeLessThanOrEqual(2);
      }
    }
  });

  it('se rejoue à l’identique avec la même graine', () => {
    expect(dicteeNotes.generer(params, 5)).toEqual(dicteeNotes.generer(params, 5));
  });

  it('la première note est donnée : on juge les suivantes, une à une', () => {
    const q = dicteeNotes.generer(params, 12);
    const justes = q.notes.slice(1).map((n) => positionSurPortee(n, 'sol'));
    const tout = dicteeNotes.corriger(q, { positions: justes, tempsMs: 4000 });
    expect(tout.score).toBe(1);
    expect(tout.competences).toHaveLength(2);
    expect(tout.competences.every((c) => c.reussi && c.tempsMs === 4000)).toBe(true);
    const moitie = dicteeNotes.corriger(q, { positions: [justes[0] ?? 0, 99] });
    expect(moitie.score).toBe(0.5);
    expect(moitie.competences.map((c) => c.reussi)).toEqual([true, false]);
  });

  it('refuse des notes altérées, hors plage ou trop écartées pour s’enchaîner', () => {
    expect(() => dicteeNotes.generer({ ...params, notes: [hauteur('fa', 3, 1)] }, 1)).toThrow(
      RangeError,
    );
    expect(() => dicteeNotes.generer({ ...params, positions: { min: 0, max: 4 } }, 1)).toThrow(
      RangeError,
    );
    expect(() =>
      dicteeNotes.generer({ ...params, notes: ['do3', 'sol3'].map(lireNote) }, 1),
    ).toThrow(RangeError);
  });
});
