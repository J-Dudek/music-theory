import {
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  inject,
  input,
  output,
  signal,
} from '@angular/core';
import { situerTemps } from '../../../domaine/rythme/mesure';
import { HorlogeAudio } from '../../../infra/audio/horloge';
import { Metronome } from '../../../infra/audio/metronome';
import { Sons } from '../../../infra/audio/sons';

/** Délai avant le premier clic, le temps que le son soit programmé. */
const AVANCE_S = 0.3;

type Phase = 'pret' | 'amorce' | 'frappe' | 'fini';

/**
 * Joue les clics, montre la pulsation et capte les frappes (toucher ou Espace).
 * Les frappes sont rendues dans l'horloge des clics : 0 = premier clic.
 */
@Component({
  selector: 'app-zone-frappe',
  templateUrl: './zone-frappe.html',
  styleUrl: './zone-frappe.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    '[class.est-en-jeu]': "phase() === 'amorce' || phase() === 'frappe'",
    '(document:keydown)': 'clavier($event)',
    '(document:visibilitychange)': 'visibilite()',
  },
})
export class ZoneFrappe {
  readonly clicsMs = input.required<readonly number[]>();
  /** Le dernier instant à frapper : la zone se ferme une demi-pulsation après. */
  readonly finMs = input.required<number>();
  readonly tempsParMesure = input(4);
  /** Temps de chaque mesure, amorce comprise, quand la mesure change en route. */
  readonly battus = input<readonly number[] | null>(null);
  /** Avec des noms, chaque frappe se fait sur un bouton (touches 1 à n) : on sait lequel. */
  readonly noms = input<readonly string[] | null>(null);
  readonly terminee = output<number[]>();
  /** Bouton de chaque frappe, dans l'ordre des frappes ; émis juste avant `terminee`. */
  readonly touches = output<number[]>();
  /** Instant courant dans l'horloge des clics (ms), à chaque image. */
  readonly progression = output<number>();

  private readonly horloge = inject(HorlogeAudio);
  private readonly metronome = inject(Metronome);
  private readonly sons = inject(Sons);

  protected readonly phase = signal<Phase>('pret');
  protected readonly temps = signal<number | null>(null);
  protected readonly frappes = signal(0);
  protected readonly message = signal<string | null>(null);
  private readonly mesures = computed(() => this.battus() ?? [this.tempsParMesure()]);
  private readonly situation = computed(() => situerTemps(this.mesures(), this.temps() ?? 0));
  protected readonly points = computed(() =>
    Array.from({ length: this.situation().temps }, (_, i) => i),
  );
  protected readonly tempsDansMesure = computed(() =>
    this.temps() === null ? null : this.situation().rang,
  );

  private debutMs = 0;
  private enregistrees: number[] = [];
  private boutons: number[] = [];
  private animation = 0;

  constructor() {
    inject(DestroyRef).onDestroy(() => this.arreter());
  }

  protected async commencer(): Promise<void> {
    if (this.phase() === 'amorce' || this.phase() === 'frappe') return;
    const contexte = await this.horloge.activer();
    // Un exemple encore en train de sonner couvrirait les clics.
    this.sons.arreter();
    const debutS = contexte.currentTime + AVANCE_S;
    this.debutMs = debutS * 1000;
    this.metronome.programmer(
      this.clicsMs().map((ms) => debutS + ms / 1000),
      (index) => situerTemps(this.mesures(), index).rang === 0,
    );
    this.enregistrees = [];
    this.boutons = [];
    this.frappes.set(0);
    this.message.set(null);
    this.phase.set('amorce');
    this.suivre();
  }

  protected toucher(evenement: PointerEvent, bouton = 0): void {
    evenement.preventDefault();
    this.enregistrer(evenement.timeStamp, bouton);
  }

  protected clavier(evenement: KeyboardEvent): void {
    if (evenement.repeat || evenement.ctrlKey || evenement.metaKey || evenement.altKey) return;
    if (this.phase() !== 'amorce' && this.phase() !== 'frappe') return;
    const noms = this.noms();
    const bouton = noms ? Number(evenement.key) - 1 : evenement.key === ' ' ? 0 : -1;
    if (!Number.isInteger(bouton) || bouton < 0 || bouton >= (noms?.length ?? 1)) return;
    evenement.preventDefault();
    this.enregistrer(evenement.timeStamp, bouton);
  }

  protected visibilite(): void {
    if (document.visibilityState !== 'hidden') return;
    if (this.phase() !== 'amorce' && this.phase() !== 'frappe') return;
    this.arreter();
    this.phase.set('pret');
    this.message.set(
      'Interrompu : l’application est passée en arrière-plan. Recommence quand tu veux.',
    );
  }

  private enregistrer(horodatageMs: number, bouton: number): void {
    if (this.phase() !== 'amorce' && this.phase() !== 'frappe') return;
    this.enregistrees.push(this.horloge.tempsAudioDe(horodatageMs) * 1000 - this.debutMs);
    this.boutons.push(bouton);
    this.frappes.update((n) => n + 1);
  }

  private suivre(): void {
    const maintenant = this.horloge.tempsEntendu() * 1000 - this.debutMs;
    const clics = this.clicsMs();
    const index = clics.filter((c) => c <= maintenant).length - 1;
    this.temps.set(index >= 0 ? index : null);
    this.progression.emit(maintenant);
    if (this.phase() === 'amorce' && index >= this.tempsParMesure() - 1) this.phase.set('frappe');
    const periode = (clics[1] ?? 1000) - (clics[0] ?? 0);
    const fin = Math.max(this.finMs(), clics[clics.length - 1] ?? 0) + periode / 2;
    if (maintenant > fin) {
      this.arreter();
      this.phase.set('fini');
      this.touches.emit([...this.boutons]);
      this.terminee.emit([...this.enregistrees]);
      return;
    }
    this.animation = requestAnimationFrame(() => this.suivre());
  }

  private arreter(): void {
    cancelAnimationFrame(this.animation);
    this.metronome.arreter();
    this.temps.set(null);
  }
}
