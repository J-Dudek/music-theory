import { Armure, signeAffiche, Signe } from '../../domaine/notes/armure';
import { Cle } from '../../domaine/notes/cle';
import { Hauteur } from '../../domaine/notes/hauteur';
import { chargerVexflow, cleVexflow, ModuleVexflow, suivreLeTexte } from './portee-vexflow';

export const MARGE = 4;
/** Places réservées, en unités VexFlow. */
export const CLE_LARGEUR = 40;
export const CHIFFRAGE_LARGEUR = 25;
export const ALTERATION_LARGEUR = 11;

export const CLE_VEXFLOW: Record<Cle, string> = { sol: 'treble', fa: 'bass' };

export interface Surface {
  vf: ModuleVexflow;
  contexte: ReturnType<InstanceType<ModuleVexflow['Renderer']>['getContext']>;
  svg: SVGSVGElement;
}

export async function preparer(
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

export const ARMURE_VEXFLOW: Record<Armure, string> = {
  [-7]: 'Cb',
  [-6]: 'Gb',
  [-5]: 'Db',
  [-4]: 'Ab',
  [-3]: 'Eb',
  [-2]: 'Bb',
  [-1]: 'F',
  0: 'C',
  1: 'G',
  2: 'D',
  3: 'A',
  4: 'E',
  5: 'B',
  6: 'F#',
  7: 'C#',
};

export function noteDe(
  vf: ModuleVexflow,
  h: Hauteur,
  cle: Cle,
  duree: string,
  signe: Signe | null = signeAffiche(h, 0),
) {
  const note = new vf.StaveNote({ keys: [cleVexflow(h)], duration: duree, clef: CLE_VEXFLOW[cle] });
  if (signe) note.addModifier(new vf.Accidental(SIGNE_VEXFLOW[signe]), 0);
  return note;
}
