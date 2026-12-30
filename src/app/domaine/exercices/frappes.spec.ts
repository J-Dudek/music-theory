import { describe, expect, it } from 'vitest';
import { jugerFrappes } from './frappes';

// Seize temps à 60, après quatre clics d'amorce.
const attendus = Array.from({ length: 16 }, (_, i) => 4000 + i * 1000);
const juger = (frappesMs: number[], compensationMs = 0) =>
  jugerFrappes(attendus, 4000, { frappesMs, compensationMs, toleranceMs: 150 });

describe('jugerFrappes', () => {
  it('ne compte aucun appui fait avant le moment de frapper', () => {
    const amorce = [0, 1000, 2000, 3000, 3300, 3600, 3800];
    expect(juger([...amorce, ...attendus])).toMatchObject({ score: 1, aCote: 0, enTrop: 0 });
  });

  it('garde la première frappe un peu en avance', () => {
    expect(juger([3900, ...attendus.slice(1)]).score).toBe(1);
  });

  it('situe le départ avec la compensation', () => {
    const tardives = attendus.map((t) => t + 200);
    expect(juger([4000, ...tardives], 200).score).toBe(1);
    const avancees = attendus.map((t) => t - 100);
    expect(juger(avancees, -100).score).toBe(1);
  });

  it('ne pénalise qu’une fois une frappe à côté', () => {
    const bilan = juger(attendus.map((t, i) => (i === 5 || i === 9 ? t + 300 : t)));
    expect(bilan).toMatchObject({ score: 14 / 16, aCote: 2, enTrop: 0 });
  });

  it('reconnaît une frappe à côté même quand les temps ne tombent pas rond', () => {
    const temps = Array.from({ length: 16 }, (_, i) => ((4 + i) * 60_000) / 72);
    for (const ecart of [-271.3, 187.7, 333.1]) {
      const frappesMs = temps.map((t, i) => (i % 5 === 2 ? t + ecart : t + 0.1));
      expect(
        jugerFrappes(temps, temps[0] ?? 0, { frappesMs, compensationMs: 7.3, toleranceMs: 150 }),
      ).toMatchObject({ aCote: 3, enTrop: 0 });
    }
  });

  it('compte comme en trop une frappe de plus, même près d’une note oubliée', () => {
    const sansSixieme = attendus.filter((_, i) => i !== 5);
    expect(juger([...sansSixieme, 8700, 9300])).toMatchObject({
      score: 15 / 17,
      aCote: 1,
      enTrop: 1,
    });
  });

  it('ne fait pas payer le hasard : frapper partout reste raté', () => {
    const partout = Array.from({ length: 160 }, (_, i) => 4000 + i * 100);
    expect(juger(partout).score).toBeLessThan(0.2);
  });

  it('accepte une avance ou un retard constant : la régularité compte', () => {
    for (const decalage of [-120, -90, 120]) {
      const irregulier = attendus.map((t, i) => t + decalage + (i % 2 === 0 ? 60 : -60));
      const bilan = juger(irregulier);
      expect(bilan.score).toBe(1);
      expect(bilan.decalageMs).toBeCloseTo(decalage);
    }
  });

  it('ne recale pas au-delà de 120 ms, ni sur trois frappes', () => {
    expect(juger(attendus.map((t) => t + 300)).score).toBe(0);
    expect(juger(attendus.slice(0, 3).map((t) => t + 200)).score).toBe(0);
  });

  it('recale aussi un rythme trop court pour quatre frappes', () => {
    for (const temps of [[4000], [4000, 6000], [4000, 5000, 7000]]) {
      for (const decalage of [-120, 120]) {
        const bilan = jugerFrappes(temps, 4000, {
          frappesMs: temps.map((t) => t + decalage),
          compensationMs: 0,
          toleranceMs: 90,
        });
        expect(bilan).toMatchObject({ score: 1, decalageMs: decalage });
      }
    }
  });

  it('dans un rythme court, une frappe franchement à côté reste une faute', () => {
    const bilan = jugerFrappes([4000, 6000], 4000, {
      frappesMs: [4000, 6400],
      compensationMs: 0,
      toleranceMs: 90,
    });
    expect(bilan).toMatchObject({ score: 0.5, aCote: 1, enTrop: 0 });
  });

  it('ne recale pas une croche sur la suivante', () => {
    const croches = [0, 200, 400, 600, 800].map((t) => 2000 + t);
    const bilan = jugerFrappes(croches, 2000, {
      frappesMs: croches.map((t) => t + 100),
      compensationMs: 0,
      toleranceMs: 150,
    });
    expect(Math.abs(bilan.decalageMs)).toBeLessThanOrEqual(70);
    expect(bilan.jugement.notes.map((n) => n.frappeMs)).toEqual(croches.map((t) => t + 100));
  });

  it('se juge sans aucune frappe', () => {
    expect(juger([])).toMatchObject({ score: 0, aCote: 0, enTrop: 0, decalageMs: 0 });
  });
});
