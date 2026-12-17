const XP_LECON = 10; // ⚙️
const XP_BONUS_SCORE = 5; // ⚙️
const SEUIL_BONUS_SCORE = 0.9; // ⚙️
const XP_COMPETENCE_MAITRISEE = 10; // ⚙️

export function xpLecon({
  score,
  nouvellesMaitrisees,
}: {
  score: number;
  nouvellesMaitrisees: number;
}): number {
  if (score < 0 || score > 1) throw new RangeError('Le score est compris entre 0 et 1.');
  if (!Number.isInteger(nouvellesMaitrisees) || nouvellesMaitrisees < 0) {
    throw new RangeError('Le nombre de compétences maîtrisées est un entier positif.');
  }
  return (
    XP_LECON +
    (score >= SEUIL_BONUS_SCORE ? XP_BONUS_SCORE : 0) +
    XP_COMPETENCE_MAITRISEE * nouvellesMaitrisees
  );
}
