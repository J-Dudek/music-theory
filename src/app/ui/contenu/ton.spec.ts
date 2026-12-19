import { describe, expect, it } from 'vitest';
import { bilanSeance, verdict } from './ton';

describe('ton', () => {
  it('l’enfant entend le nom de la note trouvée, l’ado sa série, l’adulte le verdict seul', () => {
    const juste = { juste: true, note: 'le sol', serie: 12 };
    expect(verdict('enfant', juste)).toBe('Bravo, tu as trouvé le sol !');
    expect(verdict('ado', juste)).toBe('Nickel. 12 d’affilée.');
    expect(verdict('adulte', juste)).toBe('Juste.');
  });

  it('le bilan adulte reste celui de la phase 1', () => {
    expect(bilanSeance('adulte', { justes: 9, total: 10, aConsolider: ['le fa'] })).toEqual({
      titre: '9 sur 10.',
      phrase: 'À consolider : le fa.',
    });
  });
});
