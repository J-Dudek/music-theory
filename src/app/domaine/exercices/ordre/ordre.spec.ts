import { describe, expect, it } from 'vitest';
import { Forme, ordre, ordreDe } from './ordre';

const lettres = (indices: readonly number[]) => indices.map((i) => 'ABCD'[i]).join('');

describe('ordreDe', () => {
  it('rejoue le passage entre les deux barres de reprise', () => {
    expect(lettres(ordreDe({ mesures: 4, reprise: { de: 1, a: 2 } }))).toBe('ABCBCD');
  });

  it('sans barre d’ouverture, repart du début', () => {
    expect(lettres(ordreDe({ mesures: 3, reprise: { de: 0, a: 1 } }))).toBe('ABABC');
  });

  it('saute la première fois au second passage', () => {
    expect(lettres(ordreDe({ mesures: 4, reprise: { de: 0, a: 2 }, volta: true }))).toBe('ABCABD');
  });

  it('da capo : reprend au début et s’arrête à Fine', () => {
    expect(lettres(ordreDe({ mesures: 4, fin: 1 }))).toBe('ABCDAB');
  });
});

describe('ordre', () => {
  it('propose trois parcours différents dont un seul est juste', () => {
    for (const forme of ['reprise', 'volta', 'da-capo'] as Forme[]) {
      const vus = new Set<string>();
      for (let graine = 0; graine < 1000; graine++) {
        const q = ordre.generer({ formes: [forme] }, graine);
        const choix = q.choix.map(lettres);
        expect(choix).toHaveLength(3);
        expect(new Set(choix).size).toBe(3);
        expect(choix[q.bonne]).toBe(lettres(ordreDe(q.structure)));
        for (const c of q.choix) for (const i of c) expect(i).toBeLessThan(q.structure.mesures);
        vus.add(choix[q.bonne] ?? '');
      }
      expect(vus.size).toBeGreaterThanOrEqual(3);
    }
  });

  it('refuse une liste vide', () => {
    expect(() => ordre.generer({ formes: [] }, 1)).toThrow(RangeError);
  });

  it('corrige le choix, avec une compétence par forme', () => {
    const q = ordre.generer({ formes: ['volta'] }, 2);
    expect(ordre.corriger(q, { choix: q.bonne, tempsMs: 500 })).toEqual({
      score: 1,
      competences: [{ id: 'lecture:volta', reussi: true, tempsMs: 500 }],
    });
    expect(ordre.corriger(q, { choix: (q.bonne + 1) % 3 }).score).toBe(0);
  });
});
