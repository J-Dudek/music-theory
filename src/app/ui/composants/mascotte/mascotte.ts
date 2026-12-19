import { ChangeDetectionStrategy, Component, input } from '@angular/core';

/**
 * Le guide de l'ambiance Enfant : tête ronde, bras en feuille et corps en hampe de note,
 * d'après le logo de l'auteur. Purement décoratif : masqué aux lecteurs d'écran.
 */
@Component({
  selector: 'app-mascotte',
  template: `
    <svg viewBox="0 0 100 120" [attr.width]="taille()" aria-hidden="true" focusable="false">
      <path class="corps" d="M60 42 V84 C60 102 46 110 30 106" />
      <path class="feuille" d="M57 52 C46 38 28 38 18 46 C28 58 46 60 57 52 Z" />
      <path class="nervure" d="M54 51 C44 47 32 46 22 46" />
      <path class="bras" d="M63 52 C70 52 78 49 84 44" />
      <circle class="tete" cx="62" cy="24" r="15" />
      <circle class="oeil" cx="57" cy="22" r="2.6" />
      <circle class="oeil" cx="67" cy="22" r="2.6" />
      <path class="sourire" d="M56 29 C59 33 65 33 68 29" />
      @if (salue()) {
        <path class="note" d="M84 44 V22 C90 24 94 27 94 33" />
        <ellipse class="note-tete" cx="80" cy="45" rx="5" ry="3.6" transform="rotate(-20 80 45)" />
      }
    </svg>
  `,
  styles: `
    :host {
      display: inline-block;
      line-height: 0;
    }
    .corps,
    .bras,
    .note {
      fill: none;
      stroke: var(--j6n-accent);
      stroke-linecap: round;
    }
    .corps {
      stroke-width: 11;
    }
    .bras {
      stroke-width: 7;
    }
    .note {
      stroke-width: 3;
      stroke: var(--j6n-text);
    }
    .note-tete {
      fill: var(--j6n-text);
    }
    .feuille,
    .tete {
      fill: var(--j6n-accent);
    }
    .nervure {
      fill: none;
      stroke: var(--j6n-surface);
      stroke-width: 1.5;
      opacity: 0.6;
    }
    .oeil {
      fill: var(--j6n-surface);
    }
    .sourire {
      fill: none;
      stroke: var(--j6n-surface);
      stroke-width: 2.4;
      stroke-linecap: round;
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Mascotte {
  readonly taille = input(72);
  /** Tient une note au bout du bras : pour accueillir ou féliciter. */
  readonly salue = input(false);
}
