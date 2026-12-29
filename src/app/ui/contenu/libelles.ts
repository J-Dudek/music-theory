import type { Famille } from '../../domaine/jeux/defi';
import { NOM_AFFICHE } from '../exercices/textes';
import { nomsDuMidi } from '../../domaine/accordage/accordage';
import { hauteur, libelleNote, NomNote } from '../../domaine/notes/hauteur';
import { EtatEtape } from '../../domaine/progression/parcours';
import type { Difficulte, Theme } from '../../domaine/seance/entrainement';
import type { SeanceEnregistree } from '../../domaine/seance/journal';
import type { Timbre } from '../../infra/audio/echantillons';
import { VERSION_CONTENU } from '../../../content/parcours';

const FIGURES: Record<string, string> = {
  ronde: 'la ronde',
  blanche: 'la blanche',
  'blanche-pointee': 'la blanche pointée',
  noire: 'la noire',
  pause: 'la pause',
  'demi-pause': 'la demi-pause',
  soupir: 'le soupir',
  'deux-croches': 'les deux croches',
  'demi-soupir': 'le demi-soupir',
  'noire-pointee-croche': 'la noire pointée',
  syncope: 'la syncope',
  'quatre-doubles': 'les doubles croches',
  'croche-deux-doubles': 'la croche et deux doubles',
  'deux-doubles-croche': 'les deux doubles et croche',
  triolet: 'le triolet',
  'trois-croches': 'les trois croches à 6/8',
  'noire-pointee': 'la noire pointée à 6/8',
  'noire-croche': 'la noire et croche à 6/8',
  liaison: 'la liaison',
  anacrouse: 'l’anacrouse',
  'changement-mesure': 'les changements de mesure',
  pulsation: 'la pulsation',
};

const PORTEE: Record<string, string> = {
  lignes: 'les lignes',
  interlignes: 'les interlignes',
  sens: 'le sens des notes',
};

const OREILLE: Record<string, string> = {
  hauteur: 'le grave et l’aigu',
  mouvement: 'les notes voisines et les sauts',
  ton: 'les tons et demi-tons',
  intervalle: 'les intervalles',
  metre: 'le binaire et le ternaire',
  mode: 'le majeur et le mineur',
  accord: 'les accords majeurs et mineurs',
  expression: 'les nuances et articulations à l’oreille',
};

const SIGNES: Record<string, string> = {
  nuances: 'les nuances',
  crescendo: 'le crescendo et le decrescendo',
  articulations: 'les articulations',
};

const LECTURE: Record<string, string> = {
  intervalle: 'la lecture des intervalles',
  reprise: 'les barres de reprise',
  volta: 'la 1re et la 2e fois',
  'da-capo': 'le da capo',
  vue: 'la lecture à vue',
};

/** « sib » → « si♭ » ; l'octave n'est pas dite, le contexte suffit. */
function nomAltere(nom: string): string {
  const lu = /^(do|re|mi|fa|sol|la|si)([bd]?)$/.exec(nom);
  if (!lu) return nom;
  const signe = lu[2] === 'b' ? '♭' : lu[2] === 'd' ? '♯' : '';
  return `${NOM_AFFICHE[lu[1] as NomNote]}${signe}`;
}

/** « fa », « fa♯ » : l'altération se déduit du numéro MIDI. */
function nomDeNote(nom: string, midi: number): string {
  if (!(nom in NOM_AFFICHE)) return nom;
  const naturel = hauteur(nom as NomNote, 0).midi % 12;
  const ecart = (((midi - naturel) % 12) + 12) % 12;
  const signe = ecart === 1 ? '♯' : ecart === 11 ? '♭' : '';
  return `${NOM_AFFICHE[nom as NomNote]}${signe}`;
}

/** « le fa », « la noire »… pour dire ce qui reste à consolider. */
export function libelleCompetence(id: string): string {
  const [famille, nom] = id.split(':');
  if (famille === 'note') {
    const [, , midi, cle] = id.split(':');
    return `le ${nomDeNote(nom ?? '', Number(midi))}${cle === 'fa' ? ' en clé de fa' : ''}`;
  }
  if (famille === 'armure') return `l’armure de ${nomAltere(nom ?? '')} majeur`;
  if (id === 'alteration:becarre') return 'le bécarre';
  if (famille === 'rythme') return FIGURES[nom ?? ''] ?? nom ?? id;
  if (famille === 'portee') return PORTEE[nom ?? ''] ?? nom ?? id;
  if (famille === 'oreille') return OREILLE[nom ?? ''] ?? id;
  if (famille === 'signe') return SIGNES[nom ?? ''] ?? id;
  if (famille === 'lecture') return LECTURE[nom ?? ''] ?? id;
  if (famille === 'jouer') return `le ${nomAltere(nom ?? '')} sur l’instrument`;
  if (famille === 'doigte') return `le doigté du ${nomAltere(nom ?? '')}`;
  return id;
}

export const ETAT_AFFICHE: Record<EtatEtape, { libelle: string; icone: string }> = {
  verrouillee: { libelle: 'À venir', icone: '🔒' },
  ouverte: { libelle: 'À faire', icone: '○' },
  terminee: { libelle: 'Faite', icone: '✓' },
  ratee: { libelle: 'À retenter', icone: '↻' },
  validee: { libelle: 'Validée', icone: '✓' },
  doree: { libelle: 'Dorée', icone: '★' },
  passee: { libelle: 'Passée', icone: '»' },
};

/** UUID v4 : crypto.randomUUID n'existe qu'en contexte sécurisé (pas sur http://192.168…). */
export function nouvelIdentifiant(): string {
  if (typeof crypto.randomUUID === 'function' && isSecureContext) return crypto.randomUUID();
  const octets = crypto.getRandomValues(new Uint8Array(16));
  octets[6] = ((octets[6] ?? 0) & 0x0f) | 0x40;
  octets[8] = ((octets[8] ?? 0) & 0x3f) | 0x80;
  const hex = [...octets].map((o) => o.toString(16).padStart(2, '0')).join('');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

export const TIMBRE_AFFICHE: Record<Timbre, string> = {
  piano: 'Le piano',
  flute: 'La flûte',
  clarinette: 'La clarinette',
  hautbois: 'Le hautbois',
  saxophone: 'Le saxophone',
  trompette: 'La trompette',
  trombone: 'Le trombone',
  violon: 'Le violon',
};

export const BUT_AFFICHE = {
  aucun: 'Pas de but précis',
  fanfare: 'Lire une partition de fanfare',
  enfant: 'Aider mon enfant',
  instrument: 'Reprendre un instrument',
} as const;

export function graineAuHasard(): number {
  return (crypto.getRandomValues(new Uint32Array(1))[0] ?? 0) % 2 ** 31;
}

/** Numéro du jour local depuis le 1er janvier 1970, comme l'attend le domaine. */
export function jourLocal(instantMs: number): number {
  const date = new Date(instantMs);
  return Math.floor(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 86_400_000);
}

/** Nom écrit de ce qui est joué, tel que l'instrumentiste le lit. */
export function nomJoue(midiReel: number, transposition: number): string {
  return nomsDuMidi(Math.round(midiReel) - transposition)
    .map(libelleNote)
    .join(' ou ');
}

/** Ligne du journal pour une séance commencée à `debutMs` et finie maintenant. */
export function seanceFinie(
  leconId: string,
  debutMs: number,
  resultats: SeanceEnregistree['resultats'],
): SeanceEnregistree {
  return {
    id: nouvelIdentifiant(),
    leconId,
    debutMs,
    dureeS: Math.round((Date.now() - debutMs) / 1000),
    versionContenu: VERSION_CONTENU,
    resultats,
  };
}

/** Vedette du défi, après « aujourd'hui, surtout… ». */
export const VEDETTE_AFFICHEE: Record<Famille, string> = {
  notes: 'la lecture des notes',
  valeurs: 'la durée des figures',
  piano: 'les notes au piano',
  intervalles: 'les intervalles',
  'cle-de-fa': 'la clé de fa',
  symboles: 'les signes et les nuances',
  sens: 'ce qui monte et ce qui descend',
  lignes: 'les lignes de la portée',
};

export const THEME_AFFICHE: Record<Theme, { titre: string; detail: string }> = {
  lecture: { titre: 'Lire les notes', detail: 'Nommer et placer les notes sur la portée.' },
  rythme: { titre: 'Rythme', detail: 'Frapper, reconnaître et compléter des rythmes.' },
  melodie: { titre: 'Lire une mélodie', detail: 'Les notes et le rythme ensemble.' },
  oreille: { titre: 'Oreille', detail: 'Reconnaître ce que tu entends.' },
  dictee: { titre: 'Dictées', detail: 'Écrire le rythme ou les notes que tu entends.' },
  piano: { titre: 'Piano', detail: 'Trouver les notes sur le clavier.' },
  signes: { titre: 'Signes et intervalles', detail: 'Nuances, reprises, distances entre notes.' },
  'cle-de-fa': { titre: 'Clé de fa', detail: 'Lire les notes des instruments graves.' },
};

export const DIFFICULTE_AFFICHEE: Record<Difficulte, { nom: string; precision: string }> = {
  facile: { nom: 'Facile', precision: 'Les bases : ce qu’on apprend au début du parcours.' },
  moyen: { nom: 'Moyen', precision: 'Plus de notes, des altérations et des rythmes plus serrés.' },
  avance: { nom: 'Avancé', precision: 'Tonalités, triolets, déchiffrage : la fin du parcours.' },
};
