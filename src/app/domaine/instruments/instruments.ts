import { Cle } from '../notes/cle';
import { Hauteur } from '../notes/hauteur';
import { Pistons, pistonsDuMidi, TRANSPOSITION_TROMPETTE } from './trompette';

export type IdInstrument = 'trompette-sib' | 'cornet-sib' | 'bugle-sib' | 'trombone' | 'euphonium';

export interface InstrumentJoue {
  /** « Je joue… » */
  je: string;
  /** « ta trompette » */
  tien: string;
  /** Tonalité dite après le nom, pour un instrument transpositeur. */
  ton: string | null;
  cle: Cle;
  /** De la note écrite au son réel, en demi-tons. */
  transposition: number;
  /** Demi-tons jusqu'à la note écrite qui se joue pareil à la trompette. */
  versTrompette: number;
  coulisse: boolean;
  /** Son enregistré le plus proche de l'instrument. */
  timbre: 'trompette' | 'trombone';
}

const COMME_LA_TROMPETTE = {
  ton: 'en si♭',
  cle: 'sol',
  transposition: TRANSPOSITION_TROMPETTE,
  versTrompette: 0,
  coulisse: false,
  timbre: 'trompette',
} as const;

/** Écrits en notes réelles : une octave (12) sous la trompette, plus le ton (2) de sa transposition. */
const GRAVE = {
  ton: null,
  cle: 'fa',
  transposition: 0,
  versTrompette: 14,
  timbre: 'trombone',
} as const;

export const INSTRUMENTS: Readonly<Record<IdInstrument, InstrumentJoue>> = {
  'trompette-sib': {
    ...COMME_LA_TROMPETTE,
    je: 'De la trompette en si♭',
    tien: 'ta trompette',
  },
  'cornet-sib': { ...COMME_LA_TROMPETTE, je: 'Du cornet en si♭', tien: 'ton cornet' },
  'bugle-sib': { ...COMME_LA_TROMPETTE, je: 'Du bugle en si♭', tien: 'ton bugle' },
  trombone: { ...GRAVE, coulisse: true, je: 'Du trombone (clé de fa)', tien: 'ton trombone' },
  euphonium: {
    ...GRAVE,
    coulisse: false,
    je: 'De l’euphonium (clé de fa)',
    tien: 'ton euphonium',
  },
};

/** Null sans instrument, ou pour un réglage venu d'une version plus récente. */
export function instrumentDe(id: string): InstrumentJoue | null {
  return Object.hasOwn(INSTRUMENTS, id) ? INSTRUMENTS[id as IdInstrument] : null;
}

/** Demi-tons ajoutés par chaque piston ; la coulisse descend d'autant de positions. */
const DEMI_TONS = { 1: 2, 2: 1, 3: 3 } as const;

function direPistons(pistons: Pistons): string {
  if (pistons.length === 0) return 'à vide';
  return `${pistons.length > 1 ? 'pistons' : 'piston'} ${pistons.join('-')}`;
}

/** « à vide », « pistons 1-3 », « 4e position » ; null hors de la tessiture enseignée. */
export function direDoigte(instrument: InstrumentJoue, note: Hauteur): string | null {
  const pistons = pistonsDuMidi(note.midi + instrument.versTrompette);
  if (!pistons) return null;
  if (!instrument.coulisse) return direPistons(pistons);
  const position = 1 + pistons.reduce((total, p) => total + DEMI_TONS[p], 0);
  return `${position === 1 ? '1re' : `${position}e`} position`;
}
