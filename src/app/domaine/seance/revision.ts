import { competencesDe, ExerciceParametre } from '../exercices/registre';
import { competenceNote } from '../exercices/competences';
import { creerHasard, Hasard } from '../hasard/hasard';
import { estMaitrisee, poidsTirage } from '../progression/maitrise';
import { ExerciceDeLecon } from './composer';

export interface EtatCompetence {
  maitrise: number;
  joursDepuisDerniereVue: number;
}

/** Part des points faibles dans une révision ⚙️ */
export const PART_POINTS_FAIBLES = 0.7;
export const QUESTIONS_REVISION = 10;

/** Trop longs pour une révision de cinq minutes. */
const EXCLUS: ReadonlySet<ExerciceParametre['type']> = new Set(['lire-melodie']);

/** Un exercice de lecture se resserre sur la note (ou la ligne) visée ; les autres restent tels quels. */
function cible(exercice: ExerciceParametre, competence: string): ExerciceParametre {
  if (exercice.type === 'toucher-ligne') {
    const genres = exercice.params.genres.filter((g) => `portee:${g}s` === competence);
    return genres.length === 0 ? exercice : { type: exercice.type, params: { genres } };
  }
  if (exercice.type !== 'nommer-note' && exercice.type !== 'placer-note') return exercice;
  const notes = exercice.params.notes.filter(
    (n) => competenceNote(n, exercice.params.cle) === competence,
  );
  if (notes.length === 0) return exercice;
  return exercice.type === 'nommer-note'
    ? { type: exercice.type, params: { ...exercice.params, notes } }
    : { type: exercice.type, params: { ...exercice.params, notes } };
}

/** Pour chaque compétence, les exercices déjà rencontrés qui l'entraînent. */
export function catalogueRevision(
  exercices: readonly ExerciceParametre[],
): Map<string, ExerciceParametre[]> {
  const catalogue = new Map<string, ExerciceParametre[]>();
  for (const exercice of exercices) {
    if (EXCLUS.has(exercice.type)) continue;
    for (const competence of competencesDe(exercice)) {
      catalogue.set(competence, [
        ...(catalogue.get(competence) ?? []),
        cible(exercice, competence),
      ]);
    }
  }
  return catalogue;
}

function tirer(
  hasard: Hasard,
  ids: readonly string[],
  etats: ReadonlyMap<string, EtatCompetence>,
  nombre: number,
): string[] {
  const tires: string[] = [];
  for (let i = 0; i < nombre && ids.length > 0; i++) {
    // Jamais deux fois la même compétence de suite, s'il y a le choix.
    const possibles = ids.length > 1 ? ids.filter((id) => id !== tires.at(-1)) : ids;
    const poids = possibles.map((id) => {
      const e = etats.get(id) as EtatCompetence;
      return poidsTirage(e.maitrise, e.joursDepuisDerniereVue);
    });
    let seuil = hasard.reel() * poids.reduce((a, b) => a + b, 0);
    const index = poids.findIndex((p) => (seuil -= p) < 0);
    tires.push(possibles[index === -1 ? possibles.length - 1 : index] as string);
  }
  return tires;
}

/**
 * Séance de révision : 70 % de compétences pas encore maîtrisées, 30 % d'acquises ⚙️,
 * tirées selon leur poids (§8). Seules comptent les compétences déjà travaillées.
 */
export function composerRevision(
  etats: ReadonlyMap<string, EtatCompetence>,
  catalogue: ReadonlyMap<string, readonly ExerciceParametre[]>,
  { graine, nombre = QUESTIONS_REVISION }: { graine: number; nombre?: number },
): ExerciceDeLecon[] {
  const connues = [...etats.keys()].filter((id) => catalogue.has(id));
  const faibles = connues.filter((id) => !estMaitrisee((etats.get(id) as EtatCompetence).maitrise));
  const acquises = connues.filter((id) => !faibles.includes(id));
  if (connues.length === 0) return [];
  const hasard = creerHasard(graine);
  const voulues =
    faibles.length === 0
      ? 0
      : acquises.length === 0
        ? nombre
        : Math.round(PART_POINTS_FAIBLES * nombre);
  const tirees = [
    ...tirer(hasard, faibles, etats, voulues),
    ...tirer(hasard, acquises, etats, nombre - voulues),
  ];
  return tirees.map((id) => ({
    exercice: hasard.choisir(catalogue.get(id) as readonly ExerciceParametre[]),
    nombre: 1,
  }));
}
