import { describe, expect, it } from 'vitest';
import { calibrer, DISPERSION_MAX_CALIBRATION_MS, ecartsAuPlusProche } from './calibration';

describe('calibrer', () => {
  const clics = [0, 750, 1500, 2250, 3000];

  it('prend l’écart médian entre chaque frappe et le clic le plus proche', () => {
    const resultat = calibrer({ clics, frappes: [70, 830, 1560, 2330, 3090] });

    expect(resultat.ecarts).toEqual([70, 80, 60, 80, 90]);
    expect(resultat.compensationMs).toBe(80);
    expect(resultat.nombre).toBe(5);
  });

  it('résiste à une frappe aberrante', () => {
    const resultat = calibrer({ clics, frappes: [50, 800, 1550, 2250 + 360, 3050] });

    expect(resultat.compensationMs).toBe(50);
  });

  it('gère une compensation négative (frappes en avance)', () => {
    const resultat = calibrer({ clics, frappes: [-40, 710, 1460] });

    expect(resultat.compensationMs).toBe(-40);
  });

  it('mesure la dispersion des frappes', () => {
    expect(calibrer({ clics, frappes: [50, 800, 1550] }).dispersionMs).toBe(0);
    expect(calibrer({ clics, frappes: [40, 810] }).dispersionMs).toBe(10);
  });

  it('rattache une frappe au clic le plus proche, même hors de la série', () => {
    const resultat = calibrer({ clics, frappes: [-200, 3400] });

    expect(resultat.ecarts).toEqual([-200, 400]);
  });

  it('juge fiable une calibration dont la dispersion ne dépasse pas 40 ms', () => {
    expect(DISPERSION_MAX_CALIBRATION_MS).toBe(40);
    // Écarts −40 et +40 : écart-type de 40 ms tout juste.
    expect(calibrer({ clics, frappes: [-40, 790] }).fiable).toBe(true);
    expect(calibrer({ clics, frappes: [50, 800, 1550] }).fiable).toBe(true);
  });

  it('juge peu fiable une calibration trop irrégulière', () => {
    // Écarts −41 et +41 : écart-type de 41 ms.
    expect(calibrer({ clics, frappes: [-41, 791] }).fiable).toBe(false);
  });

  it('accepte un autre seuil de dispersion', () => {
    expect(calibrer({ clics, frappes: [40, 810] }, { dispersionMaxMs: 5 }).fiable).toBe(false);
    expect(calibrer({ clics, frappes: [40, 810] }, { dispersionMaxMs: 10 }).fiable).toBe(true);
  });

  it('refuse un seuil de dispersion négatif', () => {
    expect(() => calibrer({ clics, frappes: [40] }, { dispersionMaxMs: -1 })).toThrow(RangeError);
  });

  it('refuse une calibration sans frappe ou sans clic', () => {
    expect(() => calibrer({ clics, frappes: [] })).toThrow(RangeError);
    expect(() => calibrer({ clics: [], frappes: [10] })).toThrow(RangeError);
  });
});

describe('ecartsAuPlusProche', () => {
  it('mesure chaque instant par rapport au repère le plus proche', () => {
    expect(ecartsAuPlusProche([0, 500, 1000], [-30, 480, 760, 1100])).toEqual([
      -30, -20, -240, 100,
    ]);
  });

  it('renvoie une liste vide sans instant', () => {
    expect(ecartsAuPlusProche([0, 500], [])).toEqual([]);
  });

  it('refuse de mesurer sans repère', () => {
    expect(() => ecartsAuPlusProche([], [10])).toThrow(RangeError);
  });
});
