import AxeBuilder from '@axe-core/playwright';
import { expect, Page, test } from './test';
import { capturer, compterLignes, Mode, NomAmbiance, regler } from './outils';

const REGLES = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice'];
const PAGES = [
  '/bienvenue',
  '/',
  '/exercices',
  '/tester-mon-niveau',
  '/course',
  '/defi-du-jour',
  '/classement',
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
const PAGES_PAR_LOT = 5;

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
      // Par lots : chacun garde du temps, même sur une machine chargée.
      for (let i = 0; i < PAGES.length; i += PAGES_PAR_LOT) {
        const lot = PAGES.slice(i, i + PAGES_PAR_LOT);
        test(`${ambiance}, ${mode} : aucun défaut WCAG AA, ${lot.join(' ')}`, async ({ page }) => {
          await page.goto('/');
          await regler(page, ambiance, mode);
          const trouves: string[] = [];
          for (const chemin of lot) {
            await page.goto(chemin);
            await expect(page.locator('h1').first()).toBeVisible();
            trouves.push(...(await defauts(page, chemin)));
          }
          expect(trouves).toEqual([]);
        });
      }

      test(`${ambiance}, ${mode} : aucun défaut WCAG AA, séance`, async ({ page }, info) => {
        await page.goto('/');
        await regler(page, ambiance, mode);
        const trouves: string[] = [];
        await page.goto('/etape/n0-u1-l1');
        trouves.push(...(await defauts(page, 'introduction')));
        await page.getByRole('button', { name: 'Suite' }).click();
        await page.getByRole('button', { name: 'C’est parti' }).click();
        trouves.push(...(await defauts(page, 'question')));
        await page.locator('.bande').nth(3).click();
        await expect(page.getByRole('status')).toBeVisible();
        trouves.push(...(await defauts(page, 'verdict')));
        await expect.poll(() => compterLignes(page, 'enCours')).toBe(1);
        await page.reload();
        await expect(page.getByText('On reprend')).toBeVisible();
        await capturer(page, `reprise-${ambiance}-${mode}`, info.project.name);
        trouves.push(...(await defauts(page, 'reprise')));
        expect(trouves).toEqual([]);
      });
    }
  }
});
