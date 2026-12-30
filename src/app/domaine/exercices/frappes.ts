import { ecartsAuPlusProche } from '../rythme/calibration';
import { calculerFenetre, Jugement, juger, NoteJugee } from '../rythme/juger';
import { periodeMs } from '../rythme/pulsation';
import { mediane } from '../rythme/statistiques';

/** Frappes dans l'horloge des clics (ms), avec le réglage de l'appareil et du niveau. */
export interface ReponseFrappes {
  frappesMs: readonly number[];
  compensationMs: number;
  /** Tolérance du niveau, bonus d'ambiance compris. */
  toleranceMs: number;
}

/** Une compétence de rythme est réussie à 80 % de frappes justes ⚙️. */
export const SEUIL_REUSSITE_RYTHME = 0.8;

/** Anticiper un métronome de 50 à 120 ms est habituel, et la latence s'y ajoute ⚙️ */
const DECALAGE_MAX_MS = 120;
/** Sur moins de frappes, une médiane ne dit rien de l'habitude, sauf si le rythme n'en demande pas plus ⚙️ */
const FRAPPES_MIN_DECALAGE = 4;

export interface BilanFrappes {
  jugement: Jugement;
  score: number;
  /** Notes oubliées dont la frappe est tombée à côté : une seule faute, pas deux. */
  aCote: number;
  /** Frappes qui ne visaient aucune note oubliée. */
  enTrop: number;
  /** Avance (négative) ou retard constant du joueur, effacé avant de juger. */
  decalageMs: number;
  /** Compensation de l'appareil et décalage du joueur réunis. */
  compensationMs: number;
}

/**
 * Juge la régularité : ce qui précède `debutMs`, le premier temps à jouer, ne compte pas, et une
 * avance ou un retard constant n'est pas une faute.
 */
export function jugerFrappes(
  attendusMs: readonly number[],
  debutMs: number,
  { frappesMs, compensationMs, toleranceMs }: ReponseFrappes,
): BilanFrappes {
  const fenetreMs = calculerFenetre(attendusMs, toleranceMs);
  const essayer = (decalageMs: number) => {
    const total = compensationMs + decalageMs;
    const jugement = juger({
      attendus: attendusMs,
      frappes: frappesMs.filter((f) => f >= debutMs + total - fenetreMs),
      compensationMs: total,
      toleranceMs,
    });
    return { jugement, decalageMs, compensationMs: total };
  };
  const brut = essayer(0);
  const recale = essayer(decalageConstant(attendusMs, fenetreMs, frappesMs, compensationMs));
  const retenu = recale.jugement.reussies >= brut.jugement.reussies ? recale : brut;
  const { aCote, enTrop } = compterFautes(retenu.jugement, retenu.compensationMs);
  return {
    ...retenu,
    aCote,
    enTrop,
    // Les frappes en trop pèsent aussi : frapper partout ne doit pas payer.
    score: retenu.jugement.reussies / (attendusMs.length + enTrop),
  };
}

function decalageConstant(
  attendusMs: readonly number[],
  fenetreMs: number,
  frappesMs: readonly number[],
  compensationMs: number,
): number {
  const max = calculerFenetre(attendusMs, DECALAGE_MAX_MS);
  const ecarts = ecartsAuPlusProche(
    attendusMs,
    frappesMs.map((f) => f - compensationMs),
  ).filter((e) => Math.abs(e) <= max + fenetreMs);
  if (ecarts.length < Math.min(FRAPPES_MIN_DECALAGE, attendusMs.length)) return 0;
  return Math.min(max, Math.max(-max, mediane(ecarts)));
}

/** Une frappe mal placée laisse une note oubliée et une frappe sans note : c'est la même faute. */
export function compterFautes(
  { notes, enTrop }: Jugement,
  compensationMs: number,
): { aCote: number; enTrop: number } {
  const visees = new Set<NoteJugee>();
  for (const frappe of enTrop) {
    const distance = (n: NoteJugee) => Math.abs(frappe - compensationMs - n.attenduMs);
    const visee = notes.reduce((proche, n) => (distance(n) < distance(proche) ? n : proche));
    if (visee.verdict === 'oubliee') visees.add(visee);
  }
  return { aCote: visees.size, enTrop: enTrop.length - visees.size };
}

export function verifierTempos(tempos: readonly number[]): void {
  if (tempos.length === 0) throw new RangeError('Au moins un tempo.');
  for (const bpm of tempos) periodeMs(bpm);
}
