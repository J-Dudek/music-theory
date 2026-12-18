import { describe, expect, it } from 'vitest';
import type { SeanceEnregistree } from '../../domaine/seance/journal';
import { Distant, Local, ProfilEnLigne, synchroniser } from './synchroniser';

const seance = (id: string): SeanceEnregistree => ({
  id,
  leconId: 'n0-u1-l1',
  debutMs: 0,
  dureeS: 60,
  versionContenu: 1,
  resultats: [],
});

/** Le serveur d'un compte : les séances dans l'ordre où elles sont arrivées. */
class FauxServeur {
  readonly seances: SeanceEnregistree[] = [];
  profil: ProfilEnLigne | null = null;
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
    };
  }
}

class FauxAppareil implements Local {
  journal: SeanceEnregistree[] = [];
  profilLocal: ProfilEnLigne = { modifieLe: 0, donnees: '{}' };
  private readonly dejaEnvoyees = new Set<string>();
  private dernierCurseur: string | null = null;

  seances = () => this.journal;
  ajouterSeances = async (s: readonly SeanceEnregistree[]) => {
    this.journal = [...this.journal, ...s];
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
});
