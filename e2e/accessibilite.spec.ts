import AxeBuilder from '@axe-core/playwright';
import { expect, Page, test } from './test';
import { Mode, NomAmbiance, regler } from './outils';

const REGLES = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice'];
const PAGES = [
  '/bienvenue',
  '/',
  '/progres',
  '/reglages',
  '/vie-privee',
  '/compte',
  '/accordeur',
  '/jouer',
  '/morceaux',
  '/cle-de-fa',
  '/connexion',
  '/essai/exercices',
];

async function defauts(page: Page, ou: string): Promise<string[]> {
  // Le contraste se juge sur l'état affiché, pas au milieu d'un fondu d'apparition.
  await page.evaluate(() =>
    Promise.all(
      document
        .getAnimations()
        .filter((a) => a.effect?.getTiming().iterations !== Infinity)
        .map((a) => a.finished.catch(() => undefined)),
    ),
  );
  const { violations } = await new AxeBuilder({ page }).withTags(REGLES).analyze();
  return violations.map(
    (v) => `${ou} : ${v.id} (${v.nodes.map((n) => n.target.join(' ')).join(', ')})`,
  );
}

test.describe('accessibilité (axe)', () => {
  for (const ambiance of ['Adulte', 'Ado', 'Enfant'] as NomAmbiance[]) {
    for (const mode of ['Clair', 'Sombre'] as Mode[]) {
      test(`${ambiance}, ${mode} : aucun défaut WCAG AA`, async ({ page }) => {
        await page.goto('/');
        await regler(page, ambiance, mode);
        const trouves: string[] = [];
        for (const chemin of PAGES) {
          await page.goto(chemin);
          await expect(page.locator('h1').first()).toBeVisible();
          trouves.push(...(await defauts(page, chemin)));
        }
        await page.goto('/etape/n0-u1-l1');
        trouves.push(...(await defauts(page, 'introduction')));
        await page.getByRole('button', { name: 'Suite' }).click();
        await page.getByRole('button', { name: 'C’est parti' }).click();
        trouves.push(...(await defauts(page, 'question')));
        await page.locator('.bande').nth(3).click();
        await expect(page.getByRole('status')).toBeVisible();
        trouves.push(...(await defauts(page, 'verdict')));
        expect(trouves).toEqual([]);
      });
    }
  }
});
