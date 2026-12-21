import {
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  effect,
  ElementRef,
  inject,
  input,
  output,
  signal,
  viewChild,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { midiExact } from '../../domaine/accordage/accordage';
import { SEUIL_REUSSITE_RYTHME } from '../../domaine/exercices/frappes';
import { Exigence, situer, TOLERANCES } from '../../domaine/exercices/jouer-note/jouer-note';
import {
  corrigerPartition,
  DEPART,
  EtatSuivi,
  passer,
  questionsDe,
  suivre,
} from '../../domaine/exercices/jouer-partition/jouer-partition';
import { direDoigte } from '../../domaine/instruments/instruments';
import { Hauteur, libelleNote } from '../../domaine/notes/hauteur';
import { Passage } from '../../domaine/partition/musicxml';
import { Ecoute } from '../../infra/audio/ecoute';
import { Micro } from '../../infra/micro/micro';
import { Journal } from '../../infra/stockage/journal';
import { RythmeEcrit } from '../../ui/composants/dessins/rythme-ecrit';
import { nomJoue } from '../../ui/contenu/libelles';
import { Parcours } from '../../ui/contenu/parcours';
import { Correction } from '../../ui/exercices/question';

/** Cadence à laquelle on regarde ce que le micro entend. */
const LECTURE_MS = 40;
/** Au-delà, la liste des notes à revoir ne se lit plus. */
const A_REVOIR_MAX = 4;

/** On joue ou on chante la partition ; elle avance à chaque note juste. */
@Component({
  selector: 'app-jeu-au-micro',
  imports: [FormsModule, RouterLink, RythmeEcrit],
  templateUrl: './jeu-au-micro.html',
  styleUrl: './jeu-au-micro.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class JeuAuMicro {
  readonly passage = input.required<Passage>();
  readonly corrigee = output<Correction>();

  protected readonly micro = inject(Micro);
  protected readonly journal = inject(Journal);
  private readonly ecoute = inject(Ecoute);
  protected readonly instrument = inject(Parcours).instrument;
  private readonly transposition = computed(() => this.instrument()?.transposition ?? 0);

  protected readonly phase = signal<'pret' | 'jeu' | 'fini'>('pret');
  private readonly etat = signal<EtatSuivi>(DEPART);
  protected readonly indice = signal<string | null>(null);

  protected readonly questions = computed(() =>
    questionsDe(this.passage().evenements, {
      transposition: this.transposition(),
      toleranceCents: TOLERANCES[this.journal.profil().justesse],
      // Sans instrument déclaré, on peut chanter : chaque voix a son octave.
      octaveLibre: this.instrument() === null,
    }),
  );
  protected readonly rang = computed(() => this.etat().rang);
  private readonly attendue = computed(() => this.questions()[this.rang()] ?? null);
  protected readonly courant = computed(() =>
    this.phase() === 'jeu' ? (this.attendue()?.place ?? null) : null,
  );
  private readonly ratees = computed(() => this.etat().ratees);
  protected readonly marques = computed(() => {
    const [questions, rang, ratees] = [this.questions(), this.rang(), this.ratees()];
    return new Map(
      questions
        .slice(0, rang)
        .map((q, i) => [q.place, ratees.includes(i) ? ('ratee' as const) : ('jouee' as const)]),
    );
  });
  protected readonly guide = computed(() => {
    const q = this.attendue();
    const f = this.micro.frequenceDirecte();
    const exact = f === null ? null : midiExact(f);
    if (!q || exact === null) return 'Je t’écoute…';
    if (this.etat().precedente !== null) {
      const avant = this.questions()[this.rang() - 1];
      return avant?.midiReel === q.midiReel ? 'Oui ! Rejoue-la.' : 'Oui ! La suivante.';
    }
    switch (situer(q, exact).verdict) {
      case 'juste':
        return 'Oui !';
      case 'bas':
        return 'Presque : monte un peu.';
      case 'haut':
        return 'Presque : descends un peu.';
      case 'autre':
        return `J’entends ${nomJoue(exact, this.transposition())}…`;
    }
  });

  private readonly zone = viewChild<ElementRef<HTMLElement>>('zone');
  private minuterie: ReturnType<typeof setInterval> | undefined;
  private attaques = 0;

  constructor() {
    effect(() => {
      if (this.phase() === 'jeu') this.zone()?.nativeElement.focus({ preventScroll: true });
    });
    inject(DestroyRef).onDestroy(() => this.couper());
  }

  protected choisirJustesse(justesse: Exigence): void {
    void this.journal.modifierProfil({ justesse });
  }

  protected async commencer(): Promise<void> {
    // Sans quoi le micro prendrait notre propre exemple pour l'élève.
    this.ecoute.arreter();
    await this.micro.demarrer();
    if (this.micro.etat() !== 'ecoute') return;
    this.etat.set(DEPART);
    this.indice.set(null);
    this.attaques = this.micro.attaques();
    this.phase.set('jeu');
    clearInterval(this.minuterie);
    this.minuterie = setInterval(() => this.lire(), LECTURE_MS);
  }

  private lire(): void {
    const f = this.micro.frequenceDirecte();
    const attaques = this.micro.attaques();
    this.avancer(
      suivre(
        this.etat(),
        {
          midiExact: f === null ? null : midiExact(f),
          attaque: attaques !== this.attaques,
          maintenantMs: performance.now(),
        },
        this.attendue(),
      ),
    );
    this.attaques = attaques;
  }

  protected passer(): void {
    const q = this.attendue();
    if (!q) return;
    this.avancer(passer(this.etat()));
    this.indice.set(`C’était ${this.decrire(q.note)}.`);
  }

  private avancer(etat: EtatSuivi): void {
    if (etat.rang !== this.rang()) this.indice.set(null);
    this.etat.set(etat);
    if (etat.rang < this.questions().length) return;
    this.couper();
    this.phase.set('fini');
    const resultat = corrigerPartition(this.questions(), etat.ratees);
    this.corrigee.emit({
      resultat,
      juste: resultat.score >= SEUIL_REUSSITE_RYTHME,
      explication: this.expliquer(),
    });
  }

  protected arreter(): void {
    this.couper();
    this.etat.set(DEPART);
    this.phase.set('pret');
  }

  private couper(): void {
    clearInterval(this.minuterie);
    this.micro.arreter();
  }

  private expliquer(): string {
    const total = this.questions().length;
    const ratees = this.ratees();
    const bilan = `${total - ratees.length} sur ${total} du premier coup.`;
    const notes = [
      ...new Set(
        ratees.flatMap((i) => {
          const q = this.questions()[i];
          return q ? [this.decrire(q.note)] : [];
        }),
      ),
    ];
    if (notes.length === 0) return bilan;
    const suite = notes.length > A_REVOIR_MAX ? '…' : '.';
    return `${bilan} À revoir : ${notes.slice(0, A_REVOIR_MAX).join(' ; ')}${suite}`;
  }

  private decrire(note: Hauteur): string {
    const instrument = this.instrument();
    const doigte = instrument && direDoigte(instrument, note);
    return `${libelleNote(note)}${doigte ? `, ${doigte}` : ''}`;
  }
}
