import { Piston } from '../../domaine/instruments/trompette';
import { Alteration } from '../../domaine/notes/hauteur';

/** Touches des pistons : J K L, comme les trois doigts posés, ou 1 2 3. */
const TOUCHES_PISTONS: Readonly<Partial<Record<string, Piston>>> = {
  j: 1,
  k: 2,
  l: 3,
  '1': 1,
  '2': 2,
  '3': 3,
};

/** Touches : b pour bémol, n pour naturel (bécarre), d ou # pour dièse. */
const TOUCHES_ALTERATION: Readonly<Partial<Record<string, Alteration>>> = {
  b: -1,
  n: 0,
  d: 1,
  '#': 1,
};

export interface ContexteClavier {
  /** Choisir une réponse, en écrire une morceau par morceau, ou enfoncer des pistons. */
  mode: 'choix' | 'ecrire' | 'pistons';
  /** Nombre de boutons qu'un chiffre peut désigner. */
  choix: number;
  /** La réponse peut être validée. */
  pret: boolean;
  alterations: boolean;
}

export type Action =
  | { type: 'choisir'; rang: number }
  | { type: 'alterer'; alteration: Alteration }
  | { type: 'piston'; piston: Piston }
  | { type: 'effacer' }
  | { type: 'valider' };

/** Ce que demande une touche ; null si elle ne sert pas à la question. */
export function actionDe(touche: string, contexte: ContexteClavier): Action | null {
  const { mode, choix, pret, alterations } = contexte;
  const lettre = touche.toLowerCase();
  const alteration = TOUCHES_ALTERATION[lettre];
  if (alterations && alteration !== undefined) return { type: 'alterer', alteration };
  if (mode !== 'choix' && touche === 'Enter') return pret ? { type: 'valider' } : null;
  if (mode === 'pistons') {
    const piston = TOUCHES_PISTONS[lettre];
    return piston ? { type: 'piston', piston } : null;
  }
  if (mode === 'ecrire' && touche === 'Backspace') return { type: 'effacer' };
  const rang = Number(touche);
  return Number.isInteger(rang) && rang >= 1 && rang <= choix
    ? { type: 'choisir', rang: rang - 1 }
    : null;
}
