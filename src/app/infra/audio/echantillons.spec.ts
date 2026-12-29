import { describe, expect, it } from 'vitest';
import { ECHANTILLONS, echantillonPour, Timbre } from './echantillons';

const TIMBRES = Object.keys(ECHANTILLONS) as Timbre[];

describe('echantillonPour', () => {
  it('ramène chaque note à sa hauteur exacte', () => {
    for (const timbre of TIMBRES) {
      for (let midi = 36; midi <= 88; midi++) {
        const { midi: source, vitesse } = echantillonPour(timbre, midi);
        expect(source + 12 * Math.log2(vitesse)).toBeCloseTo(midi, 6);
      }
    }
  });

  it('reste à moins de trois demi-tons d’un vrai son, du fa1 au do5', () => {
    for (const timbre of TIMBRES) {
      for (let midi = 41; midi <= 84; midi++) {
        expect(Math.abs(echantillonPour(timbre, midi).midi - midi)).toBeLessThan(3);
      }
    }
  });

  it('peut tenir une note aussi longtemps qu’il faut, sauf au piano', () => {
    for (const timbre of TIMBRES.filter((t) => t !== 'piano')) {
      for (const { fichier, boucle } of ECHANTILLONS[timbre]) {
        expect(boucle, fichier).toBeDefined();
        expect((boucle?.[1] ?? 0) - (boucle?.[0] ?? 0), fichier).toBeGreaterThan(1);
      }
    }
  });
});
