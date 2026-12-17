import { describe, expect, it } from 'vitest';
import { verifierContenu } from '../app/domaine/contenu/verifier';
import { NIVEAUX } from './parcours';

describe('contenu pédagogique', () => {
  it('respecte les règles du parcours, sur 1 000 graines par exercice', () => {
    const erreurs = verifierContenu(NIVEAUX).map((e) => `${e.chemin} : ${e.message}`);
    expect(erreurs).toEqual([]);
  });
});
