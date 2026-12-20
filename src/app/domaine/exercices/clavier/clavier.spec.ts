import { describe, expect, it } from 'vitest';
import { hauteur, lireNote } from '../../notes/hauteur';
import { clavier, ParamsClavier, touchesDuClavier } from './clavier';

const notes = ['do3', 're3', 'mi3', 'fa3', 'sol3', 'la3', 'si3', 'do4'].map(lireNote);
const versClavier: ParamsClavier = { variante: 'vers-clavier', cle: 'sol', notes };
const depuisClavier: ParamsClavier = { variante: 'depuis-clavier', cle: 'sol', notes };

describe('clavier', () => {
  it('dessine les touches d’octaves entières, blanches et noires', () => {
    const touches = touchesDuClavier(60, 71);
    expect(touches).toHaveLength(12);
    expect(touches.filter((t) => t.noire).map((t) => t.midi)).toEqual([61, 63, 66, 68, 70]);
    expect(touches[0]).toEqual({ midi: 60, noire: false });
  });

  it('le clavier couvre la note, en octaves entières de do à si, sur 1 000 graines', () => {
    for (let graine = 0; graine < 1000; graine++) {
      const q = clavier.generer(versClavier, graine);
      expect(notes).toContainEqual(q.note);
      expect(q.premier % 12).toBe(0);
      expect(q.dernier % 12).toBe(11);
      expect(q.premier).toBe(60);
      // Le do aigu est dans les notes : le clavier va jusqu'au si de son octave.
      expect(q.dernier).toBe(83);
    }
  });

  it('vers le clavier : juste sur la bonne touche, même pour une note altérée', () => {
    const q = clavier.generer({ ...versClavier, notes: [hauteur('fa', 3, 1)] }, 1);
    expect(clavier.corriger(q, { touche: 66, tempsMs: 800 })).toEqual({
      score: 1,
      competences: [{ id: 'note:fa:66', reussi: true, tempsMs: 800 }],
    });
    expect(clavier.corriger(q, { touche: 65 }).score).toBe(0);
  });

  it('depuis le clavier : on nomme la touche montrée', () => {
    const q = clavier.generer(depuisClavier, 4);
    expect(clavier.corriger(q, { nom: q.note.nom }).score).toBe(1);
    expect(clavier.corriger(q, { nom: q.note.nom === 'do' ? 're' : 'do' }).score).toBe(0);
  });

  it('se rejoue à l’identique avec la même graine', () => {
    expect(clavier.generer(versClavier, 9)).toEqual(clavier.generer(versClavier, 9));
  });

  it('refuse une touche noire à nommer, ou aucune note', () => {
    expect(() =>
      clavier.generer({ ...depuisClavier, notes: [hauteur('fa', 3, 1)] }, 1),
    ).toThrow(RangeError);
    expect(() => clavier.generer({ ...versClavier, notes: [] }, 1)).toThrow(RangeError);
  });
});
