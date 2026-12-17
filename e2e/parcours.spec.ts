import { expect, test } from '@playwright/test';
import { capturer, regler } from './outils';

test.describe('parcours et séance', () => {
  test('une première leçon faite jusqu’au bout est enregistrée et ouvre la suivante', async ({
    page,
  }) => {
    await page.goto('/');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Les cinq lignes');
    // Ce qui n'est pas encore ouvert n'est pas un lien.
    await expect(page.getByRole('link', { name: /Les interlignes/ })).toHaveCount(0);

    await page.getByRole('link', { name: 'Commencer' }).click();
    await page.getByRole('button', { name: 'Suite' }).click();
    await page.getByRole('button', { name: 'C’est parti' }).click();

    for (let i = 1; i <= 10; i++) {
      await expect(page.getByText(`Question ${i} sur 10`)).toBeVisible();
      // Au clavier : flèches puis Entrée, comme le prévoit E2.
      const premiere = page.locator('.bande[tabindex="0"]');
      await premiere.focus();
      await page.keyboard.press('ArrowDown');
      await page.keyboard.press('Enter');
      await expect(page.getByRole('status')).toBeVisible();
      await page.keyboard.press('Enter');
    }

    await expect(page.getByRole('heading', { name: /sur 10\./ })).toBeVisible();
    await expect(page.getByText(/\+\d+ XP/)).toBeVisible();

    await page.getByRole('link', { name: 'Parcours' }).first().click();
    await expect(page.getByRole('link', { name: /Les cinq lignes.*Faite/ })).toBeVisible();
    await expect(page.getByRole('link', { name: /Les interlignes.*À faire/ })).toBeVisible();

    // Le journal survit au rechargement.
    await page.reload();
    await expect(page.getByRole('link', { name: /Les cinq lignes.*Faite/ })).toBeVisible();
  });

  test('refuse un fichier qui n’est pas une sauvegarde', async ({ page }) => {
    await page.goto('/reglages');
    await page.getByLabel('Importer une sauvegarde').setInputFiles({
      name: 'autre.json',
      mimeType: 'application/json',
      buffer: Buffer.from('{"format":"autre"}'),
    });
    await expect(page.getByRole('alert')).toHaveText('Ce fichier n’est pas une sauvegarde solfa.');
  });

  for (const mode of ['Clair', 'Sombre'] as const) {
    test(`capture parcours et question (${mode})`, async ({ page }, info) => {
      await page.goto('/');
      await regler(page, 'Adulte', mode);
      await capturer(page, `parcours-${mode}`, info.project.name);
      await page.goto('/etape/n0-u1-l1');
      await page.getByRole('button', { name: 'Suite' }).click();
      await page.getByRole('button', { name: 'C’est parti' }).click();
      await page.locator('.bande').nth(3).click();
      await expect(page.getByRole('status')).toBeVisible();
      await capturer(page, `question-${mode}`, info.project.name);
    });
  }
});
