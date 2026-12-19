import { expect, test } from '@playwright/test';

const MAINTENANT = new Date('2026-12-16T12:00:00');
const JOUR = 86_400_000;

const seance = (id: string, debutMs: number, reponses: [string, boolean, number][]) => ({
  id,
  leconId: 'n1-u1-l1',
  debutMs,
  dureeS: 300,
  versionContenu: 1,
  resultats: reponses.map(([competence, reussi, tempsMs]) => ({
    type: 'nommer-note',
    resultat: { score: reussi ? 1 : 0, competences: [{ id: competence, reussi, tempsMs }] },
  })),
});

test('montre les notes lentes et les dernières semaines', async ({ page }) => {
  await page.clock.setFixedTime(MAINTENANT);
  const t = MAINTENANT.getTime();
  const sauvegarde = {
    format: 'solfa',
    version: 1,
    exporteeLe: 0,
    profil: {},
    seances: [
      seance('a', t - 8 * JOUR, [
        ['note:fa:65', true, 3200],
        ['note:fa:65', true, 2900],
        ['note:sol:67', true, 1500],
        ['note:sol:67', false, 4000],
      ]),
      seance('b', t - JOUR, [
        ['note:fa:65', true, 2500],
        ['note:sol:67', true, 1200],
        ['note:sol:67', true, 1100],
      ]),
      seance('c', t, [['note:mi:64', true, 1000]]),
    ],
  };
  await page.goto('/reglages');
  await page.getByLabel('Importer une sauvegarde').setInputFiles({
    name: 'sauvegarde.json',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify(sauvegarde)),
  });
  await expect(page.getByRole('status')).toContainText('3');

  await page.getByLabel('Ce qui me motive').selectOption({ label: 'Reprendre un instrument' });
  await page.getByRole('link', { name: 'Progrès' }).click();
  await expect(page.getByText('Ton but : reprendre un instrument.')).toBeVisible();
  // Mardi et mercredi, 5 min chacun, pour un objectif de 5 jours à 5 min.
  await expect(page.getByRole('progressbar', { name: 'Objectif de la semaine' })).toHaveAttribute(
    'aria-valuenow',
    '2',
  );
  const jalons = page.locator('.jalon');
  await expect(jalons).toHaveCount(3);
  await expect(jalons.first()).toContainText('sur 8');
  await expect(jalons.nth(2)).toContainText('À venir');

  const lentes = page.locator('.barre');
  await expect(lentes).toHaveCount(2);
  await expect(lentes.first()).toContainText('fa');
  await expect(lentes.first()).toContainText('2,9 s');
  await expect(lentes.nth(1)).toContainText('objectif atteint');

  const lignes = page.locator('table tbody tr');
  await expect(lignes).toHaveCount(8);
  // La semaine en cours vient en premier : mardi et mercredi, 10 min.
  await expect(lignes.first()).toContainText('14/12');
  await expect(lignes.first().locator('td').nth(0)).toHaveText('2');
  await expect(lignes.first().locator('td').nth(1)).toHaveText('10');

  await page.getByRole('link', { name: 'Réglages' }).click();
  await page.getByLabel('Ambiance', { exact: true }).selectOption({ label: 'Ado' });
  await page.getByRole('link', { name: 'Progrès' }).click();
  // Séances b et c sans faute, et 4 justes d'affilée de b à c.
  const records = page.locator('.record dd');
  await expect(records).toHaveText(['4', '2', '3']);

  await page.getByRole('link', { name: 'Réglages' }).click();
  await page.getByLabel('Ambiance', { exact: true }).selectOption({ label: 'Enfant' });
  await page.getByRole('link', { name: 'Progrès' }).click();
  await expect(page.getByRole('heading', { name: 'Tes instruments' })).toBeVisible();
  await expect(page.locator('table')).toHaveCount(0);
  // La vitesse n'est pas jugée en Enfant.
  await expect(page.locator('.jalon')).toHaveCount(2);
});
