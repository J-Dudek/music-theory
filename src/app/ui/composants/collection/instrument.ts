import { ChangeDetectionStrategy, Component, input } from '@angular/core';

export type NomInstrument = 'tambour' | 'flute' | 'xylophone' | 'violon' | 'trompette';

/** Dessins simples, au trait, dans la couleur du texte : purement décoratifs. */
@Component({
  selector: 'app-instrument',
  template: `
    <svg viewBox="0 0 48 48" width="48" height="48" aria-hidden="true" focusable="false">
      @switch (nom()) {
        @case ('tambour') {
          <ellipse cx="24" cy="20" rx="14" ry="5" />
          <path d="M10 20 V34 C10 37 16 40 24 40 C32 40 38 37 38 34 V20" />
          <path d="M10 24 L17 36 L24 24 L31 36 L38 24" />
          <path d="M30 4 L26 15 M40 8 L30 16" />
        }
        @case ('flute') {
          <rect x="4" y="21" width="40" height="7" rx="3.5" transform="rotate(-25 24 24)" />
          @for (x of [16, 22, 28, 34]; track x) {
            <circle [attr.cx]="x" [attr.cy]="24 - (x - 24) * 0.47" r="1.4" class="plein" />
          }
        }
        @case ('xylophone') {
          @for (b of barres; track b.x) {
            <rect [attr.x]="b.x" [attr.y]="b.y" width="6" [attr.height]="b.h" rx="1.5" />
          }
          <path d="M8 42 L40 36 M30 6 L38 20" />
          <circle cx="29" cy="5" r="2.5" class="plein" />
        }
        @case ('violon') {
          <path
            d="M24 18 C18 18 16 22 18 26 C14 28 14 38 24 40 C34 38 34 28 30 26 C32 22 30 18 24 18 Z"
          />
          <path d="M24 18 V4 M22 4 H26 M21 30 H27 M38 44 L44 16" />
        }
        @case ('trompette') {
          <path d="M6 22 H30 L42 14 V34 L30 26 H6 Z" />
          <path d="M14 22 V16 M20 22 V16 M26 22 V16 M12 16 H16 M18 16 H22 M24 16 H28" />
          <path d="M10 26 C10 34 26 34 26 26" />
        }
      }
    </svg>
  `,
  styles: `
    :host {
      display: inline-block;
      line-height: 0;
    }
    svg * {
      fill: none;
      stroke: currentColor;
      stroke-width: 2.4;
      stroke-linecap: round;
      stroke-linejoin: round;
    }
    svg .plein {
      fill: currentColor;
      stroke: none;
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Instrument {
  readonly nom = input.required<NomInstrument>();
  protected readonly barres = [
    { x: 6, y: 10, h: 24 },
    { x: 14, y: 12, h: 20 },
    { x: 22, y: 14, h: 16 },
    { x: 30, y: 16, h: 12 },
  ];
}
