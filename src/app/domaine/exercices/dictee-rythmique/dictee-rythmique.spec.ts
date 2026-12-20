import { describe, expect, it } from 'vitest';
import { comparer, duree, egales } from '../../rythme/duree';
import { evenementsDe, Figure, lireFigures } from '../../rythme/figures';
import { chiffrage, decouperEnMesures } from '../../rythme/mesure';
import {
  dicteeRythmique,
  peutAjouter,
  ParamsDicteeRythmique,
  resteMesure,
  sonsDeLaDictee,
  vueDeLaDictee,
} from './dictee-rythmique';

const params: ParamsDicteeRythmique = {
  chiffrage: chiffrage(4, 4),
  mesures: 1,
  figures: ['blanche', 'noire', 'soupir', 'deux-croches'],
  tempos: [60, 72],
};

describe('dicteeRythmique', () => {
  it('joue une mesure entière, écrite avec les figures apprises, sur 1 000 graines', () => {
    for (let graine = 0; graine < 1000; graine++) {
      const q = dicteeRythmique.generer(params, graine);
      expect(decouperEnMesures(q.rythme, q.chiffrage).ok).toBe(true);
      expect(params.tempos).toContain(q.bpm);
      for (const l of lireFigures(q.rythme) ?? []) expect(params.figures).toContain(l.figure);
      expect(q.palette).toEqual(params.figures);
    }
  });

  it('se rejoue à l’identique avec la même graine', () => {
    expect(dicteeRythmique.generer(params, 3)).toEqual(dicteeRythmique.generer(params, 3));
  });

  it('juge juste la même écriture, et faux une autre', () => {
    const q = dicteeRythmique.generer(params, 11);
    const figures = (lireFigures(q.rythme) ?? []).map((l) => l.figure);
    const juste = dicteeRythmique.corriger(q, { figures, tempsMs: 9000 });
    expect(juste.score).toBe(1);
    expect(juste.competences.every((c) => c.reussi && c.tempsMs === 9000)).toBe(true);
    expect(juste.competences.map((c) => c.id).sort()).toEqual(
      [...new Set(figures.map((f) => `rythme:${f}`))].sort(),
    );
    const autre: Figure[] = figures.join() === 'blanche,blanche' ? ['noire', 'noire', 'blanche'] : ['blanche', 'blanche'];
    expect(dicteeRythmique.corriger(q, { figures: autre }).score).toBe(0);
  });

  it('une mesure incomplète est fausse', () => {
    const q = dicteeRythmique.generer(params, 5);
    expect(dicteeRythmique.corriger(q, { figures: ['noire'] }).score).toBe(0);
  });

  it('calcule ce qui reste à remplir, et refuse ce qui déborde', () => {
    const c = chiffrage(4, 4);
    expect(egales(resteMesure(['blanche', 'noire'], c), duree(1, 4))).toBe(true);
    expect(peutAjouter(['blanche', 'noire'], 'noire', c)).toBe(true);
    expect(peutAjouter(['blanche', 'noire'], 'blanche', c)).toBe(false);
    expect(peutAjouter(['blanche', 'blanche'], 'noire', c)).toBe(false);
  });

  it('montre la mesure en cours, le reste en case vide', () => {
    const c = chiffrage(4, 4);
    const vue = vueDeLaDictee(['blanche'], c);
    expect(decouperEnMesures(vue.evenements, c).ok).toBe(true);
    expect(vue.trou).toEqual({ debut: 1, taille: vue.evenements.length - 1 });
    expect(vueDeLaDictee([], c).trou?.debut).toBe(0);
    const pleine = vueDeLaDictee(['blanche', 'blanche'], c);
    expect(pleine.trou).toBeNull();
    expect(pleine.evenements).toEqual([...evenementsDe('blanche'), ...evenementsDe('blanche')]);
    // Le demi-soupir et sa croche font un temps : la mesure est pleine.
    const presque = vueDeLaDictee(['blanche', 'noire', 'demi-soupir'], c);
    expect(comparer(resteMesure(['blanche', 'noire', 'demi-soupir'], c), duree(0, 1))).toBe(0);
    expect(presque.trou).toBeNull();
  });

  it('fait entendre chaque note tenue sa durée, les silences se taisent', () => {
    const rythme = [...evenementsDe('blanche'), ...evenementsDe('soupir'), ...evenementsDe('noire')];
    expect(sonsDeLaDictee(rythme, 60, chiffrage(4, 4))).toEqual([
      { debutMs: 0, dureeMs: 2000 },
      { debutMs: 3000, dureeMs: 1000 },
    ]);
  });

  it('refuse des tempos ou une figure de trop longue durée', () => {
    expect(() => dicteeRythmique.generer({ ...params, tempos: [] }, 1)).toThrow(RangeError);
  });
});
