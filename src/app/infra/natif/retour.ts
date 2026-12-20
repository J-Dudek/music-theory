import { Router } from '@angular/router';

/** Pages d'où « retour » quitte l'application, comme partout ailleurs sur Android. */
const RACINES = new Set(['/', '/bienvenue']);

/**
 * Bouton retour d'Android, dans l'APK seulement : il remonte dans l'application, puis la
 * met en arrière-plan depuis le parcours. Le greffon n'est chargé que dans l'APK.
 */
export async function brancherRetour(router: Router): Promise<void> {
  const { App } = await import('@capacitor/app');
  await App.addListener('backButton', ({ canGoBack }) => {
    const ici = router.url.split(/[?#]/)[0] ?? '/';
    if (RACINES.has(ici)) {
      void App.minimizeApp();
    } else if (canGoBack) {
      history.back();
    } else {
      void router.navigateByUrl('/');
    }
  });
}
