import { describe, expect, it } from 'vitest';
import { lireNote } from '../../notes/hauteur';
import { entendu } from '../oreille/oreille';
import { lireIntervalle } from './lire-intervalle';

const notes = ['do3', 'ré3', 'mi3', 'fa3', 'sol3', 'la3', 'si3', 'do4'].map(lireNote);

describe('lireIntervalle', () => {
  it('montre deux notes apprises et fait sortir chaque intervalle', () => {
    const vus = new Set<string>();
    for (let graine = 0; graine < 1000; graine++) {
      const q = lireIntervalle.generer({ cle: 'sol', notes }, graine);
      expect(notes).toContainEqual(q.premiere);
      expect(notes).toContainEqual(q.seconde);
      const juste = entendu('intervalle', q.premiere, q.seconde);
      expect(q.choix[q.bonne]).toBe(juste);
      vus.add(juste ?? '');
    }
    expect([...vus].sort()).toEqual(['octave', 'quinte', 'seconde', 'tierce']);
  });

  it('corrige la réponse', () => {
    const q = lireIntervalle.generer({ cle: 'sol', notes }, 5);
    expect(lireIntervalle.corriger(q, { choix: q.bonne, tempsMs: 700 })).toEqual({
      score: 1,
      competences: [{ id: 'lecture:intervalle', reussi: true, tempsMs: 700 }],
    });
    expect(lireIntervalle.corriger(q, { choix: (q.bonne + 1) % 4 }).score).toBe(0);
  });

  it('refuse des notes qui ne donnent qu’un intervalle', () => {
    expect(() => lireIntervalle.generer({ cle: 'sol', notes: notes.slice(0, 2) }, 1)).toThrow(
      RangeError,
    );
  });
});
