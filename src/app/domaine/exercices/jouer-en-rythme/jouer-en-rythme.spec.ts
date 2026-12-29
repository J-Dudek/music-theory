import { describe, expect, it } from 'vitest';
import { lireNote } from '../../notes/hauteur';
import { jouerNote } from '../jouer-note/jouer-note';
import { corrigerEnRythme, LectureMicro, NoteAttendue, notesJouees } from './jouer-en-rythme';

const PAS_MS = 16;

/** Ce que le micro lit d'une suite de notes ; `langue` : l'attaque s'entend au volume. */
function lectures(
  notes: readonly { ms: number; dureeMs: number; midi: number; langue?: boolean }[],
  finMs: number,
): LectureMicro[] {
  const lues: LectureMicro[] = [];
  const attaquees = new Set<number>();
  for (let ms = 0; ms <= finMs; ms += PAS_MS) {
    const i = notes.findIndex((n) => ms >= n.ms && ms < n.ms + n.dureeMs);
    const note = notes[i];
    const attaque = note !== undefined && note.langue !== false && !attaquees.has(i);
    if (attaque) attaquees.add(i);
    lues.push({ ms, midi: note?.midi ?? null, attaque });
  }
  return lues;
}

const attendue = (note: string, ms: number): NoteAttendue => ({
  ...jouerNote.generer(
    { notes: [lireNote(note)], transposition: 0, toleranceCents: 50, octaveLibre: false },
    0,
  ),
  ms,
});
/** do ré mi mi, à la noire. */
const PHRASE = [
  attendue('do3', 1000),
  attendue('ré3', 2000),
  attendue('mi3', 3000),
  attendue('mi3', 4000),
];
const jouer = (decalages: readonly number[], midis = [60, 62, 64, 64], dureeMs = 850) =>
  lectures(
    midis.map((midi, i) => ({ ms: 1000 * (i + 1) + (decalages[i] ?? 0), dureeMs, midi })),
    6000,
  );

describe('notesJouees', () => {
  it('sépare deux notes répétées d’un coup de langue', () => {
    const lues = lectures(
      [
        { ms: 160, dureeMs: 320, midi: 64 },
        { ms: 480, dureeMs: 320, midi: 64 },
      ],
      1000,
    );
    expect(notesJouees(lues).map((n) => n.midi)).toEqual([64, 64]);
  });

  it('sépare deux notes liées à leur changement de hauteur', () => {
    const notes = notesJouees(
      lectures(
        [
          { ms: 160, dureeMs: 480, midi: 60 },
          { ms: 640, dureeMs: 480, midi: 62, langue: false },
        ],
        1300,
      ),
    );
    expect(notes.map((n) => n.midi)).toEqual([60, 62]);
    // L'analyse porte sur le son des 85 dernières ms : elle voit la note un peu après.
    expect(notes[1]?.ms).toBeLessThanOrEqual(640);
    expect(notes[1]?.ms).toBeGreaterThan(560);
  });

  it('ignore un bruit bref, une lecture isolée et un vibrato', () => {
    const lues = lectures([{ ms: 160, dureeMs: 800, midi: 60 }], 1000).map((l, i) => ({
      ...l,
      midi: l.midi === null ? null : i === 30 ? 72 : l.midi + 0.3 * Math.sin(i),
    }));
    lues.splice(2, 1, { ms: 32, midi: null, attaque: true });
    expect(notesJouees(lues)).toHaveLength(1);
  });

  it('date la première note de son arrivée, pas du bruit qui la précède', () => {
    const lues = lectures([{ ms: 800, dureeMs: 480, midi: 60, langue: false }], 1400);
    lues[0] = { ms: 0, midi: null, attaque: true };
    const [note] = notesJouees(lues);
    expect(note?.ms).toBeGreaterThan(740);
    expect(note?.ms).toBeLessThanOrEqual(800);
  });

  it('ne compte qu’une note quand la hauteur se lit après l’attaque', () => {
    const lues = lectures(
      [
        { ms: 160, dureeMs: 480, midi: 60 },
        { ms: 640, dureeMs: 480, midi: 67 },
      ],
      1200,
    ).map((l) => (l.ms >= 640 && l.ms < 700 ? { ...l, midi: 60 } : l));
    const notes = notesJouees(lues);
    expect(notes.map((n) => n.midi)).toEqual([60, 67]);
    expect(notes[1]?.ms).toBe(640);
  });
});

describe('corrigerEnRythme', () => {
  const corriger = (lues: readonly LectureMicro[]) =>
    corrigerEnRythme(PHRASE, { lectures: lues, toleranceMs: 120 });

  it('accepte une phrase juste et en rythme', () => {
    const c = corriger(jouer([0, 0, 0, 0]));
    expect(c.resultat.score).toBe(1);
    expect(c.notes.every((n) => n.hauteur && n.rythme)).toBe(true);
    expect(c.resultat.competences[0]).toEqual({ id: 'jouer:do:60', reussi: true });
  });

  it('efface le retard constant du micro, pas l’irrégularité', () => {
    const regulier = corriger(jouer([180, 190, 175, 185]));
    expect(regulier.resultat.score).toBe(1);
    expect(regulier.retardMs).toBeGreaterThan(50);
    const bancal = corriger(jouer([0, 0, 260, 0]));
    expect(bancal.notes.map((n) => n.rythme)).toEqual([true, true, false, true]);
    expect(bancal.resultat.score).toBeLessThan(0.8);
  });

  it('se cale sur la majorité des notes, pas à mi-chemin des notes en retard', () => {
    // Un retard de 100 ms rendrait tout « à temps » : il cacherait la note bancale.
    const c = corriger(jouer([0, 0, 200, 0], undefined, 600));
    expect(c.notes.map((n) => n.rythme)).toEqual([true, true, false, true]);
    expect(Math.abs(c.retardMs)).toBeLessThan(30);
  });

  it('distingue une fausse note d’une note mal placée', () => {
    const c = corriger(jouer([0, 0, 0, 0], [60, 65, 64, 64]));
    expect(c.notes[1]).toEqual({ hauteur: false, rythme: true });
    expect(c.resultat.score).toBe(0.75);
    expect(c.resultat.competences[1]?.reussi).toBe(false);
  });

  it('compte les notes en trop, mais pas ce qui précède la phrase', () => {
    const enTrop = jouer([0, 0, 0, 0], [60, 62, 64, 64], 300);
    const avant = lectures([{ ms: 100, dureeMs: 300, midi: 60 }], 500);
    const milieu = lectures([{ ms: 2500, dureeMs: 200, midi: 70 }], 6000);
    const fusion = enTrop.map((l, i) =>
      l.midi !== null || l.attaque ? l : milieu[i]?.midi ? milieu[i] : (avant[i] ?? l),
    );
    const c = corriger(fusion);
    expect(c.enTrop).toBe(1);
    expect(c.resultat.score).toBeCloseTo(4 / 5);
  });

  it('ne plante pas dans le silence', () => {
    const c = corriger(lectures([], 6000));
    expect(c.resultat.score).toBe(0);
    expect(c.notes.every((n) => !n.rythme && !n.hauteur)).toBe(true);
    expect(corriger([]).resultat.score).toBe(0);
  });
});
