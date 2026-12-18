/** Met en valeur l'élément d'indice `courant`, sans redessiner la portée. */
export function marquerCourant(
  elements: readonly (SVGElement | null)[],
  courant: number | null,
): void {
  elements.forEach((el, i) => el?.classList.toggle('est-courante', i === courant));
}
