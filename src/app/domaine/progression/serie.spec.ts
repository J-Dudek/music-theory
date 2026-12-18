import { describe, expect, it } from 'vitest';
import { Activite, joursReussis, serie } from './serie';

// Lundis de décembre et novembre 2026 ; « aujourd'hui » est le jeudi 17/12/2026.
const AUJOURDHUI = 20804;
const S0 = 20801; // semaine en cours
const S = (k: number) => S0 - 7 * k; // k semaines plus tôt
const objectif = { minutesParJour: 5, joursParSemaine: 3 };

/** Trois jours de 5 minutes à partir du lundi donné : objectif atteint. */
const atteinte = (lundi: number): Activite[] =>
  [0, 1, 2].map((d) => ({ jour: lundi + d, minutes: 5 }));

describe('serie', () => {
  it('vaut 0 sans activité', () => {
    expect(serie([], objectif, AUJOURDHUI)).toEqual({ semaines: 0, pauses: 0 });
  });

  it('compte la semaine en cours dès que l’objectif est atteint', () => {
    expect(serie(atteinte(S0), objectif, AUJOURDHUI)).toEqual({ semaines: 1, pauses: 0 });
  });

  it('ne casse pas la série pendant une semaine en cours', () => {
    const activites = [{ jour: S0, minutes: 5 }, ...atteinte(S(1)), ...atteinte(S(2))];
    expect(serie(activites, objectif, AUJOURDHUI)).toEqual({ semaines: 2, pauses: 0 });
  });

  it('additionne les séances d’un même jour', () => {
    const activites = [0, 1, 2].flatMap((d) => [
      { jour: S0 + d, minutes: 3 },
      { jour: S0 + d, minutes: 2 },
    ]);
    expect(serie(activites, objectif, AUJOURDHUI).semaines).toBe(1);
  });

  it('ne compte pas un jour trop court', () => {
    const activites = [0, 1, 2].map((d) => ({ jour: S0 + d, minutes: 4 }));
    expect(serie(activites, objectif, AUJOURDHUI).semaines).toBe(0);
  });

  it('préserve la série avec une semaine de pause par mois, sans la compter', () => {
    // S(1) manquée (décembre) ; S(2) a son jeudi le 3 décembre ; S(3) est en novembre.
    const activites = [...atteinte(S0), ...atteinte(S(2)), ...atteinte(S(3))];
    expect(serie(activites, objectif, AUJOURDHUI)).toEqual({ semaines: 3, pauses: 1 });
  });

  it('s’arrête à la deuxième semaine manquée du même mois', () => {
    const activites = [...atteinte(S0), ...atteinte(S(3))];
    expect(serie(activites, objectif, AUJOURDHUI)).toEqual({ semaines: 1, pauses: 0 });
  });

  it('accorde une pause à chaque mois', () => {
    const activites = [...atteinte(S0), ...atteinte(S(2)), ...atteinte(S(4))];
    expect(serie(activites, objectif, AUJOURDHUI)).toEqual({ semaines: 3, pauses: 2 });
  });

  it('ne compte pas comme manquées les semaines d’avant la première activité', () => {
    const activites = [...atteinte(S0), ...atteinte(S(1))];
    expect(serie(activites, objectif, AUJOURDHUI)).toEqual({ semaines: 2, pauses: 0 });
  });

  it('ignore les activités futures', () => {
    expect(serie(atteinte(S0 + 7), objectif, AUJOURDHUI)).toEqual({ semaines: 0, pauses: 0 });
  });

  it('refuse un objectif impossible', () => {
    expect(() => serie([], { minutesParJour: 0, joursParSemaine: 3 }, AUJOURDHUI)).toThrow(
      RangeError,
    );
    expect(() => serie([], { minutesParJour: 5, joursParSemaine: 8 }, AUJOURDHUI)).toThrow(
      RangeError,
    );
    expect(() => serie([], { minutesParJour: 5, joursParSemaine: 2.5 }, AUJOURDHUI)).toThrow(
      RangeError,
    );
  });
});

describe('joursReussis', () => {
  it('compte les jours de la semaine en cours où les minutes du jour sont atteintes', () => {
    const activites = [
      { jour: S0, minutes: 3 },
      { jour: S0, minutes: 2 },
      { jour: S0 + 1, minutes: 4 },
      { jour: S0 + 3, minutes: 6 },
      { jour: S(1), minutes: 10 },
    ];
    expect(joursReussis(activites, objectif, AUJOURDHUI)).toBe(2);
  });
});
