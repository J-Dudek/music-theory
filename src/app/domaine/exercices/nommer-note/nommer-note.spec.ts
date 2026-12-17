import { describe, expect, it } from 'vitest';
import { lireNote } from '../../notes/hauteur';
import { nommerNote, ParamsNommerNote } from './nommer-note';

const params: ParamsNommerNote = { cle: 'sol', notes: ['mi3', 'fa3', 'sol3'].map(lireNote) };

describe('nommerNote.generer', () => {
  it('reste dans les notes demandées et propose les 7 noms, sur 1 000 graines', () => {
    const vues = new Set<number>();
    for (let graine = 0; graine < 1000; graine++) {
      const q = nommerNote.generer(params, graine);
      expect(params.notes).toContainEqual(q.note);
      expect(q.choix).toEqual(['do', 're', 'mi', 'fa', 'sol', 'la', 'si']);
      expect(q.cle).toBe('sol');
      vues.add(q.note.midi);
    }
    expect(vues.size).toBe(3);
  });

  it('rejoue la même question pour la même graine', () => {
    expect(nommerNote.generer(params, 12)).toEqual(nommerNote.generer(params, 12));
  });

  it('refuse une liste vide ou une note altérée', () => {
    expect(() => nommerNote.generer({ cle: 'sol', notes: [] }, 1)).toThrow(RangeError);
    expect(() => nommerNote.generer({ cle: 'sol', notes: [lireNote('fa♯3')] }, 1)).toThrow(
      RangeError,
    );
  });
});

describe('nommerNote.corriger', () => {
  const question = nommerNote.generer({ cle: 'sol', notes: [lireNote('sol3')] }, 1);

  it('valide le bon nom et transmet le temps de réponse', () => {
    expect(nommerNote.corriger(question, { nom: 'sol', tempsMs: 1200 })).toEqual({
      score: 1,
      competences: [{ id: 'note:sol:67', reussi: true, tempsMs: 1200 }],
    });
  });

  it('refuse un autre nom', () => {
    expect(nommerNote.corriger(question, { nom: 'la' })).toEqual({
      score: 0,
      competences: [{ id: 'note:sol:67', reussi: false }],
    });
  });
});
