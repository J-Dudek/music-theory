import { creerHasard } from '../../hasard/hasard';
import { positionSurPortee } from '../../notes/cle';
import { Hauteur } from '../../notes/hauteur';
import { resultatCompetence } from '../competences';
import { Generateur } from '../types';

/**
 * - `hauteur` : la seconde note est-elle plus grave, pareille ou plus aiguë ?
 * - `mouvement` : passe-t-on à la note voisine (conjoint) ou saute-t-on ?
 * - `ton` : entre deux notes voisines, un ton ou un demi-ton ?
 * - `intervalle` : seconde, tierce, quinte juste ou octave ?
 */
export type VarianteOreille = 'hauteur' | 'mouvement' | 'ton' | 'intervalle';
export type ReponseEntendue =
  | 'plus-grave'
  | 'pareil'
  | 'plus-aigu'
  | 'conjoint'
  | 'saut'
  | 'ton'
  | 'demi-ton'
  | 'seconde'
  | 'tierce'
  | 'quinte'
  | 'octave';

export interface ParamsOreille {
  variante: VarianteOreille;
  notes: readonly Hauteur[];
}

export interface QuestionOreille {
  type: 'oreille';
  variante: VarianteOreille;
  premiere: Hauteur;
  seconde: Hauteur;
  choix: readonly ReponseEntendue[];
}

export interface ReponseOreille {
  reponse: ReponseEntendue;
  tempsMs?: number;
}

const CHOIX: Record<VarianteOreille, readonly ReponseEntendue[]> = {
  hauteur: ['plus-grave', 'pareil', 'plus-aigu'],
  mouvement: ['conjoint', 'saut'],
  ton: ['demi-ton', 'ton'],
  intervalle: ['seconde', 'tierce', 'quinte', 'octave'],
};

/** Écart en degrés : do-ré = 1, quelle que soit l'altération. */
function degres(a: Hauteur, b: Hauteur): number {
  return positionSurPortee(b, 'sol') - positionSurPortee(a, 'sol');
}

export function entendu(variante: VarianteOreille, a: Hauteur, b: Hauteur): ReponseEntendue | null {
  switch (variante) {
    case 'hauteur':
      return b.midi > a.midi ? 'plus-aigu' : b.midi < a.midi ? 'plus-grave' : 'pareil';
    case 'mouvement': {
      const ecart = Math.abs(degres(a, b));
      return ecart === 0 ? null : ecart === 1 ? 'conjoint' : 'saut';
    }
    case 'ton': {
      if (Math.abs(degres(a, b)) !== 1) return null;
      const demiTons = Math.abs(b.midi - a.midi);
      return demiTons === 1 ? 'demi-ton' : demiTons === 2 ? 'ton' : null;
    }
    case 'intervalle': {
      const demiTons = Math.abs(b.midi - a.midi);
      switch (Math.abs(degres(a, b))) {
        case 1:
          return demiTons === 1 || demiTons === 2 ? 'seconde' : null;
        case 2:
          return demiTons === 3 || demiTons === 4 ? 'tierce' : null;
        case 4:
          return demiTons === 7 ? 'quinte' : null;
        case 7:
          return demiTons === 12 ? 'octave' : null;
        default:
          return null;
      }
    }
  }
}

/** E8 : deux notes jouées l'une après l'autre, on dit ce qu'on entend. */
export const oreille: Generateur<ParamsOreille, QuestionOreille, ReponseOreille> = {
  generer({ variante, notes }, graine) {
    const paires = notes.flatMap((a) =>
      notes.flatMap((b) => {
        const reponse = entendu(variante, a, b);
        return reponse ? [{ a, b, reponse }] : [];
      }),
    );
    const choix = CHOIX[variante];
    // La réponse est tirée d'abord : chaque choix doit pouvoir sortir aussi souvent.
    const possibles = choix.filter((c) => paires.some((p) => p.reponse === c));
    if (possibles.length < 2) {
      throw new RangeError('Ces notes ne donnent pas au moins deux réponses différentes.');
    }
    const hasard = creerHasard(graine);
    const reponse = hasard.choisir(possibles);
    const { a, b } = hasard.choisir(paires.filter((p) => p.reponse === reponse));
    return { type: 'oreille', variante, premiere: a, seconde: b, choix };
  },

  corriger(question, { reponse, tempsMs }) {
    const reussi = reponse === entendu(question.variante, question.premiere, question.seconde);
    return {
      score: reussi ? 1 : 0,
      competences: [resultatCompetence(`oreille:${question.variante}`, reussi, tempsMs)],
    };
  },
};
