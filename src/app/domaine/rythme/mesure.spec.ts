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
