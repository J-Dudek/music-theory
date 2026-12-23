import { computed, effect, inject, Injectable, signal, untracked } from '@angular/core';
import type { DemandeClassement } from '../../domaine/jeux/classement';
import { Journal } from '../stockage/journal';
import type { DemandeConnexion, LienConnexion, ServeurAppwrite } from './appwrite';
import { Local, synchroniser } from './synchroniser';

const CURSEUR = 'curseur';
/** Présent seulement si un compte a été connecté sur cet appareil. */
const COMPTE = 'compte';
/** Profils d'enfants que le serveur avait à la dernière synchro. */
const PROFILS_EN_LIGNE = 'profilsEnLigne';
/** Code demandé et pas encore saisi. */
const CODE_ATTENDU = 'codeAttendu';
/** Durée de validité du code, fixée par le serveur. */
const VALIDITE_CODE_MS = 15 * 60_000;

interface CodeAttendu extends DemandeConnexion {
  email: string;
  expireMs: number;
}

export type EtatSynchro =
  | { etat: 'deconnecte' }
  | {
      etat: 'connecte';
      email: string;
      enCours: boolean;
      derniere: number | null;
      erreur: boolean;
      /** La session n'est plus valable : il faut redemander un code. */
      sessionPerdue: boolean;
    };

/**
 * Compte facultatif : sans lui, ou serveur éteint, l'application marche pareil.
 * La synchro part au démarrage, après chaque séance, au retour du réseau et quand
 * l'application revient au premier plan.
 */
@Injectable({ providedIn: 'root' })
export class Synchro {
  private readonly journal = inject(Journal);
  private chargement: Promise<ServeurAppwrite> | null = null;
  private readonly courant = signal<EtatSynchro>({ etat: 'deconnecte' });
  private utilisateurId: string | null = null;
  private enAttente = false;
  private passe: Promise<void> | null = null;

  readonly etat = this.courant.asReadonly();
  readonly connecte = computed(() => {
    const e = this.courant();
    return e.etat === 'connecte' && !e.sessionPerdue;
  });

  private readonly attente = signal<CodeAttendu | null>(null);
  /** Adresse à laquelle un code vient de partir. */
  readonly codeEnvoyeA = computed(() => this.attente()?.email ?? null);

  /** Le SDK n'est chargé que si un compte sert : sans compte, il ne pèse rien. */
  private serveur(): Promise<ServeurAppwrite> {
    this.chargement ??= import('./appwrite').then((m) => new m.ServeurAppwrite());
    return this.chargement;
  }

  constructor() {
    // Une nouvelle séance dans le journal part dès que possible.
    effect(() => {
      void this.journal.seancesSynchronisees().length;
      untracked(() => void this.synchroniser());
    });
    addEventListener('online', () => void this.synchroniser());
    // Revenir sur l'application (téléphone rouvert, onglet repris) va chercher ce que
    // l'autre appareil a envoyé entre-temps.
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') void this.synchroniser();
    });
  }

  /** Retrouve une session ouverte, sans bloquer le démarrage. */
  async demarrer(): Promise<void> {
    await this.reprendreAttente();
    // Sans compte, l'application ne contacte jamais le serveur.
    const compte = await this.journal.lireEtatSynchro(COMPTE);
    if (!compte) return;
    const [id, email] = JSON.parse(compte) as [string, string];
    this.connecter({ id, email });
    const utilisateur = await (await this.serveur()).utilisateur();
    const etat = this.courant();
    if (etat.etat !== 'connecte') return;
    if (utilisateur === 'sans-session') {
      this.courant.set({ ...etat, sessionPerdue: true });
      return;
    }
    if (utilisateur === 'injoignable') {
      // Le compte reste : la synchro repartira au retour du réseau.
      this.courant.set({ ...etat, erreur: true });
      return;
    }
    await this.synchroniser();
  }

  /**
   * Un code plutôt qu'un lien : un lien s'ouvre dans le navigateur de la messagerie, et
   * connecte ce navigateur au lieu de l'application.
   */
  async envoyerCode(email: string): Promise<void> {
    const demande = await (await this.serveur()).envoyerCode(email);
    const attente = { ...demande, email, expireMs: Date.now() + VALIDITE_CODE_MS };
    this.attente.set(attente);
    // Le système peut fermer l'application pendant la lecture de l'e-mail.
    await this.journal.ecrireEtatSynchro(CODE_ATTENDU, JSON.stringify(attente));
  }

  /** « refuse » : code faux ou trop vieux. Toute autre panne est levée. */
  async validerCode(code: string): Promise<'ok' | 'refuse'> {
    const attente = this.attente();
    if (!attente) return 'refuse';
    const issue = await (await this.serveur()).ouvrirSessionParCode(attente, code);
    if (issue === 'refuse') return 'refuse';
    await this.accueillir();
    await this.oublierCode();
    return 'ok';
  }

  async oublierCode(): Promise<void> {
    this.attente.set(null);
    await this.journal.ecrireEtatSynchro(CODE_ATTENDU, null);
  }

  private async reprendreAttente(): Promise<void> {
    const valeur = await this.journal.lireEtatSynchro(CODE_ATTENDU);
    if (!valeur) return;
    const attente = JSON.parse(valeur) as CodeAttendu;
    if (attente.expireMs > Date.now()) this.attente.set(attente);
    else await this.oublierCode();
  }

  /** « refuse » : le lien a déjà servi ou il est trop vieux. Toute autre panne est levée. */
  async terminerConnexion(lien: LienConnexion): Promise<'ok' | 'refuse'> {
    if ((await (await this.serveur()).ouvrirSession(lien)) === 'refuse') return 'refuse';
    await this.accueillir();
    return 'ok';
  }

  /** La session vient de s'ouvrir : retient le compte et lance la première synchro. */
  private async accueillir(): Promise<void> {
    const utilisateur = await (await this.serveur()).utilisateur();
    if (typeof utilisateur === 'string') throw new Error('Session introuvable après connexion.');
    this.connecter(utilisateur);
    await this.journal.ecrireEtatSynchro(
      COMPTE,
      JSON.stringify([utilisateur.id, utilisateur.email]),
    );
    await this.synchroniser();
  }

  async deconnecter(): Promise<void> {
    try {
      await (await this.serveur()).fermerSession();
    } finally {
      await this.oublier();
    }
  }

  /** Les données restent sur l'appareil ; seules celles du serveur disparaissent. */
  async supprimerCompte(): Promise<void> {
    await (await this.serveur()).supprimerCompte();
    await this.oublier();
  }

  /**
   * L'adulte connecté choisit d'envoyer, ou non, le profil d'un enfant sur son compte.
   * Arrêter efface ce qui est en ligne ; ce qui est sur l'appareil reste.
   */
  async synchroniserProfil(id: string, oui: boolean): Promise<void> {
    // Activer suffit : la synchro part d'elle-même quand le journal à envoyer change.
    if (oui) return this.journal.definirSynchronise(id, true);
    await this.effacerEnLigne(id);
  }

  /** Un profil synchronisé est d'abord effacé en ligne : sinon il reviendrait. */
  async supprimerProfil(id: string): Promise<void> {
    if (this.journal.profils().find((p) => p.id === id)?.synchronise) {
      await this.effacerEnLigne(id);
    }
    await this.journal.supprimerProfil(id);
  }

  async demanderArbitre(demande: DemandeClassement): Promise<unknown> {
    if (!this.connecte()) throw new Error('Connexion requise.');
    return (await this.serveur()).demanderArbitre(demande);
  }

  async synchroniser(): Promise<void> {
    const etat = this.courant();
    if (etat.etat !== 'connecte' || etat.sessionPerdue || !this.utilisateurId) return;
    if (etat.enCours) {
      this.enAttente = true;
      return;
    }
    this.courant.set({ ...etat, enCours: true });
    let erreur = false;
    const id = this.utilisateurId;
    this.passe = (async () => {
      await synchroniser(this.local(), (await this.serveur()).distant(id));
    })();
    try {
      await this.passe;
    } catch (e) {
      // Serveur éteint ou réseau coupé : on réessaiera à la prochaine occasion.
      console.warn('Synchro reportée', e);
      erreur = true;
    } finally {
      this.passe = null;
    }
    const apres = this.courant();
    if (apres.etat !== 'connecte') return;
    this.courant.set({
      ...apres,
      enCours: false,
      erreur,
      derniere: erreur ? apres.derniere : Date.now(),
    });
    if (this.enAttente) {
      this.enAttente = false;
      await this.synchroniser();
    }
  }

  private connecter({ id, email }: { id: string; email: string }): void {
    this.utilisateurId = id;
    this.courant.set({
      etat: 'connecte',
      email,
      enCours: false,
      derniere: null,
      erreur: false,
      sessionPerdue: false,
    });
  }

  private async oublier(): Promise<void> {
    this.utilisateurId = null;
    this.courant.set({ etat: 'deconnecte' });
    await this.journal.oublierSynchro();
    // Un autre compte connecté plus tard ne doit rien recevoir sans un nouveau choix.
    for (const p of this.journal.profils()) {
      if (p.synchronise) await this.journal.definirSynchronise(p.id, false);
    }
  }

  private async effacerEnLigne(id: string): Promise<void> {
    const etat = this.courant();
    if (etat.etat !== 'connecte' || etat.sessionPerdue || !this.utilisateurId) {
      throw new Error('Connexion requise.');
    }
    // Une synchro en cours pourrait renvoyer le profil juste après l'effacement.
    await this.passe?.catch(() => undefined);
    await this.journal.definirSynchronise(id, false);
    try {
      await (await this.serveur()).effacerProfilEnfant(id);
    } catch (e) {
      await this.journal.definirSynchronise(id, true);
      throw e;
    }
    await this.journal.oublierEnvoyees(id);
    const ids = await this.profilsEnLigne();
    ids.delete(id);
    await this.retenirProfilsEnLigne(ids);
  }

  private async profilsEnLigne(): Promise<Set<string>> {
    const valeur = await this.journal.lireEtatSynchro(PROFILS_EN_LIGNE);
    return new Set(valeur ? (JSON.parse(valeur) as string[]) : []);
  }

  private retenirProfilsEnLigne(ids: ReadonlySet<string>): Promise<void> {
    return this.journal.ecrireEtatSynchro(PROFILS_EN_LIGNE, JSON.stringify([...ids]));
  }

  private local(): Local {
    const j = this.journal;
    return {
      seances: () => j.seancesSynchronisees(),
      ajouterSeances: (s) => j.ajouterSeances(s),
      profil: () => ({ modifieLe: j.modifieLeTitulaire(), donnees: j.reglagesPartages() }),
      appliquerProfil: ({ donnees, modifieLe }) => j.appliquerReglages(donnees, modifieLe),
      envoyees: () => j.seancesEnvoyees(),
      marquerEnvoyees: (ids) => j.marquerEnvoyees(ids),
      curseur: () => j.lireEtatSynchro(CURSEUR),
      retenirCurseur: (c) => j.ecrireEtatSynchro(CURSEUR, c),
      profilsEnfants: () => j.profilsEnfants(),
      appliquerProfilEnfant: ({ id, donnees, modifieLe }) =>
        j.appliquerProfilEnfant(id, donnees, modifieLe),
      desactiverProfilEnfant: (id) => j.definirSynchronise(id, false),
      profilsEnLigne: () => this.profilsEnLigne(),
      retenirProfilsEnLigne: (ids) => this.retenirProfilsEnLigne(ids),
    };
  }
}
