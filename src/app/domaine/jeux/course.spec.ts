import { describe, expect, it } from 'vitest';
import { positionSurPortee } from '../notes/cle';
import { memeQuestion } from '../seance/composer';
import type { SeanceEnregistree } from '../seance/journal';
import { idCourse, meilleurScore, questionsDeCourse, scoreDe } from './course';

const tirer = (cle: 'sol' | 'fa', graine: number, n: number) => {
  const questions = questionsDeCourse(cle, graine);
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
    for (const cle of ['sol', 'fa'] as const) {
      expect(tirer(cle, 42, 40)).toEqual(tirer(cle, 42, 40));
      expect(tirer(cle, 42, 40)).not.toEqual(tirer(cle, 43, 40));
    }
  });

  it('ne pose jamais deux fois de suite la même question', () => {
    for (const cle of ['sol', 'fa'] as const) {
      for (let graine = 0; graine < 20; graine++) {
        const suite = tirer(cle, graine, 60);
        expect(suite.some((q, i) => i > 0 && memeQuestion(q, suite[i - 1] as typeof q))).toBe(
          false,
        );
      }
    }
  });

  it('commence près de do3, puis s’étend jusqu’aux lignes supplémentaires', () => {
    const positions = (debut: number, fin: number) =>
      Array.from({ length: 30 }, (_, graine) => tirer('sol', graine, fin).slice(debut))
        .flat()
        .flatMap((q) => (q.type === 'nommer-note' ? [positionSurPortee(q.note, q.cle)] : []));
    const faciles = positions(0, 6);
    expect([Math.min(...faciles), Math.max(...faciles)]).toEqual([-2, 2]);
    const difficiles = positions(24, 40);
    expect(Math.min(...difficiles)).toBeLessThan(-2);
    expect(Math.max(...difficiles)).toBeGreaterThan(8);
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
