import { describe, expect, it } from 'vitest';
import { lireNote } from '../notes/hauteur';
import { catalogueRevision } from '../seance/revision';
import { competenceNote } from './competences';
import { nommerNote } from './nommer-note/nommer-note';
import { competencesDe } from './registre';

describe('compétences de lecture', () => {
  const fa = {
    type: 'nommer-note',
    params: { cle: 'fa', notes: ['do3', 'si2'].map(lireNote) },
  } as const;

  it('lire un do en clé de sol ou en clé de fa, ce n’est pas la même chose', () => {
    expect(competenceNote(lireNote('do3'), 'sol')).toBe('note:do:60');
    expect(competenceNote(lireNote('do3'), 'fa')).toBe('note:do:60:fa');
    expect(competencesDe(fa)).toEqual(['note:do:60:fa', 'note:si:59:fa']);
  });

  it('la correction et la révision suivent la clé', () => {
    const q = nommerNote.generer({ ...fa.params, notes: [lireNote('do3')] }, 1);
    expect(nommerNote.corriger(q, { nom: 'do' }).competences[0]?.id).toBe('note:do:60:fa');
    expect(catalogueRevision([fa]).get('note:do:60:fa')).toEqual([
      { type: 'nommer-note', params: { cle: 'fa', notes: [lireNote('do3')] } },
    ]);
  });
});
