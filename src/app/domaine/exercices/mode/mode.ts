import { creerHasard } from '../../hasard/hasard';
import { Alteration, Hauteur, hauteur, NomNote, octaveFrancaise } from '../../notes/hauteur';
import { resultatCompetence } from '../competences';
import { Generateur } from '../types';

export type Mode = 'majeur' | 'mineur';
/** Cinq notes qui se suivent, ou trois notes jouées ensemble. */
export type FormeMode = 'gamme' | 'accord';

export interface ParamsMode {
  forme: FormeMode;
  toniques: readonly Hauteur[];
}

export interface QuestionMode {
  type: 'mode';
  forme: FormeMode;
  notes: Hauteur[];
  choix: readonly Mode[];
  reponse: Mode;
}

export interface ReponseMode {
  reponse: Mode;
  tempsMs?: number;
}

const MODES: readonly Mode[] = ['majeur', 'mineur'];
const NOMS: readonly NomNote[] = ['do', 're', 'mi', 'fa', 'sol', 'la', 'si'];
/** Demi-tons depuis la tonique, pour les cinq premiers degrés. */
const DEMI_TONS: Record<Mode, readonly number[]> = {
  majeur: [0, 2, 4, 5, 7],
  mineur: [0, 2, 3, 5, 7],
};
const DEGRES: Record<FormeMode, readonly number[]> = { gamme: [1, 2, 3, 4, 5], accord: [1, 3, 5] };
const COMPETENCE: Record<FormeMode, string> = { gamme: 'oreille:mode', accord: 'oreille:accord' };

/** Degrés 1 à 5 de la gamme : chaque note garde son nom, l'altération donne le bon écart. */
export function notesDuMode(tonique: Hauteur, mode: Mode, degres: readonly number[]): Hauteur[] {
  return degres.map((degre) => {
    const rang = NOMS.indexOf(tonique.nom) + degre - 1;
    const naturelle = hauteur(
      NOMS[rang % NOMS.length] as NomNote,
      octaveFrancaise(tonique) + Math.floor(rang / NOMS.length),
    );
    const ecart = tonique.midi + (DEMI_TONS[mode][degre - 1] ?? NaN) - naturelle.midi;
    if (![-1, 0, 1].includes(ecart)) {
      throw new RangeError('Cette gamme demande une double altération.');
    }
    return { ...naturelle, alteration: ecart as Alteration, midi: naturelle.midi + ecart };
  });
}

/** E18 : une gamme ou un accord joué, majeur ou mineur ? Seule la troisième note change. */
export const mode: Generateur<ParamsMode, QuestionMode, ReponseMode> = {
  generer({ forme, toniques }, graine) {
    const hasard = creerHasard(graine);
    const reponse = hasard.choisir(MODES);
    const notes = notesDuMode(hasard.choisir(toniques), reponse, DEGRES[forme]);
    return { type: 'mode', forme, notes, choix: MODES, reponse };
  },

  corriger(question, { reponse, tempsMs }) {
    const reussi = reponse === question.reponse;
    return {
      score: reussi ? 1 : 0,
      competences: [resultatCompetence(COMPETENCE[question.forme], reussi, tempsMs)],
    };
  },
};
