import { capturer, importerSeances, regler } from './outils';
import { expect, test } from './test';

test.describe('clé de fa', () => {
  test('fermée au débutant, elle s’ouvre au tromboniste dès le niveau 1', async ({
    page,
  }, info) => {
    await page.goto('/cle-de-fa');
    await expect(page.getByText('Ce module s’ouvrira au niveau 3')).toBeVisible();
    await expect(page.locator('app-portee-notes .vf-stavenote')).toBeVisible();
    await capturer(page, 'fa-ferme', info.project.name);

    await importerSeances(page, ['n0-defi']);
    await page.goto('/');
    await expect(page.getByRole('heading', { name: 'La clé de fa' })).toHaveCount(0);

    await page.goto('/reglages');
    await page.getByLabel('Je joue').selectOption({ label: 'Du trombone (clé de fa)' });
    await expect(page.getByText('s’écrivent en clé de fa')).toBeVisible();
    await capturer(page, 'fa-reglages', info.project.name);
    await page.getByRole('link', { name: 'Apprendre la clé de fa' }).click();
    // Le lien est en bas des réglages : la page suivante commence quand même en haut.
    await expect(page.getByRole('heading', { name: 'La clé de fa', level: 1 })).toBeInViewport();
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0);
    await expect(page.locator('app-portee-notes .vf-stavenote')).toBeVisible();
    await capturer(page, 'fa-module', info.project.name);
    await page.getByRole('link', { name: 'Commencer' }).click();
    await expect(page.getByRole('heading', { name: 'Une autre clé' })).toBeVisible();
    await capturer(page, 'fa-lecon-intro', info.project.name);
    await page.getByRole('button', { name: 'Suite' }).click();
    await page.getByRole('button', { name: 'C’est parti' }).click();
    await expect(page.getByText('Question 1 sur 10')).toBeVisible();
    await expect(page.locator('app-question svg').first()).toBeVisible();
    await capturer(page, 'fa-question', info.project.name);
    await page.getByRole('link', { name: 'Quitter la séance' }).click();
    await expect(page).toHaveURL(/\/cle-de-fa$/);
  });

  test('ouverte à tous au niveau 3, sans toucher au parcours', async ({ page }, info) => {
    await importerSeances(page, ['n0-defi', 'n1-defi', 'n2-defi', 'f1-u1-l1', 'f1-u1-l2']);
    await page.goto('/');
    await regler(page, 'Enfant', 'Sombre');
    await expect(page.getByRole('heading', { name: 'La clé de fa' })).toBeVisible();
    await capturer(page, 'fa-accueil-sombre', info.project.name);
    await page.getByRole('link', { name: 'Voir les leçons' }).click();
    await expect(page.getByRole('heading', { name: 'Le la' })).toBeVisible();
    await expect(page.getByRole('link', { name: 'Continuer' })).toHaveAttribute(
      'href',
      '/etape/f1-u1-l3',
    );
    await expect(page.locator('app-portee-notes .vf-stavenote')).toBeVisible();
    await capturer(page, 'fa-module-sombre', info.project.name);
  });

  test('le tromboniste joue ses notes, positions comprises', async ({ page }, info) => {
    await page.addInitScript(() => {
      navigator.mediaDevices.getUserMedia = async () => {
        const contexte = new AudioContext();
        return contexte.createMediaStreamDestination().stream;
      };
    });
    await importerSeances(page, ['n0-defi', 'f1-u1-l1', 'f1-u1-l2', 'f1-u1-l3']);
    await page.getByLabel('Je joue').selectOption({ label: 'Du trombone (clé de fa)' });
    await expect(page.getByText('s’écrivent en clé de fa')).toBeVisible();
    await page.goto('/');
    await expect(page.getByText('sur ton trombone. Le micro vérifie.')).toBeVisible();
    await page.getByRole('link', { name: 'Jouer', exact: true }).click();
    await page.getByRole('button', { name: 'Activer le micro' }).click();
    await page.getByRole('button', { name: 'Je ne sais pas' }).click();
    await expect(page.getByRole('status')).toContainText(
      /C’était (fa2, 1re|sol2, 4e|la2, 2e) position\./,
    );
    await capturer(page, 'fa-jouer', info.project.name);
  });
});
