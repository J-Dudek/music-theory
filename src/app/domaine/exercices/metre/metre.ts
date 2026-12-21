import { creerHasard } from '../../hasard/hasard';
import { Figure, lireFigures } from '../../rythme/figures';
import { Chiffrage, chiffrage, Evenement } from '../../rythme/mesure';
import { resultatCompetence } from '../competences';
import { verifierTempos } from '../frappes';
import { genererRythme } from '../rythmes';
import { Generateur } from '../types';

export type Metre = 'binaire' | 'ternaire';

export interface ParamsMetre {
  tempos: readonly number[];
}

export interface QuestionMetre {
  type: 'metre';
  chiffrage: Chiffrage;
  bpm: number;
  rythme: Evenement[];
  choix: readonly Metre[];
  reponse: Metre;
}

export interface ReponseMetre {
  reponse: Metre;
  tempsMs?: number;
}

const CHOIX: readonly Metre[] = ['binaire', 'ternaire'];
const MESURES = 2;
/** Même nombre de temps des deux côtés : seul le partage du temps change. */
const FAMILLES: Record<Metre, { c: Chiffrage; partage: Figure; figures: readonly Figure[] }> = {
  binaire: { c: chiffrage(2, 4), partage: 'deux-croches', figures: ['noire', 'deux-croches'] },
  ternaire: {
    c: chiffrage(6, 8),
    partage: 'trois-croches',
    figures: ['noire-pointee', 'trois-croches'],
  },
};
const ESSAIS = 50;

/** E16 : on écoute deux mesures ; le temps se partage-t-il en deux ou en trois ? */
export const metre: Generateur<ParamsMetre, QuestionMetre, ReponseMetre> = {
  generer({ tempos }, graine) {
    verifierTempos(tempos);
    const hasard = creerHasard(graine);
    const bpm = hasard.choisir(tempos);
    const reponse = hasard.choisir(CHOIX);
    const { c, partage, figures } = FAMILLES[reponse];
    for (let essai = 0; essai < ESSAIS; essai++) {
      const rythme = genererRythme(hasard, { chiffrage: c, mesures: MESURES, figures });
      const lues = lireFigures(rythme, reponse === 'ternaire') ?? [];
      // Deux temps partagés au moins : un seul passerait trop vite.
      if (lues.filter((l) => l.figure === partage).length >= 2) {
        return { type: 'metre', chiffrage: c, bpm, rythme, choix: CHOIX, reponse };
      }
    }
    throw new RangeError('Aucun rythme assez partagé.');
  },

  corriger(question, { reponse, tempsMs }) {
    const reussi = reponse === question.reponse;
    return {
      score: reussi ? 1 : 0,
      competences: [resultatCompetence('oreille:metre', reussi, tempsMs)],
    };
  },
};
