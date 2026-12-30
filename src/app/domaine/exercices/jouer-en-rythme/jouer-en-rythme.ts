import { cleHauteur } from '../../notes/hauteur';
import { juger } from '../../rythme/juger';
import { mediane } from '../../rythme/statistiques';
import { resultatCompetence } from '../competences';
import { compterFautes } from '../frappes';
import { QuestionJouerNote, situer } from '../jouer-note/jouer-note';
import { Resultat } from '../types';

/** Ce que le micro entend à un instant, dans l'horloge des clics. */
export interface LectureMicro {
  ms: number;
  /** Hauteur réelle, fraction comprise ; null si rien de net. */
  midi: number | null;
  /** Le volume vient de remonter d'un coup. */
  attaque: boolean;
}

export interface NoteJouee {
  ms: number;
  midi: number;
}

export interface NoteAttendue extends QuestionJouerNote {
  ms: number;
}

/** Au-delà, ce n'est plus du vibrato mais une autre note (demi-tons) ⚙️ */
const AUTRE_NOTE = 0.7;
/** Lectures d'accord avant de croire à un changement de hauteur : une seule peut se tromper ⚙️ */
const CONFIRMATIONS = 3;
/** La hauteur se lit sur les 85 dernières ms : elle change environ une demi-fenêtre trop tard. */
const RETARD_HAUTEUR_MS = 40;
/** Juste après l'attaque, l'analyse entend encore la note d'avant ⚙️ */
const TRANSITION_MS = 90;
/** Entre une attaque et sa première hauteur nette ; au-delà, l'attaque était un bruit ⚙️ */
const ATTENTE_HAUTEUR_MS = 200;
/** Un silence plus long que ça termine la note ⚙️ */
const SILENCE_MS = 100;

/** Découpe ce qu'a entendu le micro en notes : une attaque, un retour de silence ou un changement de hauteur. */
export function notesJouees(lectures: readonly LectureMicro[]): NoteJouee[] {
  const notes: { ms: number; lues: { ms: number; midi: number }[] }[] = [];
  let derniereNetteMs = -Infinity;
  let autres: { ms: number; midi: number }[] = [];
  const ouvrir = (ms: number, lues: { ms: number; midi: number }[] = []) => {
    notes.push({ ms, lues });
    autres = [];
  };
  for (const { ms, midi, attaque } of lectures) {
    if (attaque) ouvrir(ms);
    if (midi === null) continue;
    const silence = ms - derniereNetteMs > SILENCE_MS;
    derniereNetteMs = ms;
    let note = notes.at(-1);
    // Sans attaque nette juste avant, le son a commencé quand sa hauteur s'est fait entendre.
    if (!note || (silence && (note.lues.length > 0 || ms - note.ms > ATTENTE_HAUTEUR_MS))) {
      ouvrir(ms - RETARD_HAUTEUR_MS);
      note = notes.at(-1);
    }
    if (!note) continue;
    const etablies = note.lues.filter((l) => l.ms - note.ms >= TRANSITION_MS);
    const reference = etablies.length > 0 ? mediane(etablies.map((l) => l.midi)) : null;
    if (reference === null || Math.abs(midi - reference) <= AUTRE_NOTE) {
      note.lues.push({ ms, midi });
      autres = [];
      continue;
    }
    const memes = autres.filter((a) => Math.abs(a.midi - midi) <= AUTRE_NOTE);
    autres = [...memes, { ms, midi }];
    const [premiere] = autres;
    if (premiere && autres.length >= CONFIRMATIONS) {
      ouvrir(premiere.ms - RETARD_HAUTEUR_MS, autres);
    }
  }
  return notes.flatMap(({ ms, lues }) => {
    // Un clic ou un choc : une attaque, mais aucune hauteur qui tienne.
    if (lues.length < CONFIRMATIONS) return [];
    const etablies = lues.filter((l) => l.ms - ms >= TRANSITION_MS);
    return [
      { ms, midi: mediane((etablies.length > 0 ? etablies : lues.slice(-3)).map((l) => l.midi)) },
    ];
  });
}

export interface CorrectionEnRythme {
  resultat: Resultat;
  notes: { hauteur: boolean; rythme: boolean }[];
  enTrop: number;
  /** Retard constant effacé : celui de l'appareil, et un peu de l'élève. */
  retardMs: number;
}

/** Retards essayés : le micro et l'analyse en ajoutent toujours, variable selon l'appareil ⚙️ */
const RETARD_MIN_MS = -50;
const RETARD_MAX_MS = 300;
const PAS_RETARD_MS = 10;

/**
 * Hauteur et rythme jugés ensemble. Le retard du micro ne se mesure pas : on garde celui qui
 * explique le mieux ce qu'on a entendu. On juge donc la régularité, pas une avance constante.
 */
export function corrigerEnRythme(
  attendues: readonly NoteAttendue[],
  { lectures, toleranceMs }: { lectures: readonly LectureMicro[]; toleranceMs: number },
): CorrectionEnRythme {
  const jouees = notesJouees(lectures);
  const attendus = attendues.map((a) => a.ms);
  const essayer = (retardMs: number) => {
    const debut = (attendus[0] ?? 0) + retardMs - toleranceMs;
    const retenues = jouees.filter((n) => n.ms >= debut);
    const jugement = juger({
      attendus,
      frappes: retenues.map((n) => n.ms),
      compensationMs: retardMs,
      toleranceMs,
    });
    const notes = attendues.map((attendue, i) => {
      const frappeMs = jugement.notes[i]?.frappeMs ?? null;
      const jouee = retenues.find((n) => n.ms === frappeMs);
      return {
        rythme: jouee !== undefined,
        hauteur: jouee !== undefined && situer(attendue, jouee.midi).verdict === 'juste',
      };
    });
    const ecarts = jugement.notes.flatMap((n) => (n.ecartMs === null ? [] : [n.ecartMs]));
    return {
      retardMs,
      notes,
      enTrop: compterFautes(jugement, retardMs).enTrop,
      justes: notes.filter((n) => n.hauteur).length,
      placees: jugement.reussies,
      ecarts,
      ecart: ecarts.reduce((somme, e) => somme + Math.abs(e), 0),
    };
  };
  let meilleur = essayer(0);
  for (let retard = RETARD_MIN_MS; retard <= RETARD_MAX_MS; retard += PAS_RETARD_MS) {
    const essai = essayer(retard);
    const gain =
      essai.justes - meilleur.justes ||
      essai.placees - meilleur.placees ||
      meilleur.ecart - essai.ecart;
    if (gain > 0) meilleur = essai;
  }
  // Le retard qui place le plus de notes peut tomber entre les notes à l'heure et les autres,
  // et doubler la tolérance. Celui de l'appareil est celui de la majorité.
  if (meilleur.ecarts.length > 0) {
    const majorite = meilleur.retardMs + mediane(meilleur.ecarts);
    meilleur = essayer(Math.min(RETARD_MAX_MS, Math.max(RETARD_MIN_MS, majorite)));
  }
  const { notes, enTrop, justes, retardMs } = meilleur;
  return {
    resultat: {
      score: justes / (attendues.length + enTrop),
      competences: attendues.map((a, i) =>
        resultatCompetence(`jouer:${cleHauteur(a.note)}`, notes[i]?.hauteur === true, undefined),
      ),
    },
    notes,
    enTrop,
    retardMs,
  };
}
