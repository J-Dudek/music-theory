import { Router } from '@angular/router';
import { SITE } from '../synchro/config';

/**
 * Liens du site ouverts par Android dans l'APK (lien de connexion reçu par e-mail) : on
 * suit le chemin dans l'application, que celle-ci tourne déjà ou démarre grâce au lien.
 */
export async function brancherLiens(router: Router): Promise<void> {
  const { App } = await import('@capacitor/app');
  const suivre = (adresse: string) => {
    const lien = new URL(adresse);
    if (lien.origin === SITE) void router.navigateByUrl(lien.pathname + lien.search);
  };
  await App.addListener('appUrlOpen', ({ url }) => suivre(url));
  const lancement = await App.getLaunchUrl();
  if (lancement?.url) suivre(lancement.url);
}
