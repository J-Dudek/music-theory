import { describe, expect, it } from 'vitest';
import type { QuestionPrevue } from './composer';
import {
  demarrer,
  estReprenable,
  PAUSE_MAX_MS,
  repondre,
  Reponse,
  rouvrir,
  VALIDITE_REPRISE_MS,
  versJournal,
} from './deroulement';

const question = (rang: number): QuestionPrevue => ({
  exercice: rang,
  graine: rang,
  question: { type: 'toucher-ligne', genre: 'ligne', numero: 1 } as QuestionPrevue['question'],
});
const reponse = (juste: boolean): Reponse => ({
  juste,
  explication: null,
  resultat: { score: juste ? 1 : 0, competences: [] },
});
const neuve = () =>
  demarrer(
    { id: 's1', leconId: 'n0-u1-l1', versionContenu: 5, questions: [question(0), question(1)] },
    1_000,
  );

describe('déroulement d’une séance', () => {
  it('compte le temps passé, réponse après réponse', () => {
    const s = repondre(repondre(neuve(), reponse(true), 5_000), reponse(false), 9_000);
    expect(s.reponses.map((r) => r.juste)).toEqual([true, false]);
    expect(s.actifMs).toBe(8_000);
  });

  it('ne compte pas un téléphone posé, ni une horloge qui recule', () => {
    const longue = repondre(neuve(), reponse(true), 1_000 + 10 * PAUSE_MAX_MS);
    expect(longue.actifMs).toBe(PAUSE_MAX_MS);
    expect(repondre(neuve(), reponse(true), 0).actifMs).toBe(0);
  });

  it('ne compte pas l’absence entre deux ouvertures', () => {
    const avant = repondre(neuve(), reponse(true), 5_000);
    const apres = repondre(rouvrir(avant, 90_000), reponse(true), 93_000);
    expect(apres.actifMs).toBe(7_000);
  });

  it('refuse une réponse de trop', () => {
    const finie = repondre(repondre(neuve(), reponse(true), 2_000), reponse(true), 3_000);
    expect(() => repondre(finie, reponse(true), 4_000)).toThrow(RangeError);
  });

  it('se reprend seulement si elle est entamée, récente et du même contenu', () => {
    const contexte = { versionContenu: 5, maintenant: 6_000 };
    const entamee = repondre(neuve(), reponse(true), 5_000);
    expect(estReprenable(entamee, contexte)).toBe(true);
    expect(estReprenable(neuve(), contexte)).toBe(false);
    expect(estReprenable(repondre(entamee, reponse(true), 5_500), contexte)).toBe(false);
    expect(estReprenable(entamee, { ...contexte, versionContenu: 6 })).toBe(false);
    expect(
      estReprenable(entamee, { ...contexte, maintenant: 5_000 + VALIDITE_REPRISE_MS + 1 }),
    ).toBe(false);
  });

  it('s’écrit au journal avec le type de chaque question', () => {
    const s = repondre(repondre(neuve(), reponse(true), 5_000), reponse(false), 9_400);
    expect(versJournal(s)).toEqual({
      id: 's1',
      leconId: 'n0-u1-l1',
      versionContenu: 5,
      debutMs: 1_000,
      dureeS: 8,
      resultats: [
        { type: 'toucher-ligne', resultat: { score: 1, competences: [] } },
        { type: 'toucher-ligne', resultat: { score: 0, competences: [] } },
      ],
    });
  });
});
