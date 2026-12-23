import {
  Account,
  AppwriteException,
  Client,
  ExecutionMethod,
  Functions,
  ID,
  Models,
  Permission,
  Query,
  Role,
  TablesDB,
} from 'appwrite';
import type { DemandeClassement } from '../../domaine/jeux/classement';
import { APPWRITE } from './config';
import { Distant, ProfilEnfantEnLigne, ProfilEnLigne, SeanceSynchro } from './synchroniser';

const PAR_PAGE = 100;

/** Désigne une demande de connexion auprès du serveur ; sans le code, elle n'ouvre rien. */
export interface DemandeConnexion {
  userId?: string;
  tokenId?: string;
}

/** Ce que porte un lien reçu par e-mail. */
export interface LienConnexion extends DemandeConnexion {
  secret: string;
}

interface LigneSeance extends Models.Row {
  proprietaire: string;
  leconId: string;
  debutMs: number;
  dureeS: number;
  versionContenu: number;
  resultats: string;
  /** Absent pour les séances du titulaire du compte. */
  profilId?: string | null;
}

interface LigneProfil extends Models.Row {
  modifieLe: number;
  donnees: string;
  /** Renseigné pour les profils d'enfants ; celui du titulaire a pour identifiant le compte. */
  proprietaire?: string | null;
}

const existeDeja = (e: unknown) => e instanceof AppwriteException && e.code === 409;
const introuvable = (e: unknown) => e instanceof AppwriteException && e.code === 404;
const invalide = (e: unknown) => e instanceof AppwriteException && e.code === 400;

/** Seul point de contact avec Appwrite : compte, lignes et fonction de suppression. */
export class ServeurAppwrite {
  private readonly client = new Client().setEndpoint(APPWRITE.endpoint).setProject(APPWRITE.projet);
  private readonly compte = new Account(this.client);
  private readonly tables = new TablesDB(this.client);
  private readonly fonctions = new Functions(this.client);

  /**
   * Le compte connecté. Seul un refus du serveur dit que la session n'est plus valable :
   * une coupure du réseau ne doit pas la faire passer pour expirée.
   */
  async utilisateur(): Promise<{ id: string; email: string } | 'sans-session' | 'injoignable'> {
    try {
      const { $id, email } = await this.compte.get();
      return { id: $id, email };
    } catch (e) {
      const refus = e instanceof AppwriteException && (e.code === 401 || e.code === 403);
      return refus ? 'sans-session' : 'injoignable';
    }
  }

  async envoyerCode(email: string): Promise<DemandeConnexion> {
    const jeton = await this.compte.createEmailToken({ userId: ID.unique(), email });
    return { userId: jeton.userId, tokenId: jeton.$id };
  }

  /**
   * Les serveurs récents attendent « tokenId » et peuvent masquer le vrai « userId » ; ceux
   * jusqu'à la 2.7 au moins refusent « tokenId » (400) sans compter d'essai.
   */
  async ouvrirSessionParCode(
    { userId, tokenId }: DemandeConnexion,
    code: string,
  ): Promise<'ok' | 'refuse'> {
    try {
      return await this.ouvrirSession({ tokenId, secret: code });
    } catch (e) {
      if (!invalide(e)) throw e;
      return this.ouvrirSession({ userId, secret: code });
    }
  }

  /**
   * Le SDK n'envoie que « tokenId », inconnu des serveurs jusqu'à la 2.7 au moins ; « userId »
   * est accepté par tous. On rend donc au serveur le paramètre qu'il a mis dans le lien.
   */
  async ouvrirSession({ userId, tokenId, secret }: LienConnexion): Promise<'ok' | 'refuse'> {
    try {
      if (userId) {
        const url = new URL(`${APPWRITE.endpoint}/account/sessions/token`);
        // Un appel direct n'ajoute pas le projet : sans lui, tout lien passe pour invalide.
        const entetes = {
          'X-Appwrite-Project': APPWRITE.projet,
          'content-type': 'application/json',
          accept: 'application/json',
        };
        await this.client.call('post', url, entetes, { userId, secret });
      } else {
        await this.compte.createSession({ tokenId: tokenId ?? '', secret });
      }
      return 'ok';
    } catch (e) {
      if (e instanceof AppwriteException && e.code === 401) return 'refuse';
      throw e;
    }
  }

  async fermerSession(): Promise<void> {
    await this.compte.deleteSession({ sessionId: 'current' });
  }

  /** Efface côté serveur les séances, le profil et le compte. */
  async supprimerCompte(): Promise<void> {
    const execution = await this.fonctions.createExecution({
      functionId: APPWRITE.fonctionSuppression,
      method: ExecutionMethod.POST,
    });
    if (execution.responseStatusCode !== 200) {
      throw new Error(`Suppression refusée (${execution.responseStatusCode}).`);
    }
  }

  /** Pose une question à l'arbitre du classement, seul à lire et à écrire les scores. */
  async demanderArbitre(demande: DemandeClassement): Promise<unknown> {
    const execution = await this.fonctions.createExecution({
      functionId: APPWRITE.fonctionClassement,
      method: ExecutionMethod.POST,
      body: JSON.stringify(demande),
    });
    if (execution.responseStatusCode !== 200) {
      throw new Error(`Classement indisponible (${execution.responseStatusCode}).`);
    }
    return JSON.parse(execution.responseBody);
  }

  /** Efface en ligne le profil d'un enfant et ses séances (droit de suppression du titulaire). */
  async effacerProfilEnfant(id: string): Promise<void> {
    const base = { databaseId: APPWRITE.base };
    for (;;) {
      const { rows } = await this.tables.listRows<LigneSeance>({
        ...base,
        tableId: APPWRITE.tableSeances,
        queries: [Query.equal('profilId', id), Query.limit(PAR_PAGE)],
      });
      if (rows.length === 0) break;
      for (const r of rows) {
        await this.tables.deleteRow({ ...base, tableId: APPWRITE.tableSeances, rowId: r.$id });
      }
    }
    try {
      await this.tables.deleteRow({ ...base, tableId: APPWRITE.tableProfils, rowId: id });
    } catch (e) {
      if (!introuvable(e)) throw e;
    }
  }

  distant(utilisateurId: string): Distant {
    const proprietaire = Role.user(utilisateurId);
    const base = { databaseId: APPWRITE.base };
    return {
      seancesDepuis: async (curseur) => {
        const seances: SeanceSynchro[] = [];
        let dernier = curseur;
        for (;;) {
          const { rows } = await this.tables.listRows<LigneSeance>({
            ...base,
            tableId: APPWRITE.tableSeances,
            queries: [
              Query.orderAsc('$sequence'),
              Query.limit(PAR_PAGE),
              ...(dernier === null ? [] : [Query.cursorAfter(dernier)]),
            ],
          });
          for (const r of rows) {
            seances.push({
              id: r.$id,
              leconId: r.leconId,
              debutMs: r.debutMs,
              dureeS: r.dureeS,
              versionContenu: r.versionContenu,
              resultats: JSON.parse(r.resultats),
              profilId: r.profilId ?? null,
            });
          }
          dernier = rows.at(-1)?.$id ?? dernier;
          if (rows.length < PAR_PAGE) return { seances, curseur: dernier };
        }
      },
      envoyer: async (s) => {
        try {
          await this.tables.createRow({
            ...base,
            tableId: APPWRITE.tableSeances,
            rowId: s.id,
            data: {
              proprietaire: utilisateurId,
              leconId: s.leconId,
              debutMs: s.debutMs,
              dureeS: s.dureeS,
              versionContenu: s.versionContenu,
              resultats: JSON.stringify(s.resultats),
              ...(s.profilId === null ? {} : { profilId: s.profilId }),
            },
            // Pas de droit de modification : le journal ne fait que grandir.
            permissions: [Permission.read(proprietaire), Permission.delete(proprietaire)],
          });
          return 'envoyee';
        } catch (e) {
          if (existeDeja(e)) return 'envoyee';
          if (invalide(e)) {
            console.warn('Séance refusée par le serveur', s.id, e);
            return 'refusee';
          }
          throw e;
        }
      },
      profil: async (): Promise<ProfilEnLigne | null> => {
        try {
          const { modifieLe, donnees } = await this.tables.getRow<LigneProfil>({
            ...base,
            tableId: APPWRITE.tableProfils,
            rowId: utilisateurId,
          });
          return { modifieLe, donnees };
        } catch (e) {
          if (introuvable(e)) return null;
          throw e;
        }
      },
      profilsEnfants: async (): Promise<ProfilEnfantEnLigne[]> => {
        try {
          const { rows } = await this.tables.listRows<LigneProfil>({
            ...base,
            tableId: APPWRITE.tableProfils,
            queries: [Query.equal('proprietaire', utilisateurId), Query.limit(PAR_PAGE)],
          });
          return rows.map((r) => ({ id: r.$id, modifieLe: r.modifieLe, donnees: r.donnees }));
        } catch (e) {
          // Serveur pas encore à jour (colonne absente) : la synchro du titulaire continue.
          if (!invalide(e)) throw e;
          console.warn('Profils d’enfants indisponibles sur ce serveur', e);
          return [];
        }
      },
      ecrireProfilEnfant: async ({ id, modifieLe, donnees }) => {
        await this.tables.upsertRow({
          ...base,
          tableId: APPWRITE.tableProfils,
          rowId: id,
          data: { modifieLe, donnees, proprietaire: utilisateurId },
          permissions: [
            Permission.read(proprietaire),
            Permission.update(proprietaire),
            Permission.delete(proprietaire),
          ],
        });
      },
      ecrireProfil: async ({ modifieLe, donnees }) => {
        await this.tables.upsertRow({
          ...base,
          tableId: APPWRITE.tableProfils,
          rowId: utilisateurId,
          data: { modifieLe, donnees },
          permissions: [
            Permission.read(proprietaire),
            Permission.update(proprietaire),
            Permission.delete(proprietaire),
          ],
        });
      },
    };
  }
}
