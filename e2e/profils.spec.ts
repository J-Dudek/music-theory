import { expect, test } from '@playwright/test';

const sauvegarde = {
  format: 'solfa',
  version: 1,
  exporteeLe: 0,
  profil: {},
  seances: [
    {
      id: 'seance-titulaire',
      leconId: 'n0-u1-l1',
      debutMs: Date.now(),
      dureeS: 300,
      versionContenu: 1,
      resultats: [
        {
          type: 'nommer-note',
          resultat: { score: 1, competences: [{ id: 'note:sol:67', reussi: true, tempsMs: 1500 }] },
        },
      ],
    },
  ],
};

test('chaque profil garde ses séances et son ambiance', async ({ page }) => {
  await page.goto('/reglages');
  await page.getByLabel('Importer une sauvegarde').setInputFiles({
    name: 'sauvegarde.json',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify(sauvegarde)),
  });
  await expect(page.getByRole('status').filter({ hasText: '1' })).toBeVisible();

  await page.getByLabel('Prénom ou surnom').fill('Léa');
  await page.getByLabel('Ambiance du profil').selectOption({ label: 'Enfant' });
  await page.getByRole('button', { name: 'Créer le profil' }).click();
  await expect(page.getByText('Profil de Léa créé')).toBeVisible();

  // Léa démarre de zéro, sur la carte des îles.
  await page.getByRole('link', { name: 'Parcours', exact: true }).click();
  await expect(page.getByText('Parcours de Léa')).toBeVisible();
  await expect(page.getByRole('heading', { name: /Île 1/ })).toBeVisible();
  await page.getByRole('link', { name: 'Progrès' }).click();
  await expect(page.getByText("Rien à montrer pour l'instant")).toBeVisible();

  // Le choix tient au rechargement.
  await page.reload();
  await expect(page.getByText("Rien à montrer pour l'instant")).toBeVisible();

  await page.getByRole('link', { name: 'Réglages' }).click();
  await page.getByRole('button', { name: 'Utiliser le profil de Moi' }).click();
  await page.getByRole('link', { name: 'Progrès' }).click();
  await expect(page.getByRole('heading', { name: 'Cette semaine' })).toBeVisible();

  await page.getByRole('link', { name: 'Réglages' }).click();
  await page.getByRole('button', { name: 'Supprimer le profil de Léa' }).click();
  await page.getByRole('button', { name: 'Oui, supprimer' }).click();
  await expect(page.getByText('Profil de Léa supprimé')).toBeVisible();
  await expect(page.locator('.profil')).toHaveCount(1);
  // Le profil principal ne se supprime pas.
  await expect(page.getByRole('button', { name: /Supprimer le profil/ })).toHaveCount(0);
});
