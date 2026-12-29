import { describe, expect, it } from 'vitest';
import { lireNote } from '../notes/hauteur';
import { direDoigte, estJouable, instrumentDe, INSTRUMENTS } from './instruments';

const dire = (id: keyof typeof INSTRUMENTS, note: string) =>
  direDoigte(INSTRUMENTS[id], lireNote(note));

describe('instruments', () => {
  it('cornet et bugle se lisent comme la trompette en si♭', () => {
    for (const id of ['trompette-sib', 'cornet-sib', 'bugle-sib'] as const) {
      expect(INSTRUMENTS[id]).toMatchObject({ cle: 'sol', transposition: -2 });
      expect(dire(id, 'do3')).toBe('à vide');
      expect(dire(id, 'fa3')).toBe('piston 1');
      expect(dire(id, 'ré3')).toBe('pistons 1-3');
    }
  });

  it('trombone et euphonium lisent les notes réelles en clé de fa', () => {
    for (const id of ['trombone', 'euphonium'] as const) {
      expect(INSTRUMENTS[id]).toMatchObject({ cle: 'fa', transposition: 0 });
    }
  });

  it('donne les pistons de l’euphonium', () => {
    expect(dire('euphonium', 'si♭1')).toBe('à vide');
    expect(dire('euphonium', 'fa2')).toBe('à vide');
    expect(dire('euphonium', 'sol2')).toBe('pistons 1-2');
    expect(dire('euphonium', 'do2')).toBe('pistons 1-3');
    expect(dire('euphonium', 'mi♭2')).toBe('piston 1');
  });

  it('donne les positions de la coulisse du trombone', () => {
    const positions = {
      'si♭1': '1re',
      la1: '2e',
      sol1: '4e',
      si1: '7e',
      do2: '6e',
      ré2: '4e',
      'mi♭2': '3e',
      mi2: '2e',
      fa2: '1re',
      sol2: '4e',
      la2: '2e',
      'si♭2': '1re',
      si2: '4e',
      do3: '3e',
      ré3: '1re',
    };
    for (const [note, position] of Object.entries(positions)) {
      expect(dire('trombone', note), note).toBe(`${position} position`);
    }
  });

  it('ne dit rien d’une note hors de la tessiture', () => {
    expect(dire('trombone', 'do1')).toBeNull();
    expect(dire('trompette-sib', 'do2')).toBeNull();
    expect(dire('trompette-sib', 'do5')).toBeNull();
  });

  it('clarinette et saxophones : le do écrit sonne si♭, mi♭ ou si♭ grave', () => {
    const sonne = (id: keyof typeof INSTRUMENTS) =>
      lireNote('do4').midi + INSTRUMENTS[id].transposition;
    expect(sonne('clarinette-sib')).toBe(lireNote('si♭3').midi);
    expect(sonne('saxophone-alto')).toBe(lireNote('mi♭3').midi);
    expect(sonne('saxophone-tenor')).toBe(lireNote('si♭2').midi);
  });

  it('un bois joue sa tessiture, sans doigté à montrer', () => {
    const jouable = (id: keyof typeof INSTRUMENTS, note: string) =>
      estJouable(INSTRUMENTS[id], lireNote(note));
    expect(jouable('clarinette-sib', 'mi2')).toBe(true);
    expect(jouable('clarinette-sib', 'ré2')).toBe(false);
    expect(jouable('saxophone-alto', 'si♭2')).toBe(true);
    expect(jouable('saxophone-alto', 'la2')).toBe(false);
    expect(jouable('saxophone-tenor', 'sol5')).toBe(false);
    expect(jouable('trompette-sib', 'fa3')).toBe(true);
    expect(jouable('trompette-sib', 'do2')).toBe(false);
    expect(dire('clarinette-sib', 'do3')).toBeNull();
  });

  it('un réglage inconnu vaut « aucun instrument »', () => {
    expect(instrumentDe('aucun')).toBeNull();
    // Réglage venu d'une version plus récente, par la synchro.
    expect(instrumentDe('cor-anglais')).toBeNull();
    expect(instrumentDe('constructor')).toBeNull();
    expect(instrumentDe('trombone')).toBe(INSTRUMENTS.trombone);
  });
});
