import { describe, expect, it } from 'vitest';
import { competenceSymbole, OPPOSE, SYMBOLES, symbole } from './symbole';

describe('symbole', () => {
  it('propose le bon sens parmi des choix tous différents', () => {
    const vus = new Set<string>();
    for (let graine = 0; graine < 1000; graine++) {
      const q = symbole.generer({ sens: 'lire', symboles: SYMBOLES, choix: 4 }, graine);
      vus.add(q.symbole);
      expect(q.choix).toHaveLength(4);
      expect(new Set(q.choix).size).toBe(4);
      expect(q.choix[q.bonne]).toBe(q.symbole);
    }
    expect(vus.size).toBe(SYMBOLES.length);
  });

  it('à l’oreille, oppose toujours un signe à son contraire', () => {
    const symboles = ['crescendo', 'decrescendo', 'staccato', 'legato'] as const;
    for (let graine = 0; graine < 1000; graine++) {
      const q = symbole.generer({ sens: 'entendre', symboles, choix: 2 }, graine);
      expect([...q.choix].sort()).toEqual([q.symbole, OPPOSE[q.symbole]].sort());
      expect(q.choix[q.bonne]).toBe(q.symbole);
    }
  });

  it('refuse un signe qui ne s’entend pas seul, ou trop peu de signes', () => {
    expect(() => symbole.generer({ sens: 'entendre', symboles: ['piano'], choix: 2 }, 1)).toThrow(
      RangeError,
    );
    expect(() =>
      symbole.generer({ sens: 'lire', symboles: ['piano', 'forte'], choix: 3 }, 1),
    ).toThrow(RangeError);
  });

  it('corrige selon la famille du signe, ou l’oreille', () => {
    const q = symbole.generer({ sens: 'lire', symboles: ['piano', 'forte'], choix: 2 }, 1);
    expect(symbole.corriger(q, { choix: q.bonne, tempsMs: 700 })).toEqual({
      score: 1,
      competences: [{ id: 'signe:nuances', reussi: true, tempsMs: 700 }],
    });
    expect(symbole.corriger(q, { choix: 1 - q.bonne }).score).toBe(0);
    const e = symbole.generer({ sens: 'entendre', symboles: ['staccato'], choix: 2 }, 1);
    expect(symbole.corriger(e, { choix: e.bonne }).competences[0]?.id).toBe('oreille:expression');
    expect(competenceSymbole('crescendo')).toBe('signe:crescendo');
    expect(competenceSymbole('accent')).toBe('signe:articulations');
  });
});
