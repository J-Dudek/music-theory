export type Timbre = 'piano' | 'trompette';

/** Début et fin (s) de la partie tenue qui se répète, comptés depuis le début du son. */
export type Boucle = readonly [number, number];

export interface Echantillon {
  fichier: string;
  /** Hauteur mesurée, décimales comprises : la lecture rattrape l'écart de justesse. */
  midi: number;
  boucle?: Boucle;
}

/** Table produite par scripts/sons.mjs. Sous le la2, un trombone prend le relais de la trompette. */
export const ECHANTILLONS: Readonly<Record<Timbre, readonly Echantillon[]>> = {
  piano: [
    { fichier: 'piano-41.mp3', midi: 41.05 },
    { fichier: 'piano-45.mp3', midi: 44.94 },
    { fichier: 'piano-49.mp3', midi: 49.0 },
    { fichier: 'piano-53.mp3', midi: 53.0 },
    { fichier: 'piano-57.mp3', midi: 57.01 },
    { fichier: 'piano-61.mp3', midi: 61.03 },
    { fichier: 'piano-65.mp3', midi: 65.01 },
    { fichier: 'piano-69.mp3', midi: 69.02 },
    { fichier: 'piano-73.mp3', midi: 73.04 },
    { fichier: 'piano-77.mp3', midi: 77.03 },
    { fichier: 'piano-81.mp3', midi: 81.06 },
    { fichier: 'piano-85.mp3', midi: 85.13 },
  ],
  trompette: [
    { fichier: 'trompette-41.mp3', midi: 41.0, boucle: [0.93, 2.419093] },
    { fichier: 'trompette-46.mp3', midi: 46.0, boucle: [0.93, 2.491633] },
    { fichier: 'trompette-50.mp3', midi: 50.0, boucle: [0.93, 2.462358] },
    { fichier: 'trompette-53.mp3', midi: 53.0, boucle: [0.93, 2.453401] },
    { fichier: 'trompette-57.mp3', midi: 56.97, boucle: [0.93, 2.495624] },
    { fichier: 'trompette-60.mp3', midi: 59.98, boucle: [0.93, 2.487982] },
    { fichier: 'trompette-63.mp3', midi: 63.0, boucle: [0.93, 2.49542] },
    { fichier: 'trompette-67.mp3', midi: 67.04, boucle: [0.93, 2.496009] },
    { fichier: 'trompette-70.mp3', midi: 70.01, boucle: [0.93, 2.413379] },
    { fichier: 'trompette-74.mp3', midi: 74.03, boucle: [0.93, 2.467664] },
    { fichier: 'trompette-77.mp3', midi: 76.97, boucle: [0.93, 2.387052] },
    { fichier: 'trompette-81.mp3', midi: 81.02, boucle: [0.93, 2.497188] },
    { fichier: 'trompette-84.mp3', midi: 83.97, boucle: [0.93, 2.49712] },
  ],
};

/** L'échantillon le plus proche de la note, et la vitesse de lecture qui l'amène à sa hauteur. */
export function echantillonPour(timbre: Timbre, midi: number): Echantillon & { vitesse: number } {
  const proche = ECHANTILLONS[timbre].reduce((a, b) =>
    Math.abs(b.midi - midi) < Math.abs(a.midi - midi) ? b : a,
  );
  return { ...proche, vitesse: 2 ** ((midi - proche.midi) / 12) };
}
