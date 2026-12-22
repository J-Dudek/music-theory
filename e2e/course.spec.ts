import { capturer, compterLignes, importerSeances, regler } from './outils';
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
    // Le temps que le score ait fini d'apparaître.
    await page.waitForTimeout(800);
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

  test('le défi du jour est le même pour tous, se rejoue et change le lendemain', async ({
    page,
  }, info) => {
    await importerSeances(page, ['n0-u1-l1']);
    await page.clock.install({ time: new Date('2026-03-10T10:00:00') });
    const premiereQuestion = async () => {
      await page.clock.runFor(100);
      // Le nom accessible dit aussi quelle figure est dessinée.
      return page.locator('app-question').ariaSnapshot();
    };
    await page.goto('/');
    await capturer(page, 'defi-accueil', info.project.name);
    await page.getByRole('link', { name: 'Relever' }).click();
    const depart = page.getByRole('button', { name: 'C’est parti' });
    await depart.click();
    const question = await premiereQuestion();
    await page.locator('app-question').getByRole('button').first().click();
    await page.clock.runFor(62_000);
    await expect(page.getByRole('button', { name: 'Rejouer' })).toBeVisible();
    await page.getByRole('button', { name: 'Rejouer' }).click();
    expect(await premiereQuestion()).toBe(question);

    await page.goto('/');
    await expect(page.getByRole('region', { name: 'Défi du jour' })).toContainText('Relevé');
    await page.clock.setSystemTime(new Date('2026-03-11T10:00:00'));
    await page.goto('/exercices');
    await page.goto('/');
    await expect(page.getByRole('link', { name: 'Relever' })).toBeVisible();

    // L'épreuve tourne : un autre jour, c'est le clavier, qui doit tenir sur l'écran.
    for (let jour = 12; !(await page.getByText('Notes au piano').isVisible()); jour++) {
      await page.clock.setSystemTime(new Date(`2026-03-${jour}T10:00:00`));
      await page.goto('/exercices');
      await page.goto('/');
      await expect(page.getByRole('region', { name: 'Défi du jour' })).toBeVisible();
    }
    await page.getByRole('link', { name: 'Relever' }).click();
    await depart.click();
    await expect(page.locator('app-clavier-piano')).toBeVisible();
    await page.waitForTimeout(800);
    await capturer(page, 'defi-clavier', info.project.name);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
      page.viewportSize()?.width ?? 0,
    );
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
