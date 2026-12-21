import { describe, expect, it } from 'vitest';
import { lireMelodie as lireTexte } from '../../rythme/melodie';
import { chiffrage } from '../../rythme/mesure';
import { lireMelodie } from './lire-melodie';

const q = lireMelodie.generer(
  {
    cle: 'sol',
    chiffrage: chiffrage(2, 4),
    evenements: lireTexte('sol3:1/4 la3:1/4 si3:1/2~ si3:1/4 -:1/4'),
    tempos: [60],
  },
  1,
);
const reglage = { compensationMs: 0, toleranceMs: 150 };

describe('lireMelodie', () => {
  it('attend une frappe par note attaquée, après une mesure d’amorce', () => {
    expect(q.attendusMs).toEqual([2000, 3000, 4000]);
    expect(q.attaquees.map((n) => n.nom)).toEqual(['sol', 'la', 'si']);
    expect(q.clicsMs).toEqual([0, 1000, 2000, 3000, 4000]);
  });

  it('exige le bon nom au bon moment', () => {
    const resultat = lireMelodie.corriger(q, {
      ...reglage,
      frappes: [
        { nom: 'sol', ms: 2040 },
        { nom: 'do', ms: 3000 },
        { nom: 'si', ms: 4500 },
      ],
    });
    expect(resultat.competences.map((c) => c.reussi)).toEqual([true, false, false]);
    expect(resultat.score).toBe(1 / 4);
    expect(resultat.competences[0]).toEqual({ id: 'note:sol:67', reussi: true });
  });

  it('avec une armure, une note qu’elle altère entraîne aussi l’armure', () => {
    const enRe = lireMelodie.generer(
      {
        cle: 'sol',
        chiffrage: chiffrage(2, 4),
        evenements: lireTexte('sol3:1/4 fa♯3:1/4'),
        tempos: [60],
        armure: 2,
      },
      1,
    );
    expect(enRe.armure).toBe(2);
    const { score, competences } = lireMelodie.corriger(enRe, {
      ...reglage,
      frappes: [
        { nom: 'sol', ms: 2000 },
        { nom: 'fa', ms: 3000 },
      ],
    });
    expect(score).toBe(1);
    expect(competences).toEqual([
      { id: 'note:sol:67', reussi: true },
      { id: 'note:fa:66', reussi: true },
      { id: 'armure:re', reussi: true },
    ]);
  });
});
