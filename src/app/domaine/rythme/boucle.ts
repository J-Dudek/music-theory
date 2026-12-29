import { TEMPO_MIN } from './pulsation';

/** Battements par minute gagnés ou perdus ⚙️ */
export const PAS_BOUCLE = 5;
/** Ratés de suite avant de ralentir, puis avant de proposer une pause ⚙️ */
const RATES_POUR_RALENTIR = 2;
const RATES_POUR_PAUSE = 4;

export interface EtatBoucle {
  bpm: number;
  ratesDeSuite: number;
}

export const DEPART_BOUCLE = { ratesDeSuite: 0 } as const;

/** Après un essai du passage : le tempo suivant, et s'il faut continuer. */
export function bouclerTempo(
  { bpm, ratesDeSuite }: EtatBoucle,
  reussi: boolean,
  cible: number,
): EtatBoucle & { suite: 'continue' | 'atteint' | 'pause' } {
  if (reussi) {
    return bpm >= cible
      ? { bpm, ratesDeSuite: 0, suite: 'atteint' }
      : { bpm: Math.min(cible, bpm + PAS_BOUCLE), ratesDeSuite: 0, suite: 'continue' };
  }
  const rates = ratesDeSuite + 1;
  if (rates >= RATES_POUR_PAUSE) return { bpm, ratesDeSuite: rates, suite: 'pause' };
  return {
    bpm: rates === RATES_POUR_RALENTIR ? Math.max(TEMPO_MIN, bpm - PAS_BOUCLE) : bpm,
    ratesDeSuite: rates,
    suite: 'continue',
  };
}
