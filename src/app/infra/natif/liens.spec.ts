import { Router } from '@angular/router';
import { describe, expect, it, vi } from 'vitest';
import { SITE } from '../synchro/config';
import { brancherLiens } from './liens';

const app = vi.hoisted(() => ({
  ouvrir: (() => undefined) as (e: { url: string }) => void,
  lien: '',
}));

vi.mock('@capacitor/app', () => ({
  App: {
    addListener: (_: string, suite: (e: { url: string }) => void) => {
      app.ouvrir = suite;
      return Promise.resolve();
    },
    getLaunchUrl: () => Promise.resolve({ url: app.lien }),
  },
}));

describe('liens ouverts par Android', () => {
  it('suit un lien du site, ignore les autres', async () => {
    const navigateByUrl = vi.fn();
    await brancherLiens({ navigateByUrl } as unknown as Router);
    app.ouvrir({ url: 'https://ailleurs.example/connexion' });
    expect(navigateByUrl).not.toHaveBeenCalled();
    app.ouvrir({ url: `${SITE}/connexion?userId=a&secret=b` });
    expect(navigateByUrl).toHaveBeenCalledExactlyOnceWith('/connexion?userId=a&secret=b');
  });

  it('ne rejoue pas le lien de lancement quand la page se recharge', async () => {
    app.lien = `${SITE}/connexion?userId=a&secret=b`;
    const navigateByUrl = vi.fn();
    await brancherLiens({ navigateByUrl } as unknown as Router);
    expect(navigateByUrl).not.toHaveBeenCalled();
  });
});
