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
import { Annotation } from '../../../domaine/rythme/annotations';
import { Duree } from '../../../domaine/rythme/duree';
import { Changement, Chiffrage, Evenement } from '../../../domaine/rythme/mesure';
import { dessinerRythme } from '../../../infra/partition/dessins-rythme';
import { AmbianceService } from '../../ambiances/ambiance';
import { Armure } from '../../../domaine/notes/armure';
import { Cle } from '../../../domaine/notes/cle';
import { garderVisible, Marque, marquerCourant, marquerJouees } from './courante';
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
  /** Avec une clé, les notes sont à leur hauteur (mélodie). */
  readonly cle = input<Cle | null>(null);
  readonly armure = input<Armure>(0);
  /** Événement caché derrière une case vide (E6). */
  readonly trou = input<{ debut: number; taille: number } | null>(null);
  readonly anacrouse = input<Duree>();
  readonly changements = input<readonly Changement[]>();
  /** Nuances et articulations. */
  readonly annotations = input<readonly Annotation[]>();
  /** Numéro de la première mesure, pour numéroter les lignes. */
  readonly numero = input<number>();
  /** Figure seule, sans chiffrage (E13). */
  readonly sansChiffrage = input(false);
  /** Événement mis en valeur (E9). */
  readonly courant = input<number | null>(null);

  /** Notes déjà jouées au micro, par rang d'événement. */
  readonly marques = input<ReadonlyMap<number, Marque>>(new Map());

  protected readonly erreur = signal(false);
  private readonly zone = viewChild.required<ElementRef<HTMLDivElement>>('zone');
  private readonly largeur = suivreLargeur();
  private readonly ambiance = inject(AmbianceService);
  private readonly elements = signal<(SVGElement | null)[]>([]);

  constructor() {
    effect(() => {
      const largeur = Math.min(this.largeur(), LARGEUR_PAR_MESURE_MAX_PX * this.mesures());
      const chiffrage = this.chiffrage();
      const evenements = this.evenements();
      const cle = this.cle() ?? undefined;
      const armure = this.armure();
      const trou = this.trou() ?? undefined;
      const sansChiffrage = this.sansChiffrage();
      const anacrouse = this.anacrouse();
      const changements = this.changements();
      const annotations = this.annotations();
      const numero = this.numero();
      this.ambiance.ambiance();
      this.ambiance.grandConfort();
      if (largeur === 0) return;
      const zone = this.zone().nativeElement;
      const echelle = (cle ? 1.1 : 1.3) * variableCss(zone, '--solfa-portee-echelle', 1);
      const options = {
        largeurPx: largeur,
        echelle,
        cle,
        armure,
        trou,
        sansChiffrage,
        anacrouse,
        changements,
        annotations,
        numero,
      };
      dessinerRythme(zone, chiffrage, evenements, options).then(
        (elements) => {
          this.erreur.set(false);
          this.elements.set(elements);
        },
        () => this.erreur.set(true),
      );
    });
    effect(() => marquerJouees(this.elements(), this.marques()));
    effect(() => {
      const courant = this.courant();
      marquerCourant(this.elements(), courant);
      const element = courant === null ? null : this.elements()[courant];
      if (element) garderVisible(element);
    });
  }
}
