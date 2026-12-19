import { describe, expect, it } from 'vitest';
import {
  Distant,
  Local,
  ProfilEnfantEnLigne,
  ProfilEnLigne,
  SeanceSynchro,
  synchroniser,
} from './synchroniser';

const seance = (id: string, profilId: string | null = null): SeanceSynchro => ({
  id,
  profilId,
  leconId: 'n0-u1-l1',
  debutMs: 0,
  dureeS: 60,
  versionContenu: 1,
  resultats: [],
});

/** Le serveur d'un compte : les séances dans l'ordre où elles sont arrivées. */
class FauxServeur {
  readonly seances: SeanceSynchro[] = [];
  profil: ProfilEnLigne | null = null;
  readonly enfants = new Map<string, ProfilEnfantEnLigne>();
  enLigne = true;

  pour(): Distant {
    const verifier = () => {
      if (!this.enLigne) throw new Error('hors ligne');
    };
    return {
      seancesDepuis: async (curseur) => {
        verifier();
        const debut = curseur === null ? 0 : Number(curseur);
        return { seances: this.seances.slice(debut), curseur: String(this.seances.length) };
      },
      envoyer: async (s) => {
        verifier();
        if (s.id.length > 36) return 'refusee';
        if (!this.seances.some((t) => t.id === s.id)) this.seances.push(s);
        return 'envoyee';
      },
      profil: async () => (verifier(), this.profil),
      ecrireProfil: async (p) => {
        verifier();
        this.profil = p;
      },
      profilsEnfants: async () => (verifier(), [...this.enfants.values()]),
      ecrireProfilEnfant: async (p) => {
        verifier();
        this.enfants.set(p.id, p);
      },
    };
  }
}

type EnfantLocal = ProfilEnfantEnLigne & { synchronise: boolean };

class FauxAppareil implements Local {
  journal: SeanceSynchro[] = [];
  profilLocal: ProfilEnLigne = { modifieLe: 0, donnees: '{}' };
  enfants = new Map<string, EnfantLocal>();
  private readonly dejaEnvoyees = new Set<string>();
  private dernierCurseur: string | null = null;
  private enLigneAvant = new Set<string>();

  private synchronisable = (s: SeanceSynchro) =>
    s.profilId === null || this.enfants.get(s.profilId)?.synchronise === true;
  seances = () => this.journal.filter(this.synchronisable);
  ajouterSeances = async (s: readonly SeanceSynchro[]) => {
    this.journal = [
      ...this.journal,
      ...s.filter((t) => t.profilId === null || this.enfants.has(t.profilId)),
    ];
  };
  profilsEnfants = () => [...this.enfants.values()];
  appliquerProfilEnfant = async (p: ProfilEnfantEnLigne) => {
    this.enfants.set(p.id, { ...p, synchronise: true });
  };
  desactiverProfilEnfant = async (id: string) => {
    const p = this.enfants.get(id);
    if (p) this.enfants.set(id, { ...p, synchronise: false });
  };
  profilsEnLigne = async () => new Set(this.enLigneAvant);
  retenirProfilsEnLigne = async (ids: ReadonlySet<string>) => {
    this.enLigneAvant = new Set(ids);
  };
  profil = () => this.profilLocal;
  appliquerProfil = async (p: ProfilEnLigne) => {
    this.profilLocal = p;
  };
  envoyees = async () => new Set(this.dejaEnvoyees);
  marquerEnvoyees = async (ids: readonly string[]) => {
    ids.forEach((id) => this.dejaEnvoyees.add(id));
  };
  curseur = async () => this.dernierCurseur;
  retenirCurseur = async (c: string | null) => {
    this.dernierCurseur = c;
  };
}

describe('synchroniser', () => {
  it('deux séances faites hors ligne sur deux appareils se retrouvent après reconnexion', async () => {
    const serveur = new FauxServeur();
    const pc = new FauxAppareil();
    const telephone = new FauxAppareil();
    serveur.enLigne = false;
    pc.journal.push(seance('pc-1'));
    telephone.journal.push(seance('tel-1'));
    await expect(synchroniser(pc, serveur.pour())).rejects.toThrow();

    serveur.enLigne = true;
    expect(await synchroniser(pc, serveur.pour())).toEqual({ recues: 0, envoyees: 1 });
    expect(await synchroniser(telephone, serveur.pour())).toEqual({ recues: 1, envoyees: 1 });
    expect(await synchroniser(pc, serveur.pour())).toEqual({ recues: 1, envoyees: 0 });

    const ids = (a: FauxAppareil) => a.journal.map((s) => s.id).sort();
    expect(ids(pc)).toEqual(['pc-1', 'tel-1']);
    expect(ids(telephone)).toEqual(['pc-1', 'tel-1']);
    expect(serveur.seances).toHaveLength(2);
  });

  it('le profil modifié en dernier l’emporte sur les deux appareils', async () => {
    const serveur = new FauxServeur();
    const pc = new FauxAppareil();
    const telephone = new FauxAppareil();
    pc.profilLocal = { modifieLe: 10, donnees: '{"ambiance":"ado"}' };
    telephone.profilLocal = { modifieLe: 20, donnees: '{"ambiance":"adulte"}' };
    await synchroniser(pc, serveur.pour());
    await synchroniser(telephone, serveur.pour());
    await synchroniser(pc, serveur.pour());
    expect(pc.profilLocal).toEqual(telephone.profilLocal);
    expect(pc.profilLocal.donnees).toBe('{"ambiance":"adulte"}');
  });

  it('une séance refusée par le serveur ne bloque pas les suivantes', async () => {
    const serveur = new FauxServeur();
    const pc = new FauxAppareil();
    pc.journal.push(seance('x'.repeat(40)), seance('pc-1'));
    expect(await synchroniser(pc, serveur.pour())).toEqual({ recues: 0, envoyees: 1 });
    expect(serveur.seances.map((s) => s.id)).toEqual(['pc-1']);
  });

  it('un enfant activé sur le PC retrouve son profil et ses séances sur le téléphone', async () => {
    const serveur = new FauxServeur();
    const pc = new FauxAppareil();
    const telephone = new FauxAppareil();
    pc.enfants.set('lea', {
      id: 'lea',
      modifieLe: 5,
      donnees: '{"pseudo":"Léa"}',
      synchronise: true,
    });
    pc.enfants.set('tom', {
      id: 'tom',
      modifieLe: 5,
      donnees: '{"pseudo":"Tom"}',
      synchronise: false,
    });
    pc.journal.push(seance('lea-1', 'lea'), seance('tom-1', 'tom'));

    await synchroniser(pc, serveur.pour());
    await synchroniser(telephone, serveur.pour());

    // Tom n'a pas été activé : rien de lui ne quitte le PC.
    expect([...serveur.enfants.keys()]).toEqual(['lea']);
    expect(telephone.enfants.get('lea')).toMatchObject({ synchronise: true, modifieLe: 5 });
    expect(telephone.journal.map((s) => s.id)).toEqual(['lea-1']);
  });

  it('un enfant effacé en ligne depuis un appareil n’y revient pas par l’autre', async () => {
    const serveur = new FauxServeur();
    const pc = new FauxAppareil();
    const telephone = new FauxAppareil();
    pc.enfants.set('lea', { id: 'lea', modifieLe: 5, donnees: '{}', synchronise: true });
    await synchroniser(pc, serveur.pour());
    await synchroniser(telephone, serveur.pour());

    // Le téléphone désactive Léa : ses données en ligne sont effacées.
    serveur.enfants.delete('lea');
    await telephone.desactiverProfilEnfant('lea');
    await synchroniser(pc, serveur.pour());

    expect(serveur.enfants.has('lea')).toBe(false);
    expect(pc.enfants.get('lea')?.synchronise).toBe(false);
  });
});
