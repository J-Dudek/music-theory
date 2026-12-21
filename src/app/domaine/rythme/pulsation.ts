/** Bornes d'un tempo choisi à la main ⚙️ */
export const TEMPO_MIN = 20;
export const TEMPO_MAX = 240;

/** Tempo tapé au clavier, ramené dans les bornes ; null si ce n'est pas un nombre. */
export function lireTempo(saisie: string): number | null {
  const bpm = Math.round(Number(saisie.trim().replace(',', '.')));
  if (saisie.trim() === '' || !Number.isFinite(bpm)) return null;
  return Math.min(TEMPO_MAX, Math.max(TEMPO_MIN, bpm));
}

export function periodeMs(bpm: number): number {
  if (bpm <= 0) throw new RangeError('Le tempo doit être positif.');
  return 60_000 / bpm;
}

export function instantsReguliers({
  debutMs,
  bpm,
  nombre,
}: {
  debutMs: number;
  bpm: number;
  nombre: number;
}): number[] {
  if (!Number.isInteger(nombre) || nombre < 0) {
    throw new RangeError('Le nombre de temps doit être un entier positif ou nul.');
  }
  const periode = periodeMs(bpm);
  return Array.from({ length: nombre }, (_, i) => debutMs + i * periode);
}
