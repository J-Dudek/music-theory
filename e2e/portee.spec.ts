import { expect, test } from '@playwright/test';
import { capturer, Mode, NomAmbiance, regler } from './outils';

test.describe('banc d’essai de la portée', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/essai/portee');
    await expect(page.locator('app-portee .vf-stavenote')).toHaveCount(8);
  });

  test('met en valeur la note touchée', async ({ page }) => {
    const notes = page.getByRole('button', { name: /^Note \d/ });
    await expect(notes).toHaveCount(8);

    await notes.nth(4).click();

    await expect(notes.nth(4)).toHaveAttribute('aria-pressed', 'true');
    await expect(notes.nth(4)).toHaveClass(/est-choisie/);
    await expect(page.getByText('Note 5 : sol3')).toBeVisible();
  });

  test('se pilote au clavier : flèches puis Entrée', async ({ page }) => {
    const notes = page.getByRole('button', { name: /^Note \d/ });
    await notes.first().focus();

    await page.keyboard.press('ArrowRight');
    await page.keyboard.press('ArrowRight');
    await page.keyboard.press('Enter');

    await expect(notes.nth(2)).toHaveAttribute('aria-pressed', 'true');
    await expect(notes.nth(2)).toBeFocused();
    await expect(page.getByText('Note 3 : mi3')).toBeVisible();
  });

  // 64 px en ambiance Enfant quand la largeur le permet : sur 390 px, 4 noires, la clé et le
  // chiffrage n'en laissent pas assez. Le minimum général de 48 px reste garanti.
  test('chaque note offre une zone de toucher assez large', async ({ page }, info) => {
    const enfant = info.project.name === 'pc' ? 64 : 48;
    for (const [ambiance, minimum] of [
      ['Adulte', 48],
      ['Enfant', enfant],
    ] as const) {
      await page.getByLabel('Ambiance').selectOption({ label: ambiance });
      const cibles = page.locator('app-portee .cible');
      await expect(cibles).toHaveCount(8);
      const tailles = await cibles.evaluateAll((els) =>
        els.map((e) => {
          const { width, height } = e.getBoundingClientRect();
          return Math.min(width, height);
        }),
      );
      for (const taille of tailles) expect(taille).toBeGreaterThanOrEqual(minimum - 1);
    }
  });

  const ambiances: NomAmbiance[] = ['Adulte', 'Ado', 'Enfant'];
  const modes: Mode[] = ['Clair', 'Sombre'];
  for (const ambiance of ambiances) {
    for (const mode of modes) {
      test(`capture ${ambiance} ${mode}`, async ({ page }, info) => {
        await regler(page, ambiance, mode);
        await page.getByRole('button', { name: /^Note 5/ }).click();
        await expect(page.locator('app-portee .cible')).toHaveCount(8);
        await capturer(page, `portee-${ambiance}-${mode}`.toLowerCase(), info.project.name);
      });
    }
  }
});
