import { ChangeDetectionStrategy, Component, effect, inject } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { Journal } from './infra/stockage/journal';
import { AmbianceService } from './ui/ambiances/ambiance';
import { MiseAJour } from './ui/composants/mise-a-jour/mise-a-jour';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, RouterLink, RouterLinkActive, MiseAJour],
  templateUrl: './app.html',
  styleUrl: './app.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class App {
  constructor() {
    const journal = inject(Journal);
    const ambiance = inject(AmbianceService);
    // Un profil reçu d'un autre appareil change aussi l'habillage.
    effect(() => {
      const { ambiance: a, mode, grandConfort } = journal.profil();
      ambiance.choisirAmbiance(a);
      ambiance.choisirMode(mode);
      ambiance.choisirGrandConfort(grandConfort);
    });
  }
}
