import { periodeMs } from './pulsation';

/** Fraction de ronde, toujours réduite : jamais de flottant pour une durée musicale. */
export interface Duree {
  num: number;
  den: number;
}

function pgcd(a: number, b: number): number {
  return b === 0 ? a : pgcd(b, a % b);
}

export function duree(num: number, den: number): Duree {
  if (!Number.isInteger(num) || !Number.isInteger(den) || num < 0 || den <= 0) {
    throw new RangeError(`Durée invalide : ${num}/${den}.`);
  }
  const d = pgcd(num, den);
  return { num: num / d, den: den / d };
}

export const RONDE = duree(1, 1);
export const BLANCHE = duree(1, 2);
export const NOIRE = duree(1, 4);
export const CROCHE = duree(1, 8);
export const DOUBLE_CROCHE = duree(1, 16);

export function additionner(a: Duree, b: Duree): Duree {
  return duree(a.num * b.den + b.num * a.den, a.den * b.den);
}

export function somme(durees: readonly Duree[]): Duree {
  return durees.reduce(additionner, duree(0, 1));
}

export function pointee(d: Duree): Duree {
  return duree(d.num * 3, d.den * 2);
}

export function comparer(a: Duree, b: Duree): -1 | 0 | 1 {
  return Math.sign(a.num * b.den - b.num * a.den) as -1 | 0 | 1;
}

export function egales(a: Duree, b: Duree): boolean {
  return comparer(a, b) === 0;
}

/** `bpm` compte des `unite` : une noire, ou une noire pointée en 6/8. */
export function dureeEnMs(d: Duree, { bpm, unite }: { bpm: number; unite: Duree }): number {
  if (unite.num === 0) throw new RangeError('L’unité de temps ne peut pas être nulle.');
  return ((d.num * unite.den) / (d.den * unite.num)) * periodeMs(bpm);
}
