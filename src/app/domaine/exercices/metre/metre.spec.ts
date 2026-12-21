import { describe, expect, it } from 'vitest';
import { lireFigures } from '../../rythme/figures';
import { decouperEnMesures, estCompose } from '../../rythme/mesure';
import { metre } from './metre';

describe('metre', () => {
  it('joue deux mesures où chaque temps se partage, en deux ou en trois', () => {
    const vus = new Set<string>();
    for (let graine = 0; graine < 1000; graine++) {
      const q = metre.generer({ tempos: [60] }, graine);
      vus.add(q.reponse);
      const ternaire = q.reponse === 'ternaire';
      expect(estCompose(q.chiffrage)).toBe(ternaire);
      expect(decouperEnMesures(q.rythme, q.chiffrage)).toMatchObject({ ok: true });
      const figures = lireFigures(q.rythme, ternaire)?.map((l) => l.figure);
      // Sans un temps partagé, rien ne permettrait de trancher.
      expect(figures).toContain(ternaire ? 'trois-croches' : 'deux-croches');
    }
    expect([...vus].sort()).toEqual(['binaire', 'ternaire']);
  });

  it('corrige la réponse', () => {
    const q = metre.generer({ tempos: [60] }, 3);
    const autre = q.reponse === 'binaire' ? 'ternaire' : 'binaire';
    expect(metre.corriger(q, { reponse: q.reponse, tempsMs: 900 })).toEqual({
      score: 1,
      competences: [{ id: 'oreille:metre', reussi: true, tempsMs: 900 }],
    });
    expect(metre.corriger(q, { reponse: autre }).score).toBe(0);
  });
});
