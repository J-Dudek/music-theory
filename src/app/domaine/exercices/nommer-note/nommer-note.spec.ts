import { describe, expect, it } from 'vitest';
import { lireNote } from '../../notes/hauteur';
import { nommerNote, ParamsNommerNote } from './nommer-note';

const params: ParamsNommerNote = { cle: 'sol', notes: ['mi3', 'fa3', 'sol3'].map(lireNote) };

describe('nommerNote.generer', () => {
  it('reste dans les notes demandées et propose les 7 noms, sur 1 000 graines', () => {
    const vues = new Set<number>();
    for (let graine = 0; graine < 1000; graine++) {
      const q = nommerNote.generer(params, graine);
      expect(params.notes).toContainEqual(q.note);
      expect(q.choix).toEqual(['do', 're', 'mi', 'fa', 'sol', 'la', 'si']);
      expect(q.cle).toBe('sol');
      vues.add(q.note.midi);
    }
    expect(vues.size).toBe(3);
  });

  it('rejoue la même question pour la même graine', () => {
    expect(nommerNote.generer(params, 12)).toEqual(nommerNote.generer(params, 12));
  });

  it('refuse une liste vide', () => {
    expect(() => nommerNote.generer({ cle: 'sol', notes: [] }, 1)).toThrow(RangeError);
  });

  // Depuis le niveau 4, une note altérée se nomme avec son altération (avant : refusée).
  it('demande l’altération dès qu’une note altérée ou une armure est en jeu', () => {
    expect(nommerNote.generer(params, 1).alterations).toBe(false);
    expect(nommerNote.generer({ cle: 'sol', notes: [lireNote('fa♯3')] }, 1).alterations).toBe(true);
    expect(nommerNote.generer({ ...params, armure: 1 }, 1).alterations).toBe(true);
  });
});

describe('nommerNote.corriger avec altérations', () => {
  it('exige l’altération, et compte l’armure ou le bécarre lus', () => {
    const fadiese = nommerNote.generer({ cle: 'sol', notes: [lireNote('fa♯3')], armure: 1 }, 1);
    expect(nommerNote.corriger(fadiese, { nom: 'fa' }).score).toBe(0);
    expect(nommerNote.corriger(fadiese, { nom: 'fa', alteration: 1, tempsMs: 900 })).toEqual({
      score: 1,
      competences: [
        { id: 'note:fa:66', reussi: true, tempsMs: 900 },
        { id: 'armure:sol', reussi: true, tempsMs: 900 },
      ],
    });
    const becarre = nommerNote.generer({ cle: 'sol', notes: [lireNote('fa3')], armure: 1 }, 1);
    expect(nommerNote.corriger(becarre, { nom: 'fa' }).competences[1]).toEqual({
      id: 'alteration:becarre',
      reussi: true,
    });
  });
});

describe('nommerNote.corriger', () => {
  const question = nommerNote.generer({ cle: 'sol', notes: [lireNote('sol3')] }, 1);

  it('valide le bon nom et transmet le temps de réponse', () => {
    expect(nommerNote.corriger(question, { nom: 'sol', tempsMs: 1200 })).toEqual({
      score: 1,
      competences: [{ id: 'note:sol:67', reussi: true, tempsMs: 1200 }],
    });
  });

  it('refuse un autre nom', () => {
    expect(nommerNote.corriger(question, { nom: 'la' })).toEqual({
      score: 0,
      competences: [{ id: 'note:sol:67', reussi: false }],
    });
  });
});
