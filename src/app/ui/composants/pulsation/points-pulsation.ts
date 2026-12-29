import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { situerTemps } from '../../../domaine/rythme/mesure';

/** La pulsation à voir : un point par temps de la mesure, le premier accentué. */
@Component({
  selector: 'app-points-pulsation',
  template: `
    @for (i of points(); track i) {
      <span
        class="point"
        [class.est-accent]="i === 0"
        [class.est-actif]="temps() !== null && situation().rang === i"
      ></span>
    }
  `,
  styleUrl: './points-pulsation.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { 'aria-hidden': 'true' },
})
export class PointsPulsation {
  /** Temps de chaque mesure battue, amorce comprise. */
  readonly mesures = input.required<readonly number[]>();
  /** Rang du clic en cours, depuis le premier ; null à l'arrêt. */
  readonly temps = input.required<number | null>();

  protected readonly situation = computed(() => situerTemps(this.mesures(), this.temps() ?? 0));
  protected readonly points = computed(() =>
    Array.from({ length: this.situation().temps }, (_, i) => i),
  );
}
