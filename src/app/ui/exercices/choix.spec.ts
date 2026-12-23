import { describe, expect, it } from 'vitest';
import { composerDefi, corrigerRapide, questionsDuDefi } from '../../domaine/jeux/defi';
import { etapesEnseignees } from '../../domaine/jeux/classement';
import { MODULE_CLE_DE_FA, NIVEAUX } from '../../../content/parcours';
import { choixDe, corrigerChoix, reponseAuChoix } from './choix';

describe('réponses envoyées à l’arbitre du classement', () => {
  it('l’arbitre donne le même verdict que l’écran, pour chaque bouton', () => {
    // Du premier niveau à la fin : les types d'exercices changent en route.
    const avancees = [4, 12, 30, 10_000].map(
      (etapes) =>
        etapesEnseignees(NIVEAUX, MODULE_CLE_DE_FA, { etapes, cleDeFa: etapes }).exercices,
    );
    const types = new Set<string>();
    let verifies = 0;
    for (let jour = 20_000; jour < 20_040; jour++) {
      const suite = questionsDuDefi(composerDefi(jour, avancees[jour % avancees.length] ?? []));
      for (let i = 0; i < 20; i++) {
        const q = suite.next().value;
        for (const alteration of [0, 1, -1] as const) {
          for (const indice of choixDe(q, '')?.libelles.keys() ?? []) {
            const ecran = corrigerChoix(q, indice, { alteration, tempsMs: 1_000 });
            expect(corrigerRapide(q, reponseAuChoix(q, indice, alteration))).toBe(
              ecran?.resultat.score === 1,
            );
            types.add(q.type);
            verifies++;
          }
        }
      }
    }
    expect(verifies).toBeGreaterThan(1_000);
    expect([...types].sort()).toEqual([
      'clavier',
      'lire-intervalle',
      'monte-descend',
      'nommer-note',
      'symbole',
      'valeurs',
    ]);
  });
});
