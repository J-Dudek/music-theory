import { ChangeDetectionStrategy, Component, computed, effect, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import {
  ActivationEnd,
  Data,
  Router,
  RouterLink,
  RouterLinkActive,
  RouterOutlet,
} from '@angular/router';
import { filter, map } from 'rxjs';
import { Journal } from './infra/stockage/journal';
import { AmbianceService } from './ui/ambiances/ambiance';
import { Icone } from './ui/composants/icone/icone';
import { MiseAJour } from './ui/composants/mise-a-jour/mise-a-jour';

@Component({
  selector: 'app-root',
  imports: [Icone, RouterOutlet, RouterLink, RouterLinkActive, MiseAJour],
  templateUrl: './app.html',
  styleUrl: './app.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '[class.avec-barre]': '!pleinEcran() && !concentration()' },
})
export class App {
  private readonly donnees = toSignal(
    inject(Router).events.pipe(
      filter((e): e is ActivationEnd => e instanceof ActivationEnd && !e.snapshot.firstChild),
      map((e) => e.snapshot.data),
    ),
    { initialValue: {} as Data },
  );
  /** L'écran d'accueil occupe tout : ni barre de navigation ni pied de page. */
  protected readonly pleinEcran = computed(() => this.donnees()['pleinEcran'] === true);
  /** Pendant une séance, pas de barre sous le pouce : un appui à côté ferait perdre la séance. */
  protected readonly concentration = computed(() => this.donnees()['concentration'] === true);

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
