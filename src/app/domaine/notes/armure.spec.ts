import { describe, expect, it } from 'vitest';
import { alterationDeLArmure, signeAffiche } from './armure';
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
});
