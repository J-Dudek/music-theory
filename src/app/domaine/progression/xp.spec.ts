import { describe, expect, it } from 'vitest';
import { xpLecon } from './xp';

describe('xpLecon', () => {
  it('donne 10 XP pour une leçon finie, quel que soit le score', () => {
    expect(xpLecon({ score: 0.2, nouvellesMaitrisees: 0 })).toBe(10);
  });

  it('ajoute 5 XP à partir de 90 %', () => {
    expect(xpLecon({ score: 0.9, nouvellesMaitrisees: 0 })).toBe(15);
    expect(xpLecon({ score: 0.89, nouvellesMaitrisees: 0 })).toBe(10);
  });

  it('ajoute 10 XP par compétence qui devient maîtrisée', () => {
    expect(xpLecon({ score: 1, nouvellesMaitrisees: 2 })).toBe(35);
  });

  it('refuse un score hors de [0, 1] ou un nombre de compétences invalide', () => {
    expect(() => xpLecon({ score: 1.1, nouvellesMaitrisees: 0 })).toThrow(RangeError);
    expect(() => xpLecon({ score: 0.5, nouvellesMaitrisees: -1 })).toThrow(RangeError);
    expect(() => xpLecon({ score: 0.5, nouvellesMaitrisees: 0.5 })).toThrow(RangeError);
  });
});
