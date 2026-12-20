import { ChangeDetectionStrategy, Component, computed, effect, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivationEnd, Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { filter, map } from 'rxjs';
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
  /** L'écran d'accueil occupe tout : ni barre de navigation ni pied de page. */
  protected readonly pleinEcran = toSignal(
    inject(Router).events.pipe(
      filter((e): e is ActivationEnd => e instanceof ActivationEnd && !e.snapshot.firstChild),
      map((e) => e.snapshot.data['pleinEcran'] === true),
    ),
    { initialValue: false },
  );

  private readonly ambiance = inject(AmbianceService);
  protected readonly microPermis = computed(() => this.ambiance.config().micro);

  constructor() {
    const journal = inject(Journal);
    const ambiance = this.ambiance;
    // Un profil reçu d'un autre appareil change aussi l'habillage.
    effect(() => {
      const { ambiance: a, mode, grandConfort } = journal.profil();
      ambiance.choisirAmbiance(a);
      ambiance.choisirMode(mode);
      ambiance.choisirGrandConfort(grandConfort);
    });
  }
}
