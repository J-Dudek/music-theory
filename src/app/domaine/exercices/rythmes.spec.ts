import { describe, expect, it } from 'vitest';
import { creerHasard } from '../hasard/hasard';
import { Chiffrage, chiffrage, decouperEnMesures } from '../rythme/mesure';
import { additionner, duree } from '../rythme/duree';
import { Figure, figureDe, FIGURES, lireFigures } from '../rythme/figures';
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

describe('genererRythme avec la syncope', () => {
  it('ne la fait partir que d’un temps fort : elle n’enjambe pas le milieu de la mesure', () => {
    let vues = 0;
    for (let graine = 0; graine < 300; graine++) {
      const rythme = genererRythme(creerHasard(graine), {
        chiffrage: QUATRE,
        mesures: 1,
        figures: ['noire', 'syncope'],
      });
      let debut = duree(0, 1);
      for (const { figure } of lireFigures(rythme) ?? []) {
        if (figure === 'syncope') {
          vues++;
          expect([0, 0.5]).toContain(debut.num / debut.den);
        }
        debut = additionner(debut, FIGURES[figure].duree);
      }
    }
    expect(vues).toBeGreaterThan(50);
  });
});

describe('genererRythme à 6/8', () => {
  it('remplit la mesure par groupes de trois croches', () => {
    const c = chiffrage(6, 8);
    for (let graine = 0; graine < 300; graine++) {
      const rythme = genererRythme(creerHasard(graine), {
        chiffrage: c,
        mesures: 2,
        figures: ['trois-croches', 'noire-pointee', 'noire-croche', 'blanche-pointee'],
      });
      expect(decouperEnMesures(rythme, c)).toMatchObject({ ok: true });
      expect(lireFigures(rythme, true)).not.toBeNull();
    }
  });

  it('refuse une figure de l’autre famille de mesures', () => {
    const essayer = (c: Chiffrage, figures: Figure[]) => () =>
      genererRythme(creerHasard(1), { chiffrage: c, mesures: 1, figures });
    expect(essayer(chiffrage(6, 8), ['deux-croches'])).toThrow(RangeError);
    expect(essayer(QUATRE, ['noire', 'trois-croches'])).toThrow(RangeError);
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

describe('genererRythme avec liaisons et cellules', () => {
  it('lie exactement une barre de mesure, entre deux notes, sur 300 graines', () => {
    const figures: Figure[] = ['blanche', 'noire', 'soupir', 'deux-croches'];
    for (let graine = 0; graine < 300; graine++) {
      const rythme = genererRythme(creerHasard(graine), {
        chiffrage: QUATRE,
        mesures: 2,
        figures,
        liaisons: true,
      });
      const liees = rythme.filter((e) => e.type === 'note' && e.lieeASuivante);
      expect(liees).toHaveLength(1);
      const decoupage = decouperEnMesures(rythme, QUATRE);
      expect(decoupage.ok && decoupage.mesures[0]?.at(-1)).toEqual(liees[0]);
    }
  });

  it('refuse une liaison impossible', () => {
    const essayer = (mesures: number, figures: Figure[]) => () =>
      genererRythme(creerHasard(1), { chiffrage: QUATRE, mesures, figures, liaisons: true });
    expect(essayer(1, ['noire'])).toThrow(RangeError);
    // Chaque mesure commence par un silence : rien ne peut s'y lier.
    expect(essayer(2, ['demi-soupir'])).toThrow(RangeError);
  });
});

describe('genererRythme avec la pause', () => {
  it('place parfois une pause sur une mesure entière, jamais la première', () => {
    let vues = 0;
    for (let graine = 0; graine < 200; graine++) {
      const rythme = genererRythme(creerHasard(graine), {
        chiffrage: QUATRE,
        mesures: 2,
        figures: ['noire', 'blanche', 'pause'],
      });
      const decoupage = decouperEnMesures(rythme, QUATRE);
      if (!decoupage.ok) throw new Error('rythme incomplet');
      expect(decoupage.mesures[0]?.some((e) => e.type === 'note')).toBe(true);
      if (decoupage.mesures[1]?.[0]?.type === 'silence' && decoupage.mesures[1].length === 1)
        vues++;
    }
    expect(vues).toBeGreaterThan(50);
    expect(() =>
      genererRythme(creerHasard(1), { chiffrage: QUATRE, mesures: 2, figures: ['pause'] }),
    ).toThrow(RangeError);
  });
});
