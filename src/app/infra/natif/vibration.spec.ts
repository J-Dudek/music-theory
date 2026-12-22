import { TestBed } from '@angular/core/testing';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { Journal } from '../stockage/journal';
import { Vibration } from './vibration';

describe('vibration', () => {
  const vibrate = vi.fn(() => true);
  const service = (vibrations: boolean) => {
    vi.stubGlobal('navigator', { vibrate });
    TestBed.configureTestingModule({
      providers: [{ provide: Journal, useValue: { profil: () => ({ vibrations }) } }],
    });
    return TestBed.inject(Vibration);
  };
  afterEach(() => {
    vi.unstubAllGlobals();
    vibrate.mockClear();
  });

  it('distingue sans regarder une bonne réponse, une erreur et un palier', () => {
    const v = service(true);
    v.repondre('juste');
    v.repondre('faux');
    v.repondre('palier');
    const motifs = vibrate.mock.calls.map((appel) => JSON.stringify(appel));
    expect(new Set(motifs).size).toBe(3);
  });

  it('se tait quand le profil l’a coupée', () => {
    service(false).repondre('juste');
    expect(vibrate).not.toHaveBeenCalled();
  });

  it('ne fait rien sur un appareil qui ne vibre pas', () => {
    const v = service(true);
    vi.stubGlobal('navigator', {});
    expect(() => v.repondre('juste')).not.toThrow();
  });
});
