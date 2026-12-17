import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { Ambiance, AMBIANCES, AmbianceService, ModeCouleur } from './ui/ambiances/ambiance';

@Component({
  selector: 'app-root',
  imports: [FormsModule, RouterOutlet, RouterLink, RouterLinkActive],
  templateUrl: './app.html',
  styleUrl: './app.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class App {
  protected readonly ambiance = inject(AmbianceService);
  protected readonly ambiances = Object.values(AMBIANCES);
  protected readonly modes: { valeur: ModeCouleur; libelle: string }[] = [
    { valeur: 'auto', libelle: 'Automatique' },
    { valeur: 'clair', libelle: 'Clair' },
    { valeur: 'sombre', libelle: 'Sombre' },
  ];

  protected choisirAmbiance(valeur: Ambiance): void {
    this.ambiance.choisirAmbiance(valeur);
  }

  protected choisirMode(valeur: ModeCouleur): void {
    this.ambiance.choisirMode(valeur);
  }
}
