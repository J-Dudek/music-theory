import { describe, expect, it } from 'vitest';
import { positionSurPortee } from '../notes/cle';
import { memeQuestion } from '../seance/composer';
import type { SeanceEnregistree } from '../seance/journal';
import {
  defiDuJour,
  defisReleves,
  Epreuve,
  EPREUVES,
  idCourse,
  meilleurScore,
  questionsDeCourse,
  scoreDe,
} from './course';

const tirer = (epreuve: Epreuve, graine: number, n: number, cle: 'sol' | 'fa' = 'sol') => {
  const questions = questionsDeCourse({ epreuve, cle }, graine);
  return Array.from({ length: n }, () => questions.next().value);
};
const partie = (leconId: string, scores: number[]): SeanceEnregistree => ({
  id: `${leconId}-${scores.join('')}`,
  leconId,
  debutMs: 0,
  dureeS: 60,
  versionContenu: 1,
  resultats: scores.map((score) => ({
    type: 'nommer-note',
    resultat: { score, competences: [] },
  })),
});

describe('course aux notes', () => {
  it('donne la même suite à tous ceux qui ont la même graine', () => {
    for (const epreuve of EPREUVES) {
      expect(tirer(epreuve, 42, 40)).toEqual(tirer(epreuve, 42, 40));
      expect(tirer(epreuve, 42, 40)).not.toEqual(tirer(epreuve, 43, 40));
    }
  });

  it('ne pose jamais deux fois de suite la même question', () => {
    for (const epreuve of EPREUVES) {
      for (let graine = 0; graine < 20; graine++) {
        const suite = tirer(epreuve, graine, 60);
        expect(suite.some((q, i) => i > 0 && memeQuestion(q, suite[i - 1] as typeof q))).toBe(
          false,
        );
      }
    }
  });

  it('commence près de do3, puis s’étend jusqu’aux lignes supplémentaires', () => {
    const positions = (debut: number, fin: number) =>
      Array.from({ length: 30 }, (_, graine) => tirer('notes', graine, fin).slice(debut))
        .flat()
        .flatMap((q) => (q.type === 'nommer-note' ? [positionSurPortee(q.note, q.cle)] : []));
    const faciles = positions(0, 6);
    expect([Math.min(...faciles), Math.max(...faciles)]).toEqual([-2, 2]);
    const difficiles = positions(24, 40);
    expect(Math.min(...difficiles)).toBeLessThan(-2);
    expect(Math.max(...difficiles)).toBeGreaterThan(8);
  });

  it('garde un clavier de deux octaves au plus, jouable sur un téléphone', () => {
    for (const cle of ['sol', 'fa'] as const) {
      for (const q of tirer('clavier', 5, 60, cle)) {
        if (q.type !== 'clavier') throw new Error('mauvaise épreuve');
        expect(q.cle).toBe(cle);
        expect(q.dernier - q.premier + 1).toBeLessThanOrEqual(24);
      }
    }
  });

  it('le défi est le même pour tous un jour donné, et change le lendemain', () => {
    expect(defiDuJour(20_000)).toEqual(defiDuJour(20_000));
    const semaine = [0, 1, 2].map((j) => defiDuJour(20_000 + j));
    expect(new Set(semaine.map((d) => d.leconId)).size).toBe(3);
    expect(new Set(semaine.map((d) => d.reglages.epreuve))).toEqual(new Set(EPREUVES));
  });

  it('un défi rejoué dix fois reste un seul défi relevé', () => {
    const [a, b] = [defiDuJour(1).leconId, defiDuJour(2).leconId];
    const parties = [partie(a, [1]), partie(a, [1, 1]), partie(b, [0]), partie('course.sol', [1])];
    expect(defisReleves(parties)).toBe(2);
    expect(defisReleves([])).toBe(0);
  });

  it('le score compte les bonnes réponses, le record est la meilleure partie du même jeu', () => {
    const parties = [
      partie(idCourse('sol'), [1, 0, 1]),
      partie(idCourse('sol'), [1, 1, 1, 0]),
      partie(idCourse('fa'), [1, 1, 1, 1, 1]),
    ];
    expect(scoreDe(parties[0]?.resultats ?? [])).toBe(2);
    expect(meilleurScore(parties, idCourse('sol'))).toBe(3);
    expect(meilleurScore([], idCourse('sol'))).toBeNull();
  });
});
