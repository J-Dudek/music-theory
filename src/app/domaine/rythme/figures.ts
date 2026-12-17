import { Hauteur, hauteur } from '../notes/hauteur';
import { BLANCHE, Duree, egales, NOIRE, pointee, RONDE } from './duree';
import { Evenement } from './mesure';

export type Figure =
  'ronde' | 'blanche' | 'blanche-pointee' | 'noire' | 'pause' | 'demi-pause' | 'soupir';

export const FIGURES: Record<Figure, { duree: Duree; silence: boolean }> = {
  ronde: { duree: RONDE, silence: false },
  blanche: { duree: BLANCHE, silence: false },
  'blanche-pointee': { duree: pointee(BLANCHE), silence: false },
  noire: { duree: NOIRE, silence: false },
  pause: { duree: RONDE, silence: true },
  'demi-pause': { duree: BLANCHE, silence: true },
  soupir: { duree: NOIRE, silence: true },
};

/** Les rythmes seuls s'écrivent sur la ligne du milieu de la clé de sol. */
export const HAUTEUR_RYTHME: Hauteur = hauteur('si', 3);

export function evenementDe(figure: Figure, h: Hauteur = HAUTEUR_RYTHME): Evenement {
  const { duree, silence } = FIGURES[figure];
  return silence ? { type: 'silence', duree } : { type: 'note', hauteur: h, duree };
}

export function figureDe(evenement: Evenement): Figure | null {
  const silence = evenement.type === 'silence';
  const trouvee = (Object.keys(FIGURES) as Figure[]).find(
    (f) => FIGURES[f].silence === silence && egales(FIGURES[f].duree, evenement.duree),
  );
  return trouvee ?? null;
}
