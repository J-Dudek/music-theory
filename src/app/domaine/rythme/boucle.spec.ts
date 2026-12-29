import { describe, expect, it } from 'vitest';
import { bouclerTempo, DEPART_BOUCLE } from './boucle';

const suite = (bpm: number, cible: number, essais: readonly boolean[]) =>
  essais.reduce<ReturnType<typeof bouclerTempo>>(
    (etat, reussi) => (etat.suite === 'continue' ? bouclerTempo(etat, reussi, cible) : etat),
    { ...DEPART_BOUCLE, bpm, suite: 'continue' },
  );

describe('bouclerTempo', () => {
  it('accélère un peu à chaque réussite, sans dépasser la cible', () => {
    expect(suite(60, 90, [true])).toMatchObject({ bpm: 65, suite: 'continue' });
    expect(suite(60, 90, [true, true])).toMatchObject({ bpm: 70 });
    expect(suite(88, 90, [true])).toMatchObject({ bpm: 90, suite: 'continue' });
  });

  it('s’arrête quand le passage est réussi à la cible', () => {
    expect(suite(85, 90, [true, true])).toMatchObject({ bpm: 90, suite: 'atteint' });
    expect(suite(100, 90, [true])).toMatchObject({ bpm: 100, suite: 'atteint' });
  });

  it('garde le tempo après un raté, ralentit après deux de suite', () => {
    expect(suite(60, 90, [false])).toMatchObject({ bpm: 60, suite: 'continue' });
    expect(suite(60, 90, [false, false])).toMatchObject({ bpm: 55, suite: 'continue' });
    expect(suite(60, 90, [false, true, false])).toMatchObject({ bpm: 65 });
  });

  it('propose une pause après quatre ratés de suite, et ne descend pas sous le minimum', () => {
    expect(suite(60, 90, [false, false, false, false])).toMatchObject({ suite: 'pause' });
    expect(suite(20, 90, [false, false])).toMatchObject({ bpm: 20 });
  });
});
