import { describe, expect, it } from 'vitest';
import { juger } from './juger';
import { analyserTendance } from './tendance';

const attendus = [0, 750, 1500, 2250];
const jugerFrappes = (frappes: number[]) =>
  juger({ attendus, frappes, compensationMs: 0, toleranceMs: 150 });

describe('analyserTendance', () => {
  it('repère un joueur régulier mais en avance', () => {
    const bilan = analyserTendance(jugerFrappes([-40, 710, 1465, 2205]));

    expect(bilan).toEqual({
      tendance: 'en-avance',
      regulier: true,
      medianeMs: -40,
      dispersionMs: expect.closeTo(3.54, 2),
    });
  });

  it('repère un joueur en retard', () => {
    expect(analyserTendance(jugerFrappes([50, 780, 1540, 2290])).tendance).toBe('en-retard');
  });

  it('considère centré un décalage médian de 25 ms ou moins', () => {
    expect(analyserTendance(jugerFrappes([25, 775, 1525, 2275])).tendance).toBe('centre');
    expect(analyserTendance(jugerFrappes([-25, 725, 1475, 2225])).tendance).toBe('centre');
  });

  it('repère des frappes irrégulières', () => {
    const bilan = analyserTendance(jugerFrappes([-100, 850, 1400, 2350]));

    expect(bilan.tendance).toBe('centre');
    expect(bilan.regulier).toBe(false);
  });

  it('ne conclut rien sans frappe associée à une note', () => {
    expect(analyserTendance(jugerFrappes([]))).toEqual({
      tendance: 'indeterminee',
      regulier: null,
      medianeMs: null,
      dispersionMs: null,
    });
  });

  it('accepte des seuils réglés', () => {
    const jugement = jugerFrappes([-40, 710, 1460, 2210]);

    expect(analyserTendance(jugement, { decalageMs: 50, dispersionMs: 40 }).tendance).toBe(
      'centre',
    );
  });
});
