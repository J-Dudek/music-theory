import { describe, expect, it } from 'vitest';
import { lireNote } from '../../notes/hauteur';
import {
  ecouter,
  EtatEcoute,
  jouerNote,
  notesAJouer,
  ParamsJouerNote,
  QuestionJouerNote,
  serieAJouer,
  situer,
  TENUE_AUTRE_MS,
  TENUE_JUSTE_MS,
  TOLERANCES,
} from './jouer-note';

const sol = lireNote('sol3');
const params = (p: Partial<ParamsJouerNote> = {}): ParamsJouerNote => ({
  notes: [sol],
  transposition: -2,
  toleranceCents: TOLERANCES.moyenne,
  octaveLibre: false,
  ...p,
});
const question = (p: Partial<ParamsJouerNote> = {}): QuestionJouerNote =>
  jouerNote.generer(params(p), 1);

describe('jouer-note', () => {
  it('attend le son réel : un sol écrit pour la trompette sonne fa', () => {
    expect(question()).toMatchObject({ type: 'jouer-note', note: sol, midiReel: 65 });
    expect(question({ transposition: 0 }).midiReel).toBe(67);
  });

  it('refuse une liste vide', () => {
    expect(() => jouerNote.generer(params({ notes: [] }), 1)).toThrow(RangeError);
  });

  it('situe ce qui est joué par rapport à la note attendue', () => {
    const q = question();
    expect(situer(q, 65)).toEqual({ verdict: 'juste', cents: 0 });
    expect(situer(q, 65.25).verdict).toBe('juste');
    expect(situer(q, 65.3)).toEqual({ verdict: 'haut', cents: 30 });
    expect(situer(q, 64.6)).toEqual({ verdict: 'bas', cents: -40 });
    expect(situer(q, 66).verdict).toBe('autre');
    // Un sol réel : l'élève a oublié la transposition.
    expect(situer(q, 67).verdict).toBe('autre');
  });

  it('suit la tolérance choisie', () => {
    expect(situer(question({ toleranceCents: TOLERANCES.souple }), 65.45).verdict).toBe('juste');
    expect(situer(question({ toleranceCents: TOLERANCES.precise }), 65.15).verdict).toBe('haut');
  });

  it('l’octave compte, sauf si elle est libre', () => {
    expect(situer(question(), 53).verdict).toBe('autre');
    const libre = question({ octaveLibre: true });
    expect(situer(libre, 53).verdict).toBe('juste');
    expect(situer(libre, 77.4)).toEqual({ verdict: 'haut', cents: 40 });
    expect(situer(libre, 71).verdict).toBe('autre');
  });

  it('corrige la note tenue, sans mesurer la vitesse', () => {
    expect(jouerNote.corriger(question(), { midiExact: 65.1 })).toEqual({
      score: 1,
      competences: [{ id: 'jouer:sol:67', reussi: true }],
    });
    expect(jouerNote.corriger(question(), { midiExact: 60 }).score).toBe(0);
    expect(jouerNote.corriger(question(), { midiExact: null }).competences).toEqual([
      { id: 'jouer:sol:67', reussi: false },
    ]);
    const siBemol = question({ notes: [lireNote('si♭3')] });
    expect(jouerNote.corriger(siBemol, { midiExact: null }).competences[0]?.id).toBe(
      'jouer:sib:70',
    );
  });
});

describe('ecouter', () => {
  const q = question();
  const suivre = (etat: EtatEcoute, sons: [number, number | null][]): EtatEcoute =>
    sons.reduce((e, [t, midi]) => ecouter(e, midi, t, q), etat);
  const pret: EtatEcoute = { armee: true, tenue: null, reponse: null };

  it('retient une note juste une fois tenue', () => {
    const debut = suivre(pret, [
      [0, 65],
      [TENUE_JUSTE_MS - 1, 65.1],
    ]);
    expect(debut.reponse).toBeNull();
    expect(ecouter(debut, 65, TENUE_JUSTE_MS, q).reponse).toBe(65);
  });

  it('laisse plus de temps à une autre note', () => {
    const debut = suivre(pret, [
      [0, 60],
      [TENUE_JUSTE_MS, 60],
    ]);
    expect(debut.reponse).toBeNull();
    expect(ecouter(debut, 60, TENUE_AUTRE_MS, q).reponse).toBe(60);
  });

  it('ne juge pas la bonne note un peu fausse : elle se corrige', () => {
    const e = suivre(pret, [
      [0, 64.6],
      [5_000, 64.6],
    ]);
    expect(e.reponse).toBeNull();
    expect(
      suivre(e, [
        [5_100, 65],
        [5_100 + TENUE_JUSTE_MS, 65],
      ]).reponse,
    ).toBe(65);
  });

  it('repart de zéro après un silence ou un changement de note', () => {
    expect(
      suivre(pret, [
        [0, 65],
        [300, null],
        [400, 65],
        [600, 65],
      ]).reponse,
    ).toBeNull();
    // Une gamme montante ne tient aucune note.
    expect(
      suivre(pret, [
        [0, 57],
        [400, 59],
        [800, 60],
        [1_200, 62],
      ]).reponse,
    ).toBeNull();
  });

  it('attend un silence avant d’écouter, si la note d’avant sonne encore', () => {
    const attente: EtatEcoute = { ...pret, armee: false };
    const encore = suivre(attente, [
      [0, 65],
      [2_000, 65],
    ]);
    expect(encore.reponse).toBeNull();
    expect(
      suivre(encore, [
        [2_100, null],
        [2_200, 65],
        [2_200 + TENUE_JUSTE_MS, 65],
      ]).reponse,
    ).toBe(65);
  });

  it('une réponse donnée ne change plus', () => {
    const fait: EtatEcoute = { ...pret, reponse: 65 };
    expect(ecouter(fait, 40, 9_000, q)).toBe(fait);
  });
});

describe('serieAJouer', () => {
  it('ne redemande jamais la même note de suite, et se rejoue à l’identique', () => {
    const p = params({ notes: ['do3', 'ré3', 'mi3'].map(lireNote) });
    for (let graine = 0; graine < 200; graine++) {
      const serie = serieAJouer(p, 8, graine);
      expect(serie).toHaveLength(8);
      expect(serie.every((s, i) => s.midiReel !== serie[i - 1]?.midiReel)).toBe(true);
      expect(serieAJouer(p, 8, graine)).toEqual(serie);
    }
  });

  it('accepte une seule note', () => {
    expect(serieAJouer(params(), 3, 1)).toHaveLength(3);
  });
});

describe('notesAJouer', () => {
  const exercices = [
    {
      type: 'nommer-note' as const,
      params: { cle: 'sol' as const, notes: ['sol3', 'la3', 'la4'].map(lireNote) },
    },
    {
      type: 'placer-note' as const,
      params: {
        cle: 'sol' as const,
        notes: ['la3', 'mi3'].map(lireNote),
        positions: { min: 0, max: 4 },
      },
    },
    { type: 'nommer-note' as const, params: { cle: 'fa' as const, notes: [lireNote('fa2')] } },
    { type: 'toucher-ligne' as const, params: { genres: ['ligne' as const] } },
  ];

  it('reprend les notes déjà lues en clé de sol, sans doublon, du grave à l’aigu', () => {
    expect(notesAJouer(exercices, 'sol', () => true)).toEqual(
      ['mi3', 'sol3', 'la3', 'la4'].map(lireNote),
    );
  });

  it('ou en clé de fa, pour les instruments graves', () => {
    expect(notesAJouer(exercices, 'fa', () => true)).toEqual([lireNote('fa2')]);
  });

  it('écarte ce que l’instrument ne joue pas encore', () => {
    expect(notesAJouer(exercices, 'sol', (n) => n.midi < 80)).toHaveLength(3);
  });
});
