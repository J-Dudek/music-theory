import { computed, Injectable, signal } from '@angular/core';
import type { SeanceEnregistree } from '../../domaine/seance/journal';
import { BaseSolfa, Profil, SeanceStockee } from './base';
import { FORMAT_SAUVEGARDE, lireSauvegarde, Sauvegarde, VERSION_SAUVEGARDE } from './sauvegarde';

/** Profil du titulaire de l'appareil : le seul que la synchro envoie. */
export const PROFIL_LOCAL = 'local';
const CLE_PROFIL_ACTIF = 'solfa.profilActif';

export const PROFIL_PAR_DEFAUT: Omit<Profil, 'creeLe' | 'modifieLe'> = {
  id: PROFIL_LOCAL,
  pseudo: 'Moi',
  ambiance: 'adulte',
  mode: 'auto',
  grandConfort: false,
  objectif: { minutesParJour: 5, joursParSemaine: 5 },
  but: 'aucun',
  instrument: 'aucun',
  entendre: 'piano',
};

/**
 * Profils et journal des séances, gardés sur l'appareil. Le journal ne fait que grandir :
 * on n'y modifie ni n'y supprime jamais une séance, sauf avec le profil qui l'a faite.
 */
@Injectable({ providedIn: 'root' })
export class Journal {
  private readonly base = new BaseSolfa();
  private readonly tousProfils = signal<readonly Profil[]>([nouveauProfil(PROFIL_PAR_DEFAUT)]);
  private readonly actif = signal(PROFIL_LOCAL);
  private readonly toutes = signal<readonly SeanceStockee[]>([]);
  private persistanceDemandee = false;

  readonly profils = this.tousProfils.asReadonly();
  readonly profil = computed(
    () =>
      this.tousProfils().find((p) => p.id === this.actif()) ??
      this.tousProfils().find((p) => p.id === PROFIL_LOCAL) ??
      nouveauProfil(PROFIL_PAR_DEFAUT),
  );
  /** Séances du profil actif. */
  readonly seances = computed(() => this.toutes().filter((s) => s.profilId === this.profil().id));
  /** Séances du titulaire, les seules synchronisées. */
  readonly seancesTitulaire = computed(() =>
    this.toutes().filter((s) => s.profilId === PROFIL_LOCAL),
  );
  readonly vide = computed(() => this.seances().length === 0);

  nombreSeances(profilId: string): number {
    return this.toutes().filter((s) => s.profilId === profilId).length;
  }

  async charger(): Promise<void> {
    const profils = (await this.base.profils.toArray()).map((p) => ({
      ...PROFIL_PAR_DEFAUT,
      ...p,
    }));
    if (!profils.some((p) => p.id === PROFIL_LOCAL)) {
      profils.unshift(nouveauProfil(PROFIL_PAR_DEFAUT));
    }
    this.tousProfils.set(profils.sort((a, b) => a.creeLe - b.creeLe));
    const choisi = lireProfilActif();
    this.actif.set(profils.some((p) => p.id === choisi) ? (choisi ?? PROFIL_LOCAL) : PROFIL_LOCAL);
    this.toutes.set(await this.base.seances.orderBy('debutMs').toArray());
  }

  async ajouter(seance: SeanceEnregistree): Promise<void> {
    const ligne: SeanceStockee = { ...seance, profilId: this.profil().id };
    await this.base.seances.add(ligne);
    this.toutes.update((l) => [...l, ligne]);
    await this.demanderPersistance();
  }

  async modifierProfil(modification: Partial<Omit<Profil, 'id' | 'creeLe'>>): Promise<void> {
    const actuel = this.profil();
    await this.enregistrer({
      ...actuel,
      ...modification,
      creeLe: actuel.creeLe || Date.now(),
      modifieLe: Date.now(),
    });
  }

  /** Nouveau profil sur l'appareil, sans compte ni donnée personnelle ; il devient actif. */
  async creerProfil(pseudo: string, ambiance: Profil['ambiance']): Promise<void> {
    const maintenant = Date.now();
    const profil: Profil = {
      ...PROFIL_PAR_DEFAUT,
      id: crypto.randomUUID(),
      pseudo,
      ambiance,
      creeLe: maintenant,
      modifieLe: maintenant,
    };
    await this.enregistrer(profil);
    this.choisirProfil(profil.id);
  }

  choisirProfil(id: string): void {
    if (!this.tousProfils().some((p) => p.id === id)) return;
    this.actif.set(id);
    ecrireProfilActif(id);
  }

  /** Efface le profil et toutes ses séances. Le titulaire ne peut pas être supprimé. */
  async supprimerProfil(id: string): Promise<void> {
    if (id === PROFIL_LOCAL) return;
    await this.base.transaction('rw', this.base.profils, this.base.seances, async () => {
      await this.base.seances.where('profilId').equals(id).delete();
      await this.base.profils.delete(id);
    });
    this.toutes.update((l) => l.filter((s) => s.profilId !== id));
    this.tousProfils.update((l) => l.filter((p) => p.id !== id));
    if (this.actif() === id) this.choisirProfil(PROFIL_LOCAL);
  }

  /** Réglages partagés entre appareils : ni l'identifiant local ni les dates. */
  reglagesPartages(): string {
    const reglages: Partial<Profil> = { ...this.titulaire() };
    delete reglages.id;
    delete reglages.creeLe;
    delete reglages.modifieLe;
    return JSON.stringify(reglages);
  }

  /** Reprend les réglages du titulaire venus d'un autre appareil, avec leur date. */
  async appliquerReglages(json: string, modifieLe: number): Promise<void> {
    const recus: unknown = JSON.parse(json);
    if (typeof recus !== 'object' || recus === null || Array.isArray(recus)) return;
    await this.enregistrer({
      ...PROFIL_PAR_DEFAUT,
      ...(recus as Partial<Profil>),
      id: PROFIL_LOCAL,
      creeLe: this.titulaire().creeLe || Date.now(),
      modifieLe,
    });
  }

  /** Date de modification des réglages du titulaire. */
  modifieLeTitulaire(): number {
    return this.titulaire().modifieLe;
  }

  /** Séances du titulaire venues d'un autre appareil ; celles déjà connues sont ignorées. */
  async ajouterSeances(seances: readonly SeanceEnregistree[]): Promise<void> {
    const connues = new Set(this.toutes().map((s) => s.id));
    const nouvelles = seances
      .filter((s) => !connues.has(s.id))
      .map((s) => ({ ...s, profilId: PROFIL_LOCAL }));
    if (nouvelles.length === 0) return;
    await this.base.seances.bulkAdd(nouvelles);
    this.toutes.update((l) => [...l, ...nouvelles].sort((a, b) => a.debutMs - b.debutMs));
  }

  async seancesEnvoyees(): Promise<Set<string>> {
    return new Set(await this.base.envoyees.toCollection().primaryKeys());
  }

  async marquerEnvoyees(ids: readonly string[]): Promise<void> {
    await this.base.envoyees.bulkPut(ids.map((id) => ({ id })));
  }

  async lireEtatSynchro(cle: string): Promise<string | null> {
    return (await this.base.etatSynchro.get(cle))?.valeur ?? null;
  }

  async ecrireEtatSynchro(cle: string, valeur: string | null): Promise<void> {
    await this.base.etatSynchro.put({ cle, valeur });
  }

  /** À la déconnexion : un autre compte repartirait de zéro. */
  async oublierSynchro(): Promise<void> {
    await this.base.envoyees.clear();
    await this.base.etatSynchro.clear();
  }

  exporter(): Sauvegarde {
    return {
      format: FORMAT_SAUVEGARDE,
      version: VERSION_SAUVEGARDE,
      exporteeLe: Date.now(),
      profil: this.profil(),
      seances: [...this.seances()],
    };
  }

  /** Ajoute au profil actif les séances inconnues (par UUID) ; les autres ne bougent pas. */
  async importer(texte: string): Promise<number> {
    const sauvegarde = lireSauvegarde(texte);
    const connues = new Set(this.toutes().map((s) => s.id));
    const nouvelles = sauvegarde.seances
      .filter((s) => !connues.has(s.id))
      .map((s) => ({ ...s, profilId: this.profil().id }));
    await this.base.seances.bulkAdd(nouvelles);
    this.toutes.update((l) => [...l, ...nouvelles].sort((a, b) => a.debutMs - b.debutMs));
    return nouvelles.length;
  }

  private titulaire(): Profil {
    return (
      this.tousProfils().find((p) => p.id === PROFIL_LOCAL) ?? nouveauProfil(PROFIL_PAR_DEFAUT)
    );
  }

  private async enregistrer(profil: Profil): Promise<void> {
    await this.base.profils.put(profil);
    this.tousProfils.update((l) =>
      l.some((p) => p.id === profil.id)
        ? l.map((p) => (p.id === profil.id ? profil : p))
        : [...l, profil],
    );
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

function nouveauProfil(base: Omit<Profil, 'creeLe' | 'modifieLe'>): Profil {
  return { ...base, creeLe: 0, modifieLe: 0 };
}

/** Le profil choisi est propre à l'appareil : il ne part jamais avec la synchro. */
function lireProfilActif(): string | null {
  try {
    return localStorage.getItem(CLE_PROFIL_ACTIF);
  } catch {
    return null;
  }
}

function ecrireProfilActif(id: string): void {
  try {
    localStorage.setItem(CLE_PROFIL_ACTIF, id);
  } catch {
    // Stockage refusé : le choix vaudra jusqu'à la fermeture.
  }
}
