import { ChangeDetectionStrategy, Component } from '@angular/core';

const LIGNES = [0, 1, 2, 3, 4].map(
  (i) => `M-20 ${44 + i * 12} q 55 -22 110 0${' t 110 0'.repeat(6)}`,
);

/** Les notes montent puis redescendent, posées sur la vague des lignes. */
const NOTES = [
  { x: 34, y: 80, double: false },
  { x: 94, y: 72, double: true },
  { x: 176, y: 68, double: false },
  { x: 232, y: 56, double: true },
  { x: 314, y: 64, double: false },
  { x: 384, y: 82, double: true },
  { x: 466, y: 74, double: false },
  { x: 532, y: 58, double: true },
  { x: 614, y: 70, double: false },
  { x: 672, y: 56, double: true },
].map((n, i) => ({ ...n, delai: `${-i * 0.7}s` }));

/** Portée qui ondule, notes qui flottent. Décor : rien à lire ici. */
@Component({
  selector: 'app-portee-animee',
  template: `
    <svg
      viewBox="0 0 730 124"
      aria-hidden="true"
      focusable="false"
      preserveAspectRatio="xMinYMid slice"
    >
      <g class="lignes">
        @for (ligne of lignes; track ligne) {
          <path [attr.d]="ligne" />
        }
      </g>
      @for (n of notes; track n.x) {
        <g class="note" [style.animation-delay]="n.delai">
          @if (n.double) {
            <path class="hampe" [attr.d]="'M' + (n.x + 6) + ' ' + n.y + 'v-32 l22 -5 v32'" />
            <path class="barre" [attr.d]="'M' + (n.x + 6) + ' ' + (n.y - 31) + ' l22 -5'" />
            <ellipse
              [attr.cx]="n.x + 22"
              [attr.cy]="n.y - 5"
              rx="7"
              ry="5"
              [attr.transform]="'rotate(-20 ' + (n.x + 22) + ' ' + (n.y - 5) + ')'"
            />
          } @else {
            <path class="hampe" [attr.d]="'M' + (n.x + 6) + ' ' + n.y + 'v-32'" />
          }
          <ellipse
            [attr.cx]="n.x"
            [attr.cy]="n.y"
            rx="7"
            ry="5"
            [attr.transform]="'rotate(-20 ' + n.x + ' ' + n.y + ')'"
          />
        </g>
      }
    </svg>
  `,
  styles: `
    :host {
      display: block;
      overflow: hidden;
      color: var(--j6n-accent);
    }
    svg {
      display: block;
      inline-size: 100%;
      block-size: 100%;
    }
    path {
      fill: none;
      stroke: currentcolor;
      stroke-linecap: round;
    }
    .lignes {
      opacity: 0.4;
      stroke-width: 1.4;
      animation: ondule 7s ease-in-out infinite;
    }
    .note {
      fill: currentcolor;
      animation: solfa-flotte 3.5s ease-in-out infinite;
    }
    .hampe {
      stroke-width: 2.2;
    }
    .barre {
      stroke-width: 5;
      stroke-linecap: butt;
    }
    @keyframes ondule {
      50% {
        transform: translate(-14px, 3px);
      }
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PorteeAnimee {
  protected readonly lignes = LIGNES;
  protected readonly notes = NOTES;
}
