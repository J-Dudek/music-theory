export interface QuestionARevoir {
  /** Place de la question dans la séance. */
  rang: number;
  essais: number;
}

/** Au-delà, la fin de séance deviendrait plus longue que la séance ⚙️ */
export const REVUES_MAX = 5;
/** Nouveaux essais par question : après, mieux vaut y revenir un autre jour ⚙️ */
const ESSAIS_MAX = 2;

export function aRevoir(reponses: readonly { juste: boolean }[]): QuestionARevoir[] {
  return reponses
    .flatMap(({ juste }, rang) => (juste ? [] : [{ rang, essais: 0 }]))
    .slice(0, REVUES_MAX);
}

/** File après un essai sur sa première question : réussie elle en sort, ratée elle repasse. */
export function apresEssai(file: readonly QuestionARevoir[], juste: boolean): QuestionARevoir[] {
  const [premiere, ...reste] = file;
  if (!premiere || juste || premiere.essais + 1 >= ESSAIS_MAX) return reste;
  return [...reste, { ...premiere, essais: premiere.essais + 1 }];
}
