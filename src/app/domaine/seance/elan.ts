/** Bonnes réponses d'affilée où l'élan se voit, puis grandit ⚙️ */
const PALIERS = [3, 5, 10] as const;

type Reponses = readonly { juste: boolean }[];

export function serieEnCours(reponses: Reponses): number {
  return reponses.length - 1 - reponses.map((r) => r.juste).lastIndexOf(false);
}

export function meilleureSerie(reponses: Reponses): number {
  return Math.max(0, ...reponses.map((_, i) => serieEnCours(reponses.slice(0, i + 1))));
}

/** 0 : rien à montrer ; de 1 à 3 : de plus en plus vif. */
export function palierDElan(serie: number): number {
  return PALIERS.filter((p) => serie >= p).length;
}
