import {
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  effect,
  ElementRef,
  inject,
  input,
  signal,
  viewChild,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { lireMelodie } from '../../domaine/exercices/lire-melodie/lire-melodie';
import { SEUIL_REUSSITE_RYTHME } from '../../domaine/exercices/frappes';
import { enchainer, Passage, sonsDuPassage } from '../../domaine/partition/musicxml';
import { pulsationDe } from '../../domaine/rythme/mesure';
import { bouclerTempo } from '../../domaine/rythme/boucle';
import { lireTempo, TEMPO_MAX, TEMPO_MIN } from '../../domaine/rythme/pulsation';
import { resumerSeance } from '../../domaine/seance/resume';
import { Ecoute } from '../../infra/audio/ecoute';
import { CompensationsAppareil } from '../../infra/stockage/compensations';
import { Journal } from '../../infra/stockage/journal';
import { BibliothequeMorceaux } from '../../infra/stockage/morceaux';
import { seanceFinie } from '../../ui/contenu/libelles';
import { AmbianceService } from '../../ui/ambiances/ambiance';
import { ChoixSon } from '../../ui/composants/choix-son/choix-son';
import { PartitionPassage } from '../../ui/composants/dessins/partition-passage';
import { Parcours } from '../../ui/contenu/parcours';
import { Correction, QuestionExercice } from '../../ui/exercices/question';
import { JeuAuMicro } from './jeu-au-micro';
import { JeuEnRythme } from './jeu-en-rythme';
import { LectureLibre } from './lecture-libre';

type Maniere = 'toucher' | 'libre' | 'micro' | 'rythme' | 'accompagne';
/** L'accompagnement ne se corrige pas : il n'entre pas dans le journal. */
type Jugee = Exclude<Maniere, 'accompagne'>;

/** Battements par minute ⚙️ On commence lentement. */
const TEMPO_DE_DEPART = 60;
const PAS_TEMPO = 5;
/** Dans le journal, le même passage se distingue selon la façon de répondre. */
const PREFIXES: Readonly<Record<Jugee, string>> = {
  toucher: '',
  libre: 'libre-',
  micro: 'joue-',
  rythme: 'rythme-',
};
const TYPES = {
  toucher: 'lire-melodie',
  libre: 'lire-suite',
  micro: 'jouer-note',
  rythme: 'jouer-note',
} as const;
const AU_MICRO: ReadonlySet<Maniere> = new Set(['micro', 'rythme']);
/** Manières jugées au tempo : les seules où accélérer a un sens. */
const EN_BOUCLE: ReadonlySet<Maniere> = new Set(['toucher', 'rythme']);
/** Le temps de lire le résultat avant de repartir ⚙️ */
const PAUSE_BOUCLE_MS = 2_500;
/** Écart proposé avec le tempo visé ⚙️ */
const ELAN_BOUCLE = 30;
const UNITE_AFFICHEE: Readonly<Record<string, string>> = {
  '1/8': 'à la croche',
  '1/4': 'à la noire',
  '3/8': 'à la noire pointée',
  '1/2': 'à la blanche',
};

@Component({
  selector: 'app-morceau',
  imports: [
    ChoixSon,
    FormsModule,
    JeuAuMicro,
    JeuEnRythme,
    LectureLibre,
    RouterLink,
    PartitionPassage,
    QuestionExercice,
  ],
  templateUrl: './morceau.html',
  styleUrl: './morceaux.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Morceau {
  /** Identifiant du morceau, lu dans l'URL. */
  readonly id = input.required<string>();

  private readonly bibliotheque = inject(BibliothequeMorceaux);
  private readonly journal = inject(Journal);
  private readonly parcours = inject(Parcours);
  private readonly ecoute = inject(Ecoute);
  private readonly ambiance = inject(AmbianceService);

  protected readonly microPermis = computed(() => this.ambiance.config().micro);
  private readonly voulue = signal<Maniere>('toucher');
  /** Toucher le nom des notes, en rythme ou non, ou les jouer au micro. */
  protected readonly maniere = computed(() =>
    AU_MICRO.has(this.voulue()) && !this.microPermis() ? 'toucher' : this.voulue(),
  );
  protected readonly tempoMin = TEMPO_MIN;
  protected readonly tempoMax = TEMPO_MAX;
  protected readonly pasTempo = PAS_TEMPO;
  protected readonly bpm = signal(TEMPO_DE_DEPART);
  /** Au casque, le micro n'entend que l'élève. */
  protected readonly casque = signal(
    inject(CompensationsAppareil).sortieChoisie() !== 'haut-parleur',
  );

  protected readonly bouclePossible = computed(() => EN_BOUCLE.has(this.maniere()));
  private readonly boucleVoulue = signal(false);
  protected readonly boucle = computed(() => this.boucleVoulue() && this.bouclePossible());
  protected readonly cible = signal(TEMPO_DE_DEPART + ELAN_BOUCLE);
  protected readonly cibles = Array.from({ length: 21 }, (_, i) => 40 + i * 10);
  /** Ce que la boucle a décidé, affiché avec le résultat. */
  protected readonly suite = signal<string | null>(null);
  protected readonly enAttente = signal(false);
  /** Vrai pour un essai lancé par la boucle : il part sans attendre « Commencer ». */
  protected readonly departAuto = signal(false);
  private ratesDeSuite = 0;
  private relance: ReturnType<typeof setTimeout> | undefined;

  protected readonly rang = signal<number | null>(null);
  /** Lecture d'une traite : place dans `blocs`. */
  protected readonly entier = signal<number | null>(null);
  /** Change à chaque reprise : la même question repart de zéro. */
  private readonly essai = signal(0);
  protected readonly correction = signal<Correction | null>(null);
  protected readonly erreur = signal<string | null>(null);

  protected readonly charge = computed(() => this.bibliotheque.morceaux() !== null);
  protected readonly morceau = computed(
    () => this.bibliotheque.morceaux()?.find((m) => m.id === this.id()) ?? null,
  );
  /** La partition entière : un seul bloc, sauf mesure écartée ou changement en route. */
  protected readonly blocs = computed(() => {
    const m = this.morceau();
    return m ? enchainer(m.passages, m.ecartees) : [];
  });
  protected readonly passage = computed(() => {
    const entier = this.entier();
    if (entier !== null) return this.blocs()[entier] ?? null;
    const rang = this.rang();
    return rang === null ? null : (this.morceau()?.passages[rang] ?? null);
  });
  protected readonly question = computed(() => {
    const p = this.passage();
    this.essai();
    if (!p) return null;
    return lireMelodie.generer({ ...p, tempos: [this.bpm()] }, 0);
  });
  /** La noire, ou la noire pointée en 6/8. */
  protected readonly battue = computed(() => {
    const p = this.passage();
    if (!p) return '';
    const { num, den } = pulsationDe(p.chiffrage).unite;
    return UNITE_AFFICHEE[`${num}/${den}`] ?? 'par temps';
  });
  /** Même exigence que la révision : celle du niveau atteint. */
  protected readonly niveau = computed(
    () => this.parcours.prochaine()?.niveau ?? this.parcours.niveaux.length - 1,
  );
  protected readonly reussis = computed(() => {
    const debut = this.cle('');
    return new Set(
      this.journal
        .seances()
        .filter(
          (s) =>
            s.leconId.startsWith(debut) &&
            resumerSeance(s.resultats).score >= SEUIL_REUSSITE_RYTHME,
        )
        .map((s) => s.leconId.slice(debut.length)),
    );
  });

  private readonly retour = viewChild<ElementRef<HTMLElement>>('retour');
  private readonly titrePassages = viewChild<ElementRef<HTMLElement>>('titrePassages');
  private readonly travail = viewChild<ElementRef<HTMLElement>>('travail');
  private debutMs = 0;

  constructor() {
    if (!this.charge()) {
      this.bibliotheque
        .charger()
        .catch(() => this.erreur.set('Ce morceau n’a pas pu être lu sur cet appareil.'));
    }
    effect(() => this.retour()?.nativeElement.focus());
    effect(() => {
      if (this.passage()) this.travail()?.nativeElement.focus();
    });
    inject(DestroyRef).onDestroy(() => {
      clearTimeout(this.relance);
      this.ecoute.arreter();
    });
  }

  protected titre(p: Passage): string {
    return p.de === p.a ? `Mesure ${p.de}` : `Mesures ${p.de} à ${p.a}`;
  }

  protected choisir(rang: number | null): void {
    this.entier.set(null);
    this.rang.set(rang);
    this.reprendre();
  }

  /** Un bloc d'un seul passage est ce passage : même suivi. */
  protected lire(place: number, maniere: Maniere): void {
    this.voulue.set(maniere);
    const bloc = this.blocs()[place];
    const rang = this.morceau()?.passages.findIndex((p) => p.de === bloc?.de && p.a === bloc?.a);
    this.rang.set(rang === undefined || rang < 0 ? null : rang);
    this.entier.set(this.rang() === null ? place : null);
    this.reprendre();
  }

  protected blocReussi(bloc: Passage): boolean {
    const rang = this.morceau()?.passages.findIndex((p) => p.de === bloc.de && p.a === bloc.a);
    return this.estReussi(rang === undefined || rang < 0 ? this.suffixe(bloc) : `${rang}`);
  }

  /** Lu ou joué, en rythme ou non : tout compte. */
  protected estReussi(suffixe: string): boolean {
    return Object.values(PREFIXES).some((p) => this.reussis().has(`${p}${suffixe}`));
  }

  protected choisirManiere(maniere: Maniere): void {
    this.voulue.set(maniere);
    this.reprendre();
  }

  protected allerAuxPassages(): void {
    const titre = this.titrePassages()?.nativeElement;
    titre?.scrollIntoView();
    titre?.focus({ preventScroll: true });
  }

  /**
   * Pris en compte dès la frappe : attendre la sortie du champ redessinerait l'exercice au moment
   * de toucher « Commencer », et ce toucher serait perdu.
   */
  protected saisirTempo(champ: HTMLInputElement): void {
    const bpm = lireTempo(champ.value);
    if (bpm !== null && `${bpm}` === champ.value) this.choisirTempo(bpm);
  }

  /** En quittant le champ, une saisie hors bornes ou illisible se corrige. */
  protected finirTempo(champ: HTMLInputElement): void {
    this.choisirTempo(lireTempo(champ.value) ?? this.bpm());
    champ.value = `${this.bpm()}`;
  }

  protected changerTempo(pas: number): void {
    this.choisirTempo(Math.min(TEMPO_MAX, Math.max(TEMPO_MIN, this.bpm() + pas)));
  }

  private choisirTempo(bpm: number): void {
    if (bpm === this.bpm()) return;
    this.bpm.set(bpm);
    this.reprendre();
  }

  protected choisirBoucle(voulue: boolean): void {
    this.boucleVoulue.set(voulue);
    this.ratesDeSuite = 0;
    if (voulue && this.cible() <= this.bpm()) {
      const cible = Math.ceil((this.bpm() + ELAN_BOUCLE) / 10) * 10;
      this.cible.set(Math.min(TEMPO_MAX, cible));
    }
    if (!voulue) this.suspendre();
  }

  private suspendre(): void {
    clearTimeout(this.relance);
    this.enAttente.set(false);
    this.suite.set(null);
  }

  /** Un essai fini : on accélère, on garde ou on ralentit, puis on repart. */
  private boucler(reussi: boolean): void {
    const avant = this.bpm();
    const { bpm, ratesDeSuite, suite } = bouclerTempo(
      { bpm: avant, ratesDeSuite: this.ratesDeSuite },
      reussi,
      this.cible(),
    );
    if (suite !== 'continue') {
      this.choisirBoucle(false);
      this.suite.set(
        suite === 'atteint'
          ? `Tempo visé atteint : ${avant} ${this.battue()}. Bravo !`
          : 'On fait une pause ? Écoute le passage, ou reprends-le quand tu veux.',
      );
      return;
    }
    this.ratesDeSuite = ratesDeSuite;
    this.suite.set(
      bpm === avant
        ? `Encore une fois à ${bpm}.`
        : `${bpm > avant ? 'On accélère' : 'On ralentit un peu'} : ${bpm}.`,
    );
    this.enAttente.set(true);
    this.relance = setTimeout(() => {
      this.bpm.set(bpm);
      this.reprendre(!document.hidden);
      this.travail()?.nativeElement.focus({ preventScroll: true });
    }, PAUSE_BOUCLE_MS);
  }

  protected reprendre(auto = false): void {
    this.suspendre();
    this.departAuto.set(auto);
    this.ecoute.arreter();
    this.correction.set(null);
    this.essai.update((n) => n + 1);
    this.debutMs = Date.now();
  }

  protected ecouter(): void {
    const p = this.passage();
    if (!p) return;
    // L'exemple brouillerait le jeu en cours, qui repart de zéro.
    if (AU_MICRO.has(this.maniere()) || this.maniere() === 'accompagne') this.reprendre();
    const sons = sonsDuPassage(p, this.bpm()).map(({ hauteur, debutMs, dureeMs }) => ({
      midi: this.ecoute.midiEntendu(hauteur),
      debutMs,
      dureeMs,
    }));
    // Ici, on suit une mélodie : le piano convient, même s'il s'éteint.
    void this.ecoute.jouerTenues(sons, 0, this.ecoute.timbre);
  }

  /** Le titre n'entre pas dans le journal, qui peut être synchronisé. */
  private cle(suffixe: string): string {
    return `morceau:${this.id()}:${suffixe}`;
  }

  private suffixe(bloc: Passage): string {
    return `${bloc.de}-${bloc.a}`;
  }

  protected async corriger(correction: Correction): Promise<void> {
    const passage = this.passage();
    if (!passage) return;
    const rang = this.rang();
    const suffixe = rang === null ? this.suffixe(passage) : `${rang}`;
    const maniere = this.maniere();
    if (maniere === 'accompagne') return;
    this.correction.set(correction);
    if (this.boucle()) this.boucler(correction.juste);
    try {
      await this.journal.ajouter(
        seanceFinie(this.cle(`${PREFIXES[maniere]}${suffixe}`), this.debutMs, [
          { type: TYPES[maniere], resultat: correction.resultat },
        ]),
      );
    } catch (erreur) {
      console.error(erreur);
      this.erreur.set('Ce passage n’a pas pu être enregistré sur cet appareil.');
    }
  }
}
