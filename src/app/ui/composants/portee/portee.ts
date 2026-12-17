import {
  afterNextRender,
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  effect,
  ElementRef,
  inject,
  input,
  model,
  signal,
  viewChild,
  ViewEncapsulation,
} from '@angular/core';
import { Hauteur, libelleNote } from '../../../domaine/notes/hauteur';
import { dessinerPortee, NoteDessinee } from '../../../infra/partition/portee-vexflow';
import { AmbianceService } from '../../ambiances/ambiance';

/** Portée interactive : toucher, clic ou clavier (flèches puis Entrée) choisissent une note. */
@Component({
  selector: 'app-portee',
  templateUrl: './portee.html',
  styleUrl: './portee.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  // Délégation : les notes, focalisables, sont créées par VexFlow.
  host: { '(pointerdown)': 'toucher($event)', '(keydown)': 'clavier($event)' },
})
export class Portee {
  readonly hauteurs = input.required<readonly Hauteur[]>();
  readonly tempsParMesure = input(4);
  readonly libelle = input('Portée');
  readonly choisie = model<number | null>(null);

  protected readonly etat = signal<'chargement' | 'prete' | 'erreur'>('chargement');
  private readonly zone = viewChild.required<ElementRef<HTMLDivElement>>('zone');
  private readonly largeur = signal(0);
  private readonly ambiance = inject(AmbianceService);
  private notes: NoteDessinee[] = [];
  private active = 0;
  private generation = 0;

  constructor() {
    const destroyRef = inject(DestroyRef);
    afterNextRender(() => {
      const observateur = new ResizeObserver(([entree]) => {
        if (entree) this.largeur.set(Math.floor(entree.contentRect.width));
      });
      observateur.observe(this.zone().nativeElement);
      destroyRef.onDestroy(() => observateur.disconnect());
    });

    effect(() => {
      const largeur = this.largeur();
      const hauteurs = this.hauteurs();
      const temps = this.tempsParMesure();
      this.ambiance.ambiance();
      if (largeur > 0) void this.dessiner(largeur, hauteurs, temps);
    });

    effect(() => this.marquerChoix(this.choisie()));
  }

  protected toucher(evenement: PointerEvent): void {
    const index = this.indexDe(evenement.target);
    if (index === null) return;
    this.activer(index, false);
    this.choisie.set(index);
  }

  protected clavier(evenement: KeyboardEvent): void {
    const dernier = this.notes.length - 1;
    const deplacements: Record<string, number> = {
      ArrowRight: this.active + 1,
      ArrowDown: this.active + 1,
      ArrowLeft: this.active - 1,
      ArrowUp: this.active - 1,
      Home: 0,
      End: dernier,
    };
    const cible = deplacements[evenement.key];
    if (cible !== undefined) {
      evenement.preventDefault();
      this.activer(Math.max(0, Math.min(dernier, cible)), true);
    } else if ((evenement.key === 'Enter' || evenement.key === ' ') && !evenement.repeat) {
      evenement.preventDefault();
      this.choisie.set(this.active);
    }
  }

  private async dessiner(largeur: number, hauteurs: readonly Hauteur[], temps: number) {
    const generation = ++this.generation;
    const zone = this.zone().nativeElement;
    const style = getComputedStyle(zone);
    try {
      const notes = await dessinerPortee(zone, hauteurs, {
        largeurPx: largeur,
        echelle: Number(style.getPropertyValue('--solfa-portee-echelle')) || 1,
        cibleTactilePx: parseFloat(style.getPropertyValue('--solfa-cible-tactile')) || 48,
        tempsParMesure: temps,
      });
      if (generation !== this.generation) return;
      this.notes = notes;
      this.decrire(hauteurs);
      this.marquerChoix(this.choisie());
      this.etat.set('prete');
    } catch (erreur) {
      if (generation !== this.generation) return;
      console.error(erreur);
      this.etat.set('erreur');
    }
  }

  private decrire(hauteurs: readonly Hauteur[]): void {
    const svg = this.zone().nativeElement.querySelector('svg');
    svg?.setAttribute('role', 'group');
    svg?.setAttribute('aria-label', this.libelle());
    this.active = Math.min(this.active, this.notes.length - 1);
    this.notes.forEach(({ element }, i) => {
      element.dataset['index'] = String(i);
      element.setAttribute('role', 'button');
      element.setAttribute('tabindex', i === this.active ? '0' : '-1');
      const hauteur = hauteurs[i];
      element.setAttribute('aria-label', `Note ${i + 1} : ${hauteur ? libelleNote(hauteur) : ''}`);
    });
  }

  private marquerChoix(choisie: number | null): void {
    this.notes.forEach(({ element, fond }, i) => {
      element.classList.toggle('est-choisie', i === choisie);
      fond.classList.toggle('est-choisie', i === choisie);
      element.setAttribute('aria-pressed', String(i === choisie));
    });
  }

  private activer(index: number, focaliser: boolean): void {
    this.notes[this.active]?.element.setAttribute('tabindex', '-1');
    this.active = index;
    const note = this.notes[index]?.element;
    note?.setAttribute('tabindex', '0');
    if (focaliser) note?.focus();
  }

  private indexDe(cible: EventTarget | null): number | null {
    if (!(cible instanceof Element)) return null;
    const note = cible.closest<SVGGElement>('[data-index]');
    return note ? Number(note.dataset['index']) : null;
  }
}
