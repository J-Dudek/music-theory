import { creerHasard } from '../../hasard/hasard';
import {
  BLANCHE,
  comparer,
  CROCHE,
  Duree,
  duree,
  dureeEnMs,
  NOIRE,
  RONDE,
  somme,
} from '../../rythme/duree';
import { evenementsDe, Figure, FIGURES, lireFigures } from '../../rythme/figures';
import { Chiffrage, dureeMesure, estCompose, Evenement, pulsationDe } from '../../rythme/mesure';
import { verifierTempos } from '../frappes';
import { genererRythme, memeRythme } from '../rythmes';
import { Generateur } from '../types';

export interface ParamsDicteeRythmique {
  chiffrage: Chiffrage;
  /** Une mesure : au-delà, la dictée devient un exercice de mémoire. */
  mesures: 1;
  figures: readonly Figure[];
  tempos: readonly number[];
}

export interface QuestionDicteeRythmique {
  type: 'dictee-rythmique';
  chiffrage: Chiffrage;
  bpm: number;
  rythme: Evenement[];
  /** Figures proposées pour écrire, dans l'ordre des paramètres. */
  palette: Figure[];
}

export interface ReponseDicteeRythmique {
  figures: readonly Figure[];
  tempsMs?: number;
}

function dureeDe(figures: readonly Figure[]): Duree {
  return somme(figures.map((f) => FIGURES[f].duree));
}

/** Ce qu'il reste à écrire pour remplir la mesure. */
export function resteMesure(figures: readonly Figure[], c: Chiffrage): Duree {
  const mesure = dureeMesure(c);
  const prise = dureeDe(figures);
  return duree(mesure.num * prise.den - prise.num * mesure.den, mesure.den * prise.den);
}

export function peutAjouter(figures: readonly Figure[], figure: Figure, c: Chiffrage): boolean {
  return comparer(FIGURES[figure].duree, resteMesure(figures, c)) <= 0;
}

const BOUCHE_TROU = [RONDE, BLANCHE, NOIRE, CROCHE];

/** La mesure en cours d'écriture, complétée par une case vide pour pouvoir la dessiner. */
export function vueDeLaDictee(
  figures: readonly Figure[],
  c: Chiffrage,
): { evenements: Evenement[]; trou: { debut: number; taille: number } | null } {
  const ecrits = figures.flatMap((f) => evenementsDe(f));
  let reste = resteMesure(figures, c);
  const vides: Evenement[] = [];
  while (reste.num > 0) {
    const d = BOUCHE_TROU.find((b) => comparer(b, reste) <= 0) ?? reste;
    vides.push({ type: 'silence', duree: d });
    reste = duree(reste.num * d.den - d.num * reste.den, reste.den * d.den);
  }
  return {
    evenements: [...ecrits, ...vides],
    trou: vides.length > 0 ? { debut: ecrits.length, taille: vides.length } : null,
  };
}

/** Les notes à faire entendre, tenues toute leur durée : un silence s'entend comme un arrêt. */
export function sonsDeLaDictee(
  rythme: readonly Evenement[],
  bpm: number,
  c: Chiffrage,
): { debutMs: number; dureeMs: number }[] {
  const tempo = { bpm, unite: pulsationDe(c).unite };
  let instantMs = 0;
  return rythme.flatMap((e) => {
    const debutMs = instantMs;
    const dureeMs = dureeEnMs(e.duree, tempo);
    instantMs += dureeMs;
    return e.type === 'note' ? [{ debutMs, dureeMs }] : [];
  });
}

/** E12 : on entend une mesure, on la réécrit figure par figure. */
export const dicteeRythmique: Generateur<
  ParamsDicteeRythmique,
  QuestionDicteeRythmique,
  ReponseDicteeRythmique
> = {
  generer(params, graine) {
    verifierTempos(params.tempos);
    const hasard = creerHasard(graine);
    const bpm = hasard.choisir(params.tempos);
    const rythme = genererRythme(hasard, params);
    return {
      type: 'dictee-rythmique',
      chiffrage: params.chiffrage,
      bpm,
      rythme,
      palette: [...params.figures],
    };
  },

  corriger(question, { figures, tempsMs }) {
    const ecrit = figures.flatMap((f) => evenementsDe(f));
    const reussi = memeRythme(ecrit, question.rythme);
    const ids = new Set(
      (lireFigures(question.rythme, estCompose(question.chiffrage)) ?? []).map(
        (l) => `rythme:${l.figure}`,
      ),
    );
    return {
      score: reussi ? 1 : 0,
      competences: [...ids].map((id) =>
        tempsMs === undefined ? { id, reussi } : { id, reussi, tempsMs },
      ),
    };
  },
};
