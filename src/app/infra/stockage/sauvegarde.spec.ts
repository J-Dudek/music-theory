import { describe, expect, it } from 'vitest';
import { lireSauvegarde } from './sauvegarde';

const resultat = { type: 'toucher-ligne', resultat: { score: 1, competences: [] } };
const seance = { id: 'a', leconId: 'n0-u1-l1', debutMs: 1, dureeS: 60, resultats: [resultat] };
const valide = {
  format: 'solfa',
  version: 1,
  exporteeLe: 1,
  profil: { id: 'local' },
  seances: [seance],
};

describe('lireSauvegarde', () => {
  it('lit une sauvegarde valide', () => {
    expect(lireSauvegarde(JSON.stringify(valide)).seances).toHaveLength(1);
  });

  it('refuse un autre fichier, une version future ou un journal abîmé', () => {
    expect(() => lireSauvegarde('pas du json')).toThrow(/pas une sauvegarde/);
    expect(() => lireSauvegarde('{"format":"autre"}')).toThrow(/pas une sauvegarde/);
    expect(() => lireSauvegarde(JSON.stringify({ ...valide, version: 99 }))).toThrow(
      /plus récente/,
    );
    for (const abimee of [
      { ...seance, id: 3 },
      { ...seance, resultats: [] },
      { ...seance, debutMs: 1e300 },
      { ...seance, dureeS: -1 },
      { ...seance, resultats: [{ ...resultat, resultat: { score: 1, competences: [3] } }] },
    ]) {
      const texte = JSON.stringify({ ...valide, seances: [abimee] });
      expect(() => lireSauvegarde(texte)).toThrow(/abîmée/);
    }
  });
});
