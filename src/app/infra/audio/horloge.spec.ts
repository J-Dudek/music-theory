import { describe, expect, it } from 'vitest';
import { ContexteHorloge, lireRepere, versTempsAudio } from './horloge';

function contexte(partiel: Partial<ContexteHorloge>): ContexteHorloge {
  return { currentTime: 0, baseLatency: 0, outputLatency: 0, ...partiel } as ContexteHorloge;
}

describe('lireRepere', () => {
  it('utilise getOutputTimestamp quand il est disponible', () => {
    const ctx = contexte({
      currentTime: 10.2,
      getOutputTimestamp: () => ({ contextTime: 10, performanceTime: 5000 }),
    });

    expect(lireRepere(ctx, 5050)).toEqual({ contextTime: 10, performanceTime: 5000 });
  });

  it('se replie sur currentTime moins la latence de sortie quand le repère est vide', () => {
    const ctx = contexte({
      currentTime: 3,
      outputLatency: 0.04,
      baseLatency: 0.01,
      getOutputTimestamp: () => ({ contextTime: 0, performanceTime: 0 }),
    });

    expect(lireRepere(ctx, 800)).toEqual({ contextTime: 2.96, performanceTime: 800 });
  });

  it.each([
    ['en avance sur le son', 12],
    ['figé depuis plus d’une seconde', 7],
  ])('écarte un repère %s', (_, contextTime) => {
    const ctx = contexte({
      currentTime: 10,
      outputLatency: 0.04,
      getOutputTimestamp: () => ({ contextTime, performanceTime: 5000 }),
    });

    expect(lireRepere(ctx, 5000)).toEqual({ contextTime: 9.96, performanceTime: 5000 });
  });

  it('garde un repère ancien mais cohérent, et le retard d’un casque Bluetooth', () => {
    const lire = (contextTime: number, performanceTime: number) =>
      lireRepere(
        contexte({
          currentTime: 10,
          getOutputTimestamp: () => ({ contextTime, performanceTime }),
        }),
        5000,
      );

    expect(lire(7.95, 3000)).toEqual({ contextTime: 7.95, performanceTime: 3000 });
    expect(lire(9.6, 5000)).toEqual({ contextTime: 9.6, performanceTime: 5000 });
  });

  it('se replie sur la latence de base sans getOutputTimestamp ni latence de sortie', () => {
    const ctx = contexte({ currentTime: 3, baseLatency: 0.01 });

    expect(lireRepere(ctx, 800)).toEqual({ contextTime: 2.99, performanceTime: 800 });
  });
});

describe('versTempsAudio', () => {
  it('décale l’horodatage d’un événement dans l’horloge audio', () => {
    const repere = { contextTime: 10, performanceTime: 5000 };

    expect(versTempsAudio(5250, repere)).toBe(10.25);
    expect(versTempsAudio(4900, repere)).toBeCloseTo(9.9, 10);
  });
});
