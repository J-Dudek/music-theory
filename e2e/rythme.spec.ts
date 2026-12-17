import { expect, type Page, test } from '@playwright/test';
import { capturer, regler } from './outils';

test.describe('banc d’essai du rythme', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/essai/rythme');
  });

  test('affiche les réglages et le lien vers le site de l’auteur', async ({ page }) => {
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(
      'Rythme : calibration et test',
    );
    await expect(page.getByRole('button', { name: 'Calibrer' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Tester' })).toBeVisible();
    await expect(page.getByRole('link', { name: 'me.byj6n.fr' })).toHaveAttribute(
      'href',
      'https://me.byj6n.fr',
    );
  });

  test('prévient du retard du Bluetooth', async ({ page }) => {
    await page.getByLabel('Sortie audio').selectOption({ label: 'Bluetooth' });
    await expect(page.getByText('Bluetooth : retard important et variable')).toBeVisible();
  });

  test('ajoute le bonus de l’ambiance Enfant à la tolérance', async ({ page }) => {
    await expect(page.locator('.etat-calibration')).toContainText('150 ms');
    await page.getByLabel('Ambiance').selectOption({ label: 'Enfant' });
    await expect(page.locator('.etat-calibration')).toContainText('180 ms');
  });

  for (const mode of ['Clair', 'Sombre'] as const) {
    test(`juge « objectif atteint » 16 frappes régulières synchronisées sur les clics (${mode})`, async ({
      page,
    }, info) => {
      test.slow();
      await regler(page, 'Adulte', mode);
      await page.getByLabel('Tempo').selectOption({ label: '120 battements par minute' });

      await page.getByRole('button', { name: 'Calibrer' }).click();
      await frapperSurLesClics(page);
      await expect(page.getByRole('heading', { name: 'Calibration enregistrée' })).toBeVisible({
        timeout: 5_000,
      });

      await page.getByRole('button', { name: 'Tester' }).click();
      await frapperSurLesClics(page);
      await expect(page.getByRole('heading', { name: /% de frappes justes/ })).toBeVisible({
        timeout: 5_000,
      });
      await expect(page.getByText('Objectif atteint')).toBeVisible();
      await expect(page.locator('.historique')).toContainText('100 % bon ou mieux, 0 en trop');
      await expect(page.locator('.cumul')).toContainText(
        '16 / 16 frappes justes (100 %) en 1 série.',
      );
      await capturer(page, `rythme-resultat-${mode}`.toLowerCase(), info.project.name);
    });
  }

  test('laisse hors du cumul un test fait sans calibration', async ({ page }) => {
    test.slow();
    await page.getByLabel('Tempo').selectOption({ label: '120 battements par minute' });
    await page.getByRole('button', { name: 'Tester' }).click();
    await frapperSurLesClics(page);
    await expect(page.getByRole('heading', { name: /% de frappes justes/ })).toBeVisible({
      timeout: 5_000,
    });
    await expect(page.locator('.historique')).toContainText('sans calibration');
    await expect(page.locator('.cumul')).toHaveCount(0);
  });

  test('refuse une calibration trop irrégulière', async ({ page }, info) => {
    test.slow();
    await page.getByLabel('Tempo').selectOption({ label: '120 battements par minute' });
    await page.getByRole('button', { name: 'Calibrer' }).click();
    // Une frappe sur deux 120 ms plus tard : 60 ms de dispersion.
    await frapperSurLesClics(page, 120);
    await expect(page.getByRole('heading', { name: 'Calibration trop irrégulière' })).toBeVisible({
      timeout: 5_000,
    });
    await expect(page.locator('.etat-calibration')).toContainText('pas encore calibrée');
    await expect(page.locator('.historique')).toContainText('refusée');
    await capturer(page, 'rythme-calibration-refusee', info.project.name);
  });

  test('refuse une calibration sans frappe', async ({ page }) => {
    test.slow();
    await page.getByLabel('Tempo').selectOption({ label: '120 battements par minute' });
    await page.getByRole('button', { name: 'Calibrer' }).click();
    await expect(page.getByRole('button', { name: 'Arrêter' })).toBeVisible();
    await expect(page.getByText(/Seulement 0 frappes sur 16/)).toBeVisible({ timeout: 15_000 });
  });

  test('s’arrête à la demande', async ({ page }) => {
    await page.getByRole('button', { name: 'Tester' }).click();
    await page.getByRole('button', { name: 'Arrêter' }).click();
    await expect(page.getByRole('button', { name: 'Tester' })).toBeVisible();
    await expect(page.getByText('Lance une calibration ou un test')).toBeVisible();
  });

  for (const mode of ['Clair', 'Sombre'] as const) {
    test(`capture ${mode}`, async ({ page }, info) => {
      await regler(page, 'Adulte', mode);
      await capturer(page, `rythme-${mode}`.toLowerCase(), info.project.name);
    });
  }
});

/**
 * Frappes synthétiques : la première dès que le 5e temps (indice 4) est entendu, puis
 * toutes les 500 ms (120 bpm). L'amorce dure plus de 2 s : l'observateur est posé bien avant.
 * `retardImpairMs` décale une frappe sur deux, pour simuler un jeu irrégulier.
 */
async function frapperSurLesClics(page: Page, retardImpairMs = 0): Promise<void> {
  await page.evaluate(
    (retard) =>
      new Promise<void>((fini) => {
        const zone = document.querySelector('.zone-frappe') as HTMLElement;
        const frapper = () => document.dispatchEvent(new KeyboardEvent('keydown', { key: ' ' }));
        const observateur = new MutationObserver(() => {
          if (zone.dataset['temps'] !== '4') return;
          observateur.disconnect();
          const debut = performance.now();
          frapper();
          let n = 1;
          const suivante = () => {
            if (n >= 16) return fini();
            setTimeout(
              () => {
                frapper();
                n++;
                suivante();
              },
              debut + n * 500 + (n % 2) * retard - performance.now(),
            );
          };
          suivante();
        });
        observateur.observe(zone, { attributes: true, attributeFilter: ['data-temps'] });
      }),
    retardImpairMs,
  );
}
