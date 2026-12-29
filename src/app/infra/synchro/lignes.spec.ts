import { describe, expect, it } from 'vitest';
import { estReservee, LigneSeance, lireSeances } from './lignes';

const MOI = 'moi';
const reservee = (id: string) => [`read("user:${id}")`, `delete("user:${id}")`];
const RESULTATS = JSON.stringify([
  { type: 'nommer-note', resultat: { score: 1, competences: [{ id: 'note:do', reussi: true }] } },
]);

const ligne = (id: string, champs: Partial<LigneSeance> = {}): LigneSeance => ({
  $id: id,
  $permissions: reservee(MOI),
  leconId: 'n0-u1-l1',
  debutMs: 1_000,
  dureeS: 60,
  versionContenu: 1,
  resultats: RESULTATS,
  ...champs,
});

/** Un serveur qui rend les lignes par pages, après un curseur qu'il doit connaître. */
const serveur = (lignes: readonly LigneSeance[], parPage = 2) => ({
  parPage,
  page: async (curseur: string | null) => {
    const rang = lignes.findIndex((l) => l.$id === curseur);
    if (curseur !== null && rang < 0) return 'curseur-perdu' as const;
    return lignes.slice(rang + 1, rang + 1 + parPage);
  },
});

const lire = async (lignes: readonly LigneSeance[], curseur: string | null = null) => {
  const { seances, curseur: suivant } = await lireSeances(serveur(lignes), MOI, curseur);
  return { ids: seances.map((s) => s.id), curseur: suivant };
};

describe('estReservee', () => {
  it('ne reconnaît que le droit de lecture donné au compte lui-même', () => {
    expect(estReservee({ $permissions: reservee(MOI) }, MOI)).toBe(true);
    expect(estReservee({ $permissions: ['read("users")'] }, MOI)).toBe(false);
    expect(estReservee({ $permissions: ['read("any")', 'delete("user:autre")'] }, MOI)).toBe(false);
    expect(estReservee({ $permissions: reservee('autre') }, MOI)).toBe(false);
    expect(estReservee({}, MOI)).toBe(false);
  });
});

describe('lireSeances', () => {
  it('lit toutes les pages et retient la dernière séance', async () => {
    expect(await lire(['a', 'b', 'c', 'd', 'e'].map((id) => ligne(id)))).toEqual({
      ids: ['a', 'b', 'c', 'd', 'e'],
      curseur: 'e',
    });
  });

  it('ignore une séance qu’un autre compte a ouverte à tous', async () => {
    const intruse = ligne('intruse', {
      $permissions: ['read("users")', 'delete("user:pirate")'],
    });
    // Le pirate peut l'effacer ensuite : elle ne doit pas non plus servir de curseur.
    expect(await lire([ligne('a'), intruse])).toEqual({ ids: ['a'], curseur: 'a' });
    expect(await lire([intruse])).toEqual({ ids: [], curseur: null });
  });

  it('un contenu illisible ne bloque pas les séances suivantes', async () => {
    const lignes = [
      ligne('json', { resultats: '{abîmé' }),
      ligne('forme', { resultats: '[{"type":1}]' }),
      ligne('date', { debutMs: -5 }),
      ligne('bonne'),
    ];
    expect(await lire(lignes)).toEqual({ ids: ['bonne'], curseur: 'bonne' });
  });

  it('reprend du début quand la séance du curseur n’existe plus', async () => {
    expect(await lire([ligne('a'), ligne('b')], 'effacee')).toEqual({
      ids: ['a', 'b'],
      curseur: 'b',
    });
  });

  it('garde le curseur quand il n’y a rien de nouveau', async () => {
    expect(await lire([ligne('a')], 'a')).toEqual({ ids: [], curseur: 'a' });
  });
});
