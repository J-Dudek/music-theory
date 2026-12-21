import { computed, inject, Injectable, signal } from '@angular/core';
import { BaseSolfa, MorceauStocke } from './base';
import { Journal } from './journal';

/** Partitions importées, gardées sur l'appareil : elles peuvent être protégées, rien ne part. */
@Injectable({ providedIn: 'root' })
export class BibliothequeMorceaux {
  private readonly base = new BaseSolfa();
  private readonly journal = inject(Journal);
  private readonly tous = signal<readonly MorceauStocke[] | null>(null);

  /** Morceaux du profil actif, du plus récent au plus ancien ; null avant la lecture. */
  readonly morceaux = computed(
    () =>
      this.tous()
        ?.filter((m) => m.profilId === this.journal.profil().id)
        .sort((a, b) => b.ajouteLe - a.ajouteLe) ?? null,
  );

  async charger(): Promise<void> {
    this.tous.set(await this.base.morceaux.toArray());
  }

  async ajouter(morceau: Omit<MorceauStocke, 'profilId'>): Promise<void> {
    const ligne = { ...morceau, profilId: this.journal.profil().id };
    await this.base.morceaux.add(ligne);
    this.tous.update((l) => [...(l ?? []), ligne]);
  }

  async supprimer(id: string): Promise<void> {
    await this.base.morceaux.delete(id);
    this.tous.update((l) => l?.filter((m) => m.id !== id) ?? null);
  }
}
