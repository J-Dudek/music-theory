import { describe, expect, it } from 'vitest';
import { apresEssai, aRevoir, REVUES_MAX } from './rattrapage';

const r = (...justes: boolean[]) => justes.map((juste) => ({ juste }));

describe('questions à revoir', () => {
  it('reprend les questions ratées, dans l’ordre', () => {
    expect(aRevoir(r(true, false, true, false)).map((q) => q.rang)).toEqual([1, 3]);
    expect(aRevoir(r(true, true))).toEqual([]);
  });

  it('n’allonge pas sans fin une séance difficile', () => {
    expect(aRevoir(r(...Array<boolean>(10).fill(false)))).toHaveLength(REVUES_MAX);
  });

  it('une question réussie sort de la file, une ratée repasse en dernier', () => {
    const file = aRevoir(r(false, false));
    expect(apresEssai(file, true).map((q) => q.rang)).toEqual([1]);
    expect(apresEssai(file, false).map((q) => q.rang)).toEqual([1, 0]);
  });

  it('on n’insiste pas après deux nouveaux essais', () => {
    const file = aRevoir(r(false));
    expect(apresEssai(apresEssai(file, false), false)).toEqual([]);
  });
});
