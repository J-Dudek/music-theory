import { describe, expect, it } from 'vitest';
import { ParamsPulsation, pulsation } from './pulsation';

const params: ParamsPulsation = { tempos: [60, 80], temps: 16 };

describe('pulsation.generer', () => {
  it('compte une mesure d’amorce puis les temps à frapper, sur 1 000 graines', () => {
    for (let graine = 0; graine < 1000; graine++) {
      const q = pulsation.generer(params, graine);
      expect(params.tempos).toContain(q.bpm);
      const periode = 60000 / q.bpm;
      expect(q.clicsMs).toHaveLength(20);
      q.clicsMs.forEach((t, i) => expect(t).toBeCloseTo(i * periode));
      expect(q.attendusMs).toEqual(q.clicsMs.slice(4));
    }
  });

  it('refuse des paramètres impossibles', () => {
    expect(() => pulsation.generer({ tempos: [], temps: 16 }, 1)).toThrow(RangeError);
    expect(() => pulsation.generer({ tempos: [0], temps: 16 }, 1)).toThrow(RangeError);
    expect(() => pulsation.generer({ tempos: [60], temps: 0 }, 1)).toThrow(RangeError);
    expect(() => pulsation.generer({ tempos: [60], temps: 2.5 }, 1)).toThrow(RangeError);
  });
});

describe('pulsation.corriger', () => {
  const q = pulsation.generer({ tempos: [60], temps: 16 }, 1);
  const juste = (frappesMs: number[]) => ({ frappesMs, compensationMs: 30, toleranceMs: 150 });
  const recalees = q.attendusMs.map((t) => t + 30);

  it('réussit 16 frappes justes, compensation comprise', () => {
    expect(pulsation.corriger(q, juste(recalees))).toEqual({
      score: 1,
      competences: [{ id: 'rythme:pulsation', reussi: true }],
    });
  });

  it('ignore les appuis faits pendant les quatre clics d’amorce', () => {
    const amorce = [0, 1000, 2000, 3000, 3600];
    expect(pulsation.corriger(q, juste([...amorce, ...recalees])).score).toBe(1);
  });

  it('compte les frappes en trop dans le score', () => {
    const resultat = pulsation.corriger(q, juste([...recalees, 4500, 6500, 8500, 10500]));
    expect(resultat.score).toBeCloseTo(16 / 20);
    expect(resultat.competences[0]?.reussi).toBe(true);
  });

  it('échoue sous 80 %', () => {
    const resultat = pulsation.corriger(q, juste(recalees.slice(0, 12)));
    expect(resultat.score).toBeCloseTo(12 / 16);
    expect(resultat.competences[0]?.reussi).toBe(false);
  });
});
