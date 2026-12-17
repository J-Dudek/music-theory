import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { hauteur, libelleNote } from '../../domaine/notes/hauteur';
import { AmbianceService } from '../../ui/ambiances/ambiance';
import { Portee } from '../../ui/composants/portee/portee';

@Component({
  selector: 'app-essai-portee',
  imports: [Portee],
  templateUrl: './essai-portee.html',
  styleUrl: './essai-portee.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class EssaiPortee {
  protected readonly ambiance = inject(AmbianceService);
  protected readonly gamme = (['do', 're', 'mi', 'fa', 'sol', 'la', 'si'] as const)
    .map((nom) => hauteur(nom, 3))
    .concat(hauteur('do', 4));
  protected readonly choisie = signal<number | null>(null);
  protected readonly libelleChoix = computed(() => {
    const index = this.choisie();
    const note = index === null ? undefined : this.gamme[index];
    return note ? `Note ${(index ?? 0) + 1} : ${libelleNote(note)}` : 'Aucune note choisie';
  });
}
