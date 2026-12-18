import { describe, expect, it } from 'vitest';
import { lundi, semaine } from './calendrier';
import { SeanceDatee, notesLentes, semainesRecentes } from './statistiques';

const note = (id: string, reussi: boolean, tempsMs?: number) =>
  tempsMs === undefined ? { id, reussi } : { id, reussi, tempsMs };

function seance(jour: number, competences: ReturnType<typeof note>[], dureeS = 300): SeanceDatee {
  return {
    jour,
    dureeS,
    resultats: competences.map((c) => ({
      type: 'nommer-note',
      resultat: { competences: [c], score: c.reussi ? 1 : 0 },
    })),
  };
}

describe('notesLentes', () => {
  it('classe les notes de la plus lente à la plus rapide, sur les réponses justes', () => {
    const lentes = notesLentes([
      seance(10, [
        note('note:fa:65', true, 3000),
        note('note:fa:65', true, 2600),
        note('note:fa:65', true, 2800),
        note('note:fa:65', false, 9000),
        note('note:sol:67', true, 1000),
        note('note:sol:67', true, 1200),
        note('note:sol:67', true, 1100),
        note('rythme:noire', true),
      ]),
    ]);
    expect(lentes).toEqual([
      { competence: 'note:fa:65', medianeMs: 2800 },
      { competence: 'note:sol:67', medianeMs: 1100 },
    ]);
  });

  it('attend trois réponses justes chronométrées et ne garde que les plus récentes', () => {
    const anciennes = Array.from({ length: 20 }, () => note('note:la:69', true, 4000));
    const lentes = notesLentes(
      [
        seance(12, [note('note:la:69', true, 1000), note('note:la:69', true, 1000)]),
        seance(1, [...anciennes, note('note:mi:64', true, 2000), note('note:mi:64', true, 2000)]),
      ],
      { recents: 2 },
    );
    expect(lentes).toEqual([{ competence: 'note:la:69', medianeMs: 1000 }]);
  });
});

describe('semainesRecentes', () => {
  const aujourdhui = lundi(semaine(100)) + 2;

  it('compte jours actifs, minutes, exactitude et temps médian de chaque semaine', () => {
    const [avant, courante] = semainesRecentes(
      [
        seance(aujourdhui, [note('note:do:60', true, 1000), note('note:re:62', false, 3000)], 240),
        seance(aujourdhui, [note('rythme:noire', true)], 120),
        seance(aujourdhui - 1, [note('note:do:60', true, 2000)], 60),
      ],
      aujourdhui,
      { semaines: 2 },
    );
    expect(avant).toEqual({
      lundi: lundi(semaine(aujourdhui) - 1),
      joursActifs: 0,
      minutes: 0,
      exactitude: null,
      medianeNoteMs: null,
    });
    expect(courante).toEqual({
      lundi: lundi(semaine(aujourdhui)),
      joursActifs: 2,
      minutes: 7,
      exactitude: 3 / 4,
      medianeNoteMs: 2000,
    });
  });

  it('ignore ce qui sort de la fenêtre', () => {
    const semaines = semainesRecentes(
      [seance(aujourdhui - 70, [note('note:do:60', true, 1000)])],
      aujourdhui,
      { semaines: 8 },
    );
    expect(semaines).toHaveLength(8);
    expect(semaines.every((s) => s.joursActifs === 0)).toBe(true);
  });
});
