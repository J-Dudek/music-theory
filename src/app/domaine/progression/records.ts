import { SeanceDatee } from './statistiques';

export interface Records {
  /** Plus longue suite de questions réussies, séances mises bout à bout dans l'ordre. */
  meilleureSerie: number;
  seancesSansFaute: number;
  seances: number;
}

/** Une question compte comme réussie quand elle a eu tous ses points. */
const reussie = (score: number) => score >= 1;

export function records(seances: readonly SeanceDatee[]): Records {
  let serie = 0;
  let meilleureSerie = 0;
  let seancesSansFaute = 0;
  for (const s of [...seances].sort((a, b) => a.jour - b.jour)) {
    let sansFaute = s.resultats.length > 0;
    for (const { resultat } of s.resultats) {
      if (reussie(resultat.score)) {
        serie++;
        meilleureSerie = Math.max(meilleureSerie, serie);
      } else {
        serie = 0;
        sansFaute = false;
      }
    }
    if (sansFaute) seancesSansFaute++;
  }
  return { meilleureSerie, seancesSansFaute, seances: seances.length };
}
