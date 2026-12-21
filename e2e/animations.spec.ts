import { expect, Page, test } from './test';

/** Animations encore en cours une fois la page posée : celles qui tournent en boucle. */
function enBoucle(page: Page): Promise<number> {
  return page.evaluate(
    () => document.getAnimations().filter((a) => a.playState === 'running').length,
  );
}

test.describe('animations', () => {
  test('l’accueil s’anime', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('app-portee-animee')).toBeVisible();
    await expect.poll(() => enBoucle(page)).toBeGreaterThan(0);
  });

  test('rien ne bouge si l’appareil demande moins d’animations', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/');
    await expect(page.locator('app-portee-animee')).toBeVisible();
    await expect.poll(() => enBoucle(page)).toBe(0);
  });

  test('rien ne bouge en Grand confort', async ({ page }) => {
    await page.goto('/reglages');
    // L'interrupteur recouvre la case : on touche son libellé, comme un utilisateur.
    await page.getByText('Grand confort : portée').click();
    await expect(page.locator('html')).toHaveAttribute('data-grand-confort', '');
    await page.getByRole('link', { name: 'Parcours' }).click();
    await expect(page.locator('app-portee-animee')).toBeVisible();
    await expect.poll(() => enBoucle(page)).toBe(0);
  });
});
