import { test as base } from '@playwright/test';

export { expect, type Page } from '@playwright/test';

/** Les tests vont droit au sujet : l'écran d'accueil est déjà passé (voir bienvenue.spec.ts). */
export const test = base.extend({
  context: async ({ context }, use) => {
    await context.addInitScript(() => sessionStorage.setItem('solfa.bienvenue', 'vue'));
    await use(context);
  },
});
