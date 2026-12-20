import { describe, expect, it } from 'vitest';
import { aEnvoyer, profilEnfantRetenu, profilRetenu } from './fusion';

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

describe('profilEnfantRetenu', () => {
  const synchro = (modifieLe: number) => ({ modifieLe, synchronise: true });

  it('crée sur l’appareil un profil activé ailleurs', () => {
    expect(profilEnfantRetenu(null, { modifieLe: 5 }, false)).toBe('appliquer');
    expect(profilEnfantRetenu({ modifieLe: 9, synchronise: false }, { modifieLe: 5 }, false)).toBe(
      'appliquer',
    );
  });

  it('envoie un profil tout juste activé, puis le plus récent des deux', () => {
    expect(profilEnfantRetenu(synchro(3), null, false)).toBe('envoyer');
    expect(profilEnfantRetenu(synchro(8), { modifieLe: 5 }, true)).toBe('envoyer');
    expect(profilEnfantRetenu(synchro(3), { modifieLe: 5 }, true)).toBe('appliquer');
    expect(profilEnfantRetenu(synchro(5), { modifieLe: 5 }, true)).toBe('rien');
  });

  it('désactive un profil effacé en ligne depuis un autre appareil, sans le renvoyer', () => {
    expect(profilEnfantRetenu(synchro(3), null, true)).toBe('desactiver');
  });

  it('laisse tranquille un profil que l’adulte n’a pas activé', () => {
    expect(profilEnfantRetenu({ modifieLe: 3, synchronise: false }, null, false)).toBe('rien');
    expect(profilEnfantRetenu({ modifieLe: 3, synchronise: false }, null, true)).toBe('rien');
  });
});
