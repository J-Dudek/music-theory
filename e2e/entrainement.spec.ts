import { allerAuBilan, capturer, regler } from './outils';
import { expect, test } from './test';

test.describe('exercices libres', () => {
  test('un débutant s’entraîne sur un thème avancé, sans passer par le parcours', async ({
    page,
  }, info) => {
    await page.goto('/');
    await page.getByRole('link', { name: 'Exercices' }).click();
    await expect(page.getByRole('heading', { name: 'Exercices', level: 1 })).toBeVisible();
    await expect(page.getByRole('radio', { name: 'Facile' })).toBeChecked();
    await capturer(page, 'exercices', info.project.name);

    // Pas de signes à lire dans les premiers niveaux : on dit où en trouver.
    await expect(page.getByText('Existe en avancé.')).toBeVisible();
    await page.getByText('Avancé', { exact: true }).click();
    await page.getByText('5', { exact: true }).click();
    await page.getByRole('link', { name: /Signes et intervalles/ }).click();

    await expect(page.getByRole('heading', { level: 1 })).toHaveText(
      'Signes et intervalles, avancé',
    );
    for (let i = 1; i <= 5; i++) {
      await expect(page.getByText(`Question ${i} sur 5`)).toBeVisible();
      await page.locator('.choix__bouton').first().click();
      await expect(page.getByRole('status')).toBeVisible();
      if (i === 1) await capturer(page, 'exercices-question', info.project.name);
      await page.getByRole('button', { name: 'Continuer' }).click();
    }
    await allerAuBilan(page);
    await expect(page.getByText(/^\+\d+ XP$/)).toBeVisible();
    await expect(page.getByRole('link', { name: 'Étape suivante' })).toHaveCount(0);
    await capturer(page, 'exercices-fin', info.project.name);

    // Les derniers réglages sont repris, et le parcours n'a pas bougé.
    await page.getByRole('link', { name: 'Autres exercices' }).click();
    await expect(page.getByRole('radio', { name: 'Avancé' })).toBeChecked();
    await expect(page.getByRole('radio', { name: '5', exact: true })).toBeChecked();
    await page.getByRole('link', { name: 'Parcours' }).click();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Les cinq lignes');
  });

  test('en Enfant, la longueur des séances ne se choisit pas', async ({ page }, info) => {
    await page.goto('/exercices');
    await regler(page, 'Enfant', 'Sombre');
    await expect(page.getByRole('radio')).toHaveCount(3);
    await capturer(page, 'exercices-enfant', info.project.name);
    await page.getByRole('link', { name: /Rythme/ }).click();
    await expect(page.getByText('Question 1 sur 6')).toBeVisible();
  });

  test('un entraînement qui n’existe pas le dit', async ({ page }) => {
    await page.goto('/etape/libre.signes.facile.10');
    await expect(page.getByRole('heading', { name: 'Étape introuvable' })).toBeVisible();
  });

  test('se règle au clavier', async ({ page }) => {
    await page.goto('/exercices');
    await page.getByRole('radio', { name: 'Facile' }).focus();
    await page.keyboard.press('ArrowRight');
    await expect(page.getByRole('radio', { name: 'Moyen' })).toBeChecked();
  });
});
