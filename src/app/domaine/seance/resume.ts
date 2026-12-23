import { TypeExercice } from '../exercices/registre';
import { Resultat, ResultatCompetence } from '../exercices/types';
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

/** On y répond après avoir écouté : le temps mesuré compte surtout celui du son. */
export const ECOUTES: ReadonlySet<ResultatQuestion['type']> = new Set([
  'choisir-rythme',
  'dictee-rythmique',
  'dictee-notes',
  'oreille',
  'mode',
  'metre',
]);

/** Le temps y mesure une écoute ou une réflexion, pas un réflexe : seule l'exactitude compte. */
const sansVitesse = (type: ResultatQuestion['type'], id: string): boolean =>
  ECOUTES.has(type) || type === 'ordre' || id.startsWith('oreille:') || id.startsWith('rythme:');

/**
 * Compétences d'une question, sans le temps quand il ne dit rien de l'aisance. Le tri se fait à la
 * lecture du journal, dont les lignes ne changent jamais : les anciennes séances en profitent.
 */
export function competencesMesurees({ type, resultat }: ResultatQuestion): ResultatCompetence[] {
  return resultat.competences.map((c) =>
    sansVitesse(type, c.id) ? { id: c.id, reussi: c.reussi } : c,
  );
}

const moyenne = (valeurs: readonly number[]): number =>
  valeurs.reduce((somme, v) => somme + v, 0) / valeurs.length;

export function resumerSeance(resultats: readonly ResultatQuestion[]): ResumeSeance {
  if (resultats.length === 0) throw new RangeError('Une séance sans résultat ne se résume pas.');
  const temps = resultats.flatMap((r) =>
    competencesMesurees(r).flatMap(({ id, tempsMs }) =>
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
