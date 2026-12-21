import {
  ChangeDetectionStrategy,
  Component,
  computed,
  ElementRef,
  inject,
  input,
  output,
  signal,
} from '@angular/core';
import { touchesDuClavier } from '../../../domaine/exercices/clavier/clavier';

const NOMS = ['do', 'do♯', 'ré', 'ré♯', 'mi', 'fa', 'fa♯', 'sol', 'sol♯', 'la', 'la♯', 'si'];
const NOIRES_BEMOL: Record<number, string> = { 1: 'ré♭', 3: 'mi♭', 6: 'sol♭', 8: 'la♭', 10: 'si♭' };

function libelleTouche(midi: number): string {
  const classe = midi % 12;
  const octave = Math.floor(midi / 12) - 2;
  const bemol = NOIRES_BEMOL[classe];
  return bemol ? `${NOMS[classe]} ou ${bemol} ${octave}` : `${NOMS[classe]} ${octave}`;
}

/**
 * Petit clavier de piano : flèches pour passer d'une touche à l'autre, Entrée pour la jouer.
 * Seul le do porte son nom, comme repère.
 */
@Component({
  selector: 'app-clavier-piano',
  templateUrl: './clavier-piano.html',
  styleUrl: './clavier-piano.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ClavierPiano {
  readonly premier = input.required<number>();
  readonly dernier = input.required<number>();
  /** Touche montrée (« quelle est cette note ? »). */
  readonly marquee = input<number | null>(null);
  /** Après la réponse : la bonne touche, et celle choisie. */
  readonly correcte = input<number | null>(null);
  readonly choisie = input<number | null>(null);
  readonly actif = input(true);
  readonly touche = output<number>();

  private readonly hote = inject<ElementRef<HTMLElement>>(ElementRef);
  /** Blanches puis noires ; une noire se place à cheval sur la limite entre deux blanches. */
  protected readonly touches = computed(() => {
    const toutes = touchesDuClavier(this.premier(), this.dernier()).map((t) => ({
      ...t,
      libelle: libelleTouche(t.midi),
      repere: t.midi % 12 === 0 ? `do${Math.floor(t.midi / 12) - 2}` : null,
    }));
    const blanches = toutes.filter((t) => !t.noire);
    const noires = toutes
      .filter((t) => t.noire)
      .map((t) => ({ ...t, apres: blanches.filter((b) => b.midi < t.midi).length }));
    return [...blanches.map((t) => ({ ...t, apres: null })), ...noires];
  });
  protected readonly nombreBlanches = computed(() => this.touches().filter((t) => !t.noire).length);
  protected readonly focus = signal<number | null>(null);
  protected readonly cible = computed(() => this.focus() ?? this.premier());

  protected jouer(midi: number): void {
    this.focus.set(midi);
    if (this.actif()) this.touche.emit(midi);
  }

  protected deplacer(evenement: KeyboardEvent, midi: number): void {
    const pas = evenement.key === 'ArrowRight' ? 1 : evenement.key === 'ArrowLeft' ? -1 : 0;
    if (pas === 0) return;
    evenement.preventDefault();
    const suivant = Math.min(this.dernier(), Math.max(this.premier(), midi + pas));
    this.focus.set(suivant);
    this.hote.nativeElement.querySelector<HTMLElement>(`[data-midi="${suivant}"]`)?.focus();
  }
}
