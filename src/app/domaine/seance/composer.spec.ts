import { describe, expect, it } from 'vitest';
import { ExerciceParametre, Question } from '../exercices/registre';
import { lireNote } from '../notes/hauteur';
import { composerSeance, memeQuestion } from './composer';

const nommer: ExerciceParametre = {
  type: 'nommer-note',
  params: { cle: 'sol', notes: [lireNote('sol3'), lireNote('mi3')] },
};
const toucher: ExerciceParametre = { type: 'toucher-ligne', params: { genres: ['ligne'] } };
const sol: ExerciceParametre = {
  type: 'placer-note',
  params: { cle: 'sol', notes: [lireNote('sol3')], positions: { min: -2, max: 4 } },
};

describe('composerSeance', () => {
  it('prévoit chaque exercice autant de fois que demandé', () => {
    const seance = composerSeance(
      [
        { exercice: nommer, nombre: 6 },
        { exercice: toucher, nombre: 4 },
      ],
      1,
    );
    expect(seance).toHaveLength(10);
    expect(seance.filter((q) => q.exercice === 0)).toHaveLength(6);
    expect(seance.filter((q) => q.exercice === 1)).toHaveLength(4);
    for (const q of seance)
      expect(q.question.type).toBe(q.exercice === 0 ? 'nommer-note' : 'toucher-ligne');
  });

  it('rejoue la même séance pour la même graine et mélange les exercices', () => {
    const exercices = [
      { exercice: nommer, nombre: 5 },
      { exercice: toucher, nombre: 5 },
    ];
    expect(composerSeance(exercices, 7)).toEqual(composerSeance(exercices, 7));
    const ordres = new Set(
      Array.from({ length: 20 }, (_, g) =>
        composerSeance(exercices, g)
          .map((q) => q.exercice)
          .join(''),
      ),
    );
    expect(ordres.size).toBeGreaterThan(1);
  });

  it('ne pose jamais deux fois de suite la même question quand c’est possible', () => {
    for (let graine = 0; graine < 200; graine++) {
      const seance = composerSeance([{ exercice: nommer, nombre: 10 }], graine);
      seance.slice(1).forEach(({ question }, i) => {
        expect(memeQuestion(seance[i]?.question as Question, question)).toBe(false);
      });
    }
  });

  it('épuise les questions possibles avant d’en reposer une', () => {
    const occurrences = (nombre: number, graine: number) => {
      const comptes = new Map<string, number>();
      for (const { question } of composerSeance([{ exercice: toucher, nombre }], graine)) {
        const cle = JSON.stringify(question);
        comptes.set(cle, (comptes.get(cle) ?? 0) + 1);
      }
      return [...comptes.values()];
    };
    for (let graine = 0; graine < 50; graine++) {
      expect(occurrences(5, graine)).toEqual([1, 1, 1, 1, 1]);
      expect(occurrences(10, graine)).toEqual([2, 2, 2, 2, 2]);
    }
  });

  it('accepte la répétition quand une seule question existe', () => {
    const seance = composerSeance([{ exercice: sol, nombre: 3 }], 1);
    expect(seance).toHaveLength(3);
    const [premiere, seconde] = seance.map(({ question }) => question);
    expect(memeQuestion(premiere as Question, seconde as Question)).toBe(true);
  });

  it('refuse une séance vide', () => {
    expect(() => composerSeance([], 1)).toThrow(RangeError);
  });
});
