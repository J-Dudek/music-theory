import { creerHasard } from '../../hasard/hasard';
import { lireFigures } from '../../rythme/figures';
import { Chiffrage, estCompose, Evenement, sonsTenus } from '../../rythme/mesure';
import { verifierTempos } from '../frappes';
import { genererRythme, ParamsRythme } from '../rythmes';
import { Generateur } from '../types';

export interface ParamsChoisirRythme extends ParamsRythme {
  tempos: readonly number[];
  /** De 2 à 4 écritures proposées. */
  choix: number;
}

export interface QuestionChoisirRythme {
  type: 'choisir-rythme';
  chiffrage: Chiffrage;
  bpm: number;
  choix: Evenement[][];
  /** Indice de l'écriture jouée. */
  bonne: number;
}

export interface ReponseChoisirRythme {
  choix: number;
  tempsMs?: number;
}

const ESSAIS_DISTRACTEURS = 100;

/** Deux écritures différentes peuvent sonner pareil : deux soupirs et une demi-pause. */
function sonnentPareil(
  a: readonly Evenement[],
  b: readonly Evenement[],
  chiffrage: Chiffrage,
): boolean {
  const [sonsA, sonsB] = [a, b].map((r) => sonsTenus(r, { bpm: 60, chiffrage }));
  return (
    sonsA?.length === sonsB?.length &&
    !!sonsA?.every((s, i) => {
      const autre = sonsB?.[i];
      return (
        !!autre &&
        Math.abs(s.debutMs - autre.debutMs) < 1 &&
        Math.abs(s.dureeMs - autre.dureeMs) < 1
      );
    })
  );
}

/** E5 : on entend un rythme et on choisit son écriture. */
export const choisirRythme: Generateur<
  ParamsChoisirRythme,
  QuestionChoisirRythme,
  ReponseChoisirRythme
> = {
  generer(params, graine) {
    verifierTempos(params.tempos);
    if (!Number.isInteger(params.choix) || params.choix < 2 || params.choix > 4) {
      throw new RangeError('De 2 à 4 choix.');
    }
    const hasard = creerHasard(graine);
    const bpm = hasard.choisir(params.tempos);
    const rythmes = [genererRythme(hasard, params)];
    for (let essai = 0; essai < ESSAIS_DISTRACTEURS && rythmes.length < params.choix; essai++) {
      const candidat = genererRythme(hasard, params);
      if (!rythmes.some((r) => sonnentPareil(r, candidat, params.chiffrage)))
        rythmes.push(candidat);
    }
    if (rythmes.length < params.choix) {
      throw new RangeError('Ces figures ne donnent pas assez de rythmes différents.');
    }
    const bonne = hasard.entier(0, params.choix - 1);
    const [joue, ...autres] = rythmes as [Evenement[], ...Evenement[][]];
    autres.splice(bonne, 0, joue);
    return { type: 'choisir-rythme', chiffrage: params.chiffrage, bpm, choix: autres, bonne };
  },

  corriger(question, { choix, tempsMs }) {
    const joue = question.choix[question.bonne];
    if (!joue) throw new RangeError('La bonne réponse ne figure pas parmi les choix.');
    const reussi = choix === question.bonne;
    const ids = new Set(
      (lireFigures(joue, estCompose(question.chiffrage)) ?? []).map((l) => `rythme:${l.figure}`),
    );
    if (joue.some((e) => e.type === 'note' && e.lieeASuivante)) ids.add('rythme:liaison');
    return {
      score: reussi ? 1 : 0,
      competences: [...ids].map((id) =>
        tempsMs === undefined ? { id, reussi } : { id, reussi, tempsMs },
      ),
    };
  },
};
