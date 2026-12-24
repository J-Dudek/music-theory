import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

/** Tracés sur une grille de 24, au trait : la couleur vient du texte. */
const TRACES = {
  parcours: [
    'M6 20a2 2 0 1 0 0-4 2 2 0 0 0 0 4Z',
    'M18 8a2 2 0 1 0 0-4 2 2 0 0 0 0 4Z',
    'M8 18h7a3.5 3.5 0 0 0 0-7H9a3.5 3.5 0 0 1 0-7h7',
  ],
  exercices: ['M4 9v6', 'M7 6.5v11', 'M17 6.5v11', 'M20 9v6', 'M7 12h10'],
  morceaux: [
    'M6 3h8l4 4v14H6Z',
    'M14 3v4h4',
    'M11.5 16.5V10.5l3 1',
    'M10 18a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3Z',
  ],
  accordeur: ['M8 3v7a4 4 0 0 0 8 0V3', 'M12 14v7'],
  progres: ['M4 20h16', 'M7 16v-4', 'M12 16V8', 'M17 16V4'],
  lecture: [
    'M3 8h18',
    'M3 12h18',
    'M3 16h18',
    'M12 15.5V5',
    'M9.5 17.5a2.5 2 0 1 0 0-4 2.5 2 0 0 0 0 4Z',
  ],
  rythme: ['M8 21h8l-2.5-17h-3Z', 'M12 15l6-8', 'M9 15h6'],
  melodie: [
    'M8 17V6l11-2v11',
    'M5.5 19.5a2.5 2 0 1 0 0-4 2.5 2 0 0 0 0 4Z',
    'M16.5 17a2.5 2 0 1 0 0-4 2.5 2 0 0 0 0 4Z',
  ],
  defi: [
    'M7 4h10v5a5 5 0 0 1-10 0Z',
    'M7 5H4a3 3 0 0 0 3 4',
    'M17 5h3a3 3 0 0 1-3 4',
    'M12 14v5',
    'M8 20h8',
  ],
  classement: ['M9 20V6h6v14', 'M9 11H4v9h16v-6h-5', 'M12 9.5v3'],
  course: ['M12 21a8 8 0 1 0 0-16 8 8 0 0 0 0 16Z', 'M12 13V9', 'M10 2h4', 'M18.5 6.5l1-1'],
  oreille: [
    'M7 9a5 5 0 0 1 10 0c0 4-4 4.5-4 8a3 3 0 0 1-5.5 1.5',
    'M10 10a2 2 0 0 1 4 0c0 1.5-1.5 2-1.5 3',
  ],
  dictee: ['M4 20l1-4L16 5l3 3L8 19Z', 'M14 7l3 3', 'M13 20h7'],
  piano: ['M4 5h16v14H4Z', 'M9.3 12v7', 'M14.6 12v7', 'M8 5v7h2.6V5', 'M13.3 5v7h2.6V5'],
  signes: ['M4 9l16-4', 'M4 9l16 4', 'M5 19c1-3 2-3 3 0s2 3 3 0 2-3 3 0 2 3 3 0'],
  'cle-de-fa': ['M6 9a5 5 0 1 1 9 3c-1.5 4-5 6.5-9 8', 'M7.5 9.5h.01', 'M19 7h.01', 'M19 11h.01'],
} as const;

export type NomIcone = keyof typeof TRACES;

/** Purement décorative : le texte voisin porte le sens. */
@Component({
  selector: 'app-icone',
  template: `
    <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      @for (trace of traces(); track trace) {
        <path [attr.d]="trace" />
      }
    </svg>
  `,
  styles: `
    :host {
      display: inline-block;
      inline-size: 1.5em;
      block-size: 1.5em;
      line-height: 0;
    }
    path {
      fill: none;
      stroke: currentcolor;
      stroke-width: 1.8;
      stroke-linecap: round;
      stroke-linejoin: round;
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Icone {
  readonly nom = input.required<NomIcone>();
  protected readonly traces = computed(() => TRACES[this.nom()]);
}
