import { ReponseEntendue } from '../../domaine/exercices/oreille/oreille';
import { Metre } from '../../domaine/exercices/metre/metre';
import { Mode } from '../../domaine/exercices/mode/mode';
import { Sens } from '../../domaine/exercices/monte-descend/monte-descend';
import { QuestionValeurs, Valeur } from '../../domaine/exercices/valeurs/valeurs';
import { Pistons } from '../../domaine/instruments/trompette';
import { Alteration, Hauteur, NomNote } from '../../domaine/notes/hauteur';
import { Symbole } from '../../domaine/rythme/annotations';
import { Figure } from '../../domaine/rythme/figures';
import { LETTRES_MESURES } from '../../infra/partition/dessins-structure';

export const NOM_AFFICHE: Record<NomNote, string> = {
  do: 'do',
  re: 'ré',
  mi: 'mi',
  fa: 'fa',
  sol: 'sol',
  la: 'la',
  si: 'si',
};

export const SENS_AFFICHE: Record<Sens, string> = {
  monte: 'Ça monte',
  descend: 'Ça descend',
  pareil: 'C’est pareil',
};

export const ENTENDU_AFFICHE: Record<ReponseEntendue, string> = {
  'plus-grave': 'Plus grave',
  pareil: 'Pareil',
  'plus-aigu': 'Plus aigu',
  conjoint: 'Note voisine',
  saut: 'Saut',
  ton: 'Un ton',
  'demi-ton': 'Un demi-ton',
  seconde: 'Seconde',
  tierce: 'Tierce',
  quinte: 'Quinte',
  octave: 'Octave',
};

export const METRE_AFFICHE: Record<Metre, { nom: string; aide: string }> = {
  binaire: { nom: 'Binaire', aide: 'le temps se partage en deux' },
  ternaire: { nom: 'Ternaire', aide: 'le temps se partage en trois' },
};

export const MODE_AFFICHE: Record<Mode, { nom: string; aide: string }> = {
  majeur: { nom: 'Majeur', aide: 'la troisième note est plus haute, la couleur plus claire' },
  mineur: { nom: 'Mineur', aide: 'la troisième note est plus basse, la couleur plus sombre' },
};

/** Ce que le signe demande : c'est le choix proposé ; son nom vient à la correction. */
export const SYMBOLE_AFFICHE: Record<Symbole, { nom: string; sens: string }> = {
  pianissimo: { nom: 'pp, pianissimo', sens: 'Très doux' },
  piano: { nom: 'p, piano', sens: 'Doux' },
  'mezzo-piano': { nom: 'mp, mezzo piano', sens: 'Moyennement doux' },
  'mezzo-forte': { nom: 'mf, mezzo forte', sens: 'Moyennement fort' },
  forte: { nom: 'f, forte', sens: 'Fort' },
  fortissimo: { nom: 'ff, fortissimo', sens: 'Très fort' },
  crescendo: { nom: 'crescendo', sens: 'De plus en plus fort' },
  decrescendo: { nom: 'decrescendo', sens: 'De plus en plus doux' },
  staccato: { nom: 'staccato', sens: 'Notes détachées' },
  accent: { nom: 'accent', sens: 'Note appuyée' },
  tenu: { nom: 'tenu', sens: 'Note bien tenue' },
  legato: { nom: 'legato', sens: 'Notes enchaînées' },
};

export const CONSIGNE_OREILLE = {
  hauteur: 'La deuxième note est-elle plus grave, pareille ou plus aiguë ?',
  mouvement: 'Passe-t-on à la note voisine, ou saute-t-on ?',
  ton: 'Entre ces deux notes voisines : un ton ou un demi-ton ?',
  intervalle: 'Quel intervalle entends-tu entre ces deux notes ?',
} as const;

export const FIGURE_AFFICHE: Record<Figure, string> = {
  ronde: 'Ronde',
  blanche: 'Blanche',
  'blanche-pointee': 'Blanche pointée',
  noire: 'Noire',
  pause: 'Pause',
  'demi-pause': 'Demi-pause',
  soupir: 'Soupir',
  'deux-croches': 'Deux croches',
  'demi-soupir': 'Demi-soupir et croche',
  'noire-pointee-croche': 'Noire pointée et croche',
  syncope: 'Croche, noire, croche',
  'quatre-doubles': 'Quatre doubles',
  'croche-deux-doubles': 'Croche et deux doubles',
  'deux-doubles-croche': 'Deux doubles et croche',
  triolet: 'Triolet',
  'trois-croches': 'Trois croches',
  'noire-pointee': 'Noire pointée',
  'noire-croche': 'Noire et croche',
};

/** E13 : la valeur avec son article, et son pluriel pour « combien de … ? ». */
export const VALEUR_AFFICHE: Record<Valeur, { une: string; pluriel: string }> = {
  ronde: { une: 'une ronde', pluriel: 'rondes' },
  blanche: { une: 'une blanche', pluriel: 'blanches' },
  'blanche-pointee': { une: 'une blanche pointée', pluriel: 'blanches pointées' },
  noire: { une: 'une noire', pluriel: 'noires' },
  croche: { une: 'une croche', pluriel: 'croches' },
  pause: { une: 'une pause', pluriel: 'pauses' },
  'demi-pause': { une: 'une demi-pause', pluriel: 'demi-pauses' },
  soupir: { une: 'un soupir', pluriel: 'soupirs' },
};

export function majuscule(texte: string): string {
  return texte.charAt(0).toUpperCase() + texte.slice(1);
}

export function consigneValeurs(q: QuestionValeurs): string {
  const v = VALEUR_AFFICHE[q.valeur];
  return q.unite
    ? `${majuscule(v.une)}, c’est combien de ${VALEUR_AFFICHE[q.unite].pluriel} ?`
    : `Combien de temps dure ${v.une} ?`;
}

export function solutionValeurs(q: QuestionValeurs): string {
  const n = q.choix[q.bonne] ?? 0;
  const v = majuscule(VALEUR_AFFICHE[q.valeur].une);
  // En équivalence, la réponse vaut toujours au moins 2 : le pluriel suffit.
  return q.unite ? `${v} = ${n} ${VALEUR_AFFICHE[q.unite].pluriel}.` : `${v} dure ${n} temps.`;
}

export const NOMS_NATURELS: readonly NomNote[] = ['do', 're', 'mi', 'fa', 'sol', 'la', 'si'];

export function libellePistons(pistons: Pistons): string {
  return pistons.length === 0 ? 'à vide' : pistons.join('-');
}

export const SIGNE: Record<Alteration, string> = { [-1]: '♭', 0: '', 1: '♯' };

/** « fa♯ », « si♭ », « ré ». */
export function nomComplet(h: Hauteur): string {
  return `${NOM_AFFICHE[h.nom]}${SIGNE[h.alteration]}`;
}

/** Suite de mesures, chacune désignée par sa lettre. */
export function lettres(mesures: readonly number[]): string {
  return mesures.map((i) => LETTRES_MESURES[i]).join(' ');
}
