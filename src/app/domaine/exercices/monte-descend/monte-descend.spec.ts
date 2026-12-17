import { describe, expect, it } from 'vitest';
import { positionSurPortee } from '../../notes/cle';
import { lireNote } from '../../notes/hauteur';
import { monteDescend, ParamsMonteDescend, Sens, sensEntre } from './monte-descend';

const params: ParamsMonteDescend = {
  cle: 'sol',
  notes: ['mi3', 'sol3', 'si3', 'ré4'].map(lireNote),
};

describe('sensEntre', () => {
  it('compare la position sur la portée', () => {
    expect(sensEntre(lireNote('mi3'), lireNote('sol3'), 'sol')).toBe('monte');
    expect(sensEntre(lireNote('sol3'), lireNote('mi3'), 'sol')).toBe('descend');
    expect(sensEntre(lireNote('sol3'), lireNote('sol3'), 'sol')).toBe('pareil');
  });
});

describe('monteDescend.generer', () => {
  it('donne deux notes des paramètres et équilibre les trois sens, sur 1 000 graines', () => {
    const compte: Record<Sens, number> = { monte: 0, descend: 0, pareil: 0 };
    for (let graine = 0; graine < 1000; graine++) {
      const q = monteDescend.generer(params, graine);
      expect(params.notes).toContainEqual(q.premiere);
      expect(params.notes).toContainEqual(q.seconde);
      expect(q.choix).toEqual(['monte', 'descend', 'pareil']);
      compte[sensEntre(q.premiere, q.seconde, q.cle)]++;
    }
    for (const n of Object.values(compte)) expect(n).toBeGreaterThan(250);
  });

  it('rejoue la même question pour la même graine', () => {
    expect(monteDescend.generer(params, 6)).toEqual(monteDescend.generer(params, 6));
  });

  it('refuse moins de deux positions différentes', () => {
    expect(() => monteDescend.generer({ cle: 'sol', notes: [lireNote('sol3')] }, 1)).toThrow(
      RangeError,
    );
    const memePlace = { cle: 'sol' as const, notes: [lireNote('fa3'), lireNote('fa♯3')] };
    expect(() => monteDescend.generer(memePlace, 1)).toThrow(RangeError);
  });
});

describe('monteDescend.corriger', () => {
  it('valide le bon sens', () => {
    const q = monteDescend.generer(params, 2);
    const attendu = sensEntre(q.premiere, q.seconde, q.cle);
    expect(monteDescend.corriger(q, { sens: attendu, tempsMs: 1100 })).toEqual({
      score: 1,
      competences: [{ id: 'portee:sens', reussi: true, tempsMs: 1100 }],
    });
    const faux = (['monte', 'descend', 'pareil'] as const).find((s) => s !== attendu) as Sens;
    expect(monteDescend.corriger(q, { sens: faux }).score).toBe(0);
  });

  it('reste cohérent avec les positions', () => {
    const q = monteDescend.generer(params, 3);
    const ecart = positionSurPortee(q.seconde, 'sol') - positionSurPortee(q.premiere, 'sol');
    const sens = ecart > 0 ? 'monte' : ecart < 0 ? 'descend' : 'pareil';
    expect(monteDescend.corriger(q, { sens }).score).toBe(1);
  });
});
