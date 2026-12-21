import type { ExerciceParametre } from '../exercices/registre';
import { creerHasard } from '../hasard/hasard';
import { ExerciceDeLecon } from './composer';

export const THEMES = [
  'lecture',
  'rythme',
  'melodie',
  'oreille',
  'dictee',
  'piano',
  'signes',
  'cle-de-fa',
] as const;
export type Theme = (typeof THEMES)[number];

export const DIFFICULTES = ['facile', 'moyen', 'avance'] as const;
export type Difficulte = (typeof DIFFICULTES)[number];

/** Longueurs de séance proposées ⚙️ */
export const NOMBRES = [5, 10, 20] as const;
export type Nombre = (typeof NOMBRES)[number];

export interface ChoixEntrainement {
  theme: Theme;
  difficulte: Difficulte;
  nombre: Nombre;
}

/** Un exercice du contenu et le niveau où il est enseigné. */
export interface ExerciceSitue {
  niveau: number;
  exercice: ExerciceParametre;
}

const NIVEAUX_PAR_DIFFICULTE = 3;
const PREFIXE = 'libre';

/** Thème d'entraînement d'un exercice ; null s'il ne s'entraîne pas seul. */
export function themeDe(exercice: ExerciceParametre): Theme | null {
  switch (exercice.type) {
    case 'nommer-note':
    case 'placer-note':
    case 'lire-suite':
      return exercice.params.cle === 'fa' ? 'cle-de-fa' : 'lecture';
    case 'pulsation':
    case 'frapper-rythme':
    case 'choisir-rythme':
    case 'completer-mesure':
    case 'valeurs':
      return 'rythme';
    case 'lire-melodie':
    case 'dechiffrer':
      return 'melodie';
    case 'oreille':
    case 'metre':
    case 'mode':
      return 'oreille';
    case 'symbole':
      return exercice.params.sens === 'entendre' ? 'oreille' : 'signes';
    case 'lire-intervalle':
    case 'ordre':
      return 'signes';
    case 'dictee-rythmique':
    case 'dictee-notes':
      return 'dictee';
    case 'clavier':
      return 'piano';
    case 'toucher-ligne':
    case 'monte-descend':
    case 'doigte':
      return null;
  }
}

export function difficulteDuNiveau(niveau: number): Difficulte {
  const rang = Math.min(Math.floor(niveau / NIVEAUX_PAR_DIFFICULTE), DIFFICULTES.length - 1);
  return DIFFICULTES[rang] as Difficulte;
}

/** Niveau le plus bas d'une difficulté : fixe la tolérance du rythme. */
export function niveauDe(difficulte: Difficulte): number {
  return DIFFICULTES.indexOf(difficulte) * NIVEAUX_PAR_DIFFICULTE;
}

export function difficultesDe(situes: readonly ExerciceSitue[], theme: Theme): Difficulte[] {
  const presentes = new Set(
    situes.filter((s) => themeDe(s.exercice) === theme).map((s) => difficulteDuNiveau(s.niveau)),
  );
  return DIFFICULTES.filter((d) => presentes.has(d));
}

/** Sert d'adresse et de `leconId` dans le journal. */
export function idEntrainement({ theme, difficulte, nombre }: ChoixEntrainement): string {
  return [PREFIXE, theme, difficulte, nombre].join('.');
}

export function lireEntrainement(id: string): ChoixEntrainement | null {
  const [prefixe, t, d, n, ...reste] = id.split('.');
  const theme = THEMES.find((x) => x === t);
  const difficulte = DIFFICULTES.find((x) => x === d);
  const nombre = NOMBRES.find((x) => `${x}` === n);
  if (prefixe !== PREFIXE || reste.length > 0 || !theme || !difficulte || !nombre) return null;
  return { theme, difficulte, nombre };
}

/** Exercices d'un entraînement : les types alternent, chacun avec des réglages tirés au sort. */
export function composerEntrainement(
  situes: readonly ExerciceSitue[],
  { theme, difficulte, nombre }: ChoixEntrainement,
  graine: number,
): ExerciceDeLecon[] {
  const hasard = creerHasard(graine);
  const parType = new Map<string, ExerciceParametre[]>();
  for (const { niveau, exercice } of situes) {
    if (themeDe(exercice) !== theme || difficulteDuNiveau(niveau) !== difficulte) continue;
    parType.set(exercice.type, [...(parType.get(exercice.type) ?? []), exercice]);
  }
  const files = hasard.melanger([...parType.values()].map((e) => hasard.melanger(e)));
  if (files.length === 0) return [];
  return Array.from({ length: nombre }, (_, i) => {
    const file = files[i % files.length] as ExerciceParametre[];
    const rang = Math.floor(i / files.length) % file.length;
    return { exercice: file[rang] as ExerciceParametre, nombre: 1 };
  });
}
