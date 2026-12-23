import { Hauteur } from '../notes/hauteur';
import { additionner, comparer, Duree, duree, dureeEnMs, egales } from './duree';

export type Evenement =
  | { type: 'note'; hauteur: Hauteur; duree: Duree; lieeASuivante?: boolean }
  | { type: 'silence'; duree: Duree };

export interface Chiffrage {
  temps: number;
  unite: number;
}

/** Rang des notes à attaquer : une note liée à la précédente ne se rejoue pas. */
export function indicesAttaques(evenements: readonly Evenement[]): number[] {
  const indices: number[] = [];
  let prolongee = false;
  evenements.forEach((e, i) => {
    if (e.type !== 'note') return;
    if (!prolongee) indices.push(i);
    prolongee = e.lieeASuivante === true;
  });
  return indices;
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

/** À partir de la mesure `mesure` (la 1re mesure pleine est la mesure 1), nouveau chiffrage. */
export interface Changement {
  mesure: number;
  chiffrage: Chiffrage;
}

export interface OptionsMesures {
  /** Durée des notes qui précèdent la première mesure. */
  anacrouse?: Duree;
  changements?: readonly Changement[];
}

function chiffrageA(
  numero: number,
  c: Chiffrage,
  changements: readonly Changement[] = [],
): Chiffrage {
  return changements.filter((x) => x.mesure <= numero).at(-1)?.chiffrage ?? c;
}

/** Numéro de la première mesure écrite : l'anacrouse est la mesure 0. */
function premierNumero({ anacrouse }: OptionsMesures): number {
  return anacrouse ? 0 : 1;
}

/** Temps à battre : une mesure d'amorce, puis chaque mesure écrite. */
export function tempsBattus(c: Chiffrage, nombre: number, options: OptionsMesures = {}): number[] {
  const premier = premierNumero(options);
  return [
    pulsationDe(c).temps,
    ...Array.from(
      { length: nombre },
      (_, i) => pulsationDe(chiffrageA(premier + i, c, options.changements)).temps,
    ),
  ];
}

/** Où tombe le clic `index` : nombre de temps de sa mesure, et rang dans celle-ci. */
export function situerTemps(
  battus: readonly number[],
  index: number,
): { temps: number; rang: number } {
  let rang = index;
  for (const temps of battus) {
    if (rang < temps) return { temps, rang };
    rang -= temps;
  }
  const temps = battus.at(-1) ?? 1;
  return { temps, rang: rang % temps };
}

export type Decoupage =
  | { ok: true; mesures: Evenement[][] }
  | { ok: false; mesure: number; raison: 'incomplete' | 'debordement' };

/** Chaque mesure doit être pleine ; une figure qui enjambe la barre doit être découpée et liée. */
export function decouperEnMesures(
  evenements: readonly Evenement[],
  c: Chiffrage,
  options: OptionsMesures = {},
): Decoupage {
  const { anacrouse, changements } = options;
  if (anacrouse && (anacrouse.num === 0 || comparer(anacrouse, dureeMesure(c)) >= 0)) {
    throw new RangeError('L’anacrouse doit être plus courte qu’une mesure, et non nulle.');
  }
  if (changements?.some((x) => !egales(pulsationDe(x.chiffrage).unite, pulsationDe(c).unite))) {
    throw new RangeError('Un changement de mesure garde la même durée de temps.');
  }
  const premier = premierNumero(options);
  const pleine = () => dureeMesure(chiffrageA(premier + mesures.length - 1, c, changements));
  const mesures: Evenement[][] = [[]];
  let attendue = anacrouse ?? pleine();
  let remplie = duree(0, 1);
  for (const evenement of evenements) {
    remplie = additionner(remplie, evenement.duree);
    (mesures[mesures.length - 1] as Evenement[]).push(evenement);
    const ordre = comparer(remplie, attendue);
    if (ordre > 0) return { ok: false, mesure: mesures.length, raison: 'debordement' };
    if (ordre === 0) {
      mesures.push([]);
      attendue = pleine();
      remplie = duree(0, 1);
    }
  }
  const derniere = mesures[mesures.length - 1] as Evenement[];
  // L'usage : la dernière mesure et l'anacrouse forment à elles deux une mesure pleine.
  const completeLAnacrouse =
    anacrouse !== undefined &&
    mesures.length > 2 &&
    derniere.length > 0 &&
    egales(additionner(remplie, anacrouse), attendue);
  if (completeLAnacrouse) return { ok: true, mesures };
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

export interface SonTenu {
  hauteur: Hauteur;
  debutMs: number;
  dureeMs: number;
}

/** Les notes à faire entendre, tenues toute leur durée : un silence s'entend comme un arrêt. */
export function sonsTenus(
  evenements: readonly Evenement[],
  { bpm, chiffrage }: { bpm: number; chiffrage: Chiffrage },
): SonTenu[] {
  const tempo = { bpm, unite: pulsationDe(chiffrage).unite };
  const sons: SonTenu[] = [];
  // La somme reste en fractions : des millisecondes cumulées dériveraient.
  let ecoule = duree(0, 1);
  let prolongee = false;
  for (const e of evenements) {
    const debutMs = dureeEnMs(ecoule, tempo);
    ecoule = additionner(ecoule, e.duree);
    if (e.type !== 'note') continue;
    const dureeMs = dureeEnMs(ecoule, tempo) - debutMs;
    const derniere = sons.at(-1);
    if (prolongee && derniere) derniere.dureeMs += dureeMs;
    else sons.push({ hauteur: e.hauteur, debutMs, dureeMs });
    prolongee = e.lieeASuivante === true;
  }
  return sons;
}
