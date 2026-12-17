import { Hasard } from '../hasard/hasard';
import { additionner, comparer, duree, egales } from '../rythme/duree';
import { evenementDe, Figure, FIGURES } from '../rythme/figures';
import { Chiffrage, dureeMesure, Evenement } from '../rythme/mesure';

export interface ParamsRythme {
  chiffrage: Chiffrage;
  mesures: number;
  figures: readonly Figure[];
}

const ESSAIS_PAR_MESURE = 50;

function genererMesure(
  hasard: Hasard,
  chiffrage: Chiffrage,
  figures: readonly Figure[],
): Evenement[] {
  const pleine = dureeMesure(chiffrage);
  for (let essai = 0; essai < ESSAIS_PAR_MESURE; essai++) {
    const mesure: Figure[] = [];
    let remplie = duree(0, 1);
    for (;;) {
      const possibles = figures.filter(
        (f) => comparer(additionner(remplie, FIGURES[f].duree), pleine) <= 0,
      );
      if (possibles.length === 0) break;
      const figure = hasard.choisir(possibles);
      mesure.push(figure);
      remplie = additionner(remplie, FIGURES[figure].duree);
    }
    // Une mesure qui ne serait que silence n'apprend rien à frapper.
    if (egales(remplie, pleine) && mesure.some((f) => !FIGURES[f].silence)) {
      return mesure.map((f) => evenementDe(f));
    }
  }
  throw new RangeError('Ces figures ne remplissent pas une mesure avec au moins une note.');
}

/** Rythme sans liaison, mesure par mesure, avec au moins une note par mesure. */
export function genererRythme(
  hasard: Hasard,
  { chiffrage, mesures, figures }: ParamsRythme,
): Evenement[] {
  if (!Number.isInteger(mesures) || mesures < 1) throw new RangeError('Au moins une mesure.');
  if (figures.length === 0) throw new RangeError('Au moins une figure.');
  return Array.from({ length: mesures }, () => genererMesure(hasard, chiffrage, figures)).flat();
}

/** Même écriture rythmique, quelle que soit la hauteur des notes. */
export function memeRythme(a: readonly Evenement[], b: readonly Evenement[]): boolean {
  return (
    a.length === b.length &&
    a.every((e, i) => {
      const autre = b[i] as Evenement;
      return e.type === autre.type && egales(e.duree, autre.duree);
    })
  );
}
