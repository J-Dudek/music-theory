import { describe, expect, it } from 'vitest';
import { bilanSeance, direManque, verdict } from './ton';

describe('ton', () => {
  it('l’enfant entend le nom de la note trouvée, l’ado et l’adulte le verdict seul', () => {
    const juste = { juste: true, note: 'le sol' };
    expect(verdict('enfant', juste)).toBe('Bravo, tu as trouvé le sol !');
    expect(verdict('ado', juste)).toBe('Nickel.');
    expect(verdict('adulte', juste)).toBe('Juste.');
  });

  it('le bilan adulte reste celui de la phase 1', () => {
    expect(bilanSeance('adulte', { justes: 9, total: 10, aConsolider: ['le fa'] })).toEqual({
      titre: '9 sur 10.',
      phrase: 'À consolider : le fa.',
    });
  });
});

describe('direManque', () => {
  it('donne le résultat obtenu à côté de celui qu’il faut', () => {
    expect(direManque({ critere: 'score', obtenu: 78, requis: 80 })).toBe(
      'En moyenne, tes réponses sont justes à 78 % : il faut 80 %.',
    );
    expect(direManque({ critere: 'rythme', obtenu: 70, requis: 80 })).toContain('70 % de justes');
    expect(direManque({ critere: 'vitesse', obtenu: 3.2, requis: 2.5 })).toBe(
      'Ta lecture : 3,2 s par note, il faut 2,5 s au plus.',
    );
  });
});
