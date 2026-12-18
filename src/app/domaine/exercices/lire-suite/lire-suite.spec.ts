import { describe, expect, it } from 'vitest';
import { lireNote } from '../../notes/hauteur';
import { lireSuite, ParamsLireSuite } from './lire-suite';

const params: ParamsLireSuite = {
  cle: 'sol',
  notes: ['mi3', 'sol3', 'si3'].map(lireNote),
  longueur: 6,
  limiteMs: 12000,
};

describe('lireSuite', () => {
  it('ne répète jamais une note de suite, sur 500 graines', () => {
    for (let graine = 0; graine < 500; graine++) {
      const { notes } = lireSuite.generer(params, graine);
      expect(notes).toHaveLength(6);
      notes.slice(1).forEach((n, i) => expect(n.midi).not.toBe(notes[i]?.midi));
    }
  });

  it('compte chaque note, et les notes non atteintes sont manquées', () => {
    const q = lireSuite.generer(params, 3);
    const noms = q.notes.slice(0, 3).map((n) => n.nom);
    const resultat = lireSuite.corriger(q, { noms, tempsMs: [900, 1100, 700] });
    expect(resultat.score).toBe(0.5);
    expect(resultat.competences[0]).toEqual({
      id: `note:${q.notes[0]?.nom}:${q.notes[0]?.midi}`,
      reussi: true,
      tempsMs: 900,
    });
    expect(resultat.competences[5]?.reussi).toBe(false);
  });

  it('refuse une suite trop courte ou sans temps', () => {
    expect(() => lireSuite.generer({ ...params, longueur: 1 }, 1)).toThrow(RangeError);
    expect(() => lireSuite.generer({ ...params, limiteMs: 0 }, 1)).toThrow(RangeError);
  });
});
