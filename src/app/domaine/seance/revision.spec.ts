import { describe, expect, it } from 'vitest';
import { competencesDe, ExerciceParametre, genererQuestion } from '../exercices/registre';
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

describe('catalogueRevision', () => {
  const notes = ['do3', 'ré3', 'mi3', 'fa3', 'sol3', 'la3', 'si3', 'do4'].map(lireNote);
  const viser = (exercice: ExerciceParametre, competence: string) =>
    catalogueRevision([exercice]).get(competence)?.[0] as ExerciceParametre;

  it('resserre aussi le clavier et les doigtés sur la note visée', () => {
    const clavier: ExerciceParametre = {
      type: 'clavier',
      params: { variante: 'vers-clavier', cle: 'sol', notes },
    };
    expect(competencesDe(viser(clavier, 'note:fa:65'))).toEqual(['note:fa:65']);
    const doigte: ExerciceParametre = { type: 'doigte', params: { notes } };
    for (const id of competencesDe(doigte)) expect(competencesDe(viser(doigte, id))).toEqual([id]);
  });

  it('entoure la note visée de quelques voisines dans une suite', () => {
    const suite: ExerciceParametre = {
      type: 'lire-suite',
      params: { cle: 'sol', notes, longueur: 8, limiteMs: 20_000 },
    };
    const visee = viser(suite, 'note:do:60');
    expect(competencesDe(visee)).toEqual(['note:do:60', 'note:re:62', 'note:mi:64']);
  });

  it('garde une dictée jouable, où la note visée peut suivre une voisine', () => {
    const dictee: ExerciceParametre = {
      type: 'dictee-notes',
      params: { cle: 'sol', notes, longueur: 3, sautMax: 1, positions: { min: -2, max: 8 } },
    };
    const visee = viser(dictee, 'note:do:72');
    expect(competencesDe(visee)).toEqual(['note:si:71', 'note:do:72']);
    for (let graine = 0; graine < 1000; graine++) genererQuestion(visee, graine);
  });

  it('laisse la dictée entière quand la note visée n’a pas de voisine', () => {
    const dictee: ExerciceParametre = {
      type: 'dictee-notes',
      params: {
        cle: 'sol',
        notes: ['do3', 'ré3', 'sol3'].map(lireNote),
        longueur: 2,
        sautMax: 1,
        positions: { min: -2, max: 8 },
      },
    };
    expect(viser(dictee, 'note:sol:67')).toEqual(dictee);
  });
});
