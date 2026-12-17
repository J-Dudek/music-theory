import { describe, expect, it } from 'vitest';
import { Hauteur, lireNote } from '../../notes/hauteur';
import { entendu, oreille } from './oreille';

const notes = (...n: string[]) => n.map(lireNote);

describe('oreille', () => {
  it('juge hauteur, mouvement et ton', () => {
    const [do3, re3, mi3, fa3, sol3] = ['do3', 're3', 'mi3', 'fa3', 'sol3'].map(lireNote) as [
      Hauteur,
      Hauteur,
      Hauteur,
      Hauteur,
      Hauteur,
    ];
    expect(entendu('hauteur', sol3, do3)).toBe('plus-grave');
    expect(entendu('hauteur', do3, do3)).toBe('pareil');
    expect(entendu('mouvement', do3, re3)).toBe('conjoint');
    expect(entendu('mouvement', mi3, do3)).toBe('saut');
    expect(entendu('mouvement', do3, do3)).toBeNull();
    expect(entendu('ton', mi3, fa3)).toBe('demi-ton');
    expect(entendu('ton', fa3, mi3)).toBe('demi-ton');
    expect(entendu('ton', do3, re3)).toBe('ton');
    expect(entendu('ton', do3, mi3)).toBeNull();
    expect(entendu('ton', lireNote('fa♯3'), lireNote('sol♭3'))).toBeNull();
  });

  it('fait sortir toutes les réponses, et la bonne est validée, sur 300 graines', () => {
    const params = { variante: 'ton' as const, notes: notes('do3', 're3', 'mi3', 'fa3', 'sol3') };
    const vues = new Set<string>();
    for (let graine = 0; graine < 300; graine++) {
      const q = oreille.generer(params, graine);
      const juste = entendu('ton', q.premiere, q.seconde);
      expect(juste).not.toBeNull();
      vues.add(juste ?? '');
      expect(oreille.corriger(q, { reponse: juste ?? 'ton', tempsMs: 800 }).competences).toEqual([
        { id: 'oreille:ton', reussi: true, tempsMs: 800 },
      ]);
    }
    expect([...vues].sort()).toEqual(['demi-ton', 'ton']);
  });

  it('refuse des notes qui ne donnent qu’une seule réponse', () => {
    expect(() => oreille.generer({ variante: 'ton', notes: notes('do3', 're3') }, 1)).toThrow(
      RangeError,
    );
    const q = oreille.generer({ variante: 'hauteur', notes: notes('do3', 'sol3') }, 2);
    expect(oreille.corriger(q, { reponse: 'saut' }).score).toBe(0);
  });
});
