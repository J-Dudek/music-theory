import {
  ChangeDetectionStrategy,
  Component,
  effect,
  ElementRef,
  inject,
  input,
  signal,
  viewChild,
  ViewEncapsulation,
} from '@angular/core';
import { Armure } from '../../../domaine/notes/armure';
import { Cle } from '../../../domaine/notes/cle';
import { Hauteur } from '../../../domaine/notes/hauteur';
import { dessinerNotes } from '../../../infra/partition/dessins-notes';
import { AmbianceService } from '../../ambiances/ambiance';
import { marquerCourant } from './courante';
import { suivreLargeur, variableCss } from './largeur';

const LARGEUR_MAX_PX = 420;
const LARGEUR_SUITE_MAX_PX = 720;

/** Quelques notes à lire, sans interaction. */
@Component({
  selector: 'app-portee-notes',
  template: `<div #zone class="dessin" role="img" [attr.aria-label]="libelle()"></div>
    @if (erreur()) {
      <p role="alert">La portée n’a pas pu s’afficher. Recharge la page pour réessayer.</p>
    }`,
  styleUrl: './dessins.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
  // Le SVG est créé par VexFlow, hors du gabarit : styles non encapsulés, préfixés par l'hôte.
  encapsulation: ViewEncapsulation.None,
})
export class PorteeNotes {
  readonly hauteurs = input.required<readonly Hauteur[]>();
  readonly cle = input<Cle>('sol');
  readonly armure = input<Armure>(0);
  readonly libelle = input('Notes sur une portée');
  /** Note mise en valeur (E7), ou aucune. */
  readonly courante = input<number | null>(null);

  protected readonly erreur = signal(false);
  private readonly zone = viewChild.required<ElementRef<HTMLDivElement>>('zone');
  private readonly largeur = suivreLargeur();
  private readonly ambiance = inject(AmbianceService);
  private readonly elements = signal<(SVGElement | null)[]>([]);

  constructor() {
    effect(() => {
      const hauteurs = this.hauteurs();
      const largeur = Math.min(
        this.largeur(),
        hauteurs.length > 4 ? LARGEUR_SUITE_MAX_PX : LARGEUR_MAX_PX,
      );
      const cle = this.cle();
      const armure = this.armure();
      this.ambiance.ambiance();
      this.ambiance.grandConfort();
      if (largeur === 0) return;
      const zone = this.zone().nativeElement;
      // Une longue suite se lit plus petit, sur une ou deux lignes.
      const echelle =
        (hauteurs.length > 4 ? 1.2 : 1.6) * variableCss(zone, '--solfa-portee-echelle', 1);
      dessinerNotes(zone, hauteurs, { cle, largeurPx: largeur, echelle, armure }).then(
        (elements) => {
          this.erreur.set(false);
          this.elements.set(elements);
        },
        () => this.erreur.set(true),
      );
    });
    effect(() => marquerCourant(this.elements(), this.courante()));
  }
}
