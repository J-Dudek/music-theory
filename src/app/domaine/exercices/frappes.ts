import { Jugement, juger } from '../rythme/juger';
import { periodeMs } from '../rythme/pulsation';

/** Frappes dans l'horloge des clics (ms), avec le réglage de l'appareil et du niveau. */
export interface ReponseFrappes {
  frappesMs: readonly number[];
  compensationMs: number;
  /** Tolérance du niveau, bonus d'ambiance compris. */
  toleranceMs: number;
}

/** Une compétence de rythme est réussie à 80 % de frappes justes ⚙️. */
export const SEUIL_REUSSITE_RYTHME = 0.8;

/** Le score compte aussi les frappes en trop : frapper partout ne doit pas payer. */
export function jugerFrappes(
  attendusMs: readonly number[],
  { frappesMs, compensationMs, toleranceMs }: ReponseFrappes,
): { jugement: Jugement; score: number } {
  const jugement = juger({ attendus: attendusMs, frappes: frappesMs, compensationMs, toleranceMs });
  return { jugement, score: jugement.reussies / (jugement.notes.length + jugement.enTrop.length) };
}

export function verifierTempos(tempos: readonly number[]): void {
  if (tempos.length === 0) throw new RangeError('Au moins un tempo.');
  for (const bpm of tempos) periodeMs(bpm);
}
