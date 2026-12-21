import { Armure, signeAffiche, Signe } from '../../domaine/notes/armure';
import { Cle, hauteurAPosition } from '../../domaine/notes/cle';
import { Hauteur } from '../../domaine/notes/hauteur';
import {
  BLANCHE,
  CROCHE,
  DOUBLE_CROCHE,
  Duree,
  duree,
  egales,
  NOIRE,
  pointee as pointee_,
  RONDE,
} from '../../domaine/rythme/duree';
import { Chiffrage, decouperEnMesures, estCompose, Evenement } from '../../domaine/rythme/mesure';
import { chargerVexflow, cleVexflow, ModuleVexflow, suivreLeTexte } from './portee-vexflow';

/** Écart entre deux lignes de portée, en unités VexFlow. */
const INTERLIGNE = 10;
const MARGE = 4;
const MARQUES_PX = 36;
/** Place d'une mesure, en unités VexFlow : un socle, plus un peu par figure. */
const MESURE_MIN = 30;
const PAR_EVENEMENT = 24;
/** Le « 3 » d'un triolet descend sous les poutres. */
const PLACE_TRIOLET = 20;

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
  suivreLeTexte(contexte);
  const svg = conteneur.querySelector('svg') as SVGSVGElement;
  svg.setAttribute('aria-hidden', 'true');
  return { vf, contexte, svg };
}

const SIGNE_VEXFLOW: Record<Signe, string> = { diese: '#', bemol: 'b', becarre: 'n' };
const ARMURE_VEXFLOW: Record<Armure, string> = {
  [-3]: 'Eb',
  [-2]: 'Bb',
  [-1]: 'F',
  0: 'C',
  1: 'G',
  2: 'D',
  3: 'A',
};

function noteDe(vf: ModuleVexflow, h: Hauteur, cle: Cle, duree: string, armure: Armure = 0) {
  const note = new vf.StaveNote({ keys: [cleVexflow(h)], duration: duree, clef: CLE_VEXFLOW[cle] });
  const signe = signeAffiche(h, armure);
  if (signe) note.addModifier(new vf.Accidental(SIGNE_VEXFLOW[signe]), 0);
  return note;
}

/** Place d'une ronde isolée, en unités VexFlow. */
const NOTE_MIN = 42;
const CLE_LARGEUR = 40;
const CHIFFRAGE_LARGEUR = 25;
const ALTERATION_LARGEUR = 11;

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
      .map((h) => noteDe(vf, h, cle, 'w', armure));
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

/** Une note de triolet s'écrit comme la croche dont elle prend la place à trois contre deux. */
function ecrite(d: Duree): Duree {
  return d.den % 3 === 0 ? duree(d.num * 3, d.den * 2) : d;
}

function dureeVexflow(reelle: Duree, silence: boolean): string {
  const d = ecrite(reelle);
  const bases: [Duree, string][] = [
    [RONDE, 'w'],
    [BLANCHE, 'h'],
    [NOIRE, 'q'],
    [CROCHE, '8'],
    [DOUBLE_CROCHE, '16'],
  ];
  const simple = bases.find(([b]) => egales(b, d));
  const pointee = bases.find(([b]) => egales(pointee_(b), d));
  const code = simple ? simple[1] : pointee ? `${pointee[1]}d` : null;
  if (code === null) throw new RangeError(`Durée non dessinable : ${d.num}/${d.den}.`);
  return code + (silence ? 'r' : '');
}

export interface OptionsRythme {
  largeurPx: number;
  echelle: number;
  /** Avec une clé, les notes sont à leur hauteur ; sans, sur la ligne du milieu. */
  cle?: Cle;
  /** Avec une clé : rappelée au début de chaque ligne. */
  armure?: Armure;
  /** Événements remplacés par une case vide (E6). */
  trou?: { debut: number; taille: number };
  /** Une figure seule (E13) : le chiffrage trahirait sa durée. */
  sansChiffrage?: boolean;
}

/**
 * Un rythme ou une mélodie sur une ligne, mesure par mesure.
 * Renvoie l'élément SVG de chaque événement (null pour la case vide), pour le mettre en valeur.
 */
export async function dessinerRythme(
  conteneur: HTMLElement,
  chiffrage: Chiffrage,
  evenements: readonly Evenement[],
  { largeurPx, echelle, cle, armure = 0, trou, sansChiffrage }: OptionsRythme,
): Promise<(SVGElement | null)[]> {
  const decoupage = decouperEnMesures(evenements, chiffrage);
  if (!decoupage.ok) throw new RangeError('Rythme incomplet.');
  const largeur = largeurPx / echelle;
  // La première mesure de chaque ligne porte la clé (et le chiffrage) : elle reçoit leur place.
  const debutLigne = (ligne: number) =>
    (cle ? CLE_LARGEUR + ALTERATION_LARGEUR * Math.abs(armure) : 0) +
    (ligne === 0 && !sansChiffrage ? CHIFFRAGE_LARGEUR : 0);
  const disponible = largeur - 2 * MARGE;
  // Chaque mesure demande de la place selon son nombre de figures ; on passe à la ligne au-delà.
  const besoin = (mesure: readonly Evenement[]) => MESURE_MIN + PAR_EVENEMENT * mesure.length;
  const lignesDeMesures: number[][] = [[]];
  decoupage.mesures.forEach((mesure, i) => {
    const courante = lignesDeMesures[lignesDeMesures.length - 1] as number[];
    const pris = courante.reduce((t, j) => t + besoin(decoupage.mesures[j] ?? []), 0);
    const ligne = lignesDeMesures.length - 1;
    if (courante.length > 0 && pris + besoin(mesure) > disponible - debutLigne(ligne)) {
      lignesDeMesures.push([i]);
    } else {
      courante.push(i);
    }
  });
  const hauteurLigne = cle ? 120 : 100;
  const { vf, contexte } = await preparer(
    conteneur,
    largeurPx,
    lignesDeMesures.length * hauteurLigne +
      10 +
      (evenements.some((e) => e.duree.den % 3 === 0) ? PLACE_TRIOLET : 0),
    echelle,
  );
  const placement = lignesDeMesures.flatMap((indices, ligne) => {
    const total = indices.reduce((t, j) => t + besoin(decoupage.mesures[j] ?? []), 0);
    const facteur = (disponible - debutLigne(ligne)) / total;
    let x = MARGE;
    return indices.map((j, colonne) => {
      const l =
        besoin(decoupage.mesures[j] ?? []) * facteur + (colonne === 0 ? debutLigne(ligne) : 0);
      const place = { ligne, colonne, x, l };
      x += l;
      return place;
    });
  });
  const total = decoupage.mesures.length;
  const dessinees: unknown[] = [];
  const lignesDesNotes: number[] = [];
  const elements: (SVGElement | null)[] = [];
  let rang = 0;
  decoupage.mesures.forEach((mesure, i) => {
    const { ligne, colonne, x, l } = placement[i] as (typeof placement)[number];
    const y = ligne * hauteurLigne + (cle ? 15 : 5);
    const portee = new vf.Stave(x, y, l);
    if (colonne === 0 && cle) {
      portee.addClef(CLE_VEXFLOW[cle]);
      if (armure !== 0) portee.addKeySignature(ARMURE_VEXFLOW[armure]);
    }
    if (i === 0 && !sansChiffrage) portee.addTimeSignature(`${chiffrage.temps}/${chiffrage.unite}`);
    if (i === total - 1) portee.setEndBarType(vf.BarlineType.END);
    portee.setContext(contexte).draw();
    const notes = mesure.map((e) => {
      const code = dureeVexflow(e.duree, e.type === 'silence');
      const index = rang++;
      if (trou && index >= trou.debut && index < trou.debut + trou.taille) {
        return new vf.GhostNote(code.replace('r', ''));
      }
      const note =
        e.type === 'note' && cle
          ? noteDe(vf, e.hauteur, cle, code, armure)
          : new vf.StaveNote({
              keys: [e.type === 'note' ? cleVexflow(e.hauteur) : e.duree.den === 1 ? 'd/5' : 'b/4'],
              duration: code,
              clef: cle ? CLE_VEXFLOW[cle] : 'treble',
            });
      if (code.includes('d')) vf.Dot.buildAndAttach([note], { all: true });
      return note;
    });
    const enTriolet = notes.filter((_, k) => (mesure[k]?.duree.den ?? 1) % 3 === 0);
    const triolets = Array.from(
      { length: enTriolet.length / 3 },
      // Avant les poutres : le triolet change la durée réelle de ses notes.
      (_, k) => new vf.Tuplet(enTriolet.slice(3 * k, 3 * k + 3), { bracketed: false }),
    );
    const poutres = vf.Beam.generateBeams(
      notes.filter((n): n is InstanceType<ModuleVexflow['StaveNote']> => n instanceof vf.StaveNote),
      estCompose(chiffrage) ? { groups: [new vf.Fraction(3, 8)] } : undefined,
    );
    vf.Formatter.FormatAndDraw(contexte, portee, notes);
    for (const poutre of poutres) poutre.setContext(contexte).draw();
    for (const triolet of triolets) {
      if (triolet.getNotes().every((n) => n instanceof vf.StaveNote)) {
        triolet.setContext(contexte).draw();
      }
    }
    const fantomes = notes.filter((n) => !(n instanceof vf.StaveNote));
    const [premier] = fantomes;
    if (premier) {
      dessinerTrou(
        contexte,
        premier.getAbsoluteX(),
        (fantomes.at(-1) ?? premier).getAbsoluteX(),
        portee.getYForLine(0),
        portee.getYForLine(4),
      );
    }
    for (const note of notes) {
      dessinees.push(note);
      lignesDesNotes.push(ligne);
      elements.push(note instanceof vf.StaveNote ? (note.getSVGElement() ?? null) : null);
    }
  });
  // Liaisons de prolongation, une fois toutes les notes placées.
  evenements.forEach((e, i) => {
    if (e.type !== 'note' || !e.lieeASuivante) return;
    const premiere = dessinees[i];
    const derniere = dessinees[i + 1];
    if (!(premiere instanceof vf.StaveNote) || !(derniere instanceof vf.StaveNote)) return;
    // D'une ligne à l'autre, la liaison se coupe : une moitié en fin de ligne, l'autre au début.
    const parties =
      lignesDesNotes[i] === lignesDesNotes[i + 1]
        ? [{ firstNote: premiere, lastNote: derniere, firstIndexes: [0], lastIndexes: [0] }]
        : [
            { firstNote: premiere, firstIndexes: [0] },
            { lastNote: derniere, lastIndexes: [0] },
          ];
    for (const partie of parties) new vf.StaveTie(partie).setContext(contexte).draw();
  });
  return elements;
}

function dessinerTrou(
  contexte: Surface['contexte'],
  debut: number,
  fin: number,
  haut: number,
  bas: number,
): void {
  // Une case en pointillés là où manque la figure ; le SVG est caché aux lecteurs d'écran.
  contexte.save();
  contexte.setLineDash([3, 2]);
  contexte.beginPath();
  contexte.rect(debut - 6, haut - 4, fin - debut + 26, bas - haut + 8);
  contexte.stroke();
  contexte.restore();
  contexte.save();
  contexte.setFont('sans-serif', 18, 'bold');
  contexte.fillText('?', (debut + fin) / 2 + 2, (haut + bas) / 2 + 6);
  contexte.restore();
}
