import {
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  effect,
  ElementRef,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { midiExact, nomsDuMidi } from '../../domaine/accordage/accordage';
import {
  ecouter,
  EtatEcoute,
  Exigence,
  jouerNote,
  QuestionJouerNote,
  serieAJouer,
  situer,
  TOLERANCES,
} from '../../domaine/exercices/jouer-note/jouer-note';
import { Resultat } from '../../domaine/exercices/types';
import { doigteDe, Pistons, TRANSPOSITION_TROMPETTE } from '../../domaine/instruments/trompette';
import { libelleNote } from '../../domaine/notes/hauteur';
import { Ecoute } from '../../infra/audio/ecoute';
import { Micro } from '../../infra/micro/micro';
import { Journal } from '../../infra/stockage/journal';
import { VERSION_CONTENU } from '../../../content/parcours';
import { AmbianceService } from '../../ui/ambiances/ambiance';
import { PorteeNotes } from '../../ui/composants/dessins/portee-notes';
import { graineAuHasard, nouvelIdentifiant } from '../../ui/contenu/libelles';
import { NOTES_POUR_JOUER, Parcours } from '../../ui/contenu/parcours';
import { libellePistons, nomComplet } from '../../ui/exercices/question';

/** Identifiant dans le journal : ce n'est pas une étape du parcours. */
const SEANCE_JOUER = 'jouer';
const QUESTIONS = 8;
/** Cadence à laquelle on regarde ce que le micro entend. */
const LECTURE_MS = 40;

type Phase = 'pret' | 'question' | 'fin';

interface Correction {
  juste: boolean;
  titre: string;
  explication: string;
}

/** « à vide », « piston 1 », « pistons 1-3 ». */
function direPistons(pistons: Pistons): string {
  const mot = pistons.length === 0 ? '' : pistons.length === 1 ? 'piston ' : 'pistons ';
  return mot + libellePistons(pistons);
}

@Component({
  selector: 'app-jouer',
  imports: [FormsModule, RouterLink, PorteeNotes],
  templateUrl: './jouer.html',
  styleUrl: './jouer.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Jouer {
  protected readonly micro = inject(Micro);
  protected readonly journal = inject(Journal);
  private readonly parcours = inject(Parcours);
  private readonly ecoute = inject(Ecoute);
  private readonly ambiance = inject(AmbianceService);

  protected readonly permis = computed(() => this.ambiance.config().micro);
  protected readonly trompette = computed(
    () => this.journal.profil().instrument === 'trompette-sib',
  );
  protected readonly assezDeNotes = computed(
    () => this.parcours.notesAJouer().length >= NOTES_POUR_JOUER,
  );
  private readonly transposition = computed(() => (this.trompette() ? TRANSPOSITION_TROMPETTE : 0));

  protected readonly phase = signal<Phase>('pret');
  protected readonly questions = signal<QuestionJouerNote[]>([]);
  protected readonly rang = signal(0);
  protected readonly correction = signal<Correction | null>(null);
  private readonly resultats = signal<Resultat[]>([]);
  protected readonly enregistrement = signal<'en-cours' | 'fait' | 'erreur'>('en-cours');
  protected readonly xpGagne = signal<number | null>(null);

  protected readonly courante = computed(() => this.questions()[this.rang()] ?? null);
  /** Nouveau tableau seulement quand la note change : la portée ne se redessine pas pour rien. */
  protected readonly notesAffichees = computed(() => {
    const q = this.courante();
    return q ? [q.note] : [];
  });
  protected readonly justes = computed(() => this.resultats().filter((r) => r.score === 1).length);
  protected readonly progression = computed(() =>
    Math.round(((this.rang() + (this.correction() ? 1 : 0)) / QUESTIONS) * 100),
  );

  private readonly etat = signal<EtatEcoute>({ armee: true, tenue: null, reponse: null });
  /** Ce qu'on dit pendant qu'il joue. */
  protected readonly guide = computed(() => {
    const q = this.courante();
    const f = this.micro.frequenceDirecte();
    const exact = f === null ? null : midiExact(f);
    if (!q || exact === null || !this.etat().armee) return 'Je t’écoute…';
    switch (situer(q, exact).verdict) {
      case 'juste':
        return 'Oui, tiens-la !';
      case 'bas':
        return 'Presque : monte un peu.';
      case 'haut':
        return 'Presque : descends un peu.';
      case 'autre':
        return `J’entends ${this.nomJoue(exact)}…`;
    }
  });

  private readonly boutonContinuer = viewChild<ElementRef<HTMLButtonElement>>('boutonSuite');
  private readonly zoneQuestion = viewChild<ElementRef<HTMLElement>>('zoneQuestion');
  private minuterie: ReturnType<typeof setInterval> | undefined;
  private debutMs = 0;

  constructor() {
    effect(() => this.boutonContinuer()?.nativeElement.focus());
    effect(() => {
      if (this.phase() === 'question') this.zoneQuestion()?.nativeElement.focus();
    });
    // Micro coupé par l'ambiance : on ne continue pas à écouter.
    effect(() => {
      if (!this.permis()) this.quitter();
    });
    inject(DestroyRef).onDestroy(() => this.quitter());
  }

  protected choisirJustesse(justesse: Exigence): void {
    void this.journal.modifierProfil({ justesse });
  }

  protected async commencer(): Promise<void> {
    this.ecoute.arreter();
    await this.micro.demarrer();
    if (this.micro.etat() !== 'ecoute') {
      // C'est là que s'explique un refus, même au moment de rejouer.
      this.phase.set('pret');
      return;
    }
    const serie = serieAJouer(
      {
        notes: this.parcours.notesAJouer(),
        transposition: this.transposition(),
        toleranceCents: TOLERANCES[this.journal.profil().justesse],
        // Sans instrument déclaré, on peut chanter : chaque voix a son octave.
        octaveLibre: !this.trompette(),
      },
      QUESTIONS,
      graineAuHasard(),
    );
    this.questions.set(serie);
    this.rang.set(0);
    this.resultats.set([]);
    this.correction.set(null);
    this.xpGagne.set(null);
    this.enregistrement.set('en-cours');
    this.etat.set({ armee: true, tenue: null, reponse: null });
    this.debutMs = Date.now();
    this.phase.set('question');
    clearInterval(this.minuterie);
    this.minuterie = setInterval(() => this.lire(), LECTURE_MS);
  }

  private lire(): void {
    const q = this.courante();
    if (!q || this.correction()) return;
    const f = this.micro.frequenceDirecte();
    const etat = ecouter(this.etat(), f === null ? null : midiExact(f), performance.now(), q);
    this.etat.set(etat);
    if (etat.reponse !== null) this.corriger(q, etat.reponse);
  }

  protected passer(): void {
    const q = this.courante();
    if (q && !this.correction()) this.corriger(q, null);
  }

  private corriger(q: QuestionJouerNote, exact: number | null): void {
    const resultat = jouerNote.corriger(q, { midiExact: exact });
    this.resultats.update((r) => [...r, resultat]);
    const juste = resultat.score === 1;
    const doigte = this.trompette() ? doigteDe(q.note) : null;
    const attendu = `${libelleNote(q.note)}${doigte ? `, ${direPistons(doigte)}` : ''}`;
    this.correction.set({
      juste,
      titre: juste ? `Oui, c’est ${nomComplet(q.note)} !` : 'Pas encore',
      explication: juste
        ? ''
        : exact === null
          ? `C’était ${attendu}. Écoute-la, tu la joueras la prochaine fois.`
          : `J’ai entendu ${this.nomJoue(exact)} ; la note écrite est ${attendu}.`,
    });
  }

  protected ecouterNote(): void {
    const q = this.courante();
    if (q) void this.ecoute.jouerReelle(q.midiReel);
  }

  protected continuer(): void {
    // Sans quoi le micro prendrait notre propre exemple pour la réponse suivante.
    this.ecoute.arreter();
    if (this.rang() < this.questions().length - 1) {
      this.etat.set({ armee: false, tenue: null, reponse: null });
      this.rang.update((r) => r + 1);
      this.correction.set(null);
      this.zoneQuestion()?.nativeElement.focus();
      return;
    }
    this.arreterEcoute();
    this.phase.set('fin');
    void this.enregistrer();
  }

  /** Nom écrit de ce qui est joué, tel que l'instrumentiste le lit. */
  private nomJoue(exact: number): string {
    return nomsDuMidi(Math.round(exact) - this.transposition())
      .map(libelleNote)
      .join(' ou ');
  }

  private arreterEcoute(): void {
    clearInterval(this.minuterie);
    this.micro.arreter();
  }

  private quitter(): void {
    this.arreterEcoute();
    this.ecoute.arreter();
  }

  private async enregistrer(): Promise<void> {
    const id = nouvelIdentifiant();
    try {
      await this.journal.ajouter({
        id,
        leconId: SEANCE_JOUER,
        debutMs: this.debutMs,
        dureeS: Math.round((Date.now() - this.debutMs) / 1000),
        versionContenu: VERSION_CONTENU,
        resultats: this.resultats().map((resultat) => ({ type: 'jouer-note', resultat })),
      });
      this.xpGagne.set(this.parcours.bilan().xpParSeance.get(id) ?? null);
      this.enregistrement.set('fait');
    } catch (erreur) {
      console.error(erreur);
      this.enregistrement.set('erreur');
    }
  }
}
