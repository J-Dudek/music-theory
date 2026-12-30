import { ExerciceParametre } from '../exercices/registre';
import { creerHasard } from '../hasard/hasard';
import { uniteValidee } from '../progression/etapes';
import { composerSeance, QuestionPrevue } from './composer';

/** Assez pour qu'une réussite ne doive rien à la chance, assez peu pour ne pas lasser ⚙️ */
export const QUESTIONS_PAR_PALIER = 5;

/** Ces questions durent jusqu'à une demi-minute : une seule par palier. */
const A_JOUER: ReadonlySet<ExerciceParametre['type']> = new Set([
  'pulsation',
  'frapper-rythme',
  'lire-melodie',
  'dechiffrer',
]);

/** Pêle-mêle d'un niveau : une question à jouer, les autres rapides et les plus variées possible. */
export function composerPalier(
  exercices: readonly ExerciceParametre[],
  graine: number,
): QuestionPrevue[] {
  if (exercices.length === 0) throw new RangeError('Un palier demande au moins un exercice.');
  const melange = creerHasard(graine).melanger(exercices);
  const jouee = melange.find((e) => A_JOUER.has(e.type));
  const rapides = melange.filter((e) => !A_JOUER.has(e.type));
  const premiers = rapides.filter((e, i) => rapides.findIndex((x) => x.type === e.type) === i);
  const autres = rapides.filter((e) => !premiers.includes(e));
  const file = [...(jouee ? [jouee] : []), ...premiers, ...autres];
  // Trop peu d'exercices : les rapides reviennent, avec d'autres questions.
  const reserve = rapides.length > 0 ? rapides : file;
  const retenus = Array.from(
    { length: QUESTIONS_PAR_PALIER },
    (_, i) => file[i] ?? (reserve[(i - file.length) % reserve.length] as ExerciceParametre),
  );
  return composerSeance(
    retenus.map((exercice) => ({ exercice, nombre: 1 })),
    graine,
  );
}

/**
 * Null tant que les questions restantes peuvent encore tout changer. Le score moyen des réponses
 * déjà données dit alors la même chose : le journal n'a pas besoin de retenir le verdict.
 */
export function verdictPalier(scores: readonly number[]): 'reussi' | 'rate' | null {
  const restantes = QUESTIONS_PAR_PALIER - scores.length;
  const acquis = scores.reduce((somme, s) => somme + s, 0);
  if (uniteValidee(acquis / QUESTIONS_PAR_PALIER)) return 'reussi';
  return uniteValidee((acquis + restantes) / QUESTIONS_PAR_PALIER) ? null : 'rate';
}
