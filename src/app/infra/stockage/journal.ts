import { computed, Injectable, signal } from '@angular/core';
import type { SeanceEnregistree } from '../../domaine/seance/journal';
import { BaseSolfa, Profil, SeanceStockee } from './base';
import { FORMAT_SAUVEGARDE, lireSauvegarde, Sauvegarde, VERSION_SAUVEGARDE } from './sauvegarde';

const PROFIL_LOCAL = 'local';

export const PROFIL_PAR_DEFAUT: Omit<Profil, 'creeLe'> = {
  id: PROFIL_LOCAL,
  ambiance: 'adulte',
  mode: 'auto',
  grandConfort: false,
  objectif: { minutesParJour: 5, joursParSemaine: 5 },
  but: 'aucun',
  instrument: 'aucun',
  entendre: 'piano',
};

/**
 * Profil et journal des séances, gardés sur l'appareil. Le journal ne fait que grandir :
 * on n'y modifie ni n'y supprime jamais une séance.
 */
@Injectable({ providedIn: 'root' })
export class Journal {
  private readonly base = new BaseSolfa();
  private readonly profilCourant = signal<Profil>({ ...PROFIL_PAR_DEFAUT, creeLe: 0 });
  private readonly liste = signal<readonly SeanceStockee[]>([]);
  private persistanceDemandee = false;

  readonly profil = this.profilCourant.asReadonly();
  readonly seances = this.liste.asReadonly();
  readonly vide = computed(() => this.liste().length === 0);

  async charger(): Promise<void> {
    const profil = await this.base.profils.get(PROFIL_LOCAL);
    if (profil) this.profilCourant.set({ ...PROFIL_PAR_DEFAUT, ...profil });
    this.liste.set(
      await this.base.seances.where('profilId').equals(PROFIL_LOCAL).sortBy('debutMs'),
    );
  }

  async ajouter(seance: SeanceEnregistree): Promise<void> {
    const ligne: SeanceStockee = { ...seance, profilId: PROFIL_LOCAL };
    await this.base.seances.add(ligne);
    this.liste.update((l) => [...l, ligne]);
    await this.demanderPersistance();
  }

  async modifierProfil(modification: Partial<Omit<Profil, 'id' | 'creeLe'>>): Promise<void> {
    const profil = {
      ...this.profilCourant(),
      ...modification,
      creeLe: this.profilCourant().creeLe || Date.now(),
    };
    await this.base.profils.put(profil);
    this.profilCourant.set(profil);
  }

  exporter(): Sauvegarde {
    return {
      format: FORMAT_SAUVEGARDE,
      version: VERSION_SAUVEGARDE,
      exporteeLe: Date.now(),
      profil: this.profilCourant(),
      seances: [...this.liste()],
    };
  }

  /** Ajoute les séances inconnues (par UUID) ; celles déjà présentes ne sont pas touchées. */
  async importer(texte: string): Promise<number> {
    const sauvegarde = lireSauvegarde(texte);
    const connues = new Set(this.liste().map((s) => s.id));
    const nouvelles = sauvegarde.seances
      .filter((s) => !connues.has(s.id))
      .map((s) => ({ ...s, profilId: PROFIL_LOCAL }));
    await this.base.seances.bulkAdd(nouvelles);
    await this.charger();
    return nouvelles.length;
  }

  /** Limite le risque que le navigateur efface les données pour faire de la place. */
  private async demanderPersistance(): Promise<void> {
    if (this.persistanceDemandee) return;
    this.persistanceDemandee = true;
    try {
      await navigator.storage?.persist?.();
    } catch {
      // Refus ou API absente : les données restent, sans garantie supplémentaire.
    }
  }
}
