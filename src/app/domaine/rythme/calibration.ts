import { ecartType, mediane } from './statistiques';

/**
 * Au-delà, la médiane de 16 frappes varie de ±15 ms d'une calibration à l'autre :
 * trop pour la fenêtre de 90 ms des niveaux avancés.
 */
export const DISPERSION_MAX_CALIBRATION_MS = 40;

export interface ResultatCalibration {
  /** Écart médian : la médiane ignore les quelques frappes ratées. */
  compensationMs: number;
  dispersionMs: number;
  nombre: number;
  ecarts: number[];
  /** Faux si les frappes sont trop irrégulières pour en tirer une compensation. */
  fiable: boolean;
}

export function calibrer(
  {
    clics,
    frappes,
  }: {
    clics: readonly number[];
    frappes: readonly number[];
  },
  { dispersionMaxMs = DISPERSION_MAX_CALIBRATION_MS }: { dispersionMaxMs?: number } = {},
): ResultatCalibration {
  if (clics.length === 0 || frappes.length === 0) {
    throw new RangeError('La calibration demande au moins un clic et une frappe.');
  }
  if (dispersionMaxMs < 0) {
    throw new RangeError('Le seuil de dispersion doit être positif.');
  }
  const ecarts = ecartsAuPlusProche(clics, frappes);
  const dispersionMs = ecartType(ecarts);
  return {
    compensationMs: mediane(ecarts),
    dispersionMs,
    nombre: ecarts.length,
    ecarts,
    fiable: dispersionMs <= dispersionMaxMs,
  };
}

/** Écart de chaque instant au repère le plus proche (négatif = avant le repère). */
export function ecartsAuPlusProche(
  reperes: readonly number[],
  instants: readonly number[],
): number[] {
  if (reperes.length === 0 && instants.length > 0) {
    throw new RangeError('Aucun repère pour mesurer les écarts.');
  }
  return instants.map(
    (instant) =>
      instant -
      reperes.reduce((proche, repere) =>
        Math.abs(repere - instant) < Math.abs(proche - instant) ? repere : proche,
      ),
  );
}
