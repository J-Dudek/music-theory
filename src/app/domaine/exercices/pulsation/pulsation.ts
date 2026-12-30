import { creerHasard } from '../../hasard/hasard';
import { instantsReguliers } from '../../rythme/pulsation';
import { jugerFrappes, ReponseFrappes, SEUIL_REUSSITE_RYTHME, verifierTempos } from '../frappes';
import { Generateur } from '../types';

/** Une mesure à 4/4 pour se caler avant de frapper ⚙️. */
export const TEMPS_AMORCE = 4;

export interface ParamsPulsation {
  tempos: readonly number[];
  /** Nombre de temps à frapper. */
  temps: number;
}

export interface QuestionPulsation {
  type: 'pulsation';
  bpm: number;
  /** Clics du métronome depuis le premier (ms), amorce comprise. */
  clicsMs: number[];
  attendusMs: number[];
}

/** E3 : frapper chaque temps avec le métronome. */
export const pulsation: Generateur<ParamsPulsation, QuestionPulsation, ReponseFrappes> = {
  generer({ tempos, temps }, graine) {
    verifierTempos(tempos);
    if (!Number.isInteger(temps) || temps < 1) throw new RangeError('Au moins un temps à frapper.');
    const bpm = creerHasard(graine).choisir(tempos);
    const clicsMs = instantsReguliers({ debutMs: 0, bpm, nombre: TEMPS_AMORCE + temps });
    return { type: 'pulsation', bpm, clicsMs, attendusMs: clicsMs.slice(TEMPS_AMORCE) };
  },

  corriger(question, reponse) {
    const { score } = jugerFrappes(question.attendusMs, question.attendusMs[0] ?? 0, reponse);
    return {
      score,
      competences: [{ id: 'rythme:pulsation', reussi: score >= SEUIL_REUSSITE_RYTHME }],
    };
  },
};
