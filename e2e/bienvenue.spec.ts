import { expect, test } from '@playwright/test';

test.describe('écran d’accueil', () => {
  test('s’ouvre au lancement, joue le jingle puis mène au parcours', async ({ page }) => {
    await page.goto('/');
    await expect(page).toHaveURL(/\/bienvenue$/);
    await expect(page.getByRole('heading', { level: 1, name: 'solfa' })).toBeVisible();
    // Plein écran : ni navigation ni pied de page.
    await expect(page.getByRole('navigation')).toHaveCount(0);

    await page.getByRole('button', { name: 'Entrer' }).click();
    await expect(page.getByRole('button', { name: 'Passer' })).toBeVisible();
    // Le jingle fini, le parcours s'ouvre de lui-même.
    await expect(page.getByRole('link', { name: 'Commencer' })).toBeVisible({ timeout: 8000 });

    // Revenir au parcours dans la même session ne repasse pas par l'accueil.
    await page.getByRole('link', { name: 'Progrès' }).click();
    await page.getByRole('link', { name: 'Parcours', exact: true }).click();
    await expect(page).toHaveURL(/\/$/);
  });

  test('« Passer » coupe court, et un lien direct n’y passe pas', async ({ page }) => {
    await page.goto('/vie-privee');
    await expect(page.getByRole('heading', { name: 'Avec un compte' })).toBeVisible();
    await page.goto('/');
    await page.getByRole('button', { name: 'Entrer' }).click();
    await page.getByRole('button', { name: 'Passer' }).click();
    await expect(page.getByRole('link', { name: 'Commencer' })).toBeVisible();
  });
});

test('l’accueil propose le compte, et y aller ne fait pas revenir l’accueil', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('link', { name: 'Crée ton compte' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Ton compte solfa');
  await page.getByRole('link', { name: 'Parcours', exact: true }).click();
  await expect(page.getByRole('link', { name: 'Commencer' })).toBeVisible();
});
