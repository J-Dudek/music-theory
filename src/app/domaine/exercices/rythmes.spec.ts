import { describe, expect, it } from 'vitest';
import { creerHasard } from '../hasard/hasard';
import { chiffrage, decouperEnMesures } from '../rythme/mesure';
import { Figure, figureDe } from '../rythme/figures';
import { genererRythme, memeRythme } from './rythmes';

const QUATRE = chiffrage(4, 4);
const TROIS = chiffrage(3, 4);

describe('genererRythme', () => {
  it('remplit exactement chaque mesure, avec au moins une note, sur 1 000 graines', () => {
    const figures: Figure[] = ['ronde', 'blanche', 'noire', 'soupir'];
    for (let graine = 0; graine < 1000; graine++) {
      const rythme = genererRythme(creerHasard(graine), { chiffrage: QUATRE, mesures: 2, figures });
      const decoupage = decouperEnMesures(rythme, QUATRE);
      expect(decoupage.ok).toBe(true);
      if (!decoupage.ok) continue;
      expect(decoupage.mesures).toHaveLength(2);
      for (const mesure of decoupage.mesures) {
        expect(mesure.some((e) => e.type === 'note')).toBe(true);
      }
      for (const e of rythme) expect(figures).toContain(figureDe(e));
    }
  });

  it('fonctionne à 3/4 avec une blanche pointée', () => {
    const figures: Figure[] = ['blanche-pointee', 'blanche', 'noire', 'soupir'];
    for (let graine = 0; graine < 200; graine++) {
      const rythme = genererRythme(creerHasard(graine), { chiffrage: TROIS, mesures: 1, figures });
      expect(decouperEnMesures(rythme, TROIS).ok).toBe(true);
    }
  });

  it('rejoue le même rythme pour la même graine', () => {
    const p = { chiffrage: QUATRE, mesures: 2, figures: ['blanche', 'noire'] as Figure[] };
    expect(genererRythme(creerHasard(4), p)).toEqual(genererRythme(creerHasard(4), p));
  });

  it('refuse des figures qui ne peuvent pas remplir la mesure', () => {
    const h = creerHasard(1);
    expect(() => genererRythme(h, { chiffrage: TROIS, mesures: 1, figures: ['ronde'] })).toThrow(
      RangeError,
    );
    expect(() => genererRythme(h, { chiffrage: TROIS, mesures: 1, figures: ['blanche'] })).toThrow(
      RangeError,
    );
    expect(() => genererRythme(h, { chiffrage: QUATRE, mesures: 1, figures: ['soupir'] })).toThrow(
      RangeError,
    );
  });

  it('refuse un nombre de mesures invalide ou aucune figure', () => {
    const h = creerHasard(1);
    expect(() => genererRythme(h, { chiffrage: QUATRE, mesures: 0, figures: ['noire'] })).toThrow(
      RangeError,
    );
    expect(() => genererRythme(h, { chiffrage: QUATRE, mesures: 1, figures: [] })).toThrow(
      RangeError,
    );
  });
});

describe('memeRythme', () => {
  it('compare figure par figure', () => {
    const h = creerHasard(2);
    const p = { chiffrage: QUATRE, mesures: 1, figures: ['noire'] as Figure[] };
    expect(memeRythme(genererRythme(h, p), genererRythme(h, p))).toBe(true);
    const autre = genererRythme(h, { ...p, figures: ['ronde'] });
    expect(memeRythme(genererRythme(h, p), autre)).toBe(false);
  });
});
