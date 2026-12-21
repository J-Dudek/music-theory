import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

/** Score en anneau qui se remplit. Le titre du bilan dit déjà le score : masqué aux lecteurs d'écran. */
@Component({
  selector: 'app-anneau-score',
  template: `
    <svg viewBox="0 0 100 100" aria-hidden="true" focusable="false">
      <circle class="piste" cx="50" cy="50" r="42" />
      <circle
        class="trait"
        cx="50"
        cy="50"
        r="42"
        pathLength="100"
        [attr.stroke-dasharray]="part() + ' 100'"
        transform="rotate(-90 50 50)"
      />
      <text x="50" y="51">
        {{ part() }}
        <tspan class="unite">%</tspan>
      </text>
    </svg>
  `,
  styles: `
    :host {
      display: block;
      inline-size: 9rem;
      line-height: 0;
    }
    circle {
      fill: none;
      stroke-width: 10;
    }
    .piste {
      stroke: var(--j6n-surface-2);
    }
    .trait {
      stroke: var(--j6n-accent);
      stroke-linecap: round;
      animation: remplit 1.1s var(--j6n-ease) backwards 0.2s;
    }
    text {
      fill: var(--j6n-text);
      font-size: 24px;
      font-weight: 800;
      text-anchor: middle;
      dominant-baseline: central;
    }
    .unite {
      font-size: 13px;
    }
    @keyframes remplit {
      from {
        stroke-dasharray: 0 100;
      }
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AnneauScore {
  readonly justes = input.required<number>();
  readonly total = input.required<number>();
  protected readonly part = computed(() =>
    this.total() === 0 ? 0 : Math.round((this.justes() / this.total()) * 100),
  );
}
