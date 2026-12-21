import { capturer, regler } from './outils';
import { expect, test } from './test';

test.describe('navigation principale', () => {
  test('mène à tous les outils, sans déborder ni couper un lien', async ({ page }, info) => {
    await page.goto('/reglages');
    const nav = page.getByRole('navigation', { name: 'Navigation principale' });
    await expect(nav.getByRole('link')).toHaveText([
      'Parcours',
      'Exercices',
      'Morceaux',
      'Accordeur',
      'Progrès',
      'Réglages',
      'Compte',
    ]);
    const { width, height } = page.viewportSize() ?? { width: 1440, height: 900 };
    for (const largeur of [320, 390, 600, 700, 800, 1440]) {
      await page.setViewportSize({ width: largeur, height });
      for (const lien of await nav.getByRole('link').all()) {
        const boite = await lien.boundingBox();
        if (!boite) throw new Error('Lien invisible.');
        expect(boite.x, `${await lien.textContent()} à ${largeur} px`).toBeGreaterThanOrEqual(0);
        expect(boite.x + boite.width).toBeLessThanOrEqual(largeur);
        expect(boite.height).toBeGreaterThanOrEqual(44);
      }
    }
    await page.setViewportSize({ width, height });

    await nav.getByRole('link', { name: 'Morceaux' }).click();
    await expect(page.getByRole('heading', { name: 'Tes morceaux', level: 1 })).toBeVisible();
    await expect(nav.getByRole('link', { name: 'Morceaux' })).toHaveAttribute(
      'aria-current',
      'page',
    );
    await capturer(page, 'nav-morceaux', info.project.name);
    await nav.getByRole('link', { name: 'Accordeur' }).click();
    await expect(page.getByRole('heading', { name: 'Accordeur', level: 1 })).toBeVisible();
    await capturer(page, 'nav-accordeur', info.project.name);
  });

  test('ne propose pas l’accordeur aux plus jeunes', async ({ page }, info) => {
    await page.goto('/');
    await regler(page, 'Enfant', 'Sombre');
    const nav = page.getByRole('navigation', { name: 'Navigation principale' });
    await expect(nav.getByRole('link', { name: 'Morceaux' })).toBeVisible();
    await expect(nav.getByRole('link', { name: 'Accordeur' })).toHaveCount(0);
    await capturer(page, 'nav-enfant', info.project.name);
  });
});
