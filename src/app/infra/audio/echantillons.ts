export type Timbre =
  'piano' | 'flute' | 'clarinette' | 'hautbois' | 'saxophone' | 'trompette' | 'trombone' | 'violon';

/** Début et fin (s) de la partie tenue qui se répète, comptés depuis le début du son. */
export type Boucle = readonly [number, number];

export interface Echantillon {
  fichier: string;
  /** Hauteur mesurée, décimales comprises : la lecture rattrape l'écart de justesse. */
  midi: number;
  boucle?: Boucle;
}

// Tables produites par scripts/sons.mjs, une par instrument enregistré.
const PIANO: readonly Echantillon[] = [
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
];
const TROMBONE_GRAVE: readonly Echantillon[] = [
  { fichier: 'trompette-41.mp3', midi: 41.0, boucle: [0.93, 2.419093] },
  { fichier: 'trompette-46.mp3', midi: 46.0, boucle: [0.93, 2.491633] },
  { fichier: 'trompette-50.mp3', midi: 50.0, boucle: [0.93, 2.462358] },
  { fichier: 'trompette-53.mp3', midi: 53.0, boucle: [0.93, 2.453401] },
];
const TROMPETTE: readonly Echantillon[] = [
  { fichier: 'trompette-57.mp3', midi: 56.97, boucle: [0.93, 2.495624] },
  { fichier: 'trompette-60.mp3', midi: 59.98, boucle: [0.93, 2.487982] },
  { fichier: 'trompette-63.mp3', midi: 63.0, boucle: [0.93, 2.49542] },
  { fichier: 'trompette-67.mp3', midi: 67.04, boucle: [0.93, 2.496009] },
  { fichier: 'trompette-70.mp3', midi: 70.01, boucle: [0.93, 2.413379] },
  { fichier: 'trompette-74.mp3', midi: 74.03, boucle: [0.93, 2.467664] },
  { fichier: 'trompette-77.mp3', midi: 76.97, boucle: [0.93, 2.387052] },
  { fichier: 'trompette-81.mp3', midi: 81.02, boucle: [0.93, 2.497188] },
  { fichier: 'trompette-84.mp3', midi: 83.97, boucle: [0.93, 2.49712] },
];
const TROMBONE_AIGU: readonly Echantillon[] = [
  { fichier: 'trombone-57.mp3', midi: 57, boucle: [0.93, 2.366372] },
  { fichier: 'trombone-60.mp3', midi: 60, boucle: [0.93, 2.363401] },
  { fichier: 'trombone-63.mp3', midi: 63, boucle: [0.93, 2.495261] },
  { fichier: 'trombone-65.mp3', midi: 65, boucle: [0.93, 2.367438] },
];
const BASSON: readonly Echantillon[] = [
  { fichier: 'basson-41.mp3', midi: 41, boucle: [0.93, 2.373107] },
  { fichier: 'basson-45.mp3', midi: 45, boucle: [0.93, 2.420884] },
  { fichier: 'basson-48.mp3', midi: 48, boucle: [0.93, 2.466531] },
];
const CLARINETTE: readonly Echantillon[] = [
  { fichier: 'clarinette-53.mp3', midi: 53.01, boucle: [0.93, 2.49322] },
  { fichier: 'clarinette-58.mp3', midi: 58.01, boucle: [0.93, 2.362222] },
  { fichier: 'clarinette-62.mp3', midi: 62, boucle: [0.93, 2.363878] },
  { fichier: 'clarinette-65.mp3', midi: 65.05, boucle: [0.93, 2.496689] },
  { fichier: 'clarinette-70.mp3', midi: 70.02, boucle: [0.93, 2.497506] },
  { fichier: 'clarinette-74.mp3', midi: 74.02, boucle: [0.93, 2.369501] },
  { fichier: 'clarinette-77.mp3', midi: 77.01, boucle: [0.93, 2.448866] },
  { fichier: 'clarinette-82.mp3', midi: 82.02, boucle: [0.93, 2.426689] },
  { fichier: 'clarinette-86.mp3', midi: 86.05, boucle: [0.93, 2.363333] },
];
const FLUTE: readonly Echantillon[] = [
  { fichier: 'flute-60.mp3', midi: 60, boucle: [0.93, 2.365601] },
  { fichier: 'flute-64.mp3', midi: 64, boucle: [0.93, 2.43059] },
  { fichier: 'flute-69.mp3', midi: 68.98, boucle: [0.93, 2.363379] },
  { fichier: 'flute-72.mp3', midi: 72.02, boucle: [0.93, 2.397052] },
  { fichier: 'flute-76.mp3', midi: 76.01, boucle: [0.93, 2.423152] },
  { fichier: 'flute-81.mp3', midi: 81.02, boucle: [0.93, 2.362834] },
  { fichier: 'flute-84.mp3', midi: 83.96, boucle: [0.93, 2.497959] },
];
const HAUTBOIS: readonly Echantillon[] = [
  { fichier: 'hautbois-58.mp3', midi: 58.02, boucle: [0.93, 2.453333] },
  { fichier: 'hautbois-62.mp3', midi: 62.02, boucle: [0.93, 2.491859] },
  { fichier: 'hautbois-65.mp3', midi: 65.03, boucle: [0.93, 2.388662] },
  { fichier: 'hautbois-70.mp3', midi: 70.02, boucle: [0.93, 2.365714] },
  { fichier: 'hautbois-74.mp3', midi: 74.02, boucle: [0.93, 2.362018] },
  { fichier: 'hautbois-77.mp3', midi: 77.02, boucle: [0.93, 2.388095] },
  { fichier: 'hautbois-82.mp3', midi: 81.99, boucle: [0.93, 2.362789] },
  { fichier: 'hautbois-86.mp3', midi: 86.01, boucle: [0.93, 2.497392] },
];
const SAXOPHONE: readonly Echantillon[] = [
  { fichier: 'saxophone-50.mp3', midi: 50, boucle: [0.93, 2.489592] },
  { fichier: 'saxophone-54.mp3', midi: 54, boucle: [0.93, 2.367778] },
  { fichier: 'saxophone-58.mp3', midi: 58, boucle: [0.93, 2.362971] },
  { fichier: 'saxophone-62.mp3', midi: 62, boucle: [0.93, 2.401224] },
  { fichier: 'saxophone-66.mp3', midi: 66, boucle: [0.93, 2.389615] },
  { fichier: 'saxophone-70.mp3', midi: 69.99, boucle: [0.93, 2.421293] },
  { fichier: 'saxophone-74.mp3', midi: 74, boucle: [0.93, 2.367029] },
  { fichier: 'saxophone-77.mp3', midi: 77, boucle: [0.93, 2.383379] },
  { fichier: 'saxophone-80.mp3', midi: 80, boucle: [0.93, 2.385601] },
];
const VIOLONCELLE: readonly Echantillon[] = [
  { fichier: 'violoncelle-40.mp3', midi: 39.96, boucle: [0.93, 2.367279] },
  { fichier: 'violoncelle-43.mp3', midi: 43, boucle: [0.93, 2.368912] },
  { fichier: 'violoncelle-47.mp3', midi: 47, boucle: [0.93, 2.381361] },
  { fichier: 'violoncelle-50.mp3', midi: 50, boucle: [0.93, 2.490045] },
];
const VIOLON: readonly Echantillon[] = [
  { fichier: 'violon-55.mp3', midi: 55, boucle: [0.93, 2.476712] },
  { fichier: 'violon-60.mp3', midi: 59.99, boucle: [0.93, 2.364263] },
  { fichier: 'violon-64.mp3', midi: 64.01, boucle: [0.93, 2.407506] },
  { fichier: 'violon-67.mp3', midi: 67.02, boucle: [0.93, 2.413855] },
  { fichier: 'violon-69.mp3', midi: 69.17, boucle: [0.93, 2.475646] },
  { fichier: 'violon-72.mp3', midi: 72.02, boucle: [0.93, 2.451565] },
  { fichier: 'violon-76.mp3', midi: 76.16, boucle: [0.93, 2.473878] },
  { fichier: 'violon-79.mp3', midi: 79.06, boucle: [0.93, 2.36263] },
  { fichier: 'violon-84.mp3', midi: 83.96, boucle: [0.93, 2.461111] },
];

/**
 * Un instrument ne descend, ou ne monte, pas partout : au-delà, un cousin prend le relais,
 * plutôt que d'étirer un son jusqu'à le rendre méconnaissable.
 */
export const ECHANTILLONS: Readonly<Record<Timbre, readonly Echantillon[]>> = {
  piano: PIANO,
  flute: [...BASSON, ...CLARINETTE.slice(0, 2), ...FLUTE],
  clarinette: [...BASSON, ...CLARINETTE],
  hautbois: [...BASSON, ...CLARINETTE.slice(0, 1), ...HAUTBOIS],
  saxophone: [...BASSON, ...SAXOPHONE, ...TROMPETTE.slice(-1)],
  trompette: [...TROMBONE_GRAVE, ...TROMPETTE],
  trombone: [...TROMBONE_GRAVE, ...TROMBONE_AIGU, ...TROMPETTE.filter(({ midi }) => midi > 66)],
  violon: [...VIOLONCELLE, ...VIOLON],
};

/** L'échantillon le plus proche de la note, et la vitesse de lecture qui l'amène à sa hauteur. */
export function echantillonPour(timbre: Timbre, midi: number): Echantillon & { vitesse: number } {
  const proche = ECHANTILLONS[timbre].reduce((a, b) =>
    Math.abs(b.midi - midi) < Math.abs(a.midi - midi) ? b : a,
  );
  return { ...proche, vitesse: 2 ** ((midi - proche.midi) / 12) };
}
