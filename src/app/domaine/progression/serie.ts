import { dateCivile, lundi, semaine } from './calendrier';

export interface Activite {
  /** Jour depuis le 1er janvier 1970, dans le fuseau de l'utilisateur. */
  jour: number;
  minutes: number;
}

export interface ObjectifHebdo {
  minutesParJour: number;
  joursParSemaine: number;
}

/** Comme pour les semaines ISO, une semaine appartient au mois de son jeudi. */
function moisDe(numeroSemaine: number): number {
  const { annee, mois } = dateCivile(lundi(numeroSemaine) + 3);
  return annee * 12 + mois;
}

/**
 * Semaines consécutives où l'objectif est atteint. Une semaine manquée par mois est
 * pardonnée (pause), sans compter dans la série ; la semaine en cours ne la casse pas.
 */
export function serie(
  activites: readonly Activite[],
  { minutesParJour, joursParSemaine }: ObjectifHebdo,
  aujourdhui: number,
): { semaines: number; pauses: number } {
  if (
    minutesParJour <= 0 ||
    !Number.isInteger(joursParSemaine) ||
    joursParSemaine < 1 ||
    joursParSemaine > 7
  ) {
    throw new RangeError('Objectif impossible.');
  }
  const minutesDuJour = new Map<number, number>();
  for (const { jour, minutes } of activites) {
    if (jour <= aujourdhui) minutesDuJour.set(jour, (minutesDuJour.get(jour) ?? 0) + minutes);
  }
  if (minutesDuJour.size === 0) return { semaines: 0, pauses: 0 };

  const joursReussis = new Map<number, number>();
  for (const [jour, minutes] of minutesDuJour) {
    if (minutes >= minutesParJour) {
      joursReussis.set(semaine(jour), (joursReussis.get(semaine(jour)) ?? 0) + 1);
    }
  }
  const atteinte = (s: number) => (joursReussis.get(s) ?? 0) >= joursParSemaine;

  const courante = semaine(aujourdhui);
  const premiere = semaine(Math.min(...minutesDuJour.keys()));
  let semaines = atteinte(courante) ? 1 : 0;
  let pauses = 0;
  // Une pause ne compte que si une semaine réussie la précède.
  let pausesEnAttente = 0;
  const moisDejaPardonnes = new Set<number>();
  for (let s = courante - 1; s >= premiere; s--) {
    if (atteinte(s)) {
      semaines++;
      pauses += pausesEnAttente;
      pausesEnAttente = 0;
      continue;
    }
    const mois = moisDe(s);
    if (moisDejaPardonnes.has(mois)) break;
    moisDejaPardonnes.add(mois);
    pausesEnAttente++;
  }
  return { semaines, pauses };
}

/** Jours de la semaine en cours où les minutes visées sont atteintes. */
export function joursReussis(
  activites: readonly Activite[],
  { minutesParJour }: ObjectifHebdo,
  aujourdhui: number,
): number {
  const courante = semaine(aujourdhui);
  const minutesDuJour = new Map<number, number>();
  for (const { jour, minutes } of activites) {
    if (semaine(jour) === courante && jour <= aujourdhui) {
      minutesDuJour.set(jour, (minutesDuJour.get(jour) ?? 0) + minutes);
    }
  }
  return [...minutesDuJour.values()].filter((m) => m >= minutesParJour).length;
}
