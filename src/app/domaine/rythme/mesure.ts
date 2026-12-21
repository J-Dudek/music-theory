import { Hauteur } from '../notes/hauteur';
import { additionner, comparer, Duree, duree, dureeEnMs } from './duree';

export type Evenement =
  | { type: 'note'; hauteur: Hauteur; duree: Duree; lieeASuivante?: boolean }
  | { type: 'silence'; duree: Duree };

export interface Chiffrage {
  temps: number;
  unite: number;
}

const UNITES = [1, 2, 4, 8, 16, 32];

export function chiffrage(temps: number, unite: number): Chiffrage {
  if (!Number.isInteger(temps) || temps < 1 || !UNITES.includes(unite)) {
    throw new RangeError(`Chiffrage impossible : ${temps}/${unite}.`);
  }
  return { temps, unite };
}

export function dureeMesure({ temps, unite }: Chiffrage): Duree {
  return duree(temps, unite);
}

/** 6/8, 9/8, 12/8 : les croches vont par trois et la pulsation est la noire pointée. */
export function estCompose({ temps, unite }: Chiffrage): boolean {
  return unite === 8 && temps > 3 && temps % 3 === 0;
}

/** Ce qu'on bat : nombre de temps par mesure et durée d'un temps. */
export function pulsationDe(c: Chiffrage): { temps: number; unite: Duree } {
  return estCompose(c)
    ? { temps: c.temps / 3, unite: duree(3, c.unite) }
    : { temps: c.temps, unite: duree(1, c.unite) };
}

export type Decoupage =
  | { ok: true; mesures: Evenement[][] }
  | { ok: false; mesure: number; raison: 'incomplete' | 'debordement' };

/** Chaque mesure doit être pleine ; une figure qui enjambe la barre doit être découpée et liée. */
export function decouperEnMesures(
  evenements: readonly Evenement[],
  c: Chiffrage,
  { anacrouse }: { anacrouse?: Duree } = {},
): Decoupage {
  const pleine = dureeMesure(c);
  if (anacrouse && (anacrouse.num === 0 || comparer(anacrouse, pleine) >= 0)) {
    throw new RangeError('L’anacrouse doit être plus courte qu’une mesure, et non nulle.');
  }
  const mesures: Evenement[][] = [[]];
  let attendue = anacrouse ?? pleine;
  let remplie = duree(0, 1);
  for (const evenement of evenements) {
    remplie = additionner(remplie, evenement.duree);
    (mesures[mesures.length - 1] as Evenement[]).push(evenement);
    const ordre = comparer(remplie, attendue);
    if (ordre > 0) return { ok: false, mesure: mesures.length, raison: 'debordement' };
    if (ordre === 0) {
      mesures.push([]);
      attendue = pleine;
      remplie = duree(0, 1);
    }
  }
  const derniere = mesures[mesures.length - 1] as Evenement[];
  if (derniere.length > 0 || mesures.length === 1) {
    return { ok: false, mesure: mesures.length, raison: 'incomplete' };
  }
  mesures.pop();
  return { ok: true, mesures };
}

/** Instants (ms) où frapper : une note liée à la précédente ne se refrappe pas. */
export function attaques(
  evenements: readonly Evenement[],
  { bpm, unite, debutMs = 0 }: { bpm: number; unite: Duree; debutMs?: number },
): number[] {
  const instants: number[] = [];
  let ecoule = duree(0, 1);
  let prolongee = false;
  evenements.forEach((evenement, i) => {
    if (evenement.type === 'note') {
      if (!prolongee) instants.push(debutMs + dureeEnMs(ecoule, { bpm, unite }));
      prolongee = evenement.lieeASuivante === true;
      if (prolongee) {
        const suivant = evenements[i + 1];
        if (suivant?.type !== 'note' || suivant.hauteur.midi !== evenement.hauteur.midi) {
          throw new RangeError(`Liaison ${i + 1} : elle doit mener à la même note.`);
        }
      }
    }
    ecoule = additionner(ecoule, evenement.duree);
  });
  return instants;
}
