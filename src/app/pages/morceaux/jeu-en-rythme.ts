import {
  afterNextRender,
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  inject,
  input,
  model,
  output,
  signal,
} from '@angular/core';
import { midiExact } from '../../domaine/accordage/accordage';
import { SEUIL_REUSSITE_RYTHME } from '../../domaine/exercices/frappes';
import {
  corrigerEnRythme,
  LectureMicro,
  NoteAttendue,
} from '../../domaine/exercices/jouer-en-rythme/jouer-en-rythme';
import { TOLERANCES } from '../../domaine/exercices/jouer-note/jouer-note';
import { questionsDe } from '../../domaine/exercices/jouer-partition/jouer-partition';
import {
  departMelodie,
  QuestionLireMelodie,
} from '../../domaine/exercices/lire-melodie/lire-melodie';
import { libelleNote } from '../../domaine/notes/hauteur';
import { Passage, sonsDuPassage } from '../../domaine/partition/musicxml';
import { noteCourante } from '../../domaine/rythme/curseur';
import { situerTemps } from '../../domaine/rythme/mesure';
import { periodeMs } from '../../domaine/rythme/pulsation';
import { toleranceNiveau } from '../../domaine/rythme/tolerance';
import { Ecoute } from '../../infra/audio/ecoute';
import { HorlogeAudio } from '../../infra/audio/horloge';
import { Metronome } from '../../infra/audio/metronome';
import { LectureBrute, Micro } from '../../infra/micro/micro';
import { Journal } from '../../infra/stockage/journal';
import { AmbianceService } from '../../ui/ambiances/ambiance';
import { Marque } from '../../ui/composants/dessins/courante';
import { PartitionPassage } from '../../ui/composants/dessins/partition-passage';
import { ChoixJustesse } from '../../ui/composants/micro/choix-justesse';
import { EtatMicro } from '../../ui/composants/micro/etat-micro';
import { PointsPulsation } from '../../ui/composants/pulsation/points-pulsation';
import { Parcours } from '../../ui/contenu/parcours';
import { Correction } from '../../ui/exercices/question';
import { direBilanRythme } from './bilan';

/** Délai avant le premier clic, le temps que tout soit programmé. */
const AVANCE_S = 0.3;
/** « À toi ! » précède de peu la première note : affiché plus tôt, il ferait partir trop tôt ⚙️ */
const INVITATION_MS = 150;
/** Le micro situe une attaque moins finement qu'un doigt sur l'écran ⚙️ */
const TOLERANCE_MICRO_MS = 40;
/** Le micro entend la dernière note un peu après qu'elle a été jouée. */
const RETARD_MICRO_MS = 400;

/** On joue avec la pulsation : jugé au micro, ou pour le plaisir avec l'accompagnement. */
@Component({
  selector: 'app-jeu-en-rythme',
  imports: [ChoixJustesse, EtatMicro, PartitionPassage, PointsPulsation],
  templateUrl: './jeu-en-rythme.html',
  styleUrl: './jeu.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '(document:visibilitychange)': 'visibilite()' },
})
export class JeuEnRythme {
  readonly passage = input.required<Passage>();
  readonly question = input.required<QuestionLireMelodie>();
  readonly niveau = input.required<number>();
  /** Au micro et corrigé ; sinon l'app accompagne et ne juge rien. */
  readonly juge = input.required<boolean>();
  readonly departAuto = input(false);
  /** Sans casque, le micro prendrait les clics et l'accompagnement pour l'élève. */
  readonly casque = model(false);
  readonly corrigee = output<Correction>();
  readonly rejouer = output();

  protected readonly micro = inject(Micro);
  private readonly horloge = inject(HorlogeAudio);
  private readonly metronome = inject(Metronome);
  private readonly ecoute = inject(Ecoute);
  private readonly journal = inject(Journal);
  private readonly ambiance = inject(AmbianceService);
  protected readonly instrument = inject(Parcours).instrument;
  private readonly transposition = computed(() => this.instrument()?.transposition ?? 0);

  protected readonly phase = signal<'pret' | 'amorce' | 'jeu' | 'fini'>('pret');
  protected readonly temps = signal<number | null>(null);
  protected readonly message = signal<string | null>(null);
  protected readonly marques = signal<ReadonlyMap<number, Marque>>(new Map());
  private readonly attaque = signal(0);

  private readonly attendues = computed<NoteAttendue[]>(() =>
    questionsDe(this.passage().evenements, {
      transposition: this.transposition(),
      toleranceCents: TOLERANCES[this.journal.profil().justesse],
      octaveLibre: this.instrument() === null,
    }).map((q, i) => ({ ...q, ms: this.question().attendusMs[i] ?? 0 })),
  );
  private readonly places = computed(() =>
    questionsDe(this.passage().evenements, {
      transposition: 0,
      toleranceCents: 0,
      octaveLibre: true,
    }).map((q) => q.place),
  );
  protected readonly courant = computed(() =>
    this.phase() === 'amorce' || this.phase() === 'jeu'
      ? (this.places()[this.attaque()] ?? null)
      : null,
  );
  /** Notes à faire entendre, dans l'horloge des clics. */
  private readonly sons = computed(() => {
    const sons = sonsDuPassage(this.passage(), this.question().bpm);
    const decalageMs = (this.question().attendusMs[0] ?? 0) - (sons[0]?.debutMs ?? 0);
    return sons.map(({ hauteur, debutMs, dureeMs }) => ({
      // À l'unisson de l'instrument, quel que soit le réglage « Je veux entendre ».
      midi: hauteur.midi + this.transposition(),
      debutMs: debutMs + decalageMs,
      dureeMs,
    }));
  });
  private readonly finMs = computed(() => {
    const derniere = this.sons().at(-1);
    return (
      (derniere ? derniere.debutMs + derniere.dureeMs : 0) + (this.juge() ? RETARD_MICRO_MS : 0)
    );
  });

  private debutMs = 0;
  private lectures: LectureMicro[] = [];
  private animation = 0;
  /** Change à chaque départ et arrêt : un départ encore en chargement se sait périmé. */
  private essai = 0;

  constructor() {
    inject(DestroyRef).onDestroy(() => this.couper());
    afterNextRender(() => {
      if (this.departAuto()) void this.commencer();
    });
  }

  protected async commencer(): Promise<void> {
    if (this.phase() === 'amorce' || this.phase() === 'jeu') return;
    this.couper();
    const essai = this.essai;
    this.message.set(null);
    const accompagne = !this.juge() || this.casque();
    // Demandé d'abord : le navigateur veut un geste tout proche.
    if (this.juge()) {
      await this.micro.demarrer();
      if (essai !== this.essai || this.micro.etat() !== 'ecoute') return;
    }
    const contexte = await this.horloge.activer();
    if (accompagne && !(await this.ecoute.preparerAccompagnement())) return;
    if (essai !== this.essai) return;

    const debutS = contexte.currentTime + AVANCE_S;
    this.debutMs = debutS * 1000;
    const { clicsMs, attendusMs, battus } = this.question();
    // Sans casque, les clics se taisent dès la première note : les points battent la mesure.
    const clics = accompagne ? clicsMs : clicsMs.filter((ms) => ms < (attendusMs[0] ?? 0));
    this.metronome.programmer(
      clics.map((ms) => debutS + ms / 1000),
      (index) => situerTemps(battus, index).rang === 0,
    );
    if (accompagne) this.ecoute.accompagner(this.sons(), debutS);
    this.lectures = [];
    if (this.juge()) this.micro.suivi = (lecture) => this.noter(lecture);
    this.marques.set(new Map());
    this.phase.set('amorce');
    this.suivre();
  }

  private noter({ ms, frequence, attaque }: LectureBrute): void {
    this.lectures.push({
      ms: this.horloge.tempsAudioDe(ms) * 1000 - this.debutMs,
      midi: frequence === null ? null : midiExact(frequence),
      attaque,
    });
  }

  private suivre(): void {
    const maintenant = this.horloge.tempsEntendu() * 1000 - this.debutMs;
    const { clicsMs, attendusMs, bpm } = this.question();
    const passes = clicsMs.filter((c) => c <= maintenant).length;
    this.temps.set(passes > 0 ? passes - 1 : null);
    if (maintenant >= departMelodie(this.question()) - INVITATION_MS) this.phase.set('jeu');
    this.attaque.set(noteCourante(attendusMs, maintenant, periodeMs(bpm) / 4));
    if (maintenant > this.finMs()) {
      this.finir();
      return;
    }
    this.animation = requestAnimationFrame(() => this.suivre());
  }

  private finir(): void {
    const lectures = this.lectures;
    this.couper();
    if (!this.juge()) {
      this.phase.set('fini');
      return;
    }
    const attendues = this.attendues();
    const { resultat, notes, enTrop } = corrigerEnRythme(attendues, {
      lectures,
      toleranceMs:
        toleranceNiveau(this.niveau()) +
        this.ambiance.config().bonusToleranceMs +
        TOLERANCE_MICRO_MS,
    });
    if (!notes.some((n) => n.rythme) && enTrop === 0) {
      this.phase.set('pret');
      this.message.set('Je n’ai rien entendu. Rapproche-toi du micro, puis recommence.');
      return;
    }
    this.phase.set('fini');
    this.marques.set(
      new Map(notes.map((n, i) => [this.places()[i] ?? 0, n.hauteur ? 'jouee' : 'ratee'])),
    );
    const noms = (garder: (n: (typeof notes)[number]) => boolean) =>
      attendues
        .filter((_, i) => garder(notes[i] ?? { hauteur: false, rythme: false }))
        .map((a) => libelleNote(a.note));
    this.corrigee.emit({
      resultat,
      juste: resultat.score >= SEUIL_REUSSITE_RYTHME,
      explication: direBilanRythme({
        total: notes.length,
        fausses: noms((n) => n.rythme && !n.hauteur),
        malPlacees: noms((n) => !n.rythme),
        enTrop,
      }),
    });
  }

  protected arreter(): void {
    this.couper();
    this.phase.set('pret');
  }

  protected visibilite(): void {
    if (document.visibilityState !== 'hidden') return;
    if (this.phase() !== 'amorce' && this.phase() !== 'jeu') return;
    this.arreter();
    this.message.set(
      'Interrompu : l’application est passée en arrière-plan. Recommence quand tu veux.',
    );
  }

  private couper(): void {
    this.essai++;
    cancelAnimationFrame(this.animation);
    this.metronome.arreter();
    this.ecoute.arreter();
    this.micro.arreter();
    this.temps.set(null);
  }
}
