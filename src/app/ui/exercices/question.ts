import { NgTemplateOutlet } from '@angular/common';
import {
  afterNextRender,
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  inject,
  input,
  output,
  signal,
} from '@angular/core';
import { choisirRythme } from '../../domaine/exercices/choisir-rythme/choisir-rythme';
import { completerMesure } from '../../domaine/exercices/completer-mesure/completer-mesure';
import { doigte } from '../../domaine/exercices/doigte/doigte';
import { lireIntervalle } from '../../domaine/exercices/lire-intervalle/lire-intervalle';
import { Metre, metre } from '../../domaine/exercices/metre/metre';
import { Mode, mode } from '../../domaine/exercices/mode/mode';
import { ordre } from '../../domaine/exercices/ordre/ordre';
import { symbole } from '../../domaine/exercices/symbole/symbole';
import { Annotation, Symbole } from '../../domaine/rythme/annotations';
import { Duree, NOIRE } from '../../domaine/rythme/duree';
import { LETTRES_MESURES } from '../../infra/partition/dessins';
import { StructureEcrite } from '../composants/dessins/structure-ecrite';
import { lireMelodie } from '../../domaine/exercices/lire-melodie/lire-melodie';
import { lireSuite } from '../../domaine/exercices/lire-suite/lire-suite';
import { entendu, oreille, ReponseEntendue } from '../../domaine/exercices/oreille/oreille';
import { Piston, Pistons } from '../../domaine/instruments/trompette';
import { Figure, HAUTEUR_RYTHME } from '../../domaine/rythme/figures';
import {
  dicteeRythmique,
  peutAjouter,
  sonsDeLaDictee,
  vueDeLaDictee,
} from '../../domaine/exercices/dictee-rythmique/dictee-rythmique';
import { frapperRythme } from '../../domaine/exercices/frapper-rythme/frapper-rythme';
import { SEUIL_REUSSITE_RYTHME } from '../../domaine/exercices/frappes';
import { monteDescend, Sens, sensEntre } from '../../domaine/exercices/monte-descend/monte-descend';
import { nommerNote } from '../../domaine/exercices/nommer-note/nommer-note';
import { placerNote } from '../../domaine/exercices/placer-note/placer-note';
import { dicteeNotes } from '../../domaine/exercices/dictee-notes/dictee-notes';
import { pulsation, TEMPS_AMORCE } from '../../domaine/exercices/pulsation/pulsation';
import { Question } from '../../domaine/exercices/registre';
import { positionDe, toucherLigne } from '../../domaine/exercices/toucher-ligne/toucher-ligne';
import { Resultat } from '../../domaine/exercices/types';
import { POURQUOI } from '../contenu/pourquoi';
import { hauteurAPosition, positionSurPortee } from '../../domaine/notes/cle';
import { Alteration, Hauteur, lireNote, NomNote } from '../../domaine/notes/hauteur';
import {
  attaques,
  chiffrage,
  Changement,
  Chiffrage,
  decouperEnMesures,
  estCompose,
  Evenement,
  pulsationDe,
  indicesAttaques,
} from '../../domaine/rythme/mesure';
import {
  dessinDe,
  QuestionValeurs,
  Valeur,
  valeurs,
} from '../../domaine/exercices/valeurs/valeurs';
import { periodeMs } from '../../domaine/rythme/pulsation';
import { toleranceNiveau } from '../../domaine/rythme/tolerance';
import { Ecoute } from '../../infra/audio/ecoute';
import { HorlogeAudio } from '../../infra/audio/horloge';
import { Metronome } from '../../infra/audio/metronome';
import { CompensationsAppareil } from '../../infra/stockage/compensations';
import { AmbianceService } from '../ambiances/ambiance';
import { nomPosition, PorteePositions } from '../composants/dessins/portee-positions';
import { PorteeNotes } from '../composants/dessins/portee-notes';
import { RythmeEcrit } from '../composants/dessins/rythme-ecrit';
import { ClavierPiano } from '../composants/clavier/clavier-piano';
import { clavier } from '../../domaine/exercices/clavier/clavier';
import { ZoneFrappe } from '../composants/zone-frappe/zone-frappe';

export interface Correction {
  resultat: Resultat;
  juste: boolean;
  /** Ce qu'il fallait répondre, ou le détail d'un rythme. */
  explication: string | null;
}

export const NOM_AFFICHE: Record<NomNote, string> = {
  do: 'do',
  re: 'ré',
  mi: 'mi',
  fa: 'fa',
  sol: 'sol',
  la: 'la',
  si: 'si',
};

const SENS_AFFICHE: Record<Sens, string> = {
  monte: 'Ça monte',
  descend: 'Ça descend',
  pareil: 'C’est pareil',
};

const ENTENDU_AFFICHE: Record<ReponseEntendue, string> = {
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

const METRE_AFFICHE: Record<Metre, { nom: string; aide: string }> = {
  binaire: { nom: 'Binaire', aide: 'le temps se partage en deux' },
  ternaire: { nom: 'Ternaire', aide: 'le temps se partage en trois' },
};

const MODE_AFFICHE: Record<Mode, { nom: string; aide: string }> = {
  majeur: { nom: 'Majeur', aide: 'la troisième note est plus haute, la couleur plus claire' },
  mineur: { nom: 'Mineur', aide: 'la troisième note est plus basse, la couleur plus sombre' },
};

/** Ce que le signe demande : c'est le choix proposé ; son nom vient à la correction. */
const SYMBOLE_AFFICHE: Record<Symbole, { nom: string; sens: string }> = {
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

/** Phrase où le signe s'écrit ou s'entend. */
const PHRASE_LUE = ['fa3', 'sol3', 'la3', 'sol3'].map(lireNote);
const PHRASE_JOUEE = ['do3', 'ré3', 'mi3', 'fa3', 'sol3', 'fa3', 'mi3', 'ré3'].map(lireNote);
const PAS_PHRASE_MS = 380;
const SUR_TOUTE_LA_PHRASE: readonly Symbole[] = [
  'crescendo',
  'decrescendo',
  'legato',
  'staccato',
  'tenu',
];

/** Force et longueur de chaque note, selon le signe à faire entendre. */
function jeuDe(s: Symbole, rang: number): { force: number; dureeMs: number } {
  const part = rang / (PHRASE_JOUEE.length - 1);
  switch (s) {
    case 'crescendo':
      return { force: 0.12 + 0.88 * part, dureeMs: PAS_PHRASE_MS };
    case 'decrescendo':
      return { force: 1 - 0.88 * part, dureeMs: PAS_PHRASE_MS };
    case 'staccato':
      return { force: 0.7, dureeMs: PAS_PHRASE_MS * 0.25 };
    default:
      return { force: 0.7, dureeMs: PAS_PHRASE_MS * 1.2 };
  }
}

const CONSIGNE_OREILLE = {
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
const VALEUR_AFFICHE: Record<Valeur, { une: string; pluriel: string }> = {
  ronde: { une: 'une ronde', pluriel: 'rondes' },
  blanche: { une: 'une blanche', pluriel: 'blanches' },
  'blanche-pointee': { une: 'une blanche pointée', pluriel: 'blanches pointées' },
  noire: { une: 'une noire', pluriel: 'noires' },
  croche: { une: 'une croche', pluriel: 'croches' },
  pause: { une: 'une pause', pluriel: 'pauses' },
  'demi-pause': { une: 'une demi-pause', pluriel: 'demi-pauses' },
  soupir: { une: 'un soupir', pluriel: 'soupirs' },
};

function majuscule(texte: string): string {
  return texte.charAt(0).toUpperCase() + texte.slice(1);
}

function consigneValeurs(q: QuestionValeurs): string {
  const v = VALEUR_AFFICHE[q.valeur];
  return q.unite
    ? `${majuscule(v.une)}, c’est combien de ${VALEUR_AFFICHE[q.unite].pluriel} ?`
    : `Combien de temps dure ${v.une} ?`;
}

function solutionValeurs(q: QuestionValeurs): string {
  const n = q.choix[q.bonne] ?? 0;
  const v = majuscule(VALEUR_AFFICHE[q.valeur].une);
  // En équivalence, la réponse vaut toujours au moins 2 : le pluriel suffit.
  return q.unite ? `${v} = ${n} ${VALEUR_AFFICHE[q.unite].pluriel}.` : `${v} dure ${n} temps.`;
}

const NOMS_NATURELS: readonly NomNote[] = ['do', 're', 'mi', 'fa', 'sol', 'la', 'si'];

/** Touches des pistons : J K L, comme les trois doigts posés, ou 1 2 3. */
const TOUCHES_PISTONS: Record<string, Piston> = { j: 1, k: 2, l: 3, '1': 1, '2': 2, '3': 3 };

export function libellePistons(pistons: Pistons): string {
  return pistons.length === 0 ? 'à vide' : pistons.join('-');
}

const SIGNE: Record<Alteration, string> = { [-1]: '♭', 0: '', 1: '♯' };

/** « fa♯ », « si♭ », « ré ». */
export function nomComplet(h: Hauteur): string {
  return `${NOM_AFFICHE[h.nom]}${SIGNE[h.alteration]}`;
}

/** Touches : b pour bémol, n pour naturel (bécarre), d ou # pour dièse. */
const TOUCHES_ALTERATION: Record<string, Alteration> = { b: -1, n: 0, d: 1, '#': 1 };

const DELAI_ECOUTE_S = 0.3;
const RAFRAICHISSEMENT_MS = 250;

function nombreMesures(
  evenements: readonly Evenement[],
  q: { chiffrage: Chiffrage; anacrouse?: Duree; changements?: readonly Changement[] },
): number {
  const decoupage = decouperEnMesures(evenements, q.chiffrage, q);
  return decoupage.ok ? decoupage.mesures.length : 1;
}

@Component({
  selector: 'app-question',
  imports: [
    ClavierPiano,
    NgTemplateOutlet,
    PorteeNotes,
    PorteePositions,
    RythmeEcrit,
    StructureEcrite,
    ZoneFrappe,
  ],
  templateUrl: './question.html',
  styleUrl: './question.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '(document:keydown)': 'raccourci($event)' },
})
export class QuestionExercice {
  readonly question = input.required<Question>();
  readonly niveau = input.required<number>();
  /** Dans une course, rien à déplier sous la question. */
  readonly sansAide = input(false);
  readonly corrigee = output<Correction>();

  private readonly horloge = inject(HorlogeAudio);
  private readonly metronome = inject(Metronome);
  private readonly compensations = inject(CompensationsAppareil);
  private readonly ambiance = inject(AmbianceService);
  protected readonly chrono = computed(() => this.ambiance.config().chrono);
  protected readonly pourquoi = computed(() => {
    if (this.sansAide() || !this.ambiance.config().pourquoi) return null;
    const q = this.question();
    return POURQUOI[q.type === 'lire-melodie' && q.aVue ? 'dechiffrer' : q.type];
  });
  private readonly ecoute = inject(Ecoute);
  private readonly debut = performance.now();
  private minuteur = 0;
  private tempsSuite: number[] = [];
  private touchesMelodie: number[] = [];
  private tempsEssai: number | null = null;

  /** Indice du choix, position touchée… selon le type ; null tant qu'on n'a pas répondu. */
  protected readonly reponse = signal<number | null>(null);
  protected readonly verrouillee = computed(() => this.reponse() !== null);
  protected readonly nomAffiche = NOM_AFFICHE;
  protected readonly sensAffiche = SENS_AFFICHE;
  protected readonly nombreMesures = nombreMesures;
  protected readonly entenduAffiche = ENTENDU_AFFICHE;
  protected readonly consigneOreille = CONSIGNE_OREILLE;
  protected readonly figureAffiche = FIGURE_AFFICHE;
  protected readonly libellePistons = libellePistons;
  protected readonly nomsBoutons = (['do', 're', 'mi', 'fa', 'sol', 'la', 'si'] as const).map(
    (n) => NOM_AFFICHE[n],
  );

  /** E7 : noms déjà donnés et temps restant. */
  protected readonly nomsSuite = signal<NomNote[]>([]);
  protected readonly restantMs = signal(0);
  /** E9 : attaque en cours, d'après l'horloge des clics. */
  protected readonly attaqueCourante = signal<number | null>(null);
  /** E1 : altération choisie avant le nom. */
  protected readonly alteration = signal<Alteration>(0);
  protected readonly signeChoisi = computed(() => SIGNE[this.alteration()]);
  protected readonly nomComplet = nomComplet;
  protected readonly alterationsProposees: {
    valeur: Alteration;
    signe: string;
    libelle: string;
    touche: string;
  }[] = [
    { valeur: -1, signe: '♭', libelle: 'Bémol', touche: 'B' },
    { valeur: 0, signe: '♮', libelle: 'Sans altération', touche: 'N' },
    { valeur: 1, signe: '♯', libelle: 'Dièse', touche: 'D' },
  ];
  /** E10 : pistons enfoncés. */
  protected readonly pistons = signal<Piston[]>([]);

  protected readonly nommer = computed(() => this.si('nommer-note'));
  protected readonly placer = computed(() => this.si('placer-note'));
  protected readonly toucher = computed(() => this.si('toucher-ligne'));
  protected readonly sens = computed(() => this.si('monte-descend'));
  protected readonly battre = computed(() => this.si('pulsation'));
  protected readonly frapper = computed(() => this.si('frapper-rythme'));
  protected readonly choisir = computed(() => this.si('choisir-rythme'));
  protected readonly completer = computed(() => this.si('completer-mesure'));
  protected readonly suite = computed(() => this.si('lire-suite'));
  protected readonly entendre = computed(() => this.si('oreille'));
  protected readonly melodie = computed(() => this.si('lire-melodie'));
  protected readonly partage = computed(() => this.si('metre'));
  protected readonly metreAffiche = METRE_AFFICHE;
  protected readonly intervalle = computed(() => this.si('lire-intervalle'));
  protected readonly couleur = computed(() => this.si('mode'));
  protected readonly modeAffiche = MODE_AFFICHE;
  protected readonly signe = computed(() => this.si('symbole'));
  protected readonly symboleAffiche = SYMBOLE_AFFICHE;
  protected readonly phraseLue: readonly Evenement[] = PHRASE_LUE.map((h) => ({
    type: 'note',
    hauteur: h,
    duree: NOIRE,
  }));
  protected readonly chiffragePhrase = chiffrage(4, 4);
  protected readonly signeEcrit = computed((): Annotation[] => {
    const q = this.signe();
    if (!q) return [];
    const etendu = SUR_TOUTE_LA_PHRASE.includes(q.symbole);
    return [{ symbole: q.symbole, de: 0, a: etendu ? PHRASE_LUE.length - 1 : 0 }];
  });
  protected readonly parcoursMesures = computed(() => this.si('ordre'));
  protected readonly lettres = (mesures: readonly number[]) =>
    mesures.map((i) => LETTRES_MESURES[i]).join(' ');
  protected readonly pulsationDe = pulsationDe;
  protected readonly uniteBattue = (c: Chiffrage) => (estCompose(c) ? 'noire pointée' : 'noire');
  protected readonly doigter = computed(() => this.si('doigte'));
  protected readonly valeur = computed(() => this.si('valeurs'));
  protected readonly dictee = computed(() => this.si('dictee-rythmique'));
  protected readonly piano = computed(() => this.si('clavier'));
  protected readonly dicteeN = computed(() => this.si('dictee-notes'));
  /** E15 : positions placées après la note donnée. */
  protected readonly placees = signal<number[]>([]);
  protected readonly notesPlacees = computed(() => {
    const q = this.dicteeN();
    if (!q) return [];
    return [q.notes[0] as Hauteur, ...this.placees().map((p) => hauteurAPosition(p, q.cle))];
  });
  protected readonly dicteeNotesPleine = computed(() => {
    const q = this.dicteeN();
    return !!q && this.placees().length === q.notes.length - 1;
  });
  protected readonly nomsDesNotes = (notes: readonly Hauteur[]) =>
    notes.map((n) => NOM_AFFICHE[n.nom]).join(', ');
  /** E14 : touche jouée. */
  protected readonly toucheChoisie = signal<number | null>(null);
  protected readonly nomsNaturels = NOMS_NATURELS;
  /** E12 : figures écrites jusqu'ici. */
  protected readonly ecrites = signal<Figure[]>([]);
  protected readonly vueDictee = computed(() => {
    const q = this.dictee();
    return q ? vueDeLaDictee(this.ecrites(), q.chiffrage) : null;
  });
  protected readonly dicteePleine = computed(() => this.vueDictee()?.trou === null);
  protected readonly consigneValeurs = consigneValeurs;
  protected readonly valeurAffiche = VALEUR_AFFICHE;
  protected readonly dessinValeur = dessinDe;

  protected readonly entenduAttendu = computed(() => {
    const q = this.entendre();
    return q ? entendu(q.variante, q.premiere, q.seconde) : null;
  });
  /** Indice, dans les événements de la mélodie, de chaque note attaquée. */
  private readonly indicesAttaques = computed(() => {
    const q = this.melodie();
    return q ? indicesAttaques(q.evenements) : [];
  });
  protected readonly evenementCourant = computed(() => {
    const a = this.attaqueCourante();
    return a === null ? null : (this.indicesAttaques()[a] ?? null);
  });

  protected readonly positionAttendue = computed(() => {
    const p = this.placer();
    if (p) return positionSurPortee(p.note, p.cle);
    const t = this.toucher();
    return t ? positionDe(t.genre, t.numero) : null;
  });
  protected readonly sensAttendu = computed(() => {
    const q = this.sens();
    return q ? sensEntre(q.premiere, q.seconde, q.cle) : null;
  });
  protected readonly amorce = computed(() => {
    const q = this.frapper();
    return q ? pulsationDe(q.chiffrage).temps : TEMPS_AMORCE;
  });
  /** Questions à choix : libellé de chaque bouton et rang de la bonne réponse. */
  protected readonly choixSimples = computed((): { libelles: string[]; bonne: number } | null => {
    const q = this.question();
    const parRang = <T>(choix: readonly T[], libelle: (c: T) => string, bonne: number) => ({
      libelles: choix.map(libelle),
      bonne,
    });
    const parValeur = <T>(choix: readonly T[], libelle: (c: T) => string, juste: T | null) =>
      parRang(choix, libelle, juste === null ? -1 : choix.indexOf(juste));
    switch (q.type) {
      case 'nommer-note': {
        const signe = q.alterations ? this.signeChoisi() : '';
        return parValeur(q.choix, (n) => `${NOM_AFFICHE[n]}${signe}`, q.note.nom);
      }
      case 'clavier':
        return q.variante === 'vers-clavier'
          ? null
          : parValeur(NOMS_NATURELS, (n) => NOM_AFFICHE[n], q.note.nom);
      case 'monte-descend':
        return parValeur(q.choix, (c) => SENS_AFFICHE[c], this.sensAttendu());
      case 'oreille':
        return parValeur(q.choix, (c) => ENTENDU_AFFICHE[c], this.entenduAttendu());
      case 'metre':
        return parValeur(q.choix, (c) => METRE_AFFICHE[c].nom, q.reponse);
      case 'mode':
        return parValeur(q.choix, (c) => MODE_AFFICHE[c].nom, q.reponse);
      case 'completer-mesure':
        return parRang(q.choix, (c) => FIGURE_AFFICHE[c], q.bonne);
      case 'lire-intervalle':
        return parRang(q.choix, (c) => ENTENDU_AFFICHE[c], q.bonne);
      case 'symbole':
        return parRang(q.choix, (c) => SYMBOLE_AFFICHE[c].sens, q.bonne);
      case 'ordre':
        return parRang(q.choix, (c) => this.lettres(c), q.bonne);
      case 'valeurs':
        return parRang(q.choix, (c) => `${c}`, q.bonne);
      default:
        return null;
    }
  });
  protected readonly nombreChoix = computed(() => {
    const q = this.question();
    if (q.type === 'clavier') return q.variante === 'depuis-clavier' ? NOMS_NATURELS.length : 0;
    return q.type === 'nommer-note' ||
      q.type === 'monte-descend' ||
      q.type === 'choisir-rythme' ||
      q.type === 'completer-mesure' ||
      q.type === 'valeurs' ||
      q.type === 'oreille' ||
      q.type === 'lire-suite' ||
      q.type === 'metre' ||
      q.type === 'lire-intervalle' ||
      q.type === 'mode' ||
      q.type === 'symbole' ||
      q.type === 'ordre'
      ? q.choix.length
      : 0;
  });

  constructor() {
    inject(DestroyRef).onDestroy(() => {
      this.metronome.arreter();
      this.ecoute.arreter();
      clearInterval(this.minuteur);
    });
    afterNextRender(() => {
      const q = this.question();
      if (q.type === 'lire-suite') this.lancerMinuteur(q.limiteMs);
      // Le son n'est permis qu'après un geste : on ne joue d'office que si c'est déjà le cas.
      if (q.type === 'oreille' && this.horloge.active()) void this.ecouterNotes();
      if (q.type === 'mode' && this.horloge.active()) void this.ecouterMode();
      if (q.type === 'symbole' && q.sens === 'entendre' && this.horloge.active()) {
        void this.ecouterSymbole();
      }
      if (q.type === 'dictee-notes' && this.horloge.active()) void this.ecouterDicteeNotes();
    });
  }

  private si<T extends Question['type']>(type: T): Extract<Question, { type: T }> | null {
    const q = this.question();
    return q.type === type ? (q as Extract<Question, { type: T }>) : null;
  }

  private temps(): number {
    return Math.round(performance.now() - this.debut);
  }

  protected raccourci(evenement: KeyboardEvent): void {
    if (
      this.verrouillee() ||
      evenement.repeat ||
      evenement.ctrlKey ||
      evenement.metaKey ||
      evenement.altKey
    )
      return;
    const altere = TOUCHES_ALTERATION[evenement.key.toLowerCase()];
    if (this.nommer()?.alterations && altere !== undefined) {
      evenement.preventDefault();
      this.choisirAlteration(altere);
      return;
    }
    if (this.dictee()) {
      const rang = Number(evenement.key);
      const figure = this.dictee()?.palette[rang - 1];
      if (figure) {
        evenement.preventDefault();
        this.ecrireFigure(figure);
      } else if (evenement.key === 'Backspace') {
        evenement.preventDefault();
        this.effacerFigure();
      } else if (evenement.key === 'Enter' && this.dicteePleine()) {
        evenement.preventDefault();
        this.validerDictee();
      }
      return;
    }
    if (this.dicteeN()) {
      if (evenement.key === 'Backspace') {
        evenement.preventDefault();
        this.effacerNote();
      } else if (evenement.key === 'Enter' && this.dicteeNotesPleine()) {
        evenement.preventDefault();
        this.validerDicteeNotes();
      }
      return;
    }
    if (this.doigter()) {
      const piston = TOUCHES_PISTONS[evenement.key.toLowerCase()];
      if (piston) {
        evenement.preventDefault();
        this.basculerPiston(piston);
      } else if (evenement.key === 'Enter') {
        evenement.preventDefault();
        this.validerPistons();
      }
      return;
    }
    const rang = Number(evenement.key);
    if (!Number.isInteger(rang) || rang < 1 || rang > this.nombreChoix()) return;
    evenement.preventDefault();
    if (this.suite()) this.nommerDansSuite(rang - 1);
    else this.repondreChoix(rang - 1);
  }

  protected repondreChoix(indice: number): void {
    if (this.verrouillee()) return;
    this.reponse.set(indice);
    const tempsMs = this.temps();
    const n = this.nommer();
    if (n) {
      const nom = n.choix[indice] as NomNote;
      const alteration = n.alterations ? this.alteration() : 0;
      const resultat = nommerNote.corriger(n, { nom, alteration, tempsMs });
      this.emettre(resultat, `C’était un ${nomComplet(n.note)}.`);
      return;
    }
    const s = this.sens();
    if (s) {
      const resultat = monteDescend.corriger(s, { sens: s.choix[indice] as Sens, tempsMs });
      this.emettre(resultat, `${SENS_AFFICHE[this.sensAttendu() as Sens]}.`);
      return;
    }
    const c = this.choisir();
    if (c) {
      this.metronome.arreter();
      const resultat = choisirRythme.corriger(c, { choix: indice, tempsMs });
      this.emettre(resultat, `C’était l’écriture ${c.bonne + 1}.`);
      return;
    }
    const m = this.completer();
    if (m) {
      const resultat = completerMesure.corriger(m, { choix: indice, tempsMs });
      const figure = m.choix[m.bonne] as Figure;
      this.emettre(resultat, `Il manquait : ${FIGURE_AFFICHE[figure].toLowerCase()}.`);
      return;
    }
    const p = this.piano();
    if (p) {
      const nom = NOMS_NATURELS[indice] as NomNote;
      this.emettre(clavier.corriger(p, { nom, tempsMs }), `C’était un ${nomComplet(p.note)}.`);
      return;
    }
    const v = this.valeur();
    if (v) {
      this.emettre(valeurs.corriger(v, { choix: indice, tempsMs }), solutionValeurs(v));
      return;
    }
    const b = this.partage();
    if (b) {
      this.metronome.arreter();
      const resultat = metre.corriger(b, { reponse: b.choix[indice] as Metre, tempsMs });
      const { nom, aide } = METRE_AFFICHE[b.reponse];
      this.emettre(resultat, `${nom} : ${aide}.`);
      return;
    }
    const k = this.couleur();
    if (k) {
      const resultat = mode.corriger(k, { reponse: k.choix[indice] as Mode, tempsMs });
      const { nom, aide } = MODE_AFFICHE[k.reponse];
      this.emettre(resultat, `${nom} : ${aide}.`);
      return;
    }
    const x = this.signe();
    if (x) {
      const { nom, sens } = SYMBOLE_AFFICHE[x.symbole];
      const resultat = symbole.corriger(x, { choix: indice, tempsMs });
      this.emettre(resultat, `${majuscule(nom)} : ${sens.toLowerCase()}.`);
      return;
    }
    const w = this.parcoursMesures();
    if (w) {
      const juste = this.lettres(w.choix[w.bonne] ?? []);
      this.emettre(ordre.corriger(w, { choix: indice, tempsMs }), `On joue : ${juste}.`);
      return;
    }
    const i = this.intervalle();
    if (i) {
      const nom = ENTENDU_AFFICHE[i.choix[i.bonne] as ReponseEntendue].toLowerCase();
      this.emettre(lireIntervalle.corriger(i, { choix: indice, tempsMs }), `Réponse : ${nom}.`);
      return;
    }
    const o = this.entendre();
    if (o) {
      const reponse = o.choix[indice] as ReponseEntendue;
      const resultat = oreille.corriger(o, { reponse, tempsMs });
      this.emettre(
        resultat,
        `Réponse : ${ENTENDU_AFFICHE[this.entenduAttendu() as ReponseEntendue].toLowerCase()}.`,
      );
    }
  }

  /** E7 : chaque nom passe à la note suivante ; la suite se corrige à la fin ou au temps. */
  protected nommerDansSuite(indice: number): void {
    const q = this.suite();
    if (!q || this.verrouillee()) return;
    const noms = [...this.nomsSuite(), q.choix[indice] as NomNote];
    this.nomsSuite.set(noms);
    this.tempsSuite.push(this.temps() - this.tempsSuite.reduce((a, b) => a + b, 0));
    if (noms.length === q.notes.length) this.finirSuite();
  }

  private lancerMinuteur(limiteMs: number): void {
    this.restantMs.set(limiteMs);
    this.minuteur = window.setInterval(() => {
      const restant = Math.max(0, limiteMs - this.temps());
      this.restantMs.set(restant);
      if (restant === 0) this.finirSuite();
    }, RAFRAICHISSEMENT_MS);
  }

  private finirSuite(): void {
    const q = this.suite();
    if (!q || this.verrouillee()) return;
    clearInterval(this.minuteur);
    this.reponse.set(0);
    const noms = this.nomsSuite();
    const resultat = lireSuite.corriger(q, { noms, tempsMs: this.tempsSuite });
    const justes = resultat.competences.filter((c) => c.reussi && c.id.startsWith('note:')).length;
    const manquees = q.notes.length - noms.length;
    this.emettre(
      resultat,
      `${justes} sur ${q.notes.length}.` +
        (manquees > 0 ? ` Le temps a manqué pour ${manquees} note${manquees > 1 ? 's' : ''}.` : ''),
      true,
    );
  }

  protected choisirAlteration(alteration: Alteration): void {
    if (!this.verrouillee()) this.alteration.set(alteration);
  }

  protected basculerPiston(piston: Piston): void {
    if (this.verrouillee()) return;
    this.pistons.update((p) =>
      p.includes(piston) ? p.filter((x) => x !== piston) : [...p, piston].sort(),
    );
  }

  protected validerPistons(): void {
    const q = this.doigter();
    if (!q || this.verrouillee()) return;
    this.reponse.set(0);
    const resultat = doigte.corriger(q, { pistons: this.pistons(), tempsMs: this.temps() });
    this.emettre(resultat, `Le ${nomComplet(q.note)} se joue ${libellePistons(q.pistons)}.`);
  }

  protected repondreClavier(touche: number): void {
    const q = this.piano();
    if (!q || this.verrouillee()) return;
    this.reponse.set(0);
    this.toucheChoisie.set(touche);
    const resultat = clavier.corriger(q, { touche, tempsMs: this.temps() });
    this.emettre(resultat, `Le ${nomComplet(q.note)} était la touche en vert.`);
  }

  protected peutEcrire(figure: Figure): boolean {
    const q = this.dictee();
    return !!q && !this.verrouillee() && peutAjouter(this.ecrites(), figure, q.chiffrage);
  }

  protected ecrireFigure(figure: Figure): void {
    if (this.peutEcrire(figure)) this.ecrites.update((f) => [...f, figure]);
  }

  protected effacerFigure(): void {
    if (!this.verrouillee()) this.ecrites.update((f) => f.slice(0, -1));
  }

  protected validerDictee(): void {
    const q = this.dictee();
    if (!q || this.verrouillee() || !this.dicteePleine()) return;
    this.reponse.set(0);
    const resultat = dicteeRythmique.corriger(q, {
      figures: this.ecrites(),
      tempsMs: this.temps(),
    });
    this.emettre(resultat, 'Voici ce qui était joué.');
  }

  protected async ecouterDictee(): Promise<void> {
    const q = this.dictee();
    if (!q) return;
    const periodeS = periodeMs(q.bpm) / 1000;
    const amorce = pulsationDe(q.chiffrage).temps;
    const midi = this.ecoute.midiEntendu(HAUTEUR_RYTHME);
    const notes = sonsDeLaDictee(q.rythme, q.bpm, q.chiffrage).map((n) => ({ ...n, midi }));
    const debut = await this.ecoute.jouerTenues(notes, amorce * periodeS);
    this.metronome.programmer(
      Array.from({ length: amorce }, (_, i) => debut + i * periodeS),
      amorce,
    );
  }

  protected placerNoteDictee(position: number): void {
    if (this.verrouillee() || this.dicteeNotesPleine()) return;
    this.placees.update((p) => [...p, position]);
  }

  protected effacerNote(): void {
    if (!this.verrouillee()) this.placees.update((p) => p.slice(0, -1));
  }

  protected validerDicteeNotes(): void {
    const q = this.dicteeN();
    if (!q || this.verrouillee() || !this.dicteeNotesPleine()) return;
    this.reponse.set(0);
    const resultat = dicteeNotes.corriger(q, { positions: this.placees(), tempsMs: this.temps() });
    this.emettre(resultat, `C’était : ${this.nomsDesNotes(q.notes)}.`);
  }

  protected async ecouterDicteeNotes(): Promise<void> {
    const q = this.dicteeN();
    if (q) await this.ecoute.jouerSuite(q.notes);
  }

  protected async ecouterNotes(): Promise<void> {
    const q = this.entendre();
    if (q) await this.ecoute.jouerSuite([q.premiere, q.seconde]);
  }

  protected async ecouterMode(): Promise<void> {
    const q = this.couleur();
    if (!q) return;
    if (q.forme === 'accord') return this.ecoute.jouerAccord(q.notes);
    // On monte puis on redescend : la troisième note s'entend deux fois.
    const retour = q.notes.slice(0, -1).reverse();
    await this.ecoute.jouerSuite([...q.notes, ...retour], { dureeS: 0.35, ecartS: 0.4 });
  }

  protected async ecouterSymbole(): Promise<void> {
    const q = this.signe();
    if (!q) return;
    const notes = PHRASE_JOUEE.map((h, i) => ({
      midi: this.ecoute.midiEntendu(h),
      debutMs: i * PAS_PHRASE_MS,
      ...jeuDe(q.symbole, i),
    }));
    await this.ecoute.jouerTenues(notes, 0);
  }

  protected suivreMelodie(ms: number): void {
    const q = this.melodie();
    if (!q) return;
    const periode = periodeMs(q.bpm);
    // La note en cours est celle dont l'attaque est passée (à une demi-pulsation près).
    const index = q.attendusMs.filter((a) => a - periode / 2 <= ms).length - 1;
    // Pendant l'amorce, la première note montre d'où l'on part.
    this.attaqueCourante.set(Math.max(index, 0));
  }

  protected noterTouches(touches: number[]): void {
    this.touchesMelodie = touches;
  }

  protected repondreMelodie(frappesMs: number[]): void {
    const q = this.melodie();
    if (!q || this.verrouillee()) return;
    this.reponse.set(0);
    this.attaqueCourante.set(null);
    const debut = (q.clicsMs[pulsationDe(q.chiffrage).temps] ?? 0) - periodeMs(q.bpm) / 2;
    const frappes = frappesMs
      .map((ms, i) => ({ ms, nom: q.choix[this.touchesMelodie[i] ?? -1] as NomNote }))
      .filter((f) => f.ms >= debut && f.nom !== undefined);
    const resultat = lireMelodie.corriger(q, {
      frappes,
      compensationMs: this.compensations.lire(this.compensations.sortieChoisie()) ?? 0,
      toleranceMs: toleranceNiveau(this.niveau()) + this.ambiance.config().bonusToleranceMs,
    });
    const justes = resultat.competences.filter((c) => c.reussi && c.id.startsWith('note:')).length;
    this.emettre(resultat, `${justes} notes sur ${q.attaquees.length}, justes et à temps.`, true);
  }

  /** Le temps de réponse s'arrête au dernier placement : valider n'est pas lire. */
  protected noterEssai(): void {
    this.tempsEssai = this.temps();
  }

  protected repondrePosition(position: number): void {
    if (this.verrouillee()) return;
    this.reponse.set(position);
    const tempsMs = this.tempsEssai ?? this.temps();
    const p = this.placer();
    if (p) {
      const resultat = placerNote.corriger(p, { position, tempsMs });
      const attendue = this.positionAttendue() as number;
      this.emettre(
        resultat,
        `Le ${NOM_AFFICHE[p.note.nom]} se place ici : ${nomPosition(attendue)}.`,
      );
      return;
    }
    const t = this.toucher();
    if (t) {
      const resultat = toucherLigne.corriger(t, { position, tempsMs });
      this.emettre(resultat, 'La bonne place est marquée d’un ✓.');
    }
  }

  protected repondreFrappes(frappesMs: number[]): void {
    const q = this.battre() ?? this.frapper();
    if (!q || this.verrouillee()) return;
    this.reponse.set(0);
    // Les frappes de la mesure d'amorce ne comptent pas.
    const periode = periodeMs(q.bpm);
    const debut = (q.clicsMs[this.amorce()] ?? 0) - periode / 2;
    const reponse = {
      frappesMs: frappesMs.filter((f) => f >= debut),
      compensationMs: this.compensations.lire(this.compensations.sortieChoisie()) ?? 0,
      toleranceMs: toleranceNiveau(this.niveau()) + this.ambiance.config().bonusToleranceMs,
    };
    const resultat =
      q.type === 'pulsation' ? pulsation.corriger(q, reponse) : frapperRythme.corriger(q, reponse);
    this.emettre(resultat, `${Math.round(resultat.score * 100)} % de frappes justes.`, true);
  }

  protected async ecouter(): Promise<void> {
    const q = this.choisir();
    if (q) await this.jouerRythme(q.choix[q.bonne] as Evenement[], q);
  }

  protected async ecouterMetre(): Promise<void> {
    const q = this.partage();
    if (q) await this.jouerRythme(q.rythme, q);
  }

  /** Une mesure de clics, puis le rythme seul. */
  private async jouerRythme(
    rythme: readonly Evenement[],
    { bpm, chiffrage }: { bpm: number; chiffrage: Chiffrage },
  ): Promise<void> {
    const contexte = await this.horloge.activer();
    const debut = contexte.currentTime + DELAI_ECOUTE_S;
    const periodeS = periodeMs(bpm) / 1000;
    const { temps: amorce, unite } = pulsationDe(chiffrage);
    this.metronome.programmer(
      Array.from({ length: amorce }, (_, i) => debut + i * periodeS),
      amorce,
    );
    const instants = attaques(rythme, { bpm, unite, debutMs: amorce * periodeS * 1000 });
    this.metronome.ajouterNotes(instants.map((ms) => debut + ms / 1000));
  }

  private emettre(resultat: Resultat, explication: string, toujours = false): void {
    const juste = resultat.score >= SEUIL_REUSSITE_RYTHME;
    this.corrigee.emit({ resultat, juste, explication: juste && !toujours ? null : explication });
  }
}
