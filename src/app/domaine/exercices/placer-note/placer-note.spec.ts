import { describe, expect, it } from 'vitest';
import { positionSurPortee } from '../../notes/cle';
import { lireNote } from '../../notes/hauteur';
import { ParamsPlacerNote, placerNote } from './placer-note';

// Niveau 1 : de do3 (−2) à sol3 (2), dans une plage de positions sans nom en double.
const params: ParamsPlacerNote = {
  cle: 'sol',
  notes: ['do3', 'ré3', 'mi3', 'fa3', 'sol3'].map(lireNote),
  positions: { min: -2, max: 4 },
};

describe('placerNote.generer', () => {
  it('demande une note des paramètres, dans la plage proposée, sur 1 000 graines', () => {
    const vues = new Set<number>();
    for (let graine = 0; graine < 1000; graine++) {
      const q = placerNote.generer(params, graine);
      expect(params.notes).toContainEqual(q.note);
      const position = positionSurPortee(q.note, 'sol');
      expect(position).toBeGreaterThanOrEqual(q.positions.min);
      expect(position).toBeLessThanOrEqual(q.positions.max);
      vues.add(q.note.midi);
    }
    expect(vues.size).toBe(5);
  });

  it('rejoue la même question pour la même graine', () => {
    expect(placerNote.generer(params, 5)).toEqual(placerNote.generer(params, 5));
  });

  it('refuse une plage où un nom apparaîtrait deux fois', () => {
    expect(() => placerNote.generer({ ...params, positions: { min: -2, max: 5 } }, 1)).toThrow(
      RangeError,
    );
  });

  it('refuse une plage inversée, une note hors plage ou aucune note', () => {
    expect(() => placerNote.generer({ ...params, positions: { min: 2, max: 0 } }, 1)).toThrow(
      RangeError,
    );
    expect(() =>
      placerNote.generer(
        { ...params, notes: [lireNote('la3')], positions: { min: -2, max: 2 } },
        1,
      ),
    ).toThrow(RangeError);
    // Depuis le niveau 4, une note altérée se place comme sa note naturelle (avant : refusée).
    expect(placerNote.generer({ ...params, notes: [lireNote('fa♯3')] }, 1).note.alteration).toBe(1);
    expect(() => placerNote.generer({ ...params, notes: [] }, 1)).toThrow(RangeError);
  });
});

describe('placerNote.corriger', () => {
  const question = placerNote.generer({ ...params, notes: [lireNote('mi3')] }, 1);

  it('valide la bonne position', () => {
    expect(placerNote.corriger(question, { position: 0, tempsMs: 2100 })).toEqual({
      score: 1,
      competences: [{ id: 'note:mi:64', reussi: true, tempsMs: 2100 }],
    });
  });

  it('refuse une autre position', () => {
    expect(placerNote.corriger(question, { position: 1 })).toEqual({
      score: 0,
      competences: [{ id: 'note:mi:64', reussi: false }],
    });
  });
});
