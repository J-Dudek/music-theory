import { capturer, compterLignes, regler } from './outils';
import { expect, Page, test } from './test';

/** Lance une partie, l'horloge en main : une bonne réponse ne reste affichée qu'un instant. */
async function lancer(page: Page): Promise<void> {
  const depart = page.getByRole('button', { name: 'C’est parti' });
  await expect(depart).toBeVisible();
  await page.clock.pauseAt(new Date(Date.now() + 60_000));
  await depart.click();
  await page.clock.runFor(100);
}

/** Essaie les noms de notes l'un après l'autre ; rend le nombre de bonnes réponses. */
async function repondre(page: Page, nombre: number, capture?: () => Promise<void>) {
  let justes = 0;
  for (let i = 0; i < nombre; i++) {
    await page
      .locator('app-question .choix__bouton')
      .nth(i % 7)
      .click();
    await page.clock.runFor(100);
    await expect(page.locator('.est-correct')).toBeVisible();
    if (i === nombre - 1) await capture?.();
    if ((await page.locator('.verdict').innerText()).includes('✓')) justes++;
    await page.clock.runFor(1_300);
    await expect(page.locator('.est-correct')).toHaveCount(0);
  }
  return justes;
}

test.describe('course aux notes', () => {
  test('dure une minute, compte les bonnes réponses et garde le record', async ({ page }, info) => {
    await page.clock.install();
    await page.goto('/exercices');
    await page.getByRole('link', { name: /Course aux notes/ }).click();
    await capturer(page, 'course-pret', info.project.name);
    await lancer(page);
    const justes = await repondre(page, 7, () => capturer(page, 'course-jeu', info.project.name));
    await expect(page.locator('.score strong')).toHaveText(`${justes}`);
    await page.clock.runFor(60_000);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(
      new RegExp(`${justes}\\s*bonnes? réponses?`),
    );
    await capturer(page, 'course-fin', info.project.name);
    expect(await compterLignes(page, 'seances')).toBe(1);
  });

  test('une partie sans aucune réponse ne compte pas', async ({ page }) => {
    await page.clock.install();
    await page.goto('/course');
    await lancer(page);
    await page.clock.runFor(61_000);
    await expect(page.getByRole('button', { name: 'Rejouer' })).toBeVisible();
    expect(await compterLignes(page, 'seances')).toBe(0);
  });

  test('sans chrono en ambiance Enfant', async ({ page }, info) => {
    await page.clock.install();
    await page.goto('/exercices');
    await regler(page, 'Enfant', 'Sombre');
    await expect(page.getByRole('link', { name: /Course aux notes/ })).toHaveCount(0);
    await page.goto('/course');
    await lancer(page);
    await expect(page.getByRole('progressbar')).toHaveCount(0);
    await repondre(page, 8, () => capturer(page, 'course-enfant', info.project.name));
    await expect(page.getByText(/bonnes? réponses?/)).toBeVisible();
  });
});
