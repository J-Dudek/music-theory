import { describe, expect, it } from 'vitest';
import { lireMelodie as lireTexte } from '../../rythme/melodie';
import { duree } from '../../rythme/duree';
import { chiffrage } from '../../rythme/mesure';
import { departMelodie, lireMelodie } from './lire-melodie';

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
    // Le si, trop tard, est une seule faute : pas une note oubliée plus une frappe en trop.
    expect(resultat.score).toBe(1 / 3);
    expect(resultat.competences[0]).toEqual({ id: 'note:sol:67', reussi: true });
  });

  it('ignore les touches de l’amorce et des temps vides d’une levée', () => {
    const levee = lireMelodie.generer(
      {
        cle: 'sol',
        chiffrage: chiffrage(3, 4),
        evenements: lireTexte('ré3:1/4 sol3:1/2 si3:1/4 la3:1/2'),
        tempos: [60],
        anacrouse: duree(1, 4),
      },
      1,
    );
    const { score } = lireMelodie.corriger(levee, {
      ...reglage,
      frappes: [
        { nom: 're', ms: 2000 },
        { nom: 're', ms: 3000 },
        { nom: 're', ms: 4600 },
        { nom: 're', ms: 5000 },
        { nom: 'sol', ms: 6000 },
        { nom: 'si', ms: 8000 },
        { nom: 'la', ms: 9000 },
      ],
    });
    expect(score).toBe(1);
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

  it('une anacrouse part juste avant le premier temps qui suit l’amorce et sa mesure', () => {
    const levee = lireMelodie.generer(
      {
        cle: 'sol',
        chiffrage: chiffrage(3, 4),
        evenements: lireTexte('ré3:1/4 sol3:1/2 si3:1/4 la3:1/2'),
        tempos: [60],
        anacrouse: duree(1, 4),
      },
      1,
    );
    // Trois temps d'amorce, deux temps vides, puis la levée.
    expect(levee.attendusMs).toEqual([5000, 6000, 8000, 9000]);
    expect(levee.battus).toEqual([3, 3, 3, 3]);
    expect(departMelodie(levee)).toBe(5000);
    const { competences } = lireMelodie.corriger(levee, {
      ...reglage,
      frappes: [
        { nom: 're', ms: 5000 },
        { nom: 'do', ms: 6000 },
      ],
    });
    expect(competences.at(-1)).toEqual({ id: 'rythme:anacrouse', reussi: true });
    const manquee = lireMelodie.corriger(levee, {
      ...reglage,
      frappes: [{ nom: 'sol', ms: 6000 }],
    });
    expect(manquee.competences.at(-1)).toEqual({ id: 'rythme:anacrouse', reussi: false });
  });

  it('juge à part les notes qui suivent un changement de mesure', () => {
    const change = lireMelodie.generer(
      {
        cle: 'sol',
        chiffrage: chiffrage(2, 4),
        evenements: lireTexte('sol3:1/4 la3:1/4 si3:1/4 la3:1/4 sol3:1/4'),
        tempos: [60],
        changements: [{ mesure: 2, chiffrage: chiffrage(3, 4) }],
      },
      1,
    );
    expect(change.battus).toEqual([2, 2, 3]);
    expect(departMelodie(change)).toBe(2000);
    const { competences } = lireMelodie.corriger(change, {
      ...reglage,
      frappes: [
        { nom: 'si', ms: 4000 },
        { nom: 'la', ms: 5000 },
        { nom: 'sol', ms: 6000 },
      ],
    });
    expect(competences.at(-1)).toEqual({ id: 'rythme:changement-mesure', reussi: true });
  });

  it('refuse une mélodie dont une mesure est fausse', () => {
    expect(() =>
      lireMelodie.generer(
        {
          cle: 'sol',
          chiffrage: chiffrage(3, 4),
          evenements: lireTexte('sol3:1/2'),
          tempos: [60],
        },
        1,
      ),
    ).toThrow(RangeError);
  });
});
