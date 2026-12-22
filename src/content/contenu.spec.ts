import { describe, expect, it } from 'vitest';
import { verifierContenu } from '../app/domaine/contenu/verifier';
import { MODULE_CLE_DE_FA, NIVEAUX } from './parcours';

/** Des centaines de milliers de questions générées : long quand la machine est chargée. */
const DELAI_MS = 30_000;

describe('contenu pédagogique', () => {
  it(
    'respecte les règles du parcours, sur 1 000 graines par exercice',
    () => {
      const erreurs = verifierContenu(NIVEAUX).map((e) => `${e.chemin} : ${e.message}`);
      expect(erreurs).toEqual([]);
    },
    DELAI_MS,
  );

  it('le module de clé de fa ne demande que le niveau 0', () => {
    const erreurs = verifierContenu([NIVEAUX[0], MODULE_CLE_DE_FA]);
    expect(erreurs.map((e) => `${e.chemin} : ${e.message}`)).toEqual([]);
  });
});
