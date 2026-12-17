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
