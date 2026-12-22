import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { palierDElan } from '../../../domaine/seance/elan';

/** Bonnes réponses d'affilée. Une série qui s'arrête disparaît sans commentaire. */
@Component({
  selector: 'app-elan',
  template: `
    @if (palier() > 0) {
      @for (s of [serie()]; track s) {
        <span class="elan" [attr.data-palier]="palier()">{{ s }} d’affilée</span>
      }
    }
  `,
  styles: `
    .elan {
      display: inline-block;
      padding: var(--j6n-space-1) var(--j6n-space-3);
      border-radius: var(--j6n-radius-pill);
      background: var(--j6n-accent-soft);
      color: var(--j6n-accent-strong);
      font-size: var(--j6n-text-sm);
      font-weight: 700;
      line-height: 1.3;
      animation: solfa-rebond var(--j6n-dur-3) var(--j6n-ease-spring);
    }
    .elan[data-palier='2'],
    .elan[data-palier='3'] {
      background: var(--j6n-accent);
      color: var(--j6n-text-invert);
      animation-name: solfa-eclot;
    }
    .elan[data-palier='3'] {
      box-shadow: 0 0 0 4px color-mix(in oklab, var(--j6n-accent) 30%, transparent);
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Elan {
  readonly serie = input.required<number>();
  protected readonly palier = computed(() => palierDElan(this.serie()));
}
