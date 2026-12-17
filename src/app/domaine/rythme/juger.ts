/** Seuil du verdict « parfait » ⚙️ */
export const PARFAIT_MS = 60;

/**
 * Plafond de la fenêtre, en pourcentage du plus petit intervalle : sous 50 %, une frappe ne peut
 * viser qu'une note. En pourcentage entier, le calcul reste exact pour des intervalles entiers.
 */
const PLAFOND_POURCENT = 35;

export type Verdict = 'parfait' | 'bon' | 'oubliee';

export interface NoteJugee {
  attenduMs: number;
  frappeMs: number | null;
  /** frappe − attendu − compensation : négatif = en avance. */
  ecartMs: number | null;
  verdict: Verdict;
}

export interface Jugement {
  fenetreMs: number;
  notes: NoteJugee[];
  /** Frappes rattachées à aucune note, dans l'ordre chronologique. */
  enTrop: number[];
  reussies: number;
  oubliees: number;
  /** Part des notes jugées « bon » ou mieux, de 0 à 1. */
  taux: number;
}

export interface DonneesJugement {
  /** Instants attendus, strictement croissants (ms). */
  attendus: readonly number[];
  /** Instants des frappes, dans la même horloge que les attendus (ms). */
  frappes: readonly number[];
  /** Retard propre à l'appareil et au joueur, mesuré par la calibration (ms). */
  compensationMs: number;
  /** Tolérance du niveau, bonus d'ambiance compris (ms). */
  toleranceMs: number;
}

export function calculerFenetre(attendus: readonly number[], toleranceMs: number): number {
  let plusPetitIntervalle = Infinity;
  for (let i = 1; i < attendus.length; i++) {
    plusPetitIntervalle = Math.min(
      plusPetitIntervalle,
      (attendus[i] as number) - (attendus[i - 1] as number),
    );
  }
  return Math.min(toleranceMs, (PLAFOND_POURCENT * plusPetitIntervalle) / 100);
}

export function juger({
  attendus,
  frappes,
  compensationMs,
  toleranceMs,
}: DonneesJugement): Jugement {
  verifier(attendus, toleranceMs);

  const fenetreMs = calculerFenetre(attendus, toleranceMs);
  const parfaitMs = Math.min(PARFAIT_MS, fenetreMs);
  const frappesTriees = [...frappes].sort((a, b) => a - b);
  const retenues = new Set<number>();

  const notes = attendus.map((attenduMs): NoteJugee => {
    let meilleure: { index: number; ecart: number } | null = null;
    for (const [index, frappe] of frappesTriees.entries()) {
      const ecart = frappe - attenduMs - compensationMs;
      if (Math.abs(ecart) > fenetreMs) continue;
      // Inégalité stricte : à égale distance, la frappe la plus ancienne l'emporte.
      if (meilleure === null || Math.abs(ecart) < Math.abs(meilleure.ecart)) {
        meilleure = { index, ecart };
      }
    }

    if (meilleure === null) return { attenduMs, frappeMs: null, ecartMs: null, verdict: 'oubliee' };
    const { index, ecart } = meilleure;
    retenues.add(index);
    return {
      attenduMs,
      frappeMs: frappesTriees[index] as number,
      ecartMs: ecart,
      verdict: Math.abs(ecart) <= parfaitMs ? 'parfait' : 'bon',
    };
  });

  const reussies = notes.filter((n) => n.verdict !== 'oubliee').length;
  return {
    fenetreMs,
    notes,
    enTrop: frappesTriees.filter((_, index) => !retenues.has(index)),
    reussies,
    oubliees: notes.length - reussies,
    taux: reussies / notes.length,
  };
}

function verifier(attendus: readonly number[], toleranceMs: number): void {
  if (attendus.length === 0) throw new RangeError('Un rythme à juger contient au moins une note.');
  for (let i = 1; i < attendus.length; i++) {
    if ((attendus[i] as number) <= (attendus[i - 1] as number)) {
      throw new RangeError('Les instants attendus doivent être strictement croissants.');
    }
  }
  if (toleranceMs <= 0) throw new RangeError('La tolérance doit être positive.');
}
