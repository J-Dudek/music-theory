import { Armure, signeAffiche } from '../../domaine/notes/armure';
import { Cle, hauteurAPosition } from '../../domaine/notes/cle';
import { Hauteur } from '../../domaine/notes/hauteur';
import {
  ALTERATION_LARGEUR,
  ARMURE_VEXFLOW,
  CLE_LARGEUR,
  CLE_VEXFLOW,
  MARGE,
  noteDe,
  preparer,
} from './dessins-surface';

/** Écart entre deux lignes de portée, en unités VexFlow. */
const INTERLIGNE = 10;
const MARQUES_PX = 36;
/** Place d'une ronde isolée, en unités VexFlow. */
const NOTE_MIN = 42;

/**
 * Quelques notes isolées (rondes) sur une portée, sans chiffrage : à lire, pas à toucher.
 * Si elles ne tiennent pas sur une ligne, elles continuent sur la suivante.
 */
export async function dessinerNotes(
  conteneur: HTMLElement,
  hauteurs: readonly Hauteur[],
  {
    cle,
    largeurPx,
    echelle,
    armure = 0,
  }: { cle: Cle; largeurPx: number; echelle: number; armure?: Armure },
): Promise<(SVGElement | null)[]> {
  const largeur = largeurPx / echelle;
  const parLigne = Math.max(
    1,
    Math.min(
      hauteurs.length,
      Math.floor(
        (largeur - 2 * MARGE - CLE_LARGEUR - ALTERATION_LARGEUR * Math.abs(armure)) / NOTE_MIN,
      ),
    ),
  );
  const lignes = Math.max(1, Math.ceil(hauteurs.length / parLigne));
  const hauteurLigne = 110;
  const { vf, contexte } = await preparer(
    conteneur,
    largeurPx,
    lignes * hauteurLigne + 20,
    echelle,
  );
  const elements: (SVGElement | null)[] = [];
  for (let ligne = 0; ligne < lignes; ligne++) {
    const portee = new vf.Stave(MARGE, 15 + ligne * hauteurLigne, largeur - 2 * MARGE).addClef(
      CLE_VEXFLOW[cle],
    );
    if (armure !== 0) portee.addKeySignature(ARMURE_VEXFLOW[armure]);
    portee.setContext(contexte).draw();
    const notes = hauteurs
      .slice(ligne * parLigne, (ligne + 1) * parLigne)
      .map((h) => noteDe(vf, h, cle, 'w', signeAffiche(h, armure)));
    if (notes.length === 0) continue;
    vf.Formatter.FormatAndDraw(contexte, portee, notes);
    elements.push(...notes.map((n) => n.getSVGElement() ?? null));
  }
  return elements;
}

export interface PositionDessinee {
  position: number;
  /** Centre de la position, en pixels CSS depuis le haut du dessin. */
  yPx: number;
}

/**
 * Portée vide dont chaque ligne et interligne se touche. Les positions hors de la portée
 * ont un repère de ligne supplémentaire, en pointillés.
 */
export async function dessinerPositions(
  conteneur: HTMLElement,
  {
    cle,
    min,
    max,
    largeurPx,
    echelle,
    note,
    avecCle = true,
  }: {
    cle: Cle;
    min: number;
    max: number;
    largeurPx: number;
    echelle: number;
    note?: number;
    avecCle?: boolean;
  },
): Promise<PositionDessinee[]> {
  // Juste la place de la portée, de sa clé et des positions à toucher : sur un téléphone,
  // tout doit tenir à l'écran sans défiler.
  const haut = Math.max(max, 8);
  const bas = Math.min(min, avecCle ? -2 : 0);
  // y(p) = y0 + 80 - 5p : la 1re ligne (p = 0) est 4 interlignes sous la ligne du haut.
  const y0 = (INTERLIGNE / 2) * (haut + 1) - 8 * INTERLIGNE;
  const yDe = (p: number) => y0 + 8 * INTERLIGNE - (INTERLIGNE / 2) * p;
  const hauteur = yDe(bas) + INTERLIGNE / 2;
  const largeur = largeurPx / echelle;
  const { vf, contexte, svg } = await preparer(conteneur, largeurPx, hauteur, echelle);
  // Place à droite pour les marques ✓ et ✗, hors de la portée.
  const portee = new vf.Stave(1, y0, largeur - 2 - MARQUES_PX / echelle);
  // Clé réduite : à cette échelle, une clé normale couvrirait la moitié des positions.
  if (avecCle) portee.addClef(CLE_VEXFLOW[cle], 'small');
  portee.setContext(contexte).draw();

  const debut = portee.getNoteStartX();
  const milieu = (debut + portee.getX() + portee.getWidth()) / 2;
  for (let p = min; p <= max; p++) {
    if (p % 2 !== 0 || (p >= 0 && p <= 8)) continue;
    const repere = document.createElementNS('http://www.w3.org/2000/svg', 'line');
    repere.setAttribute('class', 'repere-ligne');
    repere.setAttribute('x1', String(milieu - 1.3 * INTERLIGNE));
    repere.setAttribute('x2', String(milieu + 1.3 * INTERLIGNE));
    repere.setAttribute('y1', String(yDe(p)));
    repere.setAttribute('y2', String(yDe(p)));
    svg.appendChild(repere);
  }
  if (note !== undefined) {
    const groupe = contexte.openGroup('note-placee') as SVGGElement;
    vf.Formatter.FormatAndDraw(contexte, portee, [
      noteDe(vf, hauteurAPosition(note, cle), cle, 'w'),
    ]);
    contexte.closeGroup();
    // Sur une portée étroite, VexFlow déborde : on centre la note entre la clé et la fin.
    const { x, width } = groupe.getBBox();
    groupe.setAttribute('transform', `translate(${milieu - x - width / 2} 0)`);
  }

  const positions: PositionDessinee[] = [];
  for (let p = max; p >= min; p--) positions.push({ position: p, yPx: yDe(p) * echelle });
  return positions;
}
