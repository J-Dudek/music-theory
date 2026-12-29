import { type Request, test as base } from '@playwright/test';

export { expect, type Page } from '@playwright/test';

const COUPURE = 'net::ERR_NETWORK_CHANGED';
const ESSAIS = 3;

/** Les tests vont droit au sujet : l'écran d'accueil est déjà passé (voir bienvenue.spec.ts). */
export const test = base.extend({
  context: async ({ context }, use) => {
    await context.addInitScript(() => sessionStorage.setItem('solfa.bienvenue', 'vue'));
    await use(context);
  },
  /**
   * Quand une interface réseau de la machine change (Wi-Fi, conteneur), Chrome annule les requêtes
   * en cours, même locales : la page reste vide. On la rouvre, pour cette seule erreur.
   */
  page: async ({ page }, use) => {
    const ouvrir = page.goto.bind(page);
    page.goto = async (url, options) => {
      for (let essai = 1; ; essai++) {
        let signaler: () => void = () => undefined;
        const coupure = new Promise<'coupure'>((resoudre) => {
          signaler = () => resoudre('coupure');
        });
        const surEchec = (requete: Request) => {
          if (requete.failure()?.errorText === COUPURE) signaler();
        };
        page.on('requestfailed', surEchec);
        try {
          const reponse = await ouvrir(url, options);
          // L'écran se charge à part, après la page : il a pu être coupé lui aussi.
          const ecran = page.locator('router-outlet + *').first();
          const affiche = ecran.waitFor({ state: 'attached', timeout: 5_000 }).catch(() => null);
          if ((await Promise.race([coupure, affiche])) !== 'coupure' || essai === ESSAIS) {
            return reponse;
          }
        } catch (erreur) {
          if (!String(erreur).includes(COUPURE) || essai === ESSAIS) throw erreur;
        } finally {
          page.off('requestfailed', surEchec);
        }
      }
    };
    await use(page);
  },
});
