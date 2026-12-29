import type { APIRequestContext } from '@playwright/test';
import { expect, type Page, test } from './test';
import { readFileSync, writeFileSync } from 'node:fs';
import { capturer } from './outils';

const NGSW = 'dist/solfa/browser/ngsw.json';

/** Le service worker met tout en cache en arrière-plan : on attend qu'il ait fini. */
async function attendreMiseEnCache(page: Page, attendues: number): Promise<void> {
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
}

/** Les sons des autres instruments ne se chargent qu'une fois choisis : on ne les attend pas. */
async function fichiersPrecharges(request: APIRequestContext): Promise<number> {
  const ngsw = await (await request.get('/ngsw.json')).json();
  return (ngsw.assetGroups as { installMode: string; urls: string[] }[])
    .filter((groupe) => groupe.installMode === 'prefetch')
    .reduce((total, groupe) => total + groupe.urls.length, 0);
}

test.describe('application installable', () => {
  // Le test de mise à jour modifie le build servi : les tests de ce fichier passent un par un.
  test.describe.configure({ mode: 'serial' });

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
    const attendues = await fichiersPrecharges(request);

    await page.goto('/essai/rythme');
    await attendreMiseEnCache(page, attendues);

    await context.setOffline(true);
    await page.reload();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(
      'Rythme : calibration et test',
    );

    // VexFlow et la police Bravura ne se chargent qu'à l'ouverture de la portée.
    await page.goto('/essai/portee');
    await expect(page.locator('.vf-stavenote')).toHaveCount(8);
    expect(await page.evaluate(() => document.fonts.check('30px Bravura'))).toBe(true);

    // L'adresse d'un entraînement contient des points : ce n'est pas un fichier pour autant.
    await page.goto('/etape/libre.lecture.facile.5');
    await expect(page.getByText('Question 1 sur 5')).toBeVisible();
    await page.reload();
    await expect(page.getByText('Question 1 sur 5')).toBeVisible();
  });

  test('garde hors ligne le son choisi', async ({ page, context, request }) => {
    test.slow();
    await page.goto('/reglages');
    await attendreMiseEnCache(page, await fichiersPrecharges(request));
    await page.getByLabel('Je veux entendre').selectOption({ label: 'La flûte' });
    const enCache = () =>
      page.evaluate(async () => {
        const noms = ['basson-41', 'clarinette-58', 'flute-60', 'flute-84'];
        const lus = await Promise.all(noms.map((n) => caches.match(`/sons/${n}.mp3`)));
        return lus.every((r) => r?.ok);
      });
    await expect.poll(enCache).toBe(true);

    await context.setOffline(true);
    await page.reload();
    await expect(page.getByLabel('Je veux entendre').locator('option:checked')).toHaveText(
      'La flûte',
    );
    const statuts = await page.evaluate(() =>
      Promise.all(['flute-60', 'flute-84'].map(async (n) => (await fetch(`sons/${n}.mp3`)).status)),
    );
    expect(statuts).toEqual([200, 200]);
  });

  test('un fichier absent répond 404, une adresse de l’application l’ouvre', async ({
    request,
  }) => {
    expect((await request.get('/sons/absent-1.mp3')).status()).toBe(404);
    expect((await request.get('/sons/piano-41.mp3')).status()).toBe(200);
    const page = await request.get('/morceaux/abc');
    expect(page.headers()['content-type']).toContain('text/html');
  });

  test('annonce une nouvelle version sans recharger d’office', async ({ page, request }) => {
    test.slow();
    const attendues = await fichiersPrecharges(request);
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/');
    await attendreMiseEnCache(page, attendues);
    // Deuxième ouverture : la page est alors servie par une version connue du service worker,
    // la seule qu'il prévienne d'une mise à jour.
    await page.reload();
    await expect(page.getByRole('link', { name: 'Commencer' })).toBeVisible();
    await expect(page.getByText('Une nouvelle version de solfa est prête.')).toHaveCount(0);

    // Une nouvelle version publiée : seul le manifeste change, les fichiers restent valides.
    const original = readFileSync(NGSW, 'utf8');
    try {
      writeFileSync(
        NGSW,
        JSON.stringify({ ...JSON.parse(original), appData: { essai: Date.now() } }),
      );
      // Comme une PWA qui revient au premier plan ; un rechargement, lui, prendrait déjà la
      // nouvelle version sans rien annoncer.
      await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
      await expect(page.getByText('Une nouvelle version de solfa est prête.')).toBeVisible({
        timeout: 30_000,
      });
      await capturer(page, 'mise-a-jour', 'pwa');
      await page.getByRole('button', { name: 'Mettre à jour' }).click();
      await expect(page.getByRole('link', { name: 'Commencer' })).toBeVisible();
      await expect(page.getByText('Une nouvelle version de solfa est prête.')).toHaveCount(0);
    } finally {
      writeFileSync(NGSW, original);
    }
  });

  test('tourne sous une CSP stricte, sans aucune violation', async ({ page }) => {
    const violations: string[] = [];
    await page.exposeFunction('signalerViolation', (v: string) => violations.push(v));
    await page.addInitScript(() => {
      document.addEventListener('securitypolicyviolation', (e) => {
        (window as unknown as { signalerViolation: (v: string) => void }).signalerViolation(
          `${e.violatedDirective} ${e.blockedURI}`,
        );
      });
    });

    const reponse = await page.goto('/');
    expect(reponse?.headers()['content-security-policy']).toContain("script-src 'self'");
    await expect(page.getByRole('link', { name: 'Commencer' })).toBeVisible();

    await page.getByRole('link', { name: 'Commencer' }).click();
    await page.getByRole('button', { name: 'Suite' }).click();
    await page.getByRole('button', { name: 'C’est parti' }).click();
    await page.locator('.bande').nth(2).click();
    await expect(page.getByRole('status')).toBeVisible();

    await page.goto('/reglages');
    await expect(page.getByRole('heading', { name: 'Réglages' })).toBeVisible();
    await page.goto('/essai/portee');
    await expect(page.locator('.vf-stavenote')).toHaveCount(8);

    expect(violations).toEqual([]);
  });
});
