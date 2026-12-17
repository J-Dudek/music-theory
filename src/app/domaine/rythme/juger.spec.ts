import { describe, expect, it } from 'vitest';
import { calculerFenetre, juger, PARFAIT_MS } from './juger';

const PULSATION_80 = [0, 750, 1500, 2250];

describe('calculerFenetre', () => {
  it('garde la tolérance du niveau quand les notes sont espacées', () => {
    expect(calculerFenetre([0, 500, 1000], 150)).toBe(150);
  });

  it('se limite à 0,35 × le plus petit intervalle', () => {
    expect(calculerFenetre([0, 500, 750, 1250], 150)).toBe(87.5);
  });

  it('vaut la tolérance pour une note seule', () => {
    expect(calculerFenetre([1000], 120)).toBe(120);
  });
});

describe('juger', () => {
  const base = { attendus: PULSATION_80, compensationMs: 0, toleranceMs: 150 };

  it('juge parfaite une frappe exacte', () => {
    const jugement = juger({ ...base, frappes: [0] });

    expect(jugement.notes[0]).toEqual({
      attenduMs: 0,
      frappeMs: 0,
      ecartMs: 0,
      verdict: 'parfait',
    });
  });

  it('place la limite du parfait à 60 ms, incluse', () => {
    const jugement = juger({ ...base, frappes: [PARFAIT_MS, 750 + PARFAIT_MS + 1] });

    expect(jugement.notes.map((n) => n.verdict).slice(0, 2)).toEqual(['parfait', 'bon']);
  });

  it('accepte une frappe en avance dans la fenêtre et garde le signe de l’écart', () => {
    const jugement = juger({ ...base, frappes: [750 - 100] });

    expect(jugement.notes[1]).toEqual({
      attenduMs: 750,
      frappeMs: 650,
      ecartMs: -100,
      verdict: 'bon',
    });
  });

  it('inclut la limite de la fenêtre et rejette au-delà', () => {
    const jugement = juger({ ...base, frappes: [150, 750 + 151] });

    expect(jugement.notes[0]?.verdict).toBe('bon');
    expect(jugement.notes[1]?.verdict).toBe('oubliee');
    expect(jugement.enTrop).toEqual([901]);
  });

  it('retire la compensation de l’appareil avant de juger', () => {
    const jugement = juger({ ...base, compensationMs: 80, frappes: [80, 750 + 80 + 200] });

    expect(jugement.notes[0]).toMatchObject({ ecartMs: 0, verdict: 'parfait' });
    expect(jugement.notes[1]?.verdict).toBe('oubliee');
  });

  it('compte une note sans frappe comme oubliée', () => {
    const jugement = juger({ ...base, frappes: [0, 1500, 2250] });

    expect(jugement.notes[1]).toEqual({
      attenduMs: 750,
      frappeMs: null,
      ecartMs: null,
      verdict: 'oubliee',
    });
    expect(jugement.oubliees).toBe(1);
  });

  it('associe à une note la frappe la plus proche et compte les autres en trop', () => {
    const jugement = juger({ ...base, frappes: [-90, 20, 110] });

    expect(jugement.notes[0]).toMatchObject({ frappeMs: 20, verdict: 'parfait' });
    expect(jugement.enTrop).toEqual([-90, 110]);
  });

  it('départage deux frappes à égale distance au profit de la première', () => {
    const jugement = juger({ ...base, frappes: [30, -30] });

    expect(jugement.notes[0]?.frappeMs).toBe(-30);
    expect(jugement.enTrop).toEqual([30]);
  });

  it('ne rattache jamais une frappe à deux notes', () => {
    const attendus = [0, 100, 200, 300];
    const jugement = juger({ attendus, compensationMs: 0, toleranceMs: 150, frappes: [50, 150] });

    expect(jugement.fenetreMs).toBe(35);
    expect(jugement.notes.every((n) => n.verdict === 'oubliee')).toBe(true);
    expect(jugement.enTrop).toEqual([50, 150]);
  });

  it('ramène le seuil du parfait à la fenêtre quand elle est plus étroite', () => {
    const jugement = juger({
      attendus: [0, 100],
      compensationMs: 0,
      toleranceMs: 150,
      frappes: [-35, 136],
    });

    expect(jugement.notes.map((n) => n.verdict)).toEqual(['parfait', 'oubliee']);
  });

  it('juge de la même façon quel que soit l’ordre des frappes', () => {
    const frappes = [2240, 10, 760, 1530];
    const dansLOrdre = juger({ ...base, frappes: [...frappes].sort((a, b) => a - b) });

    expect(juger({ ...base, frappes })).toEqual(dansLOrdre);
  });

  it('compte les réussites et calcule le taux', () => {
    const jugement = juger({ ...base, frappes: [0, 790, 1500 + 400, 2250 - 120, 3000] });

    expect(jugement.reussies).toBe(3);
    expect(jugement.oubliees).toBe(1);
    expect(jugement.enTrop).toEqual([1900, 3000]);
    expect(jugement.taux).toBe(0.75);
  });

  it('refuse un rythme sans note', () => {
    expect(() => juger({ ...base, attendus: [], frappes: [0] })).toThrow(RangeError);
  });

  it('refuse des instants attendus qui ne sont pas strictement croissants', () => {
    expect(() => juger({ ...base, attendus: [0, 500, 500], frappes: [] })).toThrow(RangeError);
    expect(() => juger({ ...base, attendus: [500, 0], frappes: [] })).toThrow(RangeError);
  });

  it('refuse une tolérance négative ou nulle', () => {
    expect(() => juger({ ...base, toleranceMs: 0, frappes: [] })).toThrow(RangeError);
  });
});
