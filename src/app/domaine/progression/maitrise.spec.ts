import { describe, expect, it } from 'vitest';
import {
  Essai,
  estMaitrisee,
  exactitudeRecente,
  maitrise,
  poidsTirage,
  rapidite,
  SEUIL_MAITRISE,
} from './maitrise';

const ok = (tempsMs?: number): Essai =>
  tempsMs === undefined ? { reussi: true } : { reussi: true, tempsMs };
const ko = (tempsMs?: number): Essai =>
  tempsMs === undefined ? { reussi: false } : { reussi: false, tempsMs };

describe('exactitudeRecente', () => {
  it('vaut 0 sans essai', () => {
    expect(exactitudeRecente([])).toBe(0);
  });

  it('vaut 1 ou 0 quand tout est réussi ou raté', () => {
    expect(exactitudeRecente([ok(), ok(), ok()])).toBe(1);
    expect(exactitudeRecente([ko(), ko()])).toBe(0);
  });

  it('donne plus de poids aux essais récents (du plus ancien au plus récent)', () => {
    expect(exactitudeRecente([ko(), ok()])).toBeCloseTo(2 / 3);
    expect(exactitudeRecente([ok(), ko()])).toBeCloseTo(1 / 3);
  });

  it('ne garde que les 20 derniers essais', () => {
    const essais = [
      ...Array.from({ length: 30 }, () => ko()),
      ...Array.from({ length: 20 }, () => ok()),
    ];
    expect(exactitudeRecente(essais)).toBe(1);
  });
});

describe('rapidite', () => {
  it('vaut 1 jusqu’à 1,5 s et 0 à partir de 5 s', () => {
    expect(rapidite(800)).toBe(1);
    expect(rapidite(1500)).toBe(1);
    expect(rapidite(5000)).toBe(0);
    expect(rapidite(9000)).toBe(0);
  });

  it('décroît linéairement entre les deux', () => {
    expect(rapidite(3250)).toBeCloseTo(0.5);
  });
});

describe('maitrise', () => {
  it('mêle exactitude (70 %) et rapidité des réussites (30 %)', () => {
    expect(maitrise([ok(1000), ok(1200), ok(900)], { avecTemps: true })).toBeCloseTo(1);
    expect(maitrise([ok(5000), ok(6000)], { avecTemps: true })).toBeCloseTo(0.7);
    // Un échec rapide ne compte pas comme de la rapidité.
    expect(maitrise([ko(800), ok(3250)], { avecTemps: true })).toBeCloseTo(
      0.7 * (2 / 3) + 0.3 * 0.5,
    );
  });

  it('prend la médiane des temps récents', () => {
    expect(maitrise([ok(1000), ok(3250), ok(9000)], { avecTemps: true })).toBeCloseTo(0.7 + 0.15);
  });

  it('se limite à l’exactitude sans temps (mode Enfant) ou sans temps mesuré', () => {
    expect(maitrise([ok(9000), ok(9000)], { avecTemps: false })).toBe(1);
    expect(maitrise([ok(), ko()], { avecTemps: true })).toBeCloseTo(1 / 3);
  });

  it('compte une rapidité nulle quand aucune réussite n’est chronométrée', () => {
    expect(maitrise([ko(900), ok()], { avecTemps: true })).toBeCloseTo(0.7 * (2 / 3));
  });

  it('vaut 0 sans essai', () => {
    expect(maitrise([], { avecTemps: true })).toBe(0);
  });
});

describe('poidsTirage', () => {
  it('favorise les compétences fragiles et oubliées', () => {
    expect(poidsTirage(1, 0)).toBeCloseTo(0.1);
    expect(poidsTirage(0, 0)).toBeCloseTo(1.1);
    expect(poidsTirage(0.5, 4)).toBeCloseTo(0.8);
  });

  it('plafonne le bonus d’oubli à 0,5', () => {
    expect(poidsTirage(1, 30)).toBeCloseTo(0.6);
  });

  it('refuse une maîtrise hors de [0, 1] ou des jours négatifs', () => {
    expect(() => poidsTirage(1.2, 0)).toThrow(RangeError);
    expect(() => poidsTirage(-0.1, 0)).toThrow(RangeError);
    expect(() => poidsTirage(0.5, -1)).toThrow(RangeError);
  });
});

describe('estMaitrisee', () => {
  it('fixe le seuil à 0,8', () => {
    expect(SEUIL_MAITRISE).toBe(0.8);
    expect(estMaitrisee(0.8)).toBe(true);
    expect(estMaitrisee(0.79)).toBe(false);
  });
});
