import { Jugement } from './juger';
import { ecartType, mediane } from './statistiques';

export type Tendance = 'en-avance' | 'en-retard' | 'centre' | 'indeterminee';

export interface BilanTendance {
  tendance: Tendance;
  regulier: boolean | null;
  medianeMs: number | null;
  dispersionMs: number | null;
}

export interface SeuilsTendance {
  /** Décalage médian au-delà duquel on parle d'avance ou de retard ⚙️ */
  decalageMs: number;
  /** Écart-type au-delà duquel les frappes sont jugées irrégulières ⚙️ */
  dispersionMs: number;
}

export const SEUILS_TENDANCE: SeuilsTendance = { decalageMs: 25, dispersionMs: 40 };

/** De quoi formuler « Tu es régulier, mais un peu en avance » plutôt que « Faux ». */
export function analyserTendance(
  jugement: Jugement,
  seuils: SeuilsTendance = SEUILS_TENDANCE,
): BilanTendance {
  const ecarts = jugement.notes.flatMap((n) => (n.ecartMs === null ? [] : [n.ecartMs]));
  if (ecarts.length === 0) {
    return { tendance: 'indeterminee', regulier: null, medianeMs: null, dispersionMs: null };
  }

  const medianeMs = mediane(ecarts);
  const dispersionMs = ecartType(ecarts);
  let tendance: Tendance = 'centre';
  if (medianeMs < -seuils.decalageMs) tendance = 'en-avance';
  else if (medianeMs > seuils.decalageMs) tendance = 'en-retard';

  return { tendance, regulier: dispersionMs <= seuils.dispersionMs, medianeMs, dispersionMs };
}
