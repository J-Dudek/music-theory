import { describe, expect, it } from 'vitest';
import { lireNote } from '../notes/hauteur';
import { chiffrage } from '../rythme/mesure';
import { competencesDe, ExerciceParametre, genererQuestion } from './registre';

const QUATRE = chiffrage(4, 4);
const exemples: ExerciceParametre[] = [
  { type: 'nommer-note', params: { cle: 'sol', notes: [lireNote('sol3'), lireNote('mi3')] } },
  {
    type: 'placer-note',
    params: { cle: 'sol', notes: [lireNote('sol3')], positions: { min: 0, max: 4 } },
  },
  { type: 'toucher-ligne', params: { genres: ['ligne', 'interligne'] } },
  { type: 'monte-descend', params: { cle: 'sol', notes: [lireNote('mi3'), lireNote('sol3')] } },
  { type: 'pulsation', params: { tempos: [60], temps: 8 } },
  {
    type: 'frapper-rythme',
    params: { chiffrage: QUATRE, mesures: 1, figures: ['noire', 'soupir'], tempos: [60] },
  },
  {
    type: 'choisir-rythme',
    params: {
      chiffrage: QUATRE,
      mesures: 1,
      figures: ['blanche', 'noire'],
      tempos: [60],
      choix: 2,
    },
  },
];

describe('competencesDe', () => {
  it('liste les compétences que chaque exercice peut entraîner, sans doublon', () => {
    expect(exemples.map(competencesDe)).toEqual([
      ['note:sol:67', 'note:mi:64'],
      ['note:sol:67'],
      ['portee:lignes', 'portee:interlignes'],
      ['portee:sens'],
      ['rythme:pulsation'],
      ['rythme:noire', 'rythme:soupir'],
      ['rythme:blanche', 'rythme:noire'],
    ]);
    expect(
      competencesDe({
        type: 'nommer-note',
        params: { cle: 'sol', notes: [lireNote('sol3'), lireNote('sol3')] },
      }),
    ).toEqual(['note:sol:67']);
  });
});

describe('genererQuestion', () => {
  it('confie chaque type à son générateur, graine comprise', () => {
    for (const exercice of exemples) {
      const question = genererQuestion(exercice, 5);
      expect(question.type).toBe(exercice.type);
      expect(genererQuestion(exercice, 5)).toEqual(question);
    }
  });
});
