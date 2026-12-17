/**
 * Les jours sont des entiers comptés depuis le 1er janvier 1970, dans le fuseau de
 * l'utilisateur : l'horloge et le fuseau restent hors du domaine.
 */
export interface DateCivile {
  annee: number;
  mois: number;
  jour: number;
}

/** Algorithme « days_from_civil » inversé de H. Hinnant, en arithmétique entière. */
export function dateCivile(numero: number): DateCivile {
  if (!Number.isInteger(numero)) throw new RangeError('Le jour doit être un entier.');
  const z = numero + 719468;
  const ere = Math.floor(z / 146097);
  const jourDeLEre = z - ere * 146097;
  const anneeDeLEre = Math.floor(
    (jourDeLEre -
      Math.floor(jourDeLEre / 1460) +
      Math.floor(jourDeLEre / 36524) -
      Math.floor(jourDeLEre / 146096)) /
      365,
  );
  const jourDeLAnnee =
    jourDeLEre - (365 * anneeDeLEre + Math.floor(anneeDeLEre / 4) - Math.floor(anneeDeLEre / 100));
  const moisDepuisMars = Math.floor((5 * jourDeLAnnee + 2) / 153);
  const mois = moisDepuisMars < 10 ? moisDepuisMars + 3 : moisDepuisMars - 9;
  return {
    annee: anneeDeLEre + ere * 400 + (mois <= 2 ? 1 : 0),
    mois,
    jour: jourDeLAnnee - Math.floor((153 * moisDepuisMars + 2) / 5) + 1,
  };
}

/** Numéro de semaine, du lundi au dimanche (le 1er janvier 1970 était un jeudi). */
export function semaine(jour: number): number {
  return Math.floor((jour + 3) / 7);
}

export function lundi(numeroSemaine: number): number {
  return 7 * numeroSemaine - 3;
}
