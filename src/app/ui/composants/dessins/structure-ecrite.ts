import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  ElementRef,
  inject,
  input,
  signal,
  viewChild,
  ViewEncapsulation,
} from '@angular/core';
import { Structure } from '../../../domaine/exercices/ordre/ordre';
import { dessinerStructure, LETTRES_MESURES } from '../../../infra/partition/dessins-structure';
import { AmbianceService } from '../../ambiances/ambiance';
import { suivreLargeur, variableCss } from './largeur';

const LARGEUR_PAR_MESURE_MAX_PX = 170;

/** Mesures A, B, C… et leurs signes de reprise (E20). */
@Component({
  selector: 'app-structure-ecrite',
  template: `<div #zone class="dessin" role="img" [attr.aria-label]="libelle()"></div>
    @if (erreur()) {
      <p role="alert">La partition n’a pas pu s’afficher. Recharge la page pour réessayer.</p>
    }`,
  styleUrl: './dessins.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
  // Le SVG est créé par VexFlow, hors du gabarit : styles non encapsulés, préfixés par l'hôte.
  encapsulation: ViewEncapsulation.None,
})
export class StructureEcrite {
  readonly structure = input.required<Structure>();

  protected readonly erreur = signal(false);
  /** Les signes écrits, sans dire dans quel ordre jouer. */
  protected readonly libelle = computed(() => {
    const { mesures, reprise, volta, fin } = this.structure();
    const l = (i: number) => LETTRES_MESURES[i] ?? '';
    const signes = [`Mesures ${LETTRES_MESURES.slice(0, mesures).join(', ')}.`];
    if (reprise && reprise.de > 0) signes.push(`Barre de reprise ouvrante avant ${l(reprise.de)}.`);
    if (reprise) signes.push(`Barre de reprise fermante après ${l(reprise.a)}.`);
    if (reprise && volta) {
      signes.push(`${l(reprise.a)} : 1re fois. ${l(reprise.a + 1)} : 2e fois.`);
    }
    if (fin !== undefined) {
      signes.push(`Fine après ${l(fin)}. D.C. al Fine après ${l(mesures - 1)}.`);
    }
    return signes.join(' ');
  });
  private readonly zone = viewChild.required<ElementRef<HTMLDivElement>>('zone');
  private readonly largeur = suivreLargeur();
  private readonly ambiance = inject(AmbianceService);

  constructor() {
    effect(() => {
      const structure = this.structure();
      const largeurPx = Math.min(this.largeur(), LARGEUR_PAR_MESURE_MAX_PX * structure.mesures);
      this.ambiance.ambiance();
      this.ambiance.grandConfort();
      if (largeurPx === 0) return;
      const zone = this.zone().nativeElement;
      const echelle = 1.1 * variableCss(zone, '--solfa-portee-echelle', 1);
      dessinerStructure(zone, structure, { largeurPx, echelle }).then(
        () => this.erreur.set(false),
        () => this.erreur.set(true),
      );
    });
  }
}
