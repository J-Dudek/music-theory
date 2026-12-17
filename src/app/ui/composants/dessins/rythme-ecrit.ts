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
import { Chiffrage, Evenement } from '../../../domaine/rythme/mesure';
import { dessinerRythme } from '../../../infra/partition/dessins';
import { AmbianceService } from '../../ambiances/ambiance';
import { suivreLargeur, variableCss } from './largeur';

const LARGEUR_PAR_MESURE_MAX_PX = 300;

@Component({
  selector: 'app-rythme-ecrit',
  template: `<div #zone class="dessin" role="img" [attr.aria-label]="libelle()"></div>
    @if (erreur()) {
      <p role="alert">Le rythme n’a pas pu s’afficher. Recharge la page pour réessayer.</p>
    }`,
  styleUrl: './dessins.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
  // Le SVG est créé par VexFlow, hors du gabarit : styles non encapsulés, préfixés par l'hôte.
  encapsulation: ViewEncapsulation.None,
})
export class RythmeEcrit {
  readonly chiffrage = input.required<Chiffrage>();
  readonly evenements = input.required<readonly Evenement[]>();
  readonly mesures = input(1);
  readonly libelle = input('Rythme écrit');

  protected readonly erreur = signal(false);
  private readonly zone = viewChild.required<ElementRef<HTMLDivElement>>('zone');
  private readonly largeur = suivreLargeur();
  private readonly ambiance = inject(AmbianceService);

  constructor() {
    effect(() => {
      const largeur = Math.min(this.largeur(), LARGEUR_PAR_MESURE_MAX_PX * this.mesures());
      const chiffrage = this.chiffrage();
      const evenements = this.evenements();
      this.ambiance.ambiance();
      this.ambiance.grandConfort();
      if (largeur === 0) return;
      const zone = this.zone().nativeElement;
      const echelle = 1.3 * variableCss(zone, '--solfa-portee-echelle', 1);
      dessinerRythme(zone, chiffrage, evenements, { largeurPx: largeur, echelle }).then(
        () => this.erreur.set(false),
        () => this.erreur.set(true),
      );
    });
  }
}
