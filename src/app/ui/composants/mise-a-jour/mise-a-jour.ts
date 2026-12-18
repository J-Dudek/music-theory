import { ChangeDetectionStrategy, Component, DestroyRef, inject, signal } from '@angular/core';
import { SwUpdate } from '@angular/service-worker';

/** Toutes les 6 heures : une application laissée ouverte finit par voir la nouvelle version. */
const INTERVALLE_VERIFICATION_MS = 6 * 60 * 60 * 1000;

/**
 * Annonce qu'une nouvelle version est prête. On ne recharge jamais d'office :
 * une séance en cours serait perdue.
 */
@Component({
  selector: 'app-mise-a-jour',
  template: `
    @if (prete()) {
      <div class="j6n-notice bandeau" role="status">
        <span>Une nouvelle version de solfa est prête.</span>
        <button type="button" class="j6n-btn j6n-btn--sm" (click)="recharger()">
          Mettre à jour
        </button>
      </div>
    }
  `,
  styles: `
    .bandeau {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: var(--j6n-space-3);
      margin: 0;
      border-radius: 0;
    }

    .bandeau .j6n-btn {
      min-height: var(--solfa-cible-tactile);
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '(document:visibilitychange)': 'auPremierPlan()' },
})
export class MiseAJour {
  protected readonly prete = signal(false);
  private readonly sw = inject(SwUpdate);

  constructor() {
    const sw = this.sw;
    if (!sw.isEnabled) return;
    const abonnement = sw.versionUpdates.subscribe((evenement) => {
      if (evenement.type === 'VERSION_READY') this.prete.set(true);
    });
    void this.verifier();
    const minuteur = setInterval(() => void this.verifier(), INTERVALLE_VERIFICATION_MS);
    inject(DestroyRef).onDestroy(() => {
      abonnement.unsubscribe();
      clearInterval(minuteur);
    });
  }

  /** Une PWA rouverte depuis l'arrière-plan vérifie tout de suite s'il y a du nouveau. */
  protected auPremierPlan(): void {
    if (this.sw.isEnabled && document.visibilityState === 'visible') void this.verifier();
  }

  private async verifier(): Promise<void> {
    try {
      await this.sw.checkForUpdate();
    } catch {
      // Hors ligne : on réessaiera plus tard.
    }
  }

  protected recharger(): void {
    document.location.reload();
  }
}
