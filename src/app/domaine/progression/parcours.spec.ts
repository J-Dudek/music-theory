import { describe, expect, it } from 'vitest';
import { EtapesNiveau, etatParcours, idPositionnement, SeanceFaite } from './parcours';

const niveau = (n: number, unites: number): EtapesNiveau => ({
  id: `n${n}`,
  unites: Array.from({ length: unites }, (_, u) => ({
    id: `n${n}-u${u + 1}`,
    lecons: [1, 2, 3].map((l) => `n${n}-u${u + 1}-l${l}`),
    bilan: `n${n}-u${u + 1}-bilan`,
  })),
  defi: `n${n}-defi`,
});
const PARCOURS = [niveau(0, 2), niveau(1, 1)];
const faite = (
  leconId: string,
  score = 1,
  tempsMedianMs: number | null = null,
  rythme: number | null = null,
): SeanceFaite => ({
  leconId,
  resume: { score, tempsMedianMs, rythme },
});
const lecons = (u: string) => [1, 2, 3].map((l) => faite(`${u}-l${l}`));
const etat = (seances: SeanceFaite[], vitesse = true) =>
  etatParcours(PARCOURS, seances, { vitesse });

describe('etatParcours', () => {
  it('n’ouvre que la première leçon au départ', () => {
    const e = etat([]);
    expect(e.get('n0-u1-l1')).toBe('ouverte');
    expect(e.get('n0-u1-l2')).toBe('verrouillee');
    expect(e.get('n0-u1-bilan')).toBe('verrouillee');
    expect(e.get('n1-u1-l1')).toBe('verrouillee');
  });

  it('ouvre la leçon suivante dès qu’une leçon est faite, quel que soit le score', () => {
    const e = etat([faite('n0-u1-l1', 0.2)]);
    expect(e.get('n0-u1-l1')).toBe('terminee');
    expect(e.get('n0-u1-l2')).toBe('ouverte');
  });

  it('ouvre le bilan après les leçons et l’unité suivante après un bilan à 80 %', () => {
    expect(etat(lecons('n0-u1')).get('n0-u1-bilan')).toBe('ouverte');

    const rate = etat([...lecons('n0-u1'), faite('n0-u1-bilan', 0.7)]);
    expect(rate.get('n0-u1-bilan')).toBe('ratee');
    expect(rate.get('n0-u2-l1')).toBe('verrouillee');

    const valide = etat([...lecons('n0-u1'), faite('n0-u1-bilan', 0.7), faite('n0-u1-bilan', 0.8)]);
    expect(valide.get('n0-u1-bilan')).toBe('validee');
    expect(valide.get('n0-u2-l1')).toBe('ouverte');
  });

  const niveauZeroFait = [
    ...lecons('n0-u1'),
    faite('n0-u1-bilan', 0.9),
    ...lecons('n0-u2'),
    faite('n0-u2-bilan', 0.85),
  ];

  it('ouvre le défi quand toutes les unités sont validées', () => {
    expect(etat(niveauZeroFait).get('n0-defi')).toBe('ouverte');
  });

  it('valide le défi à 90 %, 2,5 s par note et 80 % de rythme, et ouvre le niveau suivant', () => {
    const e = etat([...niveauZeroFait, faite('n0-defi', 0.95, 2000, 0.9)]);
    expect(e.get('n0-defi')).toBe('validee');
    expect(e.get('n0')).toBe('validee');
    expect(e.get('n1-u1-l1')).toBe('ouverte');
  });

  it('dore le défi à 1,5 s par note, sauf sans critère de vitesse', () => {
    const seances = [...niveauZeroFait, faite('n0-defi', 0.95, 1200, 0.9)];
    expect(etat(seances).get('n0-defi')).toBe('doree');
    expect(etat(seances, false).get('n0-defi')).toBe('validee');
  });

  it('garde le meilleur essai du défi', () => {
    const e = etat([...niveauZeroFait, faite('n0-defi', 0.95, 1200, 0.9), faite('n0-defi', 0.5)]);
    expect(e.get('n0-defi')).toBe('doree');
  });

  it('ne juge pas le rythme d’un défi sans frappe', () => {
    expect(etat([...niveauZeroFait, faite('n0-defi', 0.92, 2400, null)]).get('n0-defi')).toBe(
      'validee',
    );
  });

  it('signale un défi raté et laisse le niveau suivant fermé', () => {
    const e = etat([...niveauZeroFait, faite('n0-defi', 0.95, 2000, 0.5)]);
    expect(e.get('n0-defi')).toBe('ratee');
    expect(e.get('n0')).toBe('ouverte');
    expect(e.get('n1-u1-l1')).toBe('verrouillee');
  });

  it('marque niveaux et unités selon leur avancement', () => {
    const e = etat([...lecons('n0-u1'), faite('n0-u1-bilan', 0.9)]);
    expect(e.get('n0-u1')).toBe('validee');
    expect(e.get('n0-u2')).toBe('ouverte');
    expect(e.get('n0')).toBe('ouverte');
    expect(e.get('n1')).toBe('verrouillee');
    expect(e.get('n1-u1')).toBe('verrouillee');
  });

  it('ignore une séance d’une étape inconnue', () => {
    expect(etat([faite('n9-u1-l1')]).get('n0-u1-l1')).toBe('ouverte');
  });
});

describe('etatParcours, défi tenté d’emblée (positionnement)', () => {
  it('ouvre le défi de tout niveau ouvert, même avant ses leçons', () => {
    const e = etat([]);
    expect(e.get('n0-defi')).toBe('ouverte');
    expect(e.get('n1-defi')).toBe('verrouillee');
  });

  it('réussi, fait passer le niveau entier et ouvre le suivant', () => {
    const e = etat([faite('n0-u1-l1'), faite('n0-defi', 0.95, 2000, 0.9)]);
    expect(e.get('n0-u1-l1')).toBe('terminee');
    expect(e.get('n0-u1-l2')).toBe('passee');
    expect(e.get('n0-u2-bilan')).toBe('passee');
    expect(e.get('n0-u2')).toBe('validee');
    expect(e.get('n0')).toBe('validee');
    expect(e.get('n1-u1-l1')).toBe('ouverte');
    expect(e.get('n1-defi')).toBe('ouverte');
  });

  it('raté, ne change rien au reste du niveau', () => {
    const e = etat([faite('n0-defi', 0.5, 2000, 0.9)]);
    expect(e.get('n0-defi')).toBe('ratee');
    expect(e.get('n0-u1-l1')).toBe('ouverte');
    expect(e.get('n0-u1-l2')).toBe('verrouillee');
    expect(e.get('n1-u1-l1')).toBe('verrouillee');
  });
});

describe('etatParcours, test de niveau', () => {
  const test = (n: number, score = 1) => faite(idPositionnement(`n${n}`), score);

  it('valide tout le niveau réussi et ouvre le suivant', () => {
    const e = etat([test(0)]);
    expect(e.get('n0')).toBe('validee');
    for (const id of ['n0-u1-l1', 'n0-u1-bilan', 'n0-u2-l3', 'n0-defi']) {
      expect(e.get(id)).toBe('passee');
    }
    expect(e.get('n0-u1')).toBe('validee');
    expect(e.get('n1-u1-l1')).toBe('ouverte');
    expect(e.get('n1-defi')).toBe('ouverte');
  });

  it('enchaîne plusieurs niveaux, sans en sauter un', () => {
    expect(etat([test(0), test(1)]).get('n1')).toBe('validee');
    expect(etat([test(1)]).get('n1')).toBe('verrouillee');
  });

  it('un niveau raté ne ferme rien et ne valide rien', () => {
    const e = etat([faite('n0-u1-l1'), test(0, 0.5)]);
    expect(e.get('n0')).toBe('ouverte');
    expect(e.get('n0-u1-l1')).toBe('terminee');
    expect(e.get('n0-u1-l2')).toBe('ouverte');
    expect(e.get('n0-defi')).toBe('ouverte');
  });

  it('garde ce qui a été gagné autrement : leçons faites, défi doré', () => {
    const e = etat([test(0), faite('n0-u1-l1'), faite('n0-defi', 1, 1200)]);
    expect(e.get('n0-u1-l1')).toBe('terminee');
    expect(e.get('n0-defi')).toBe('doree');
    expect(e.get('n0')).toBe('doree');
  });
});
