import { describe, expect, it } from 'vitest';
import { aEnvoyer, profilRetenu } from './fusion';

describe('aEnvoyer', () => {
  it('garde les séances que le serveur n’a pas encore, dans l’ordre du journal', () => {
    const seances = [{ id: 'a' }, { id: 'b' }, { id: 'c' }];
    expect(aEnvoyer(seances, new Set(['b']))).toEqual([{ id: 'a' }, { id: 'c' }]);
  });
});

describe('profilRetenu', () => {
  const local = { modifieLe: 20, donnees: 'local' };
  const distant = { modifieLe: 10, donnees: 'distant' };

  it('envoie le profil local quand le serveur n’en a pas ou en a un plus ancien', () => {
    expect(profilRetenu(local, null)).toBe('envoyer');
    expect(profilRetenu(local, distant)).toBe('envoyer');
  });

  it('applique le profil du serveur quand il est plus récent', () => {
    expect(profilRetenu({ ...local, modifieLe: 5 }, distant)).toBe('appliquer');
  });

  it('ne fait rien quand ils datent du même instant', () => {
    expect(profilRetenu({ ...local, modifieLe: 10 }, distant)).toBe('rien');
  });

  it('un profil jamais modifié n’écrase pas celui du serveur', () => {
    expect(profilRetenu({ ...local, modifieLe: 0 }, null)).toBe('rien');
  });
});
