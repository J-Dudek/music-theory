import { mediane } from '../rythme/statistiques';
import { competencesMesurees, ResultatQuestion } from '../seance/resume';
import { lundi, semaine } from './calendrier';

/** Séance du journal ramenée au jour local où elle a eu lieu. */
export interface SeanceDatee {
  jour: number;
  dureeS: number;
  resultats: readonly ResultatQuestion[];
}

export interface NoteLente {
  competence: string;
  medianeMs: number;
}

export interface Semaine {
  /** Jour du lundi qui ouvre la semaine. */
  lundi: number;
  joursActifs: number;
  minutes: number;
  /** Part des compétences réussies ; null si rien n'a été fait. */
  exactitude: number | null;
  /** Temps médian par note lue ; null si aucune note n'a été chronométrée. */
  medianeNoteMs: number | null;
}

const ESSAIS_MINIMUM = 3;

function competences(seance: SeanceDatee) {
  return seance.resultats.flatMap(competencesMesurees);
}

/**
 * Temps médian des réponses justes, note par note, de la plus lente à la plus rapide.
 * Une réponse fausse ne dit rien de la vitesse de lecture : elle est écartée.
 */
export function notesLentes(
  seances: readonly SeanceDatee[],
  { recents = 20 }: { recents?: number } = {},
): NoteLente[] {
  const temps = new Map<string, number[]>();
  for (const s of [...seances].sort((a, b) => a.jour - b.jour)) {
    for (const { id, reussi, tempsMs } of competences(s)) {
      if (!id.startsWith('note:') || !reussi || tempsMs === undefined) continue;
      temps.set(id, [...(temps.get(id) ?? []), tempsMs]);
    }
  }
  return [...temps]
    .filter(([, t]) => t.length >= ESSAIS_MINIMUM)
    .map(([competence, t]) => ({ competence, medianeMs: mediane(t.slice(-recents)) }))
    .sort((a, b) => b.medianeMs - a.medianeMs);
}

/** Les dernières semaines, de la plus ancienne à celle en cours. */
export function semainesRecentes(
  seances: readonly SeanceDatee[],
  aujourdhui: number,
  { semaines }: { semaines: number },
): Semaine[] {
  const courante = semaine(aujourdhui);
  return Array.from({ length: semaines }, (_, i) => {
    const numero = courante - semaines + 1 + i;
    const dedans = seances.filter((s) => semaine(s.jour) === numero && s.jour <= aujourdhui);
    const faites = dedans.flatMap(competences);
    const temps = faites.flatMap(({ id, tempsMs }) =>
      id.startsWith('note:') && tempsMs !== undefined ? [tempsMs] : [],
    );
    return {
      lundi: lundi(numero),
      joursActifs: new Set(dedans.map((s) => s.jour)).size,
      minutes: Math.round(dedans.reduce((total, s) => total + s.dureeS, 0) / 60),
      exactitude:
        faites.length === 0 ? null : faites.filter((c) => c.reussi).length / faites.length,
      medianeNoteMs: temps.length === 0 ? null : mediane(temps),
    };
  });
}
