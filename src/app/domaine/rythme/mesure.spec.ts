import { describe, expect, it } from 'vitest';
import { hauteur } from '../notes/hauteur';
import { BLANCHE, CROCHE, Duree, duree, NOIRE, pointee, RONDE } from './duree';
import {
  attaques,
  chiffrage,
  decouperEnMesures,
  dureeMesure,
  estCompose,
  Evenement,
  pulsationDe,
  situerTemps,
  sonsTenus,
  tempsBattus,
} from './mesure';

const SI = hauteur('si', 3);
const n = (d: Duree, lieeASuivante?: boolean): Evenement =>
  lieeASuivante
    ? { type: 'note', hauteur: SI, duree: d, lieeASuivante }
    : { type: 'note', hauteur: SI, duree: d };
const s = (d: Duree): Evenement => ({ type: 'silence', duree: d });

describe('chiffrage', () => {
  it('donne la durée d’une mesure', () => {
    expect(dureeMesure(chiffrage(4, 4))).toEqual(RONDE);
    expect(dureeMesure(chiffrage(3, 4))).toEqual(duree(3, 4));
    expect(dureeMesure(chiffrage(6, 8))).toEqual(duree(3, 4));
    expect(dureeMesure(chiffrage(2, 2))).toEqual(RONDE);
  });

  it('refuse un chiffrage impossible', () => {
    expect(() => chiffrage(0, 4)).toThrow(RangeError);
    expect(() => chiffrage(3, 5)).toThrow(RangeError);
    expect(() => chiffrage(2.5, 4)).toThrow(RangeError);
  });
});

describe('decouperEnMesures', () => {
  it('range les événements mesure par mesure', () => {
    const resultat = decouperEnMesures(
      [n(NOIRE), n(NOIRE), s(NOIRE), n(NOIRE), n(BLANCHE), n(BLANCHE)],
      chiffrage(4, 4),
    );
    expect(resultat).toEqual({
      ok: true,
      mesures: [
        [n(NOIRE), n(NOIRE), s(NOIRE), n(NOIRE)],
        [n(BLANCHE), n(BLANCHE)],
      ],
    });
  });

  it('signale une dernière mesure incomplète', () => {
    const resultat = decouperEnMesures([n(RONDE), n(BLANCHE)], chiffrage(4, 4));
    expect(resultat).toEqual({ ok: false, mesure: 2, raison: 'incomplete' });
  });

  it('signale une figure qui dépasse la barre de mesure', () => {
    const resultat = decouperEnMesures([n(pointee(BLANCHE)), n(BLANCHE)], chiffrage(4, 4));
    expect(resultat).toEqual({ ok: false, mesure: 1, raison: 'debordement' });
  });

  it('accepte une anacrouse déclarée', () => {
    const resultat = decouperEnMesures([n(NOIRE), n(pointee(BLANCHE))], chiffrage(3, 4), {
      anacrouse: NOIRE,
    });
    expect(resultat).toEqual({ ok: true, mesures: [[n(NOIRE)], [n(pointee(BLANCHE))]] });
  });

  it('avec une anacrouse, la dernière mesure peut lui laisser sa place', () => {
    const c = chiffrage(3, 4);
    const evenements = [n(NOIRE), n(pointee(BLANCHE)), n(BLANCHE)];
    expect(decouperEnMesures(evenements, c, { anacrouse: NOIRE })).toEqual({
      ok: true,
      mesures: [[n(NOIRE)], [n(pointee(BLANCHE))], [n(BLANCHE)]],
    });
    const tropCourte = [n(NOIRE), n(pointee(BLANCHE)), n(NOIRE)];
    expect(decouperEnMesures(tropCourte, c, { anacrouse: NOIRE })).toMatchObject({ ok: false });
  });

  it('change de mesure en cours de route', () => {
    const changements = [{ mesure: 2, chiffrage: chiffrage(3, 4) }];
    const evenements = [n(BLANCHE), n(pointee(BLANCHE)), n(pointee(BLANCHE))];
    expect(decouperEnMesures(evenements, chiffrage(2, 4), { changements })).toEqual({
      ok: true,
      mesures: evenements.map((e) => [e]),
    });
    // L'anacrouse ne compte pas : la mesure 2 est la deuxième mesure pleine.
    const avecLevee = [n(NOIRE), n(BLANCHE), n(pointee(BLANCHE))];
    expect(
      decouperEnMesures(avecLevee, chiffrage(2, 4), { anacrouse: NOIRE, changements }),
    ).toMatchObject({ ok: true });
  });

  it('refuse un changement où le temps n’a plus la même durée', () => {
    expect(() =>
      decouperEnMesures([n(BLANCHE)], chiffrage(2, 4), {
        changements: [{ mesure: 2, chiffrage: chiffrage(6, 8) }],
      }),
    ).toThrow(RangeError);
  });

  it('refuse une anacrouse nulle ou plus longue qu’une mesure', () => {
    expect(() => decouperEnMesures([], chiffrage(3, 4), { anacrouse: RONDE })).toThrow(RangeError);
    expect(() => decouperEnMesures([], chiffrage(3, 4), { anacrouse: duree(0, 1) })).toThrow(
      RangeError,
    );
  });

  it('refuse une suite vide', () => {
    expect(decouperEnMesures([], chiffrage(4, 4))).toEqual({
      ok: false,
      mesure: 1,
      raison: 'incomplete',
    });
  });
});

describe('attaques', () => {
  const tempo = { bpm: 60, unite: NOIRE };

  it('donne l’instant de chaque note à frapper, sans les silences', () => {
    expect(attaques([n(NOIRE), n(NOIRE), s(NOIRE), n(NOIRE)], tempo)).toEqual([0, 1000, 3000]);
  });

  it('ne refrappe pas une note liée', () => {
    expect(attaques([n(BLANCHE, true), n(NOIRE), n(NOIRE)], tempo)).toEqual([0, 3000]);
  });

  it('part de l’instant de début demandé', () => {
    expect(attaques([n(CROCHE), n(CROCHE), n(NOIRE)], { ...tempo, debutMs: 500 })).toEqual([
      500, 1000, 1500,
    ]);
  });

  it('refuse une liaison vers un silence, une autre note ou rien', () => {
    expect(() => attaques([n(NOIRE, true), s(NOIRE)], tempo)).toThrow(RangeError);
    expect(() => attaques([n(NOIRE, true)], tempo)).toThrow(RangeError);
    const autre: Evenement = { type: 'note', hauteur: hauteur('do', 4), duree: NOIRE };
    expect(() => attaques([n(NOIRE, true), autre], tempo)).toThrow(RangeError);
  });
});

describe('pulsationDe', () => {
  it('bat la noire dans les mesures simples', () => {
    expect(pulsationDe(chiffrage(4, 4))).toEqual({ temps: 4, unite: NOIRE });
    expect(pulsationDe(chiffrage(3, 4))).toEqual({ temps: 3, unite: NOIRE });
    expect(estCompose(chiffrage(3, 8))).toBe(false);
  });

  it('bat deux noires pointées à 6/8', () => {
    expect(estCompose(chiffrage(6, 8))).toBe(true);
    expect(pulsationDe(chiffrage(6, 8))).toEqual({ temps: 2, unite: pointee(NOIRE) });
    expect(pulsationDe(chiffrage(9, 8)).temps).toBe(3);
  });
});

describe('tempsBattus', () => {
  it('compte la mesure d’amorce, puis chaque mesure selon son chiffrage', () => {
    const changements = [
      { mesure: 2, chiffrage: chiffrage(3, 4) },
      { mesure: 3, chiffrage: chiffrage(2, 4) },
    ];
    expect(tempsBattus(chiffrage(2, 4), 4, { changements })).toEqual([2, 2, 3, 2, 2]);
    expect(tempsBattus(chiffrage(6, 8), 2)).toEqual([2, 2, 2]);
    // La mesure de l'anacrouse se bat en entier.
    expect(tempsBattus(chiffrage(3, 4), 2, { anacrouse: NOIRE })).toEqual([3, 3, 3]);
  });

  it('situe un clic dans sa mesure', () => {
    expect(situerTemps([2, 2, 3], 0)).toEqual({ temps: 2, rang: 0 });
    expect(situerTemps([2, 2, 3], 3)).toEqual({ temps: 2, rang: 1 });
    expect(situerTemps([2, 2, 3], 6)).toEqual({ temps: 3, rang: 2 });
    // Au-delà de la dernière mesure, on continue sur la même.
    expect(situerTemps([2, 3], 5)).toEqual({ temps: 3, rang: 0 });
  });
});

describe('sonsTenus', () => {
  const durees = (...arguments_: Parameters<typeof sonsTenus>) =>
    sonsTenus(...arguments_).map(({ debutMs, dureeMs }) => ({ debutMs, dureeMs }));
  const tempo = { bpm: 60, chiffrage: chiffrage(4, 4) };

  it('distingue une blanche d’une noire suivie d’un soupir', () => {
    expect(durees([n(BLANCHE), n(NOIRE)], tempo)).toEqual([
      { debutMs: 0, dureeMs: 2000 },
      { debutMs: 2000, dureeMs: 1000 },
    ]);
    expect(durees([n(NOIRE), s(NOIRE), n(NOIRE)], tempo)).toEqual([
      { debutMs: 0, dureeMs: 1000 },
      { debutMs: 2000, dureeMs: 1000 },
    ]);
  });

  it('fond une note liée dans la précédente', () => {
    expect(durees([n(NOIRE, true), n(BLANCHE), n(NOIRE)], tempo)).toEqual([
      { debutMs: 0, dureeMs: 3000 },
      { debutMs: 3000, dureeMs: 1000 },
    ]);
  });

  it('compte à la noire pointée en 6/8', () => {
    expect(durees([n(pointee(NOIRE))], { bpm: 60, chiffrage: chiffrage(6, 8) })).toEqual([
      { debutMs: 0, dureeMs: 1000 },
    ]);
  });
});
