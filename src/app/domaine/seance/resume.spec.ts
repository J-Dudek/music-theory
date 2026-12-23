import { describe, expect, it } from 'vitest';
import { ResultatQuestion, resumerSeance } from './resume';

const note = (reussi: boolean, tempsMs: number): ResultatQuestion => ({
  type: 'nommer-note',
  resultat: { score: reussi ? 1 : 0, competences: [{ id: 'note:sol:67', reussi, tempsMs }] },
});
const frappe = (type: 'pulsation' | 'frapper-rythme', score: number): ResultatQuestion => ({
  type,
  resultat: { score, competences: [{ id: 'rythme:pulsation', reussi: score >= 0.8 }] },
});

describe('resumerSeance', () => {
  it('fait la moyenne des scores', () => {
    expect(resumerSeance([note(true, 1000), note(false, 3000)]).score).toBeCloseTo(0.5);
  });

  it('donne le temps médian des notes lues, réussies ou non', () => {
    expect(
      resumerSeance([note(true, 1000), note(false, 3000), note(true, 2000)]).tempsMedianMs,
    ).toBe(2000);
  });

  it('laisse une dictée hors du temps de lecture', () => {
    const dictee: ResultatQuestion = {
      type: 'dictee-notes',
      resultat: {
        score: 1,
        competences: [{ id: 'note:sol:67', reussi: true, tempsMs: 12_000 }],
      },
    };
    expect(resumerSeance([note(true, 1000), dictee]).tempsMedianMs).toBe(1000);
    expect(resumerSeance([dictee]).tempsMedianMs).toBeNull();
  });

  it('mesure le rythme sur les exercices de frappe seulement', () => {
    const resume = resumerSeance([
      frappe('pulsation', 1),
      frappe('frapper-rythme', 0.6),
      note(true, 900),
    ]);
    expect(resume.rythme).toBeCloseTo(0.8);
    expect(resume.score).toBeCloseTo((1 + 0.6 + 1) / 3);
  });

  it('laisse vides les mesures sans objet', () => {
    const choix: ResultatQuestion = {
      type: 'choisir-rythme',
      resultat: { score: 1, competences: [{ id: 'rythme:noire', reussi: true }] },
    };
    expect(resumerSeance([choix])).toEqual({ score: 1, tempsMedianMs: null, rythme: null });
  });

  it('refuse une séance sans résultat', () => {
    expect(() => resumerSeance([])).toThrow(RangeError);
  });
});
