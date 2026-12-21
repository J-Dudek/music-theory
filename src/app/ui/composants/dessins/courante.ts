/** Met en valeur l'élément d'indice `courant`, sans redessiner la portée. */
export function marquerCourant(
  elements: readonly (SVGElement | null)[],
  courant: number | null,
): void {
  elements.forEach((el, i) => el?.classList.toggle('est-courante', i === courant));
}

export type Marque = 'jouee' | 'ratee';

/** Garde la trace des notes déjà jouées. */
export function marquerJouees(
  elements: readonly (SVGElement | null)[],
  marques: ReadonlyMap<number, Marque>,
): void {
  elements.forEach((el, i) => {
    el?.classList.toggle('est-jouee', marques.get(i) === 'jouee');
    el?.classList.toggle('est-ratee', marques.get(i) === 'ratee');
  });
}

/** Bande de l'écran où la note en cours se lit bien, au-dessus des boutons collés en bas. */
const HAUT_LISIBLE = 0.1;
const BAS_LISIBLE = 0.55;
const POSITION_VISEE = 0.25;

/** Fait défiler la page quand la note en cours sort de la partie lisible de l'écran. */
export function garderVisible(element: SVGElement): void {
  // Le cadre d'une note déborde beaucoup de son dessin : on se fie à son milieu.
  const { top, height } = element.getBoundingClientRect();
  const milieu = top + height / 2;
  const hauteur = window.innerHeight;
  if (milieu >= HAUT_LISIBLE * hauteur && milieu <= BAS_LISIBLE * hauteur) return;
  const calme = matchMedia('(prefers-reduced-motion: reduce)').matches;
  window.scrollBy({
    top: milieu - POSITION_VISEE * hauteur,
    behavior: calme ? 'instant' : 'smooth',
  });
}
