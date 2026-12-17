import { describe, expect, it } from 'vitest';
import { hauteur, libelleNote, lireNote, octaveFrancaise, octaveScientifique } from './hauteur';

describe('hauteur', () => {
  it('place do3 (numérotation française) sur le MIDI 60', () => {
    expect(hauteur('do', 3)).toEqual({ nom: 'do', alteration: 0, midi: 60 });
  });

  it('calcule les notes naturelles de l’octave', () => {
    expect(hauteur('la', 3).midi).toBe(69);
    expect(hauteur('si', 3).midi).toBe(71);
    expect(hauteur('do', 4).midi).toBe(72);
    expect(hauteur('sol', 2).midi).toBe(55);
  });

  it('applique les altérations', () => {
    expect(hauteur('si', 3, -1)).toEqual({ nom: 'si', alteration: -1, midi: 70 });
    expect(hauteur('fa', 3, 1).midi).toBe(66);
  });

  it('garde l’orthographe des enharmoniques qui changent d’octave', () => {
    expect(hauteur('si', 2, 1)).toEqual({ nom: 'si', alteration: 1, midi: 60 });
    expect(hauteur('do', 3, -1)).toEqual({ nom: 'do', alteration: -1, midi: 59 });
  });

  it('refuse une octave non entière', () => {
    expect(() => hauteur('do', 3.5)).toThrow(RangeError);
  });
});

describe('octaves', () => {
  it('passe de la numérotation française à la scientifique (do3 = C4)', () => {
    expect(octaveScientifique(hauteur('do', 3))).toBe(4);
    expect(octaveScientifique(hauteur('si', 2, 1))).toBe(3);
    expect(octaveScientifique(hauteur('do', 3, -1))).toBe(4);
  });

  it('retrouve l’octave française depuis le MIDI et l’orthographe', () => {
    expect(octaveFrancaise(hauteur('sol', 3))).toBe(3);
    expect(octaveFrancaise(hauteur('si', 2, 1))).toBe(2);
  });
});

describe('libelleNote', () => {
  it('écrit le nom avec ses accents, son altération et son octave', () => {
    expect(libelleNote(hauteur('re', 3))).toBe('ré3');
    expect(libelleNote(hauteur('si', 3, -1))).toBe('si♭3');
    expect(libelleNote(hauteur('fa', 2, 1))).toBe('fa♯2');
  });
});

describe('lireNote', () => {
  it('lit le nom, l’altération et l’octave française', () => {
    expect(lireNote('sol3')).toEqual(hauteur('sol', 3));
    expect(lireNote('ré3')).toEqual(hauteur('re', 3));
    expect(lireNote('re3')).toEqual(hauteur('re', 3));
    expect(lireNote('fa♯3')).toEqual(hauteur('fa', 3, 1));
    expect(lireNote('fa#3')).toEqual(hauteur('fa', 3, 1));
    expect(lireNote('si♭2')).toEqual(hauteur('si', 2, -1));
    expect(lireNote('sib2')).toEqual(hauteur('si', 2, -1));
    expect(lireNote('lab3')).toEqual(hauteur('la', 3, -1));
    expect(lireNote('do-1')).toEqual(hauteur('do', -1));
  });

  it('relit ce que libelleNote écrit', () => {
    for (const texte of ['do3', 'ré4', 'mi♭3', 'fa♯2', 'si♭-1']) {
      expect(libelleNote(lireNote(texte))).toBe(texte);
    }
  });

  it('refuse une note illisible', () => {
    for (const texte of ['h3', 'sol', 'sol3x', 'Sol3', '', 'do 3']) {
      expect(() => lireNote(texte), texte).toThrow(RangeError);
    }
  });
});
