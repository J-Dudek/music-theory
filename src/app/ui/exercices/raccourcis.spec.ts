import { describe, expect, it } from 'vitest';
import { actionDe, ContexteClavier } from './raccourcis';

const contexte = (c: Partial<ContexteClavier> = {}): ContexteClavier => ({
  mode: 'choix',
  choix: 4,
  pret: false,
  alterations: false,
  ...c,
});

describe('raccourcis d’une question', () => {
  it('un chiffre désigne un choix qui existe', () => {
    expect(actionDe('1', contexte())).toEqual({ type: 'choisir', rang: 0 });
    expect(actionDe('4', contexte())).toEqual({ type: 'choisir', rang: 3 });
    for (const touche of ['0', '5', ' ', 'a', 'Enter', 'Tab'])
      expect(actionDe(touche, contexte())).toBeNull();
  });

  it('b, n et d choisissent l’altération, seulement si la question en a', () => {
    const avec = contexte({ alterations: true });
    expect(actionDe('B', avec)).toEqual({ type: 'alterer', alteration: -1 });
    expect(actionDe('n', avec)).toEqual({ type: 'alterer', alteration: 0 });
    expect(actionDe('#', avec)).toEqual({ type: 'alterer', alteration: 1 });
    expect(actionDe('2', avec)).toEqual({ type: 'choisir', rang: 1 });
    expect(actionDe('b', contexte())).toBeNull();
  });

  it('une dictée s’écrit, s’efface, et ne se valide que pleine', () => {
    const dictee = contexte({ mode: 'ecrire', choix: 2 });
    expect(actionDe('2', dictee)).toEqual({ type: 'choisir', rang: 1 });
    expect(actionDe('3', dictee)).toBeNull();
    expect(actionDe('Backspace', dictee)).toEqual({ type: 'effacer' });
    expect(actionDe('Enter', dictee)).toBeNull();
    expect(actionDe('Enter', { ...dictee, pret: true })).toEqual({ type: 'valider' });
  });

  it('les pistons répondent à J K L comme à 1 2 3', () => {
    const doigte = contexte({ mode: 'pistons', choix: 0, pret: true });
    expect(actionDe('J', doigte)).toEqual({ type: 'piston', piston: 1 });
    expect(actionDe('3', doigte)).toEqual({ type: 'piston', piston: 3 });
    expect(actionDe('4', doigte)).toBeNull();
    expect(actionDe('Backspace', doigte)).toBeNull();
    expect(actionDe('Enter', doigte)).toEqual({ type: 'valider' });
  });
});
