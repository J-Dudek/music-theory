import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { Passage } from '../../../domaine/partition/musicxml';
import { Marque } from './courante';
import { RythmeEcrit } from './rythme-ecrit';

/** Un passage d'un morceau, numéros de mesure compris. */
@Component({
  selector: 'app-partition-passage',
  imports: [RythmeEcrit],
  template: `
    @let p = passage();
    <app-rythme-ecrit
      [cle]="p.cle"
      [armure]="p.armure"
      [chiffrage]="p.chiffrage"
      [evenements]="p.evenements"
      [anacrouse]="p.anacrouse"
      [mesures]="p.a - p.de + 1"
      [numero]="p.de"
      [courant]="courant()"
      [marques]="marques()"
      [libelle]="libelle()"
    />
  `,
  styles: ':host { display: contents; }',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PartitionPassage {
  readonly passage = input.required<Passage>();
  readonly libelle = input.required<string>();
  readonly courant = input<number | null>(null);
  readonly marques = input<ReadonlyMap<number, Marque>>(new Map());
}
