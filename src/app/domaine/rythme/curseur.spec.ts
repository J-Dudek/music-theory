import { describe, expect, it } from 'vitest';
import { noteCourante } from './curseur';

describe('noteCourante', () => {
  const noires = [4000, 5000, 6000];

  it('passe à la note suivante un peu avant qu’elle tombe', () => {
    expect(noteCourante(noires, 4499, 500)).toBe(0);
    expect(noteCourante(noires, 4500, 500)).toBe(1);
    expect(noteCourante(noires, 9000, 500)).toBe(2);
  });

  it('montre la première note pendant l’amorce', () => {
    expect(noteCourante(noires, 0, 500)).toBe(0);
  });

  it('au moment de jouer une croche, c’est elle qui est montrée, pas la suivante', () => {
    const croches = [4000, 4500, 5000, 5250, 5500];
    croches.forEach((ms, i) => {
      expect(noteCourante(croches, ms, 500)).toBe(i);
      expect(noteCourante(croches, ms + 100, 500)).toBe(i);
    });
  });
});
