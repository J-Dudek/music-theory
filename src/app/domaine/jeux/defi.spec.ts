import { describe, expect, it } from 'vitest';
import type { ExerciceParametre, Question } from '../exercices/registre';
import { lireNote } from '../notes/hauteur';
import { memeQuestion } from '../seance/composer';
import { composerDefi, defisReleves, Famille, familleDe, questionsDuDefi } from './defi';

const nommer = (...notes: string[]): ExerciceParametre => ({
  type: 'nommer-note',
  params: { cle: 'sol', notes: notes.map(lireNote) },
});
const lignes: ExerciceParametre = { type: 'toucher-ligne', params: { genres: ['ligne'] } };
const sens: ExerciceParametre = {
  type: 'monte-descend',
  params: { cle: 'sol', notes: ['mi3', 'sol3', 'si3'].map(lireNote) },
};
const piano: ExerciceParametre = {
  type: 'clavier',
  params: { variante: 'vers-clavier', cle: 'sol', notes: ['do3', 'mi3', 'sol3'].map(lireNote) },
};
const valeurs: ExerciceParametre = {
  type: 'valeurs',
  params: { variante: 'temps', figures: ['ronde', 'blanche', 'noire'], choix: 3 },
};
const pulsation: ExerciceParametre = {
  type: 'pulsation',
  params: { tempos: [80], temps: 8 },
};
const APPRIS = [lignes, sens, nommer('sol3', 'mi3'), piano, valeurs, nommer('do3', 'la3', 'si3')];

const jouer = (jour: number, appris: readonly ExerciceParametre[], nombre: number): Question[] => {
  const questions = questionsDuDefi(composerDefi(jour, appris));
  return Array.from({ length: nombre }, () => questions.next().value);
};

describe('défi du jour', () => {
  it('ne retient que ce qui se répond d’un geste, sans écouter', () => {
    expect(familleDe(pulsation)).toBeNull();
    expect(
      familleDe({
        type: 'symbole',
        params: { sens: 'entendre', symboles: ['piano', 'forte'], choix: 2 },
      }),
    ).toBeNull();
    expect(
      familleDe({
        type: 'symbole',
        params: { sens: 'lire', symboles: ['piano', 'forte'], choix: 2 },
      }),
    ).toBe<Famille>('symboles');
    expect(
      familleDe({ type: 'nommer-note', params: { cle: 'fa', notes: [lireNote('fa2')] } }),
    ).toBe<Famille>('cle-de-fa');
  });

  it('pose les mêmes questions toute la journée, d’autres le lendemain', () => {
    expect(jouer(20_000, APPRIS, 30)).toEqual(jouer(20_000, APPRIS, 30));
    expect(jouer(20_000, APPRIS, 30)).not.toEqual(jouer(20_001, APPRIS, 30));
    expect(composerDefi(20_000, APPRIS).leconId).toBe('defi-jour.20000');
  });

  it('change de vedette chaque jour', () => {
    const vedettes = Array.from({ length: 12 }, (_, j) => composerDefi(20_000 + j, APPRIS).vedette);
    vedettes.slice(1).forEach((v, i) => expect(v).not.toBe(vedettes[i]));
    expect(new Set(vedettes)).toEqual(new Set<Famille>(['notes', 'piano', 'valeurs']));
  });

  it('mélange les familles dès les premières questions, avec une vedette', () => {
    for (let jour = 0; jour < 30; jour++) {
      const types = jouer(jour, APPRIS, 24).map((q) => q.type);
      expect(new Set(types.slice(0, 8)).size).toBeGreaterThanOrEqual(2);
      expect(new Set(types)).toEqual(new Set(['nommer-note', 'clavier', 'valeurs']));
      const comptes = [...new Set(types)].map((t) => types.filter((x) => x === t).length);
      expect(Math.max(...comptes)).toBe(12);
    }
  });

  it('ne demande que des notes apprises, les plus récentes en fin de partie', () => {
    const apprises = new Set(['sol3', 'mi3', 'do3', 'la3', 'si3'].map((n) => lireNote(n).midi));
    const recentes = new Set(['do3', 'la3', 'si3'].map((n) => lireNote(n).midi));
    for (let jour = 0; jour < 30; jour++) {
      const midis = jouer(jour, [nommer('sol3', 'mi3'), nommer('do3', 'la3', 'si3')], 30).map(
        (q) => (q.type === 'nommer-note' ? q.note.midi : -1),
      );
      expect(midis.every((m) => apprises.has(m))).toBe(true);
      expect(midis.slice(0, 8).some((m) => recentes.has(m))).toBe(false);
      expect(midis.slice(16).some((m) => recentes.has(m))).toBe(true);
    }
  });

  it('garde les tout premiers exercices tant qu’il n’y a pas mieux', () => {
    const types = new Set(jouer(3, [lignes, sens, nommer('sol3', 'mi3')], 24).map((q) => q.type));
    expect(types).toEqual(new Set(['toucher-ligne', 'monte-descend', 'nommer-note']));
  });

  it('ne répète pas une question deux fois de suite, même avec une seule famille', () => {
    for (let jour = 0; jour < 30; jour++) {
      const suite = jouer(jour, [nommer('sol3', 'mi3')], 30);
      expect(suite.some((q, i) => i > 0 && memeQuestion(q, suite[i - 1] as Question))).toBe(false);
    }
  });

  it('reste jouable sans aucune leçon faite', () => {
    expect(new Set(jouer(1, [pulsation], 8).map((q) => q.type))).toEqual(
      new Set(['toucher-ligne']),
    );
  });

  it('un défi rejoué dix fois reste un seul défi relevé', () => {
    const partie = (id: string, leconId: string) => ({
      id,
      leconId,
      debutMs: 0,
      dureeS: 60,
      versionContenu: 1,
      resultats: [],
    });
    const [a, b] = [composerDefi(1, APPRIS).leconId, composerDefi(2, APPRIS).leconId];
    expect(
      defisReleves([partie('1', a), partie('2', a), partie('3', b), partie('4', 'course.sol')]),
    ).toBe(2);
    expect(defisReleves([])).toBe(0);
  });
});
