import { describe, expect, it } from 'vitest';
import { competencesDe, ExerciceParametre } from '../exercices/registre';
import { lireNote } from '../notes/hauteur';
import { catalogueRevision, composerRevision, EtatCompetence } from './revision';

const nommer: ExerciceParametre = {
  type: 'nommer-note',
  params: { cle: 'sol', notes: ['do3', 'mi3', 'fa3', 'sol3'].map(lireNote) },
};
const catalogue = catalogueRevision([nommer]);
const etat = (maitrise: number): EtatCompetence => ({ maitrise, joursDepuisDerniereVue: 0 });

describe('composerRevision', () => {
  it('resserre chaque exercice de lecture sur la note visée', () => {
    expect(competencesDe(catalogue.get('note:fa:65')?.[0] as ExerciceParametre)).toEqual([
      'note:fa:65',
    ]);
  });

  it('propose surtout les notes ratées, et un peu d’acquis', () => {
    const etats = new Map([
      ['note:fa:65', etat(0.2)],
      ['note:mi:64', etat(0.5)],
      ['note:do:60', etat(1)],
      ['note:sol:67', etat(0.95)],
      ['note:la:69', etat(0.1)], // jamais vue dans le catalogue : ignorée
    ]);
    let faibles = 0;
    let total = 0;
    for (let graine = 0; graine < 50; graine++) {
      for (const { exercice } of composerRevision(etats, catalogue, { graine })) {
        const [id] = competencesDe(exercice);
        total++;
        if (id === 'note:fa:65' || id === 'note:mi:64') faibles++;
        expect(id).not.toBe('note:la:69');
      }
    }
    expect(total).toBe(500);
    expect(faibles / total).toBeCloseTo(0.7, 5);
  });

  it('tire la note la plus ratée plus souvent que l’autre point faible', () => {
    // Trois points faibles : avec deux, la règle « pas deux fois de suite » les ferait alterner.
    const etats = new Map([
      ['note:fa:65', etat(0)],
      ['note:mi:64', etat(0.7)],
      ['note:do:60', etat(0.7)],
    ]);
    const compte = new Map<string, number>();
    for (let graine = 0; graine < 100; graine++) {
      for (const { exercice } of composerRevision(etats, catalogue, { graine })) {
        const [id] = competencesDe(exercice);
        compte.set(id ?? '', (compte.get(id ?? '') ?? 0) + 1);
      }
    }
    expect(compte.get('note:fa:65') ?? 0).toBeGreaterThan(compte.get('note:mi:64') ?? 0);
  });

  it('ne propose rien sans compétence travaillée', () => {
    expect(composerRevision(new Map(), catalogue, { graine: 1 })).toEqual([]);
  });
});
