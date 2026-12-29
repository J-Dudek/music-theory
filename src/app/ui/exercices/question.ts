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
import { doigte } from '../../domaine/exercices/doigte/doigte';
import { Annotation, Symbole } from '../../domaine/rythme/annotations';
import { Duree, NOIRE } from '../../domaine/rythme/duree';
import { StructureEcrite } from '../composants/dessins/structure-ecrite';
import { lireMelodie } from '../../domaine/exercices/lire-melodie/lire-melodie';
import { lireSuite } from '../../domaine/exercices/lire-suite/lire-suite';
import { Piston } from '../../domaine/instruments/trompette';
import { Figure } from '../../domaine/rythme/figures';
import {
  dicteeRythmique,
  peutAjouter,
  vueDeLaDictee,
} from '../../domaine/exercices/dictee-rythmique/dictee-rythmique';
import { frapperRythme } from '../../domaine/exercices/frapper-rythme/frapper-rythme';
import { SEUIL_REUSSITE_RYTHME } from '../../domaine/exercices/frappes';
import { placerNote } from '../../domaine/exercices/placer-note/placer-note';
import { dicteeNotes } from '../../domaine/exercices/dictee-notes/dictee-notes';
import { pulsation, TEMPS_AMORCE } from '../../domaine/exercices/pulsation/pulsation';
import { Question } from '../../domaine/exercices/registre';
import { positionDe, toucherLigne } from '../../domaine/exercices/toucher-ligne/toucher-ligne';
import type { ReponseRapide } from '../../domaine/jeux/defi';
import { Resultat } from '../../domaine/exercices/types';
import { POURQUOI } from '../contenu/pourquoi';
import { hauteurAPosition, positionSurPortee } from '../../domaine/notes/cle';
import { Alteration, Hauteur, lireNote, NomNote } from '../../domaine/notes/hauteur';
import {
  chiffrage,
  Changement,
  Chiffrage,
  decouperEnMesures,
  estCompose,
  Evenement,
  pulsationDe,
  indicesAttaques,
} from '../../domaine/rythme/mesure';
import { dessinDe } from '../../domaine/exercices/valeurs/valeurs';
import { periodeMs } from '../../domaine/rythme/pulsation';
import { toleranceNiveau } from '../../domaine/rythme/tolerance';
import { HorlogeAudio } from '../../infra/audio/horloge';
import { CompensationsAppareil } from '../../infra/stockage/compensations';
import { AmbianceService } from '../ambiances/ambiance';
import { nomPosition, PorteePositions } from '../composants/dessins/portee-positions';
import { PorteeNotes } from '../composants/dessins/portee-notes';
import { RythmeEcrit } from '../composants/dessins/rythme-ecrit';
import { ClavierPiano } from '../composants/clavier/clavier-piano';
import { clavier } from '../../domaine/exercices/clavier/clavier';
import { ZoneFrappe } from '../composants/zone-frappe/zone-frappe';
import { choixDe, corrigerChoix, reponseAuChoix } from './choix';
import { EcouteQuestion } from './ecoute-question';
import {
  CONSIGNE_OREILLE,
  consigneValeurs,
  FIGURE_AFFICHE,
  libellePistons,
  NOM_AFFICHE,
  nomComplet,
  NOMS_NATURELS,
  SIGNE,
  VALEUR_AFFICHE,
} from './textes';

export interface Correction {
  resultat: Resultat;
  juste: boolean;
  /** Ce qu'il fallait répondre, ou le détail d'un rythme. */
  explication: string | null;
  /** Pour les questions qui se répondent d'un geste. */
  reponse?: ReponseRapide;
}

/** Touches des pistons : J K L, comme les trois doigts posés, ou 1 2 3. */
const TOUCHES_PISTONS: Record<string, Piston> = { j: 1, k: 2, l: 3, '1': 1, '2': 2, '3': 3 };

/** Touches : b pour bémol, n pour naturel (bécarre), d ou # pour dièse. */
const TOUCHES_ALTERATION: Record<string, Alteration> = { b: -1, n: 0, d: 1, '#': 1 };

/** Phrase où le signe s'écrit ou s'entend. */
const PHRASE_LUE = ['fa3', 'sol3', 'la3', 'sol3'].map(lireNote);
const SUR_TOUTE_LA_PHRASE: readonly Symbole[] = [
  'crescendo',
  'decrescendo',
  'legato',
  'staccato',
  'tenu',
];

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
  /** Une mélodie qui part seule, quand on la répète en boucle. */
  readonly departAuto = input(false);
  readonly corrigee = output<Correction>();

  private readonly horloge = inject(HorlogeAudio);
  private readonly compensations = inject(CompensationsAppareil);
  private readonly ambiance = inject(AmbianceService);
  protected readonly chrono = computed(() => this.ambiance.config().chrono);
  protected readonly pourquoi = computed(() => {
    if (this.sansAide() || !this.ambiance.config().pourquoi) return null;
    const q = this.question();
    return POURQUOI[q.type === 'lire-melodie' && q.aVue ? 'dechiffrer' : q.type];
  });
  private readonly ecoute = inject(EcouteQuestion);
  private readonly debut = performance.now();
  private minuteur = 0;
  private tempsSuite: number[] = [];
  private touchesMelodie: number[] = [];
  private tempsEssai: number | null = null;

  /** Indice du choix, position touchée… selon le type ; null tant qu'on n'a pas répondu. */
  protected readonly reponse = signal<number | null>(null);
  protected readonly verrouillee = computed(() => this.reponse() !== null);
  protected readonly nomAffiche = NOM_AFFICHE;
  protected readonly nombreMesures = nombreMesures;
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
  protected readonly intervalle = computed(() => this.si('lire-intervalle'));
  protected readonly couleur = computed(() => this.si('mode'));
  protected readonly signe = computed(() => this.si('symbole'));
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
  protected readonly amorce = computed(() => {
    const q = this.frapper();
    return q ? pulsationDe(q.chiffrage).temps : TEMPS_AMORCE;
  });
  /** Questions à choix : libellé de chaque bouton et rang de la bonne réponse. */
  protected readonly choixSimples = computed(() => choixDe(this.question(), this.signeChoisi()));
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
      this.ecoute.arreter();
      clearInterval(this.minuteur);
    });
    afterNextRender(() => {
      const q = this.question();
      if (q.type === 'lire-suite') this.lancerMinuteur(q.limiteMs);
      this.ecoute.preparer(q);
      // Le son n'est permis qu'après un geste : on ne joue d'office que si c'est déjà le cas.
      const dOffice =
        ['oreille', 'mode', 'dictee-notes'].includes(q.type) ||
        (q.type === 'symbole' && q.sens === 'entendre');
      if (dOffice && this.horloge.active()) this.ecouter();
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
    const q = this.question();
    const correction = corrigerChoix(q, indice, {
      alteration: this.alteration(),
      tempsMs: this.temps(),
    });
    if (!correction) return;
    this.reponse.set(indice);
    if (q.type === 'choisir-rythme' || q.type === 'metre') this.ecoute.arreter();
    this.emettre(
      correction.resultat,
      correction.explication,
      false,
      reponseAuChoix(q, indice, this.alteration()),
    );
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
    this.emettre(resultat, `Le ${nomComplet(q.note)} était la touche en vert.`, false, { touche });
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
      this.emettre(resultat, 'La bonne place est marquée d’un ✓.', false, { position });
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

  protected ecouter(): void {
    void this.ecoute.jouer(this.question());
  }

  private emettre(
    resultat: Resultat,
    explication: string,
    toujours = false,
    reponse?: ReponseRapide,
  ): void {
    const juste = resultat.score >= SEUIL_REUSSITE_RYTHME;
    this.corrigee.emit({
      resultat,
      juste,
      explication: juste && !toujours ? null : explication,
      ...(reponse && { reponse }),
    });
  }
}
