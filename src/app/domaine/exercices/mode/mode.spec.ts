import { describe, expect, it } from 'vitest';
import { libelleNote, lireNote } from '../../notes/hauteur';
import { mode, notesDuMode } from './mode';

const TONIQUES = ['do3', 'ré3', 'mi3', 'fa3', 'sol3', 'la3'].map(lireNote);
const noms = (t: string, m: 'majeur' | 'mineur', degres: number[]) =>
  notesDuMode(lireNote(t), m, degres).map(libelleNote);

describe('notesDuMode', () => {
  it('écrit chaque degré sous son nom, avec l’altération du mode', () => {
    expect(noms('do3', 'majeur', [1, 2, 3, 4, 5])).toEqual(['do3', 'ré3', 'mi3', 'fa3', 'sol3']);
    expect(noms('do3', 'mineur', [1, 3, 5])).toEqual(['do3', 'mi♭3', 'sol3']);
    expect(noms('ré3', 'majeur', [1, 3, 5])).toEqual(['ré3', 'fa♯3', 'la3']);
    expect(noms('la3', 'majeur', [1, 3, 5])).toEqual(['la3', 'do♯4', 'mi4']);
  });

  it('refuse une tonique qui demanderait une double altération', () => {
    expect(() => notesDuMode(lireNote('sol♯3'), 'majeur', [1, 2, 3, 4, 5])).not.toThrow();
    expect(() => notesDuMode(lireNote('la♯3'), 'majeur', [1, 3, 5])).toThrow(RangeError);
  });
});

describe('mode', () => {
  it('fait entendre les deux modes, seule la tierce change', () => {
    for (const forme of ['gamme', 'accord'] as const) {
      const vus = new Set<string>();
      for (let graine = 0; graine < 1000; graine++) {
        const q = mode.generer({ forme, toniques: TONIQUES }, graine);
        vus.add(q.reponse);
        expect(q.notes).toHaveLength(forme === 'gamme' ? 5 : 3);
        const [tonique] = q.notes;
        const tierce = q.notes[forme === 'gamme' ? 2 : 1];
        const ecart = (tierce?.midi ?? 0) - (tonique?.midi ?? 0);
        expect(ecart).toBe(q.reponse === 'majeur' ? 4 : 3);
        expect((q.notes.at(-1)?.midi ?? 0) - (tonique?.midi ?? 0)).toBe(7);
      }
      expect([...vus].sort()).toEqual(['majeur', 'mineur']);
    }
  });

  it('refuse une liste de toniques vide', () => {
    expect(() => mode.generer({ forme: 'gamme', toniques: [] }, 1)).toThrow(RangeError);
  });

  it('corrige, avec une compétence par forme', () => {
    const q = mode.generer({ forme: 'accord', toniques: TONIQUES }, 5);
    const autre = q.reponse === 'majeur' ? 'mineur' : 'majeur';
    expect(mode.corriger(q, { reponse: q.reponse, tempsMs: 800 })).toEqual({
      score: 1,
      competences: [{ id: 'oreille:accord', reussi: true, tempsMs: 800 }],
    });
    expect(mode.corriger(q, { reponse: autre }).score).toBe(0);
    const g = mode.generer({ forme: 'gamme', toniques: TONIQUES }, 5);
    expect(mode.corriger(g, { reponse: g.reponse }).competences[0]?.id).toBe('oreille:mode');
  });
});
