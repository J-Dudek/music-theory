import { describe, expect, it } from 'vitest';
import { hauteurAPosition, lignesSupplementaires, positionSurPortee, surLigne } from './cle';
import { hauteur } from './hauteur';

describe('positionSurPortee', () => {
  it('compte en degrés depuis la ligne du bas, en clé de sol', () => {
    expect(positionSurPortee(hauteur('mi', 3), 'sol')).toBe(0);
    expect(positionSurPortee(hauteur('fa', 3), 'sol')).toBe(1);
    expect(positionSurPortee(hauteur('sol', 3), 'sol')).toBe(2);
    expect(positionSurPortee(hauteur('fa', 4), 'sol')).toBe(8);
    expect(positionSurPortee(hauteur('do', 3), 'sol')).toBe(-2);
  });

  it('suit l’orthographe, pas le son', () => {
    // si♯2 sonne comme do3, mais s'écrit un degré plus bas.
    expect(positionSurPortee(hauteur('si', 2, 1), 'sol')).toBe(-3);
    expect(positionSurPortee(hauteur('fa', 3, 1), 'sol')).toBe(1);
  });

  it('place sol1 sur la ligne du bas en clé de fa', () => {
    expect(positionSurPortee(hauteur('sol', 1), 'fa')).toBe(0);
    // fa2 sur la 4e ligne, celle de la clé.
    expect(positionSurPortee(hauteur('fa', 2), 'fa')).toBe(6);
    expect(positionSurPortee(hauteur('do', 3), 'fa')).toBe(10);
  });
});

describe('hauteurAPosition', () => {
  it('retrouve la note écrite à une position', () => {
    expect(hauteurAPosition(2, 'sol')).toEqual(hauteur('sol', 3));
    expect(hauteurAPosition(-2, 'sol')).toEqual(hauteur('do', 3));
    expect(hauteurAPosition(9, 'sol')).toEqual(hauteur('sol', 4));
    expect(hauteurAPosition(6, 'fa')).toEqual(hauteur('fa', 2));
    expect(hauteurAPosition(-9, 'sol')).toEqual(hauteur('do', 2));
  });

  it('ajoute l’altération demandée', () => {
    expect(hauteurAPosition(1, 'sol', 1)).toEqual(hauteur('fa', 3, 1));
  });

  it('fait l’aller-retour sur trois octaves', () => {
    for (let position = -10; position <= 18; position++) {
      expect(positionSurPortee(hauteurAPosition(position, 'sol'), 'sol')).toBe(position);
      expect(positionSurPortee(hauteurAPosition(position, 'fa'), 'fa')).toBe(position);
    }
  });

  it('refuse une position non entière', () => {
    expect(() => hauteurAPosition(1.5, 'sol')).toThrow(RangeError);
  });
});

describe('surLigne', () => {
  it('distingue lignes et interlignes', () => {
    expect(surLigne(0)).toBe(true);
    expect(surLigne(1)).toBe(false);
    expect(surLigne(-2)).toBe(true);
    expect(surLigne(-1)).toBe(false);
  });
});

describe('lignesSupplementaires', () => {
  it('n’en demande aucune dans la portée ni juste au bord', () => {
    for (const position of [-1, 0, 4, 8, 9]) expect(lignesSupplementaires(position)).toBe(0);
  });

  it('compte celles du dessous', () => {
    expect(lignesSupplementaires(-2)).toBe(1); // do3
    expect(lignesSupplementaires(-3)).toBe(1); // si2
    expect(lignesSupplementaires(-4)).toBe(2); // la2
  });

  it('compte celles du dessus', () => {
    expect(lignesSupplementaires(10)).toBe(1); // la4
    expect(lignesSupplementaires(11)).toBe(1); // si4
    expect(lignesSupplementaires(12)).toBe(2); // do5
  });
});
