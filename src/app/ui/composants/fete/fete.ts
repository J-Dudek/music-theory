import { ChangeDetectionStrategy, Component } from '@angular/core';

const NOMBRE = 18;
const SIGNES = ['♪', '♫', '♩', '♬'];

/** Trajectoires en éventail, fixes : pas besoin de hasard pour avoir l'air spontané. */
const ECLATS = Array.from({ length: NOMBRE }, (_, i) => {
  const angle = (i / NOMBRE) * 2 * Math.PI;
  const portee = 7 + ((i * 5) % 7);
  return {
    signe: SIGNES[i % SIGNES.length],
    x: `${(Math.cos(angle) * portee).toFixed(1)}rem`,
    y: `${(Math.sin(angle) * portee * 0.7 - 3).toFixed(1)}rem`,
    tour: `${((i * 47) % 240) - 120}deg`,
    delai: `${(i % 5) * 45}ms`,
    teinte: (i * 65) % 360,
  };
});

/** Une gerbe de notes pour une séance réussie. Décor, joué une fois. */
@Component({
  selector: 'app-fete',
  template: `
    @for (e of eclats; track $index) {
      <span
        aria-hidden="true"
        [style.--x]="e.x"
        [style.--y]="e.y"
        [style.--tour]="e.tour"
        [style.--teinte]="e.teinte"
        [style.animation-delay]="e.delai"
        >{{ e.signe }}</span
      >
    }
  `,
  styles: `
    :host {
      position: absolute;
      inset-block-start: 5rem;
      inset-inline-start: 50%;
      z-index: 2;
      pointer-events: none;
    }
    span {
      position: absolute;
      font-size: var(--j6n-text-2xl);
      line-height: 1;
      color: var(--j6n-accent);
      color: oklch(from var(--j6n-accent) l c calc(h + var(--teinte)));
      opacity: 0;
      animation: eclate 1.5s var(--j6n-ease);
    }
    @keyframes eclate {
      0% {
        opacity: 0;
        transform: translate(-50%, -50%) scale(0.2);
      }
      15% {
        opacity: 1;
      }
      60% {
        opacity: 1;
      }
      100% {
        opacity: 0;
        transform: translate(calc(-50% + var(--x)), calc(-50% + var(--y))) rotate(var(--tour));
      }
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Fete {
  protected readonly eclats = ECLATS;
}
