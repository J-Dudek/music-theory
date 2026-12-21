import { Hauteur, NomNote, octaveScientifique } from '../../domaine/notes/hauteur';

export type ModuleVexflow = typeof import('vexflow/core');

let chargement: Promise<ModuleVexflow> | null = null;

/** VexFlow (≈ 185 Ko compressés) et sa police ne sont chargés qu'au premier affichage d'une portée. */
export function chargerVexflow(): Promise<ModuleVexflow> {
  chargement ??= (async () => {
    const vf = await import('vexflow/core');
    const url = new URL('polices/bravura.woff2', document.baseURI).href;
    await vf.Font.load('Bravura', url, { display: 'block' });
    vf.VexFlow.setFonts('Bravura');
    // VexFlow impose des hampes noires, illisibles en sombre : elles suivent la couleur du texte.
    vf.MetricsDefaults['Stem'].strokeStyle = 'currentColor';
    vf.Metrics.clear('Stem');
    return vf;
  })();
  chargement.catch(() => (chargement = null));
  return chargement;
}

type Contexte = ReturnType<InstanceType<ModuleVexflow['Renderer']>['getContext']>;

/** La couleur vient du CSS (color), pour suivre le thème clair ou sombre. */
export function suivreLeTexte(contexte: Contexte): void {
  contexte.setFillStyle('currentColor');
  contexte.setStrokeStyle('currentColor');
  // Sans style par défaut, VexFlow dessine les lignes supplémentaires en gris foncé.
  contexte.setDefaultStyle({ fillStyle: 'currentColor', strokeStyle: 'currentColor' });
}

const LETTRE: Record<NomNote, string> = {
  do: 'c',
  re: 'd',
  mi: 'e',
  fa: 'f',
  sol: 'g',
  la: 'a',
  si: 'b',
};

/** Hauteur d'une ligne de portée, en unités VexFlow (avant mise à l'échelle). */
const HAUTEUR_LIGNE = 130;
const MARGE = 4;
const RESPIRATION = 12;

export interface OptionsPortee {
  largeurPx: number;
  echelle: number;
  /** Largeur minimale de la zone de toucher d'une note, en pixels CSS. */
  cibleTactilePx: number;
  tempsParMesure: number;
}

export interface NoteDessinee {
  element: SVGGElement;
  /** Zone de toucher transparente, plus large que la tête de note, au-dessus de la portée. */
  cible: SVGRectElement;
  /** Fond de colonne dessiné sous la portée, pour signaler le choix sans masquer les lignes. */
  fond: SVGRectElement;
}

/**
 * Dessine des noires en clé de sol, par mesures, et les répartit sur autant de lignes que
 * nécessaire pour que chaque note garde une zone de toucher assez large.
 */
export async function dessinerPortee(
  conteneur: HTMLDivElement,
  hauteurs: readonly Hauteur[],
  options: OptionsPortee,
): Promise<NoteDessinee[]> {
  const vf = await chargerVexflow();
  const { tempsParMesure } = options;

  const mesures: Hauteur[][] = [];
  for (let i = 0; i < hauteurs.length; i += tempsParMesure) {
    mesures.push(hauteurs.slice(i, i + tempsParMesure));
  }

  const largeurCle = largeurModificateurs(vf, false, tempsParMesure);
  const largeurCleEtChiffrage = largeurModificateurs(vf, true, tempsParMesure);
  // Sur écran étroit, une portée agrandie mangerait la place des notes : on réduit l'échelle
  // (jamais sous 1) pour que la première mesure garde des zones de toucher assez larges.
  const echelleMax =
    (options.largeurPx - tempsParMesure * options.cibleTactilePx) /
    (largeurCleEtChiffrage + RESPIRATION + 2 * MARGE);
  const echelle = Math.max(1, Math.min(options.echelle, echelleMax));
  const largeurLogique = options.largeurPx / echelle;
  const cible = options.cibleTactilePx / echelle;
  const lignes = repartir(
    mesures,
    (mesure, index, debutLigne) => {
      const modificateurs = !debutLigne ? 0 : index === 0 ? largeurCleEtChiffrage : largeurCle;
      return modificateurs + mesure.length * cible + RESPIRATION;
    },
    largeurLogique - 2 * MARGE,
  );

  conteneur.replaceChildren();
  const renderer = new vf.Renderer(conteneur, vf.Renderer.Backends.SVG);
  renderer.resize(options.largeurPx, Math.ceil(lignes.length * HAUTEUR_LIGNE * echelle));
  const contexte = renderer.getContext();
  contexte.scale(echelle, echelle);
  suivreLeTexte(contexte);

  const svg = conteneur.querySelector('svg') as SVGSVGElement;
  const dessinees: NoteDessinee[] = [];
  lignes.forEach((ligne, numeroLigne) => {
    const besoinTotal = ligne.reduce((somme, m) => somme + m.besoin, 0);
    const largeurDisponible = largeurLogique - 2 * MARGE;
    let x = MARGE;
    ligne.forEach(({ index, besoin }, rang) => {
      const largeur = (besoin / besoinTotal) * largeurDisponible;
      const portee = new vf.Stave(x, numeroLigne * HAUTEUR_LIGNE + 10, largeur);
      if (rang === 0) portee.addClef('treble');
      if (index === 0) portee.addTimeSignature(`${tempsParMesure}/4`);
      if (index === mesures.length - 1) portee.setEndBarType(vf.BarlineType.END);
      portee.setContext(contexte).draw();

      const notes = (mesures[index] as Hauteur[]).map((h) => {
        const note = new vf.StaveNote({ keys: [cleVexflow(h)], duration: 'q', autoStem: true });
        if (h.alteration !== 0)
          note.addModifier(new vf.Accidental(h.alteration > 0 ? '#' : 'b'), 0);
        return note;
      });
      vf.Formatter.FormatAndDraw(contexte, portee, notes);
      dessinees.push(...ajouterCibles(svg, portee, notes));
      x += largeur;
    });
  });
  return dessinees;
}

export function cleVexflow(h: Hauteur): string {
  const alteration = h.alteration === 1 ? '#' : h.alteration === -1 ? 'b' : '';
  return `${LETTRE[h.nom]}${alteration}/${octaveScientifique(h)}`;
}

function largeurModificateurs(vf: ModuleVexflow, avecChiffrage: boolean, temps: number): number {
  const essai = new vf.Stave(0, 0, 500).addClef('treble');
  if (avecChiffrage) essai.addTimeSignature(`${temps}/4`);
  return essai.getNoteStartX();
}

interface Place {
  index: number;
  besoin: number;
}

/** Remplit chaque ligne de mesures tant qu'elles tiennent ; une mesure trop large reste seule. */
function repartir<T>(
  mesures: readonly T[],
  besoin: (mesure: T, index: number, debutLigne: boolean) => number,
  largeur: number,
): Place[][] {
  const lignes: Place[][] = [];
  let ligne: Place[] = [];
  let occupe = 0;
  mesures.forEach((mesure, index) => {
    let place = besoin(mesure, index, ligne.length === 0);
    if (ligne.length > 0 && occupe + place > largeur) {
      lignes.push(ligne);
      ligne = [];
      occupe = 0;
      place = besoin(mesure, index, true);
    }
    ligne.push({ index, besoin: place });
    occupe += place;
  });
  if (ligne.length > 0) lignes.push(ligne);
  return lignes;
}

/**
 * Ajoute à chaque note une zone de toucher centrée sur elle, jusqu'à mi-chemin de ses voisines,
 * sans sortir de sa mesure : deux zones ne se chevauchent jamais.
 */
function ajouterCibles(
  svg: SVGSVGElement,
  portee: InstanceType<ModuleVexflow['Stave']>,
  notes: InstanceType<ModuleVexflow['StaveNote']>[],
): NoteDessinee[] {
  const centres = notes.map((n) => {
    const boite = n.getBoundingBox();
    return boite.getX() + boite.getW() / 2;
  });
  const haut = portee.getYForLine(-2);
  const bas = portee.getYForLine(6);
  const debut = portee.getX();
  const fin = portee.getX() + portee.getWidth();

  return notes.map((note, i) => {
    const centre = centres[i] as number;
    const precedent = centres[i - 1];
    const suivant = centres[i + 1];
    const versPrecedent = precedent === undefined ? undefined : centre - precedent;
    const versSuivant = suivant === undefined ? undefined : suivant - centre;
    // Aux bords de la mesure, la colonne reprend la largeur côté voisin pour rester centrée.
    const gauche = Math.max(debut, centre - (versPrecedent ?? versSuivant ?? fin - debut) / 2);
    const droite = Math.min(fin, centre + (versSuivant ?? versPrecedent ?? fin - debut) / 2);

    const element = note.getSVGElement() as SVGGElement;
    const cible = rectangle('cible', gauche, haut, droite - gauche, bas - haut);
    element.insertBefore(cible, element.firstChild);
    const fond = rectangle('fond', gauche, haut, droite - gauche, bas - haut);
    svg.insertBefore(fond, svg.firstChild);
    return { element, cible, fond };
  });
}

function rectangle(classe: string, x: number, y: number, largeur: number, hauteur: number) {
  const rect = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
  rect.setAttribute('class', classe);
  rect.setAttribute('x', String(x));
  rect.setAttribute('y', String(y));
  rect.setAttribute('width', String(largeur));
  rect.setAttribute('height', String(hauteur));
  return rect;
}
