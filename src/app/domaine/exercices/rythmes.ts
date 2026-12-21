import { Hasard } from '../hasard/hasard';
import { additionner, comparer, Duree, duree, egales } from '../rythme/duree';
import { evenementsDe, Figure, figureAdmise, FIGURES } from '../rythme/figures';
import { Chiffrage, dureeMesure, estCompose, Evenement } from '../rythme/mesure';

export interface ParamsRythme {
  chiffrage: Chiffrage;
  mesures: number;
  figures: readonly Figure[];
  /** Une liaison de prolongation enjambe une barre de mesure (2 mesures au moins). */
  liaisons?: boolean;
}

const ESSAIS_PAR_MESURE = 50;
const ESSAIS_LIAISON = 50;

/** Une syncope part d'un temps fort : ailleurs, elle cacherait le milieu de la mesure. */
function bienPlacee(figure: Figure, debut: Duree): boolean {
  return figure !== 'syncope' || (debut.num * 2) % debut.den === 0;
}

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
        (f) =>
          bienPlacee(f, remplie) && comparer(additionner(remplie, FIGURES[f].duree), pleine) <= 0,
      );
      if (possibles.length === 0) break;
      const figure = hasard.choisir(possibles);
      mesure.push(figure);
      remplie = additionner(remplie, FIGURES[figure].duree);
    }
    // Une mesure qui ne serait que silence n'apprend rien à frapper.
    if (egales(remplie, pleine) && mesure.some((f) => !FIGURES[f].silence)) {
      return mesure.flatMap((f) => evenementsDe(f));
    }
  }
  throw new RangeError('Ces figures ne remplissent pas une mesure avec au moins une note.');
}

/** Rythme mesure par mesure, avec au moins une note par mesure, lié si demandé. */
export function genererRythme(
  hasard: Hasard,
  { chiffrage, mesures, figures, liaisons = false }: ParamsRythme,
): Evenement[] {
  if (!Number.isInteger(mesures) || mesures < 1) throw new RangeError('Au moins une mesure.');
  if (figures.length === 0) throw new RangeError('Au moins une figure.');
  const etrangere = figures.find((f) => !figureAdmise(f, estCompose(chiffrage)));
  if (etrangere) {
    throw new RangeError(`${etrangere} ne va pas à ${chiffrage.temps}/${chiffrage.unite}.`);
  }
  if (liaisons && mesures < 2) throw new RangeError('Une liaison demande deux mesures.');
  // La pause remplit à elle seule une mesure entière : elle se place à part.
  const pause = figures.includes('pause') && egales(FIGURES.pause.duree, dureeMesure(chiffrage));
  const remplissage = figures.filter((f) => f !== 'pause');
  if (remplissage.length === 0) throw new RangeError('La pause seule ne fait pas un rythme.');
  for (let essai = 0; essai < (liaisons ? ESSAIS_LIAISON : 1); essai++) {
    const parMesure = Array.from({ length: mesures }, () =>
      genererMesure(hasard, chiffrage, remplissage),
    );
    // Jamais sur la première mesure : on commence toujours par frapper.
    if (pause && mesures >= 2 && hasard.entier(0, 1) === 1) {
      parMesure[hasard.entier(1, mesures - 1)] = evenementsDe('pause');
    }
    if (!liaisons) return parMesure.flat();
    // Barres où une note finit une mesure et une note commence la suivante.
    const barres = parMesure
      .slice(0, -1)
      .map((m, i) => i)
      .filter(
        (i) => parMesure[i]?.at(-1)?.type === 'note' && parMesure[i + 1]?.[0]?.type === 'note',
      );
    if (barres.length === 0) continue;
    const barre = hasard.choisir(barres);
    const mesure = parMesure[barre] as Evenement[];
    const derniere = mesure.at(-1) as Extract<Evenement, { type: 'note' }>;
    mesure[mesure.length - 1] = { ...derniere, lieeASuivante: true };
    return parMesure.flat();
  }
  throw new RangeError('Ces figures ne permettent pas de lier deux mesures.');
}

/** Même écriture rythmique, liaisons comprises, quelle que soit la hauteur des notes. */
export function memeRythme(a: readonly Evenement[], b: readonly Evenement[]): boolean {
  return (
    a.length === b.length &&
    a.every((e, i) => {
      const autre = b[i] as Evenement;
      return (
        e.type === autre.type &&
        egales(e.duree, autre.duree) &&
        (e.type === 'note' && e.lieeASuivante) === (autre.type === 'note' && autre.lieeASuivante)
      );
    })
  );
}
