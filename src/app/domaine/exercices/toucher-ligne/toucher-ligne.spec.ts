import { describe, expect, it } from 'vitest';
import { positionDe, toucherLigne } from './toucher-ligne';

describe('positionDe', () => {
  it('numérote lignes et interlignes depuis le bas', () => {
    expect(positionDe('ligne', 1)).toBe(0);
    expect(positionDe('ligne', 5)).toBe(8);
    expect(positionDe('interligne', 1)).toBe(1);
    expect(positionDe('interligne', 4)).toBe(7);
  });
});

describe('toucherLigne.generer', () => {
  it('demande une des 5 lignes ou un des 4 interlignes, sur 1 000 graines', () => {
    const vues = new Set<string>();
    for (let graine = 0; graine < 1000; graine++) {
      const q = toucherLigne.generer({ genres: ['ligne', 'interligne'] }, graine);
      expect(q.numero).toBeGreaterThanOrEqual(1);
      expect(q.numero).toBeLessThanOrEqual(q.genre === 'ligne' ? 5 : 4);
      vues.add(`${q.genre}${q.numero}`);
    }
    expect(vues.size).toBe(9);
  });

  it('se limite au genre demandé', () => {
    for (let graine = 0; graine < 100; graine++) {
      expect(toucherLigne.generer({ genres: ['interligne'] }, graine).genre).toBe('interligne');
    }
  });

  it('refuse une liste de genres vide', () => {
    expect(() => toucherLigne.generer({ genres: [] }, 1)).toThrow(RangeError);
  });
});

describe('toucherLigne.corriger', () => {
  it('valide la bonne position et nomme la compétence du genre', () => {
    const q = { type: 'toucher-ligne', genre: 'ligne', numero: 2 } as const;
    expect(toucherLigne.corriger(q, { position: 2, tempsMs: 900 })).toEqual({
      score: 1,
      competences: [{ id: 'portee:lignes', reussi: true, tempsMs: 900 }],
    });
    expect(toucherLigne.corriger(q, { position: 3 })).toEqual({
      score: 0,
      competences: [{ id: 'portee:lignes', reussi: false }],
    });
  });

  it('compte les interlignes à part', () => {
    const q = { type: 'toucher-ligne', genre: 'interligne', numero: 3 } as const;
    expect(toucherLigne.corriger(q, { position: 5 }).competences).toEqual([
      { id: 'portee:interlignes', reussi: true },
    ]);
  });
});
