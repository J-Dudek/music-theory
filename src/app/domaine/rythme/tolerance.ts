/** Tolérance de jugement d'une frappe selon le niveau ⚙️ (hors bonus d'ambiance). */
export function toleranceNiveau(niveau: number): number {
  if (!Number.isInteger(niveau) || niveau < 0) {
    throw new RangeError('Le niveau doit être un entier positif ou nul.');
  }
  if (niveau <= 1) return 150;
  if (niveau <= 4) return 120;
  return 90;
}
