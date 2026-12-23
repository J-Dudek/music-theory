import { describe, expect, it } from 'vitest';
import { bilanJournal, SeanceEnregistree } from './journal';

const seance = (id: string, debutMs: number, reussi: boolean): SeanceEnregistree => ({
  id,
  leconId: 'n1-u1-l1',
  debutMs,
  dureeS: 60,
  versionContenu: 1,
  resultats: Array.from({ length: 10 }, () => ({
    type: 'nommer-note' as const,
    resultat: {
      score: reussi ? 1 : 0,
      competences: [{ id: 'note:sol:67', reussi, tempsMs: 1000 }],
    },
  })),
});

describe('bilanJournal', () => {
  it('rejoue les séances dans l’ordre et compte l’XP des compétences nouvellement maîtrisées', () => {
    const bilan = bilanJournal([seance('b', 2, true), seance('a', 1, false)], { vitesse: true });
    // a : 10 XP, rien de maîtrisé ; b : 10 + 5 (≥ 90 %) + 10 (sol maîtrisé).
    expect(bilan.xpParSeance.get('a')).toBe(10);
    expect(bilan.xpParSeance.get('b')).toBe(25);
    expect(bilan.xp).toBe(35);
    expect(bilan.maitrises.get('note:sol:67')).toBeGreaterThanOrEqual(0.8);
  });

  it('ne compte pas l’écoute comme de la lenteur', () => {
    const ecoutee = (type: 'choisir-rythme' | 'dictee-notes' | 'symbole', id: string) =>
      bilanJournal(
        [
          {
            ...seance('a', 1, true),
            resultats: Array.from({ length: 10 }, () => ({
              type,
              resultat: { score: 1, competences: [{ id, reussi: true, tempsMs: 9000 }] },
            })),
          },
        ],
        { vitesse: true },
      ).maitrises.get(id);
    expect(ecoutee('choisir-rythme', 'rythme:blanche')).toBe(1);
    expect(ecoutee('dictee-notes', 'note:sol:67')).toBe(1);
    expect(ecoutee('symbole', 'oreille:expression')).toBe(1);
    // Reconnaître un signe écrit reste une lecture : la lenteur compte.
    expect(ecoutee('symbole', 'signe:forte')).toBeCloseTo(0.7);
  });

  it('laisse le temps de réfléchir quand la réponse n’est pas un réflexe', () => {
    const maitriseApres = (type: 'valeurs' | 'completer-mesure' | 'ordre', id: string) =>
      bilanJournal(
        [
          {
            ...seance('a', 1, true),
            resultats: Array.from({ length: 10 }, () => ({
              type,
              resultat: { score: 1, competences: [{ id, reussi: true, tempsMs: 12_000 }] },
            })),
          },
        ],
        { vitesse: true },
      ).maitrises.get(id);
    expect(maitriseApres('valeurs', 'rythme:soupir')).toBe(1);
    expect(maitriseApres('completer-mesure', 'rythme:ronde')).toBe(1);
    expect(maitriseApres('ordre', 'lecture:reprise')).toBe(1);
  });
});
