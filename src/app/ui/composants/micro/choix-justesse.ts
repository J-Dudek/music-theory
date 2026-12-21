import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Exigence } from '../../../domaine/exercices/jouer-note/jouer-note';
import { Journal } from '../../../infra/stockage/journal';

/** Justesse exigée du micro, gardée dans le profil. */
@Component({
  selector: 'app-choix-justesse',
  imports: [FormsModule],
  template: `
    <div class="j6n-field">
      <label class="j6n-label" for="justesse">Justesse demandée</label>
      <select
        id="justesse"
        class="j6n-select"
        [ngModel]="journal.profil().justesse"
        (ngModelChange)="choisir($event)"
      >
        <option ngValue="souple">Souple, la bonne note suffit</option>
        <option ngValue="moyenne">Moyenne, assez juste</option>
        <option ngValue="precise">Précise, très juste</option>
      </select>
    </div>
  `,
  styles: ':host { display: contents; }',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ChoixJustesse {
  protected readonly journal = inject(Journal);

  protected choisir(justesse: Exigence): void {
    void this.journal.modifierProfil({ justesse });
  }
}
