import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { instrumentDe } from '../../../domaine/instruments/instruments';
import { Ecoute } from '../../../infra/audio/ecoute';
import { Timbre } from '../../../infra/audio/echantillons';
import { ecouteDe, Entendre } from '../../../infra/audio/timbres';
import { Journal } from '../../../infra/stockage/journal';
import { TIMBRE_AFFICHE } from '../../contenu/libelles';

/** Réglage « Je veux entendre » : le même partout, gardé dans le profil. */
@Component({
  selector: 'app-choix-son',
  imports: [FormsModule],
  template: `
    <div class="j6n-field">
      <label class="j6n-label" for="entendre">Je veux entendre</label>
      <select
        id="entendre"
        class="j6n-select"
        [ngModel]="entendre()"
        (ngModelChange)="choisir($event)"
      >
        @if (instrument()) {
          <option ngValue="instrument">Mon instrument</option>
        }
        @for (t of timbres; track t[0]) {
          <option [ngValue]="t[0]">{{ t[1] }}</option>
        }
      </select>
    </div>
  `,
  styles: `
    .j6n-select {
      min-height: var(--solfa-cible-tactile);
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ChoixSon {
  private readonly journal = inject(Journal);
  private readonly ecoute = inject(Ecoute);
  protected readonly timbres = Object.entries(TIMBRE_AFFICHE) as [Timbre, string][];
  protected readonly instrument = computed(() => instrumentDe(this.journal.profil().instrument));
  /** Ce qu'on entend vraiment : « mon instrument » ne vaut que si l'on en joue un. */
  protected readonly entendre = computed<Entendre>(() => {
    const { entendre, instrument } = this.journal.profil();
    return entendre === 'instrument' && this.instrument()
      ? 'instrument'
      : ecouteDe(entendre, instrument).timbre;
  });

  /** Le son choisi se télécharge aussitôt : il servira même hors ligne. */
  protected async choisir(entendre: Entendre): Promise<void> {
    this.ecoute.arreter();
    await this.journal.modifierProfil({ entendre });
    this.ecoute.precharger();
  }
}
