import type { Resultat } from '../exercices/types';
import type { QuestionPrevue } from './composer';
import type { SeanceEnregistree } from './journal';

export interface Reponse {
  resultat: Resultat;
  juste: boolean;
  explication: string | null;
}

/** Séance commencée : gardée après chaque réponse, elle survit à la fermeture de l'application. */
export interface SeanceEnCours {
  /** Celui de la future ligne du journal : une séance ne peut pas y entrer deux fois. */
  id: string;
  leconId: string;
  versionContenu: number;
  questions: QuestionPrevue[];
  reponses: Reponse[];
  /** Temps passé à répondre, sans les absences. */
  actifMs: number;
  /** Dernière réponse, ou dernière ouverture. */
  majMs: number;
}

/** Au-delà, on suppose que le téléphone était posé ⚙️ */
export const PAUSE_MAX_MS = 3 * 60_000;
/** Plus vieille, une séance ne se reprend plus : mieux vaut la refaire ⚙️ */
export const VALIDITE_REPRISE_MS = 7 * 24 * 60 * 60_000;

export function demarrer(
  seance: Pick<SeanceEnCours, 'id' | 'leconId' | 'versionContenu' | 'questions'>,
  maintenant: number,
): SeanceEnCours {
  return { ...seance, reponses: [], actifMs: 0, majMs: maintenant };
}

export function rouvrir(seance: SeanceEnCours, maintenant: number): SeanceEnCours {
  return { ...seance, majMs: maintenant };
}

export function estFinie(seance: SeanceEnCours): boolean {
  return seance.reponses.length >= seance.questions.length;
}

export function repondre(
  seance: SeanceEnCours,
  reponse: Reponse,
  maintenant: number,
): SeanceEnCours {
  if (estFinie(seance)) throw new RangeError('Toutes les questions ont déjà leur réponse.');
  const ecoule = Math.min(Math.max(0, maintenant - seance.majMs), PAUSE_MAX_MS);
  return {
    ...seance,
    reponses: [...seance.reponses, reponse],
    actifMs: seance.actifMs + ecoule,
    majMs: maintenant,
  };
}

export function estReprenable(
  seance: SeanceEnCours,
  { versionContenu, maintenant }: { versionContenu: number; maintenant: number },
): boolean {
  return (
    seance.reponses.length > 0 &&
    !estFinie(seance) &&
    seance.versionContenu === versionContenu &&
    maintenant - seance.majMs <= VALIDITE_REPRISE_MS
  );
}

/** Reprise un autre jour, une séance compte pour celui où elle se termine. */
export function versJournal(seance: SeanceEnCours): SeanceEnregistree {
  return {
    id: seance.id,
    leconId: seance.leconId,
    versionContenu: seance.versionContenu,
    debutMs: seance.majMs - seance.actifMs,
    dureeS: Math.round(seance.actifMs / 1000),
    resultats: seance.reponses.map(({ resultat }, i) => ({
      type: (seance.questions[i] as QuestionPrevue).question.type,
      resultat,
    })),
  };
}
