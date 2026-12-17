import { Cle, hauteurAPosition } from '../../domaine/notes/cle';
import { Hauteur } from '../../domaine/notes/hauteur';
import { Duree, egales, BLANCHE, NOIRE, RONDE } from '../../domaine/rythme/duree';
import { Chiffrage, decouperEnMesures, Evenement } from '../../domaine/rythme/mesure';
import { chargerVexflow, cleVexflow, ModuleVexflow } from './portee-vexflow';

/** Écart entre deux lignes de portée, en unités VexFlow. */
const INTERLIGNE = 10;
const MARGE = 4;
const MARQUES_PX = 36;

const CLE_VEXFLOW: Record<Cle, string> = { sol: 'treble', fa: 'bass' };

interface Surface {
  vf: ModuleVexflow;
  contexte: ReturnType<InstanceType<ModuleVexflow['Renderer']>['getContext']>;
  svg: SVGSVGElement;
}

async function preparer(
  conteneur: HTMLElement,
  largeurPx: number,
  hauteurUnites: number,
  echelle: number,
): Promise<Surface> {
  const vf = await chargerVexflow();
  conteneur.replaceChildren();
  const renderer = new vf.Renderer(conteneur as HTMLDivElement, vf.Renderer.Backends.SVG);
  renderer.resize(largeurPx, Math.ceil(hauteurUnites * echelle));
  const contexte = renderer.getContext();
  contexte.scale(echelle, echelle);
  // La couleur vient du CSS (color), pour suivre le thème clair ou sombre.
  contexte.setFillStyle('currentColor');
  contexte.setStrokeStyle('currentColor');
  const svg = conteneur.querySelector('svg') as SVGSVGElement;
  svg.setAttribute('aria-hidden', 'true');
  return { vf, contexte, svg };
}

function noteDe(vf: ModuleVexflow, h: Hauteur, cle: Cle, duree: string) {
  const note = new vf.StaveNote({ keys: [cleVexflow(h)], duration: duree, clef: CLE_VEXFLOW[cle] });
  if (h.alteration !== 0) note.addModifier(new vf.Accidental(h.alteration > 0 ? '#' : 'b'), 0);
  return note;
}

/** Quelques notes isolées (rondes) sur une portée, sans chiffrage : à lire, pas à toucher. */
export async function dessinerNotes(
  conteneur: HTMLElement,
  hauteurs: readonly Hauteur[],
  { cle, largeurPx, echelle }: { cle: Cle; largeurPx: number; echelle: number },
): Promise<void> {
  const largeur = largeurPx / echelle;
  const hauteur = 130;
  const { vf, contexte } = await preparer(conteneur, largeurPx, hauteur, echelle);
  const portee = new vf.Stave(MARGE, 15, largeur - 2 * MARGE).addClef(CLE_VEXFLOW[cle]);
  portee.setContext(contexte).draw();
  vf.Formatter.FormatAndDraw(
    contexte,
    portee,
    hauteurs.map((h) => noteDe(vf, h, cle, 'w')),
  );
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
  const haut = Math.max(max, 10);
  const bas = Math.min(min, -2);
  // y(p) = y0 + 80 - 5p : la 1re ligne (p = 0) est 4 interlignes sous la ligne du haut.
  const y0 = (INTERLIGNE / 2) * haut - 70;
  const yDe = (p: number) => y0 + 8 * INTERLIGNE - (INTERLIGNE / 2) * p;
  const hauteur = yDe(bas) + INTERLIGNE;
  const largeur = largeurPx / echelle;
  const { vf, contexte, svg } = await preparer(conteneur, largeurPx, hauteur, echelle);
  // Place à droite pour les marques ✓ et ✗, hors de la portée.
  const portee = new vf.Stave(MARGE, y0, largeur - 2 * MARGE - MARQUES_PX / echelle);
  // Clé réduite : à cette échelle, une clé normale couvrirait la moitié des positions.
  if (avecCle) portee.addClef(CLE_VEXFLOW[cle], 'small');
  portee.setContext(contexte).draw();

  const debut = portee.getNoteStartX();
  const milieu = (debut + portee.getX() + portee.getWidth()) / 2;
  for (let p = min; p <= max; p++) {
    if (p % 2 !== 0 || (p >= 0 && p <= 8)) continue;
    const repere = document.createElementNS('http://www.w3.org/2000/svg', 'line');
    repere.setAttribute('class', 'repere-ligne');
    repere.setAttribute('x1', String(milieu - 3 * INTERLIGNE));
    repere.setAttribute('x2', String(milieu + 3 * INTERLIGNE));
    repere.setAttribute('y1', String(yDe(p)));
    repere.setAttribute('y2', String(yDe(p)));
    svg.appendChild(repere);
  }
  if (note !== undefined) {
    // Des notes fantômes de part et d'autre centrent la réponse sur la portée.
    vf.Formatter.FormatAndDraw(contexte, portee, [
      new vf.GhostNote('w'),
      noteDe(vf, hauteurAPosition(note, cle), cle, 'w'),
      new vf.GhostNote('w'),
    ]);
  }

  const positions: PositionDessinee[] = [];
  for (let p = max; p >= min; p--) positions.push({ position: p, yPx: yDe(p) * echelle });
  return positions;
}

function dureeVexflow(d: Duree, silence: boolean): string {
  const base = egales(d, RONDE) ? 'w' : egales(d, BLANCHE) ? 'h' : egales(d, NOIRE) ? 'q' : null;
  const pointee =
    base === null
      ? egales(d, { num: 3, den: 4 })
        ? 'hd'
        : egales(d, { num: 3, den: 8 })
          ? 'qd'
          : null
      : base;
  if (pointee === null) throw new RangeError(`Durée non dessinable : ${d.num}/${d.den}.`);
  return pointee + (silence ? 'r' : '');
}

/** Un rythme sur une ligne, mesure par mesure, notes sur la ligne du milieu. */
export async function dessinerRythme(
  conteneur: HTMLElement,
  chiffrage: Chiffrage,
  evenements: readonly Evenement[],
  { largeurPx, echelle }: { largeurPx: number; echelle: number },
): Promise<void> {
  const decoupage = decouperEnMesures(evenements, chiffrage);
  if (!decoupage.ok) throw new RangeError('Rythme incomplet.');
  const largeur = largeurPx / echelle;
  const { vf, contexte } = await preparer(conteneur, largeurPx, 110, echelle);
  const largeurMesure = (largeur - 2 * MARGE) / decoupage.mesures.length;
  decoupage.mesures.forEach((mesure, i) => {
    const portee = new vf.Stave(MARGE + i * largeurMesure, 5, largeurMesure);
    if (i === 0) portee.addTimeSignature(`${chiffrage.temps}/${chiffrage.unite}`);
    if (i === decoupage.mesures.length - 1) portee.setEndBarType(vf.BarlineType.END);
    portee.setContext(contexte).draw();
    const notes = mesure.map((e) => {
      const dot = e.duree.num === 3;
      const note = new vf.StaveNote({
        keys: [e.type === 'note' ? cleVexflow(e.hauteur) : e.duree.den === 1 ? 'd/5' : 'b/4'],
        duration: dureeVexflow(e.duree, e.type === 'silence'),
      });
      if (dot) vf.Dot.buildAndAttach([note], { all: true });
      return note;
    });
    vf.Formatter.FormatAndDraw(contexte, portee, notes);
  });
}
