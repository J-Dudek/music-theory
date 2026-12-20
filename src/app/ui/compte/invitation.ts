import { computed, inject, Injectable, signal } from '@angular/core';
import { Synchro } from '../../infra/synchro/synchro';
import { AmbianceService } from '../ambiances/ambiance';

const CLE_CARTE = 'solfa.invitation-compte';

/** Quand proposer un compte : seulement là où il est possible, et tant qu'il n'y en a pas. */
@Injectable({ providedIn: 'root' })
export class InvitationCompte {
  private readonly synchro = inject(Synchro);
  private readonly ambiance = inject(AmbianceService);
  private readonly fermee = signal(lireFermee());

  readonly proposer = computed(
    () => this.ambiance.config().comptePossible && this.synchro.etat().etat === 'deconnecte',
  );
  /** La carte du parcours, une fois fermée, ne revient plus sur cet appareil. */
  readonly carte = computed(() => this.proposer() && !this.fermee());

  fermerCarte(): void {
    this.fermee.set(true);
    try {
      localStorage.setItem(CLE_CARTE, 'fermee');
    } catch {
      // Stockage refusé : la carte reviendra au prochain lancement, sans plus.
    }
  }
}

function lireFermee(): boolean {
  try {
    return localStorage.getItem(CLE_CARTE) !== null;
  } catch {
    return false;
  }
}
