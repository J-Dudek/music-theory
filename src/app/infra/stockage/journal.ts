import { computed, Injectable, signal } from '@angular/core';
import type { SeanceEnCours } from '../../domaine/seance/deroulement';
import type { SeanceEnregistree } from '../../domaine/seance/journal';
import type { SeanceSynchro } from '../synchro/synchroniser';
import { BaseSolfa, Profil, SeanceEnCoursStockee, SeanceStockee } from './base';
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
  justesse: 'souple',
  enchainer: true,
  vibrations: true,
  synchronise: false,
};

/** Ce qui voyage d'un appareil à l'autre : ni l'identifiant local ni les dates. */
function reglagesDe(profil: Profil): string {
  const reglages: Partial<Profil> = { ...profil };
  delete reglages.id;
  delete reglages.creeLe;
  delete reglages.modifieLe;
  delete reglages.synchronise;
  return JSON.stringify(reglages);
}

function lireReglages(json: string): Partial<Profil> | null {
  const recus: unknown = JSON.parse(json);
  return typeof recus === 'object' && recus !== null && !Array.isArray(recus)
    ? (recus as Partial<Profil>)
    : null;
}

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
  private readonly commencees = signal<readonly SeanceEnCoursStockee[]>([]);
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
  /** Séances qui partent avec la synchro : celles du titulaire et des enfants choisis. */
  readonly seancesSynchronisees = computed<SeanceSynchro[]>(() => {
    const choisis = new Set(
      this.tousProfils()
        .filter((p) => p.synchronise && p.id !== PROFIL_LOCAL)
        .map((p) => p.id),
    );
    return this.toutes()
      .filter((s) => s.profilId === PROFIL_LOCAL || choisis.has(s.profilId))
      .map((s) => ({ ...s, profilId: s.profilId === PROFIL_LOCAL ? null : s.profilId }));
  });
  /** Séance que le profil actif a laissée en route. */
  readonly enCours = computed<SeanceEnCours | null>(
    () => this.commencees().find((s) => s.profilId === this.profil().id) ?? null,
  );
  /** Faux sur le profil d'un enfant : le compte n'est pas le sien. */
  readonly parTitulaire = computed(() => this.profil().id === PROFIL_LOCAL);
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
    this.commencees.set(await this.base.enCours.toArray());
  }

  async ajouter(seance: SeanceEnregistree): Promise<void> {
    const profilId = this.profil().id;
    const ligne: SeanceStockee = { ...seance, profilId };
    const { seances, enCours } = this.base;
    // Ensemble ou pas du tout : une séance finie ne doit pas se proposer encore à la reprise.
    await this.base.transaction('rw', seances, enCours, async () => {
      await seances.add(ligne);
      if ((await enCours.get(profilId))?.id === seance.id) await enCours.delete(profilId);
    });
    this.commencees.update((l) => l.filter((s) => s.id !== seance.id));
    this.toutes.update((l) => [...l, ligne]);
    await this.demanderPersistance();
  }

  /** Remplace la séance laissée en route par le profil actif. */
  async garderEnCours(seance: SeanceEnCours): Promise<void> {
    const ligne = { ...seance, profilId: this.profil().id };
    this.commencees.update((l) => [...l.filter((s) => s.profilId !== ligne.profilId), ligne]);
    await this.base.enCours.put(ligne);
  }

  async oublierEnCours(): Promise<void> {
    const profilId = this.profil().id;
    this.commencees.update((l) => l.filter((s) => s.profilId !== profilId));
    await this.base.enCours.delete(profilId);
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

  /** Efface le profil, toutes ses séances et ses morceaux. Le titulaire ne peut pas être supprimé. */
  async supprimerProfil(id: string): Promise<void> {
    if (id === PROFIL_LOCAL) return;
    const { profils, seances, morceaux, enCours } = this.base;
    await this.base.transaction('rw', profils, seances, morceaux, enCours, async () => {
      await enCours.delete(id);
      await seances.where('profilId').equals(id).delete();
      await morceaux.where('profilId').equals(id).delete();
      await profils.delete(id);
    });
    this.toutes.update((l) => l.filter((s) => s.profilId !== id));
    this.commencees.update((l) => l.filter((s) => s.profilId !== id));
    this.tousProfils.update((l) => l.filter((p) => p.id !== id));
    if (this.actif() === id) this.choisirProfil(PROFIL_LOCAL);
  }

  /** Réglages du titulaire partagés entre appareils. */
  reglagesPartages(): string {
    return reglagesDe(this.titulaire());
  }

  /** Reprend les réglages du titulaire venus d'un autre appareil, avec leur date. */
  async appliquerReglages(json: string, modifieLe: number): Promise<void> {
    const recus = lireReglages(json);
    if (!recus) return;
    await this.enregistrer({
      ...PROFIL_PAR_DEFAUT,
      ...recus,
      id: PROFIL_LOCAL,
      synchronise: false,
      creeLe: this.titulaire().creeLe || Date.now(),
      modifieLe,
    });
  }

  /** Date de modification des réglages du titulaire. */
  modifieLeTitulaire(): number {
    return this.titulaire().modifieLe;
  }

  /** Profils d'enfants, tels que la synchro les compare. */
  profilsEnfants(): { id: string; modifieLe: number; synchronise: boolean; donnees: string }[] {
    return this.tousProfils()
      .filter((p) => p.id !== PROFIL_LOCAL)
      .map((p) => ({
        id: p.id,
        modifieLe: p.modifieLe,
        synchronise: p.synchronise,
        donnees: reglagesDe(p),
      }));
  }

  /** Profil d'enfant venu d'un autre appareil : créé ou mis à jour, et synchronisé. */
  async appliquerProfilEnfant(id: string, json: string, modifieLe: number): Promise<void> {
    const recus = lireReglages(json);
    if (!recus || id === PROFIL_LOCAL) return;
    const existant = this.tousProfils().find((p) => p.id === id);
    await this.enregistrer({
      ...PROFIL_PAR_DEFAUT,
      ...recus,
      id,
      synchronise: true,
      creeLe: existant?.creeLe || modifieLe,
      modifieLe,
    });
  }

  /** Choix de l'adulte : il ne change pas les réglages, donc pas leur date. */
  async definirSynchronise(id: string, synchronise: boolean): Promise<void> {
    const profil = this.tousProfils().find((p) => p.id === id);
    if (!profil || id === PROFIL_LOCAL) return;
    await this.enregistrer({ ...profil, synchronise });
  }

  /** Séances venues d'un autre appareil, chacune dans son profil ; les connues sont ignorées. */
  async ajouterSeances(seances: readonly SeanceSynchro[]): Promise<void> {
    const connues = new Set(this.toutes().map((s) => s.id));
    const profils = new Set(this.tousProfils().map((p) => p.id));
    const nouvelles = seances
      .filter((s) => !connues.has(s.id))
      .map(({ profilId, ...s }) => ({ ...s, profilId: profilId ?? PROFIL_LOCAL }))
      .filter((s) => profils.has(s.profilId));
    if (nouvelles.length === 0) return;
    await this.base.seances.bulkAdd(nouvelles);
    this.toutes.update((l) => [...l, ...nouvelles].sort((a, b) => a.debutMs - b.debutMs));
  }

  async seancesEnvoyees(): Promise<Set<string>> {
    return new Set(await this.base.envoyees.toCollection().primaryKeys());
  }

  /** Séances d'un profil effacées en ligne : elles repartiront s'il est réactivé. */
  async oublierEnvoyees(profilId: string): Promise<void> {
    const ids = this.toutes()
      .filter((s) => s.profilId === profilId)
      .map((s) => s.id);
    await this.base.envoyees.bulkDelete(ids);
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
