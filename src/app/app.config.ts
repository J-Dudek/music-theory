import {
  ApplicationConfig,
  inject,
  isDevMode,
  provideAppInitializer,
  provideBrowserGlobalErrorListeners,
} from '@angular/core';
import {
  provideRouter,
  Router,
  withComponentInputBinding,
  withInMemoryScrolling,
} from '@angular/router';
import { provideServiceWorker } from '@angular/service-worker';
import { Capacitor } from '@capacitor/core';
import { routes } from './app.routes';
import { brancherLiens } from './infra/natif/liens';
import { brancherRetour } from './infra/natif/retour';
import { Journal } from './infra/stockage/journal';
import { Synchro } from './infra/synchro/synchro';
import { AmbianceService } from './ui/ambiances/ambiance';

/** Le profil s'applique avant le premier affichage : pas de flash d'ambiance ou de couleurs. */
async function chargerProfil(): Promise<void> {
  const journal = inject(Journal);
  const ambiance = inject(AmbianceService);
  const synchro = inject(Synchro);
  if (Capacitor.isNativePlatform()) {
    const router = inject(Router);
    void brancherRetour(router);
    void brancherLiens(router);
  }
  try {
    await journal.charger();
  } catch (erreur) {
    // IndexedDB indisponible (navigation privée stricte) : l'application reste utilisable.
    console.error(erreur);
  }
  const profil = journal.profil();
  ambiance.choisirAmbiance(profil.ambiance);
  ambiance.choisirMode(profil.mode);
  ambiance.choisirGrandConfort(profil.grandConfort);
  // Sans attendre : un serveur lent ou éteint ne retarde pas l'affichage.
  void synchro.demarrer();
}

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideRouter(
      routes,
      withComponentInputBinding(),
      // Une nouvelle page commence en haut ; « retour » retrouve l'endroit quitté.
      withInMemoryScrolling({ scrollPositionRestoration: 'enabled' }),
    ),
    provideAppInitializer(chargerProfil),
    // Dans l'APK, les fichiers sont déjà sur l'appareil : le cache du service worker
    // ne ferait que retarder les mises à jour.
    provideServiceWorker('ngsw-worker.js', {
      enabled: !isDevMode() && !Capacitor.isNativePlatform(),
      registrationStrategy: 'registerWhenStable:30000',
    }),
  ],
};
