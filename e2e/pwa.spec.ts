import { expect, test } from '@playwright/test';

test.describe('application installable', () => {
  test('déclare un manifeste dont les icônes existent', async ({ page, request }) => {
    await page.goto('/');
    const lien = await page.locator('link[rel="manifest"]').getAttribute('href');
    expect(lien).toBe('manifest.webmanifest');

    const manifeste = await (await request.get(`/${lien}`)).json();
    expect(manifeste.short_name).toBe('solfa');
    expect(manifeste.display).toBe('standalone');
    const tailles = manifeste.icons.map((i: { sizes: string }) => i.sizes);
    expect(tailles).toEqual(expect.arrayContaining(['192x192', '512x512']));
    expect(manifeste.icons.some((i: { purpose: string }) => i.purpose === 'maskable')).toBe(true);
    for (const icone of manifeste.icons as { src: string }[]) {
      const reponse = await request.get(`/${icone.src}`);
      expect(reponse.ok(), icone.src).toBe(true);
    }
  });

  test('fonctionne hors ligne après la première visite', async ({ page, context, request }) => {
    test.slow();
    const ngsw = await (await request.get('/ngsw.json')).json();
    const attendues = (ngsw.assetGroups as { urls: string[] }[]).reduce(
      (total, groupe) => total + groupe.urls.length,
      0,
    );

    await page.goto('/essai/rythme');
    // Le service worker met tout en cache en arrière-plan : on attend qu'il ait fini.
    await expect
      .poll(
        () =>
          page.evaluate(async () => {
            if (!navigator.serviceWorker.controller) return 0;
            let total = 0;
            for (const nom of await caches.keys()) {
              total += (await (await caches.open(nom)).keys()).length;
            }
            return total;
          }),
        { timeout: 45_000 },
      )
      .toBeGreaterThanOrEqual(attendues);

    await context.setOffline(true);
    await page.reload();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(
      'Rythme : calibration et test',
    );

    // VexFlow et la police Bravura ne se chargent qu'à l'ouverture de la portée.
    await page.goto('/essai/portee');
    await expect(page.locator('.vf-stavenote')).toHaveCount(8);
    expect(await page.evaluate(() => document.fonts.check('30px Bravura'))).toBe(true);
  });
});
