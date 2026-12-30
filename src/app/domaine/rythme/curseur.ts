/**
 * Rang de la note à montrer à cet instant : on passe à la suivante `margeMs` avant qu'elle tombe,
 * mais jamais avant la moitié du chemin, sinon une croche s'effacerait au moment de la jouer.
 */
export function noteCourante(attendusMs: readonly number[], ms: number, margeMs: number): number {
  const atteintes = attendusMs.filter((attendu, i) => {
    const intervalle = attendu - (attendusMs[i - 1] ?? -Infinity);
    return ms >= attendu - Math.min(margeMs, intervalle / 2);
  });
  return Math.max(atteintes.length - 1, 0);
}
