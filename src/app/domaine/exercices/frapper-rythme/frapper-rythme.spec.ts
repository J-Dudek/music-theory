import { describe, expect, it } from 'vitest';
import { NOIRE } from '../../rythme/duree';
import { evenementDe, evenementsDe, Figure } from '../../rythme/figures';
import { attaques, chiffrage, decouperEnMesures } from '../../rythme/mesure';
import { frapperRythme, ParamsFrapperRythme, QuestionFrapperRythme } from './frapper-rythme';

const params: ParamsFrapperRythme = {
  chiffrage: chiffrage(4, 4),
  mesures: 2,
  figures: ['ronde', 'blanche', 'noire', 'soupir'],
  tempos: [60, 72],
};

describe('frapperRythme.generer', () => {
  it('donne un rythme valide, une mesure d’amorce et les instants à frapper, sur 1 000 graines', () => {
    for (let graine = 0; graine < 1000; graine++) {
      const q = frapperRythme.generer(params, graine);
      expect(decouperEnMesures(q.evenements, q.chiffrage).ok).toBe(true);
      expect(params.tempos).toContain(q.bpm);
      const periode = 60000 / q.bpm;
      // 4 temps d'amorce puis 2 mesures de 4 temps.
      expect(q.clicsMs).toHaveLength(12);
      expect(q.attendusMs).toEqual(
        attaques(q.evenements, { bpm: q.bpm, unite: NOIRE, debutMs: 4 * periode }),
      );
    }
  });

  it('rejoue la même question pour la même graine', () => {
    expect(frapperRythme.generer(params, 8)).toEqual(frapperRythme.generer(params, 8));
  });

  it('refuse une liste de tempos vide', () => {
    expect(() => frapperRythme.generer({ ...params, tempos: [] }, 1)).toThrow(RangeError);
  });
});

describe('frapperRythme.corriger', () => {
  // noire, noire, soupir, noire à 60 bpm, après 4 temps d'amorce.
  const figures: Figure[] = ['noire', 'noire', 'soupir', 'noire'];
  const evenements = figures.map((f) => evenementDe(f));
  const question: QuestionFrapperRythme = {
    type: 'frapper-rythme',
    chiffrage: chiffrage(4, 4),
    battus: [4, 4],
    evenements,
    bpm: 60,
    clicsMs: [0, 1000, 2000, 3000, 4000, 5000, 6000, 7000],
    attendusMs: [4000, 5000, 7000],
  };
  const reponse = (frappesMs: number[]) => ({ frappesMs, compensationMs: 0, toleranceMs: 150 });

  it('réussit chaque figure quand tout est juste', () => {
    expect(frapperRythme.corriger(question, reponse([4010, 4990, 7020]))).toEqual({
      score: 1,
      competences: [
        { id: 'rythme:noire', reussi: true },
        { id: 'rythme:soupir', reussi: true },
      ],
    });
  });

  it('fait échouer le soupir quand on frappe pendant le silence', () => {
    const resultat = frapperRythme.corriger(question, reponse([4000, 5000, 6000, 7000]));
    expect(resultat.score).toBeCloseTo(3 / 4);
    expect(resultat.competences).toEqual([
      { id: 'rythme:noire', reussi: true },
      { id: 'rythme:soupir', reussi: false },
    ]);
  });

  it('ignore les appuis de l’amorce, pas ceux d’un silence écrit au début', () => {
    expect(
      frapperRythme.corriger(question, reponse([1000, 3000, 3600, 4000, 5000, 7000])).score,
    ).toBe(1);
    const silence = {
      ...question,
      evenements: (['soupir', 'noire', 'noire', 'noire'] as const).map((f) => evenementDe(f)),
      attendusMs: [5000, 6000, 7000],
    };
    const resultat = frapperRythme.corriger(silence, reponse([3000, 4000, 5000, 6000, 7000]));
    expect(resultat.score).toBeCloseTo(3 / 4);
    expect(resultat.competences).toContainEqual({ id: 'rythme:soupir', reussi: false });
  });

  it('fait échouer la noire sous 80 % de noires justes', () => {
    const resultat = frapperRythme.corriger(question, reponse([4000, 7000]));
    expect(resultat.score).toBeCloseTo(2 / 3);
    expect(resultat.competences[0]).toEqual({ id: 'rythme:noire', reussi: false });
  });

  it('tient compte de la compensation pour situer le silence', () => {
    const resultat = frapperRythme.corriger(question, {
      frappesMs: [4100, 5100, 7100],
      compensationMs: 100,
      toleranceMs: 150,
    });
    expect(resultat.score).toBe(1);
  });
});

describe('frapperRythme.corriger, cellules et liaisons', () => {
  // 2/4 à 60 : | demi-soupir croche, noire~ | noire, soupir |, amorce de 2 temps.
  const evenements = [
    ...evenementsDe('demi-soupir'),
    { ...evenementDe('noire'), lieeASuivante: true },
    evenementDe('noire'),
    evenementDe('soupir'),
  ];
  const q = frapperRythme.generer(
    { chiffrage: chiffrage(2, 4), mesures: 2, figures: ['noire'], tempos: [60] },
    1,
  );
  const question: QuestionFrapperRythme = { ...q, evenements, attendusMs: [2500, 3000] };
  const reponse = (frappesMs: number[]) => ({ frappesMs, compensationMs: 0, toleranceMs: 150 });

  it('réussit la liaison quand la note liée n’est pas refrappée', () => {
    expect(frapperRythme.corriger(question, reponse([2500, 3000])).competences).toEqual([
      { id: 'rythme:demi-soupir', reussi: true },
      { id: 'rythme:noire', reussi: true },
      { id: 'rythme:soupir', reussi: true },
      { id: 'rythme:liaison', reussi: true },
    ]);
  });

  it('fait échouer la liaison refrappée et le demi-soupir frappé sur le temps', () => {
    const resultat = frapperRythme.corriger(question, reponse([2000, 2500, 3000, 4000]));
    expect(resultat.competences).toContainEqual({ id: 'rythme:liaison', reussi: false });
    expect(resultat.competences).toContainEqual({ id: 'rythme:demi-soupir', reussi: false });
  });
});

describe('frapperRythme à 6/8', () => {
  const q = frapperRythme.generer(
    { chiffrage: chiffrage(6, 8), mesures: 1, figures: ['trois-croches'], tempos: [60] },
    1,
  );

  it('bat deux temps par mesure et place trois croches par temps', () => {
    expect(q.clicsMs).toEqual([0, 1000, 2000, 3000]);
    expect(q.attendusMs.map(Math.round)).toEqual([2000, 2333, 2667, 3000, 3333, 3667]);
  });

  it('attribue les frappes à la bonne figure', () => {
    const { score, competences } = frapperRythme.corriger(q, {
      frappesMs: q.attendusMs,
      compensationMs: 0,
      toleranceMs: 90,
    });
    expect(score).toBe(1);
    expect(competences).toEqual([{ id: 'rythme:trois-croches', reussi: true }]);
  });
});

describe('frapperRythme avec changements de mesure', () => {
  const params = {
    chiffrage: chiffrage(2, 4),
    autres: [chiffrage(3, 4)],
    mesures: 3,
    figures: ['noire', 'deux-croches'] as const,
    tempos: [60],
  };

  it('change au moins une fois de mesure, et bat le bon nombre de temps', () => {
    for (let graine = 0; graine < 1000; graine++) {
      const q = frapperRythme.generer(params, graine);
      expect(q.changements?.length).toBeGreaterThanOrEqual(1);
      expect(
        decouperEnMesures(q.evenements, q.chiffrage, { changements: q.changements }),
      ).toMatchObject({ ok: true });
      expect(q.battus).toHaveLength(4);
      expect(new Set(q.battus.slice(1)).size).toBe(2);
      expect(q.clicsMs).toHaveLength(q.battus.reduce((a, b) => a + b, 0));
    }
  });

  it('entraîne la compétence, et refuse une seule mesure', () => {
    const q = frapperRythme.generer(params, 1);
    const { score, competences } = frapperRythme.corriger(q, {
      frappesMs: q.attendusMs,
      compensationMs: 0,
      toleranceMs: 90,
    });
    expect(score).toBe(1);
    expect(competences.at(-1)).toEqual({ id: 'rythme:changement-mesure', reussi: true });
    expect(() => frapperRythme.generer({ ...params, mesures: 1 }, 1)).toThrow(RangeError);
  });
});
