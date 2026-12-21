import { TypeExercice } from '../exercices/registre';
import { Resultat } from '../exercices/types';
import { mediane } from '../rythme/statistiques';

export interface ResultatQuestion {
  /** `jouer-note` se travaille hors du parcours : aucune leçon n'impose d'instrument ni de micro. */
  type: TypeExercice | 'jouer-note';
  resultat: Resultat;
}

export interface ResumeSeance {
  score: number;
  /** Temps médian par note lue ; null si la séance n'en fait lire aucune. */
  tempsMedianMs: number | null;
  /** Score moyen des exercices de frappe ; null si la séance n'en contient pas. */
  rythme: number | null;
}

const FRAPPES: ReadonlySet<ResultatQuestion['type']> = new Set(['pulsation', 'frapper-rythme']);

const moyenne = (valeurs: readonly number[]): number =>
  valeurs.reduce((somme, v) => somme + v, 0) / valeurs.length;

export function resumerSeance(resultats: readonly ResultatQuestion[]): ResumeSeance {
  if (resultats.length === 0) throw new RangeError('Une séance sans résultat ne se résume pas.');
  const temps = resultats.flatMap(({ resultat }) =>
    resultat.competences.flatMap(({ id, tempsMs }) =>
      id.startsWith('note:') && tempsMs !== undefined ? [tempsMs] : [],
    ),
  );
  const frappes = resultats
    .filter(({ type }) => FRAPPES.has(type))
    .map(({ resultat }) => resultat.score);
  return {
    score: moyenne(resultats.map(({ resultat }) => resultat.score)),
    tempsMedianMs: temps.length === 0 ? null : mediane(temps),
    rythme: frappes.length === 0 ? null : moyenne(frappes),
  };
}
