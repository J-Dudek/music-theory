import { describe, expect, it } from 'vitest';
import { lireMelodie } from '../../rythme/melodie';
import { corrigerLecture, DEBUT, notesALire, toucherNom } from './lire-librement';

const notes = notesALire(lireMelodie('sol3:1/4 -:1/4 fa♯3:1/4~ fa♯3:1/4'));

describe('notesALire', () => {
  it('une note liée ne se lit qu’une fois, un silence pas du tout', () => {
    expect(notes.map(({ place, note }) => [place, note.nom])).toEqual([
      [0, 'sol'],
      [2, 'fa'],
    ]);
  });
});

describe('toucherNom', () => {
  it('avance sur le bon nom, et s’arrête à la fin', () => {
    const une = toucherNom(DEBUT, 'sol', notes);
    expect(une).toEqual({ rang: 1, ratees: [] });
    const fin = toucherNom(une, 'fa', notes);
    expect(fin).toEqual({ rang: 2, ratees: [] });
    expect(toucherNom(fin, 'do', notes)).toBe(fin);
  });

  it('un mauvais nom marque la note, une seule fois, sans avancer', () => {
    const faute = toucherNom(toucherNom(DEBUT, 'la', notes), 'si', notes);
    expect(faute).toEqual({ rang: 0, ratees: [0] });
    expect(toucherNom(faute, 'sol', notes)).toEqual({ rang: 1, ratees: [0] });
  });
});

describe('corrigerLecture', () => {
  it('compte les notes lues du premier coup, dans leur clé et leur armure', () => {
    expect(corrigerLecture(notes, [0], { cle: 'sol', armure: 1 })).toEqual({
      score: 0.5,
      competences: [
        { id: 'note:sol:67', reussi: false },
        { id: 'note:fa:66', reussi: true },
        { id: 'armure:sol', reussi: true },
      ],
    });
  });
});
