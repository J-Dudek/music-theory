import { describe, expect, it } from 'vitest';
import { records } from './records';
import { SeanceDatee } from './statistiques';

const seance = (jour: number, reponses: boolean[]): SeanceDatee => ({
  jour,
  dureeS: 60,
  resultats: reponses.map((reussi) => ({
    type: 'nommer-note',
    resultat: { score: reussi ? 1 : 0, competences: [{ id: 'note:do:60', reussi }] },
  })),
});

describe('records', () => {
  it('rien au départ', () => {
    expect(records([])).toEqual({ meilleureSerie: 0, seancesSansFaute: 0, seances: 0 });
  });

  it('la meilleure série de réponses justes d’affilée, d’une séance à l’autre dans l’ordre', () => {
    const r = records([
      seance(2, [true, true, false, true]),
      seance(1, [false, true, true, true]),
    ]);
    // Jour 1 finit sur 3 justes, le jour 2 en ajoute 2 : la série court sur les deux séances.
    expect(r.meilleureSerie).toBe(5);
  });

  it('compte les séances sans faute', () => {
    expect(records([seance(1, [true, true]), seance(2, [true, false])]).seancesSansFaute).toBe(1);
  });
});
