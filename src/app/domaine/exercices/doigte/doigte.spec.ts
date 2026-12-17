import { describe, expect, it } from 'vitest';
import { midiReel, NOTES_TROMPETTE } from '../../instruments/trompette';
import { lireNote } from '../../notes/hauteur';
import { doigte } from './doigte';

describe('doigte', () => {
  it('donne le doigté de référence, quel que soit l’ordre des pistons', () => {
    const q = doigte.generer({ notes: [lireNote('ré3')] }, 4);
    expect(q.pistons).toEqual([1, 3]);
    expect(doigte.corriger(q, { pistons: [3, 1], tempsMs: 900 })).toEqual({
      score: 1,
      competences: [{ id: 'doigte:re:62', reussi: true, tempsMs: 900 }],
    });
    expect(doigte.corriger(q, { pistons: [1] }).score).toBe(0);
    expect(doigte.corriger(q, { pistons: [1, 1] }).score).toBe(0);
  });

  it('distingue « à vide » et l’orthographe de la note', () => {
    const q = doigte.generer({ notes: [lireNote('si♭2')] }, 1);
    expect(q.pistons).toEqual([1]);
    expect(doigte.corriger(q, { pistons: [] }).competences[0]?.id).toBe('doigte:sib:58');
    expect(
      doigte.corriger(doigte.generer({ notes: [lireNote('sol3')] }, 1), { pistons: [] }).score,
    ).toBe(1);
  });

  it('couvre toute la table et refuse une note sans doigté', () => {
    for (const note of NOTES_TROMPETTE)
      expect(() => doigte.generer({ notes: [note] }, 1)).not.toThrow();
    expect(() => doigte.generer({ notes: [lireNote('la4')] }, 1)).toThrow(RangeError);
    expect(() => doigte.generer({ notes: [] }, 1)).toThrow(RangeError);
  });

  it('un do écrit sonne si♭', () => {
    expect(midiReel(lireNote('do3'))).toBe(58);
  });
});
