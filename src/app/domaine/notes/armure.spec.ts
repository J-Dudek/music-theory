import { describe, expect, it } from 'vitest';
import { alterationDeLArmure, Armure, signeAffiche, signesDeLaMesure, TONALITE } from './armure';
import { lireNote } from './hauteur';

describe('armure', () => {
  it('altère le fa en sol majeur et le si en fa majeur', () => {
    expect(alterationDeLArmure('fa', 1)).toBe(1);
    expect(alterationDeLArmure('si', -1)).toBe(-1);
    expect(alterationDeLArmure('fa', -1)).toBe(0);
  });

  it('n’écrit un signe que si l’armure ne suffit pas', () => {
    expect(signeAffiche(lireNote('fa♯3'), 1)).toBeNull();
    expect(signeAffiche(lireNote('fa3'), 1)).toBe('becarre');
    expect(signeAffiche(lireNote('fa♯3'), 0)).toBe('diese');
    expect(signeAffiche(lireNote('si♭3'), 0)).toBe('bemol');
    expect(signeAffiche(lireNote('mi3'), 1)).toBeNull();
  });

  it('va jusqu’à trois altérations, dans l’ordre des dièses et des bémols', () => {
    const alterees = (armure: Armure) =>
      (['do', 're', 'mi', 'fa', 'sol', 'la', 'si'] as const).filter(
        (n) => alterationDeLArmure(n, armure) !== 0,
      );
    expect(alterees(2)).toEqual(['do', 'fa']);
    expect(alterees(3)).toEqual(['do', 'fa', 'sol']);
    expect(alterees(-2)).toEqual(['mi', 'si']);
    expect(alterees(-3)).toEqual(['mi', 'la', 'si']);
    expect(alterationDeLArmure('do', 3)).toBe(1);
    expect(alterationDeLArmure('la', -3)).toBe(-1);
  });

  it('connaît toutes les armures, jusqu’à sept altérations', () => {
    expect(alterationDeLArmure('re', -4)).toBe(-1);
    expect(alterationDeLArmure('re', 4)).toBe(1);
    expect(alterationDeLArmure('si', 6)).toBe(0);
    expect(alterationDeLArmure('si', 7)).toBe(1);
    expect(alterationDeLArmure('fa', -7)).toBe(-1);
    expect(TONALITE[-4]).toBe('lab');
    expect(TONALITE[5]).toBe('si');
  });

  it('écrit le bécarre après une altération accidentelle de la même mesure', () => {
    const signes = (armure: Armure, ...notes: string[]) =>
      signesDeLaMesure(notes.map(lireNote), armure);
    expect(signes(0, 'do♯3', 'do3', 'do3')).toEqual(['diese', 'becarre', null]);
    // Le bécarre efface le fa♯ de l'armure ; il faut le rappeler ensuite.
    expect(signes(1, 'fa3', 'fa♯3')).toEqual(['becarre', 'diese']);
    // À une autre octave, l'altération ne vaut plus.
    expect(signes(0, 'do♯3', 'do4')).toEqual(['diese', null]);
  });
});
