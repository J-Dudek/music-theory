import {
  afterNextRender,
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  effect,
  ElementRef,
  inject,
  Injector,
  input,
  OnInit,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import type { Question } from '../../domaine/exercices/registre';
import {
  DUREE_COURSE_MS,
  idCourse,
  meilleurScore,
  questionsDeCourse,
  scoreDe,
} from '../../domaine/jeux/course';
import { ESSAIS_PAR_JOUR, PartieComptee } from '../../domaine/jeux/classement';
import { defisReleves, questionsDuDefi } from '../../domaine/jeux/defi';
import { meilleureSerie, palierDElan, serieEnCours } from '../../domaine/seance/elan';
import type { SeanceEnregistree } from '../../domaine/seance/journal';
import { Vibration } from '../../infra/natif/vibration';
import { Journal } from '../../infra/stockage/journal';
import { AmbianceService } from '../../ui/ambiances/ambiance';
import { Elan } from '../../ui/composants/fete/elan';
import { Fete } from '../../ui/composants/fete/fete';
import { Mascotte } from '../../ui/composants/mascotte/mascotte';
import { Classement } from '../../ui/contenu/classement';
import { graineAuHasard, seanceFinie, VEDETTE_AFFICHEE } from '../../ui/contenu/libelles';
import { Parcours } from '../../ui/contenu/parcours';
import { Correction, QuestionExercice } from '../../ui/exercices/question';

/** Juste : à peine le temps de le voir. Faux : le temps de lire la bonne réponse ⚙️ */
const PAUSE_JUSTE_MS = 250;
const PAUSE_FAUX_MS = 1_200;
/** Sans chrono, la partie s'arrête d'elle-même ⚙️ */
const QUESTIONS_CALMES = 8;
const RAFRAICHISSEMENT_MS = 100;
/** Dernières secondes, signalées par la couleur ⚙️ */
const URGENCE_MS = 10_000;

interface Partie {
  /** Dans le journal : les parties du même jeu partagent leur record. */
  leconId: string;
  questions: Generator<Question, never>;
}

/** Répondre au plus grand nombre de questions en une minute. */
@Component({
  selector: 'app-course',
  imports: [Elan, Fete, Mascotte, QuestionExercice, RouterLink],
  templateUrl: './course.html',
  styleUrls: ['../page.css', './course.css'],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Course implements OnInit {
  /** Donné par la route : la course libre, ou le défi du jour. */
  readonly defi = input(false);

  private readonly journal = inject(Journal);
  private readonly parcours = inject(Parcours);
  private readonly vibration = inject(Vibration);
  private readonly classement = inject(Classement);
  private readonly injector = inject(Injector);
  private readonly config = inject(AmbianceService).config;

  protected readonly chronometree = computed(() => this.config().course === 'minute');
  protected readonly guide = computed(() => this.config().guide);
  protected readonly titre = computed(() => (this.defi() ? 'Défi du jour' : 'Course aux notes'));
  protected readonly vedette = computed(() => VEDETTE_AFFICHEE[this.parcours.defiDuJour().vedette]);
  protected readonly releves = computed(() => defisReleves(this.journal.seances()));
  protected readonly retour = computed(() =>
    this.defi() ? { lien: '/', nom: 'Parcours' } : { lien: '/exercices', nom: 'Autres exercices' },
  );
  protected readonly questionsCalmes = QUESTIONS_CALMES;
  protected readonly essaisParJour = ESSAIS_PAR_JOUR;
  protected readonly classementPossible = computed(
    () => this.defi() && this.chronometree() && this.classement.possible(),
  );
  protected readonly classee = computed(() => this.classementPossible() && this.classement.actif());

  protected readonly phase = signal<'pret' | 'attente' | 'jeu' | 'fin'>('pret');
  /** Meilleur score avant cette partie : c'est lui qu'on essaie de battre. */
  protected readonly record = signal<number | null>(null);
  protected readonly question = signal<Question | null>(null);
  protected readonly correction = signal<Correction | null>(null);
  protected readonly corrections = signal<readonly Correction[]>([]);
  protected readonly restantMs = signal(DUREE_COURSE_MS);
  protected readonly echec = signal(false);
  /** Ce que l'arbitre a compté ; null tant qu'il n'a pas répondu. */
  protected readonly compte = signal<PartieComptee | null>(null);
  protected readonly envoi = signal(false);
  /** Pourquoi la partie ne compte pas pour le classement. */
  protected readonly nonClassee = signal<string | null>(null);

  protected readonly dureeMs = DUREE_COURSE_MS;
  protected readonly secondes = computed(() => Math.ceil(this.restantMs() / 1_000));
  protected readonly urgent = computed(() => this.restantMs() <= URGENCE_MS);
  protected readonly score = computed(() => scoreDe(this.resultats()));
  protected readonly serie = computed(() => serieEnCours(this.corrections()));
  protected readonly plusBelleSerie = computed(() => meilleureSerie(this.corrections()));
  protected readonly recordBattu = computed(() => this.score() > (this.record() ?? 0));

  private readonly resultats = signal<SeanceEnregistree['resultats']>([]);
  /** Fixée au départ : passer minuit en jouant ne change pas de défi. */
  private partie: Partie | null = null;
  private jeton: string | null = null;
  private debutMs = 0;
  private quittee = false;
  private finA = 0;
  private horloge: ReturnType<typeof setInterval> | undefined;
  private pause: ReturnType<typeof setTimeout> | undefined;
  private readonly zoneQuestion = viewChild('zoneQuestion', { read: ElementRef });
  private readonly titreFin = viewChild<ElementRef<HTMLElement>>('titreFin');

  constructor() {
    inject(DestroyRef).onDestroy(() => {
      this.quittee = true;
      this.arreterLesHorloges();
    });
    effect(() => {
      if (this.classementPossible() && this.classement.connecte())
        untracked(() => void this.classement.verifier());
    });
  }

  ngOnInit(): void {
    this.record.set(this.lireRecord(this.nouvellePartie()));
  }

  private nouvellePartie(): Partie {
    if (this.defi()) {
      const defi = this.parcours.defiDuJour();
      return { leconId: defi.leconId, questions: questionsDuDefi(defi) };
    }
    const cle = this.parcours.instrument()?.cle ?? 'sol';
    return { leconId: idCourse(cle), questions: questionsDeCourse(cle, graineAuHasard()) };
  }

  private lireRecord({ leconId }: Partie): number | null {
    return meilleurScore(this.journal.seances(), leconId);
  }

  protected async commencer(): Promise<void> {
    if (this.phase() === 'attente' || this.envoi()) return;
    this.arreterLesHorloges();
    this.partie = this.nouvellePartie();
    this.jeton = null;
    this.compte.set(null);
    this.nonClassee.set(null);
    if (this.classee()) {
      this.phase.set('attente');
      await this.demanderPartieClassee(this.partie);
      if (this.quittee) return;
    }
    this.lancer(this.partie);
  }

  /** L'arbitre tire les questions ; sans lui, on joue la partie de l'appareil. */
  private async demanderPartieClassee(partie: Partie): Promise<void> {
    const issue = await this.classement.commencer();
    if ('erreur' in issue) {
      this.nonClassee.set(
        issue.erreur === 'essais-epuises'
          ? 'Tes essais classés du jour sont faits : cette partie, c’est pour le plaisir.'
          : 'Le classement ne répond pas : cette partie n’a compté que pour toi.',
      );
      return;
    }
    this.jeton = issue.partie;
    const suite = partie.questions;
    partie.questions = (function* () {
      yield* issue.questions;
      return yield* suite;
    })();
  }

  private lancer(partie: Partie): void {
    this.record.set(this.lireRecord(partie));
    this.corrections.set([]);
    this.resultats.set([]);
    this.echec.set(false);
    this.restantMs.set(DUREE_COURSE_MS);
    this.debutMs = Date.now();
    this.phase.set('jeu');
    if (this.chronometree()) {
      this.finA = performance.now() + DUREE_COURSE_MS;
      this.horloge = setInterval(() => this.battre(), RAFRAICHISSEMENT_MS);
    }
    this.suivante();
  }

  private battre(): void {
    this.restantMs.set(Math.max(0, this.finA - performance.now()));
    if (this.restantMs() === 0) this.finir();
  }

  private suivante(): void {
    this.correction.set(null);
    if (!this.chronometree() && this.corrections().length >= QUESTIONS_CALMES) {
      this.finir();
      return;
    }
    this.question.set(this.partie?.questions.next().value ?? null);
    afterNextRender(() => this.zoneQuestion()?.nativeElement.focus({ preventScroll: true }), {
      injector: this.injector,
    });
  }

  protected corrigee(correction: Correction): void {
    const type = this.question()?.type;
    if (this.phase() !== 'jeu' || !type) return;
    const palier = palierDElan(this.serie());
    this.correction.set(correction);
    this.corrections.update((c) => [...c, correction]);
    this.resultats.update((r) => [...r, { type, resultat: correction.resultat }]);
    this.vibration.repondre(
      !correction.juste ? 'faux' : palierDElan(this.serie()) > palier ? 'palier' : 'juste',
    );
    this.pause = setTimeout(
      () => this.suivante(),
      correction.juste ? PAUSE_JUSTE_MS : PAUSE_FAUX_MS,
    );
  }

  private finir(): void {
    this.arreterLesHorloges();
    this.phase.set('fin');
    afterNextRender(() => this.titreFin()?.nativeElement.focus(), { injector: this.injector });
    // Rien répondu : ce n'est pas une partie, et une séance vide ne se résume pas.
    if (this.resultats().length > 0) void this.enregistrer();
    if (this.jeton) void this.faireCompter(this.jeton);
  }

  private async faireCompter(jeton: string): Promise<void> {
    this.envoi.set(true);
    const issue = await this.classement.terminer(
      jeton,
      this.corrections().map((c) => c.reponse ?? null),
    );
    this.envoi.set(false);
    if ('erreur' in issue)
      this.nonClassee.set('Ton score n’est pas arrivé au classement. Il reste gardé ici.');
    else this.compte.set(issue);
  }

  private async enregistrer(): Promise<void> {
    if (!this.partie) return;
    try {
      await this.journal.ajouter(seanceFinie(this.partie.leconId, this.debutMs, this.resultats()));
    } catch (erreur) {
      console.error(erreur);
      this.echec.set(true);
    }
  }

  private arreterLesHorloges(): void {
    clearInterval(this.horloge);
    clearTimeout(this.pause);
  }
}
