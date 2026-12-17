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
import { HorlogeAudio } from '../../../infra/audio/horloge';
import { Metronome } from '../../../infra/audio/metronome';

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
  host: { '(document:keydown)': 'clavier($event)', '(document:visibilitychange)': 'visibilite()' },
})
export class ZoneFrappe {
  readonly clicsMs = input.required<readonly number[]>();
  /** Le dernier instant à frapper : la zone se ferme une demi-pulsation après. */
  readonly finMs = input.required<number>();
  readonly tempsParMesure = input(4);
  readonly terminee = output<number[]>();

  private readonly horloge = inject(HorlogeAudio);
  private readonly metronome = inject(Metronome);

  protected readonly phase = signal<Phase>('pret');
  protected readonly temps = signal<number | null>(null);
  protected readonly frappes = signal(0);
  protected readonly message = signal<string | null>(null);
  protected readonly points = computed(() =>
    Array.from({ length: this.tempsParMesure() }, (_, i) => i),
  );
  protected readonly tempsDansMesure = computed(() => {
    const t = this.temps();
    return t === null ? null : t % this.tempsParMesure();
  });

  private debutMs = 0;
  private enregistrees: number[] = [];
  private animation = 0;

  constructor() {
    inject(DestroyRef).onDestroy(() => this.arreter());
  }

  protected async commencer(): Promise<void> {
    if (this.phase() === 'amorce' || this.phase() === 'frappe') return;
    const contexte = await this.horloge.activer();
    const debutS = contexte.currentTime + AVANCE_S;
    this.debutMs = debutS * 1000;
    this.metronome.programmer(
      this.clicsMs().map((ms) => debutS + ms / 1000),
      this.tempsParMesure(),
    );
    this.enregistrees = [];
    this.frappes.set(0);
    this.message.set(null);
    this.phase.set('amorce');
    this.suivre();
  }

  protected toucher(evenement: PointerEvent): void {
    evenement.preventDefault();
    this.enregistrer(evenement.timeStamp);
  }

  protected clavier(evenement: KeyboardEvent): void {
    if (evenement.key !== ' ' || evenement.repeat) return;
    if (this.phase() !== 'amorce' && this.phase() !== 'frappe') return;
    evenement.preventDefault();
    this.enregistrer(evenement.timeStamp);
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

  private enregistrer(horodatageMs: number): void {
    if (this.phase() !== 'amorce' && this.phase() !== 'frappe') return;
    this.enregistrees.push(this.horloge.tempsAudioDe(horodatageMs) * 1000 - this.debutMs);
    this.frappes.update((n) => n + 1);
  }

  private suivre(): void {
    const maintenant = this.horloge.tempsEntendu() * 1000 - this.debutMs;
    const clics = this.clicsMs();
    const index = clics.filter((c) => c <= maintenant).length - 1;
    this.temps.set(index >= 0 ? index : null);
    if (this.phase() === 'amorce' && index >= this.tempsParMesure() - 1) this.phase.set('frappe');
    const periode = (clics[1] ?? 1000) - (clics[0] ?? 0);
    const fin = Math.max(this.finMs(), clics[clics.length - 1] ?? 0) + periode / 2;
    if (maintenant > fin) {
      this.arreter();
      this.phase.set('fini');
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
