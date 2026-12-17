export function mediane(valeurs: readonly number[]): number {
  if (valeurs.length === 0) throw new RangeError('Médiane d’une série vide.');
  const triees = [...valeurs].sort((a, b) => a - b);
  const milieu = Math.floor(triees.length / 2);
  return triees.length % 2 === 1
    ? (triees[milieu] as number)
    : ((triees[milieu - 1] as number) + (triees[milieu] as number)) / 2;
}

export function ecartType(valeurs: readonly number[]): number {
  if (valeurs.length === 0) throw new RangeError('Écart-type d’une série vide.');
  const moyenne = valeurs.reduce((somme, v) => somme + v, 0) / valeurs.length;
  const variance = valeurs.reduce((somme, v) => somme + (v - moyenne) ** 2, 0) / valeurs.length;
  return Math.sqrt(variance);
}

export interface ClasseHistogramme {
  debutMs: number;
  finMs: number;
  effectif: number;
}

export interface Histogramme {
  classes: ClasseHistogramme[];
  enDessous: number;
  auDessus: number;
}

/** Classes [début, fin[ de −limite à +limite ; les écarts hors limites sont comptés à part. */
export function histogramme(
  ecarts: readonly number[],
  { largeurMs, limiteMs }: { largeurMs: number; limiteMs: number },
): Histogramme {
  if (largeurMs <= 0 || limiteMs <= 0 || limiteMs % largeurMs !== 0) {
    throw new RangeError('La limite doit être un multiple positif de la largeur de classe.');
  }
  const nombreClasses = (2 * limiteMs) / largeurMs;
  const classes = Array.from({ length: nombreClasses }, (_, i) => ({
    debutMs: -limiteMs + i * largeurMs,
    finMs: -limiteMs + (i + 1) * largeurMs,
    effectif: 0,
  }));
  let enDessous = 0;
  let auDessus = 0;
  for (const ecart of ecarts) {
    if (ecart < -limiteMs) enDessous++;
    else if (ecart >= limiteMs) auDessus++;
    else (classes[Math.floor((ecart + limiteMs) / largeurMs)] as ClasseHistogramme).effectif++;
  }
  return { classes, enDessous, auDessus };
}
