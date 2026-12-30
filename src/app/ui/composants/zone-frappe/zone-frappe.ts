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
import { situerTemps } from '../../../domaine/rythme/mesure';
import { HorlogeAudio } from '../../../infra/audio/horloge';
import { Metronome } from '../../../infra/audio/metronome';
import { Ecoute } from '../../../infra/audio/ecoute';
import { CompensationsAppareil } from '../../../infra/stockage/compensations';
import { PointsPulsation } from '../pulsation/points-pulsation';

/** Délai avant le premier clic, le temps que le son soit programmé. */
const AVANCE_S = 0.3;
/** « Frappe ! » précède de peu le premier temps : affiché plus tôt, il ferait partir trop tôt ⚙️ */
const INVITATION_MS = 150;

type Phase = 'pret' | 'amorce' | 'frappe' | 'fini';

/**
 * Joue les clics, montre la pulsation et capte les frappes (toucher ou Espace).
 * Les frappes sont rendues dans l'horloge des clics : 0 = premier clic. Celles de l'amorce y sont
 * aussi : la correction, qui connaît la tolérance, les écarte.
 */
@Component({
  selector: 'app-zone-frappe',
  imports: [PointsPulsation],
  templateUrl: './zone-frappe.html',
  styleUrl: './zone-frappe.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    '[class.est-collee]': "phase() !== 'fini'",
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
  /** Premier instant à jouer, quand ce n'est pas le premier temps après l'amorce. */
  readonly departMs = input<number | null>(null);
  /** Avec des noms, chaque frappe se fait sur un bouton (touches 1 à n) : on sait lequel. */
  readonly noms = input<readonly string[] | null>(null);
  /** Part seule, sans attendre « Commencer » : le son doit déjà être débloqué. */
  readonly departAuto = input(false);
  readonly terminee = output<number[]>();
  /** Bouton de chaque frappe, dans l'ordre des frappes ; émis juste avant `terminee`. */
  readonly touches = output<number[]>();
  /** Instant courant dans l'horloge des clics (ms), à chaque image. */
  readonly progression = output<number>();

  private readonly horloge = inject(HorlogeAudio);
  private readonly metronome = inject(Metronome);
  private readonly ecoute = inject(Ecoute);
  private readonly compensations = inject(CompensationsAppareil);

  protected readonly phase = signal<Phase>('pret');
  protected readonly temps = signal<number | null>(null);
  protected readonly frappes = signal(0);
  protected readonly message = signal<string | null>(null);
  protected readonly mesures = computed(() => this.battus() ?? [this.tempsParMesure()]);

  private readonly premierMs = computed(
    () => this.departMs() ?? this.clicsMs()[this.tempsParMesure()] ?? this.finMs(),
  );

  private debutMs = 0;
  /** Avec un casque sans fil, l'élève entend, donc frappe, avec tout ce retard. */
  private retardMs = 0;
  private enregistrees: number[] = [];
  private boutons: number[] = [];
  private animation = 0;
  /** Change à chaque départ et arrêt : un départ qui attend encore le son se sait périmé. */
  private essai = 0;

  constructor() {
    inject(DestroyRef).onDestroy(() => this.arreter());
    afterNextRender(() => {
      if (this.departAuto()) void this.commencer();
    });
  }

  protected async commencer(): Promise<void> {
    if (this.phase() === 'amorce' || this.phase() === 'frappe') return;
    const essai = ++this.essai;
    const contexte = await this.horloge.activer();
    if (essai !== this.essai) return;
    // Un exemple encore en train de sonner couvrirait les clics.
    this.ecoute.arreter();
    const debutS = contexte.currentTime + AVANCE_S;
    this.debutMs = debutS * 1000;
    this.retardMs = Math.max(0, this.compensations.lire(this.compensations.sortieChoisie()) ?? 0);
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
    const ms = this.horloge.tempsAudioDe(horodatageMs) * 1000 - this.debutMs;
    this.enregistrees.push(ms);
    this.boutons.push(bouton);
    if (ms >= this.premierMs() - INVITATION_MS) this.frappes.update((n) => n + 1);
  }

  private suivre(): void {
    const maintenant = this.horloge.tempsEntendu() * 1000 - this.debutMs;
    const clics = this.clicsMs();
    const index = clics.filter((c) => c <= maintenant).length - 1;
    this.temps.set(index >= 0 ? index : null);
    this.progression.emit(maintenant);
    if (this.phase() === 'amorce' && maintenant >= this.premierMs() - INVITATION_MS)
      this.phase.set('frappe');
    const periode = (clics[1] ?? 1000) - (clics[0] ?? 0);
    const fin = Math.max(this.finMs(), clics[clics.length - 1] ?? 0) + periode / 2 + this.retardMs;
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
    this.essai++;
    cancelAnimationFrame(this.animation);
    this.metronome.arreter();
    this.temps.set(null);
  }
}
