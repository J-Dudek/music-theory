import { expect, test } from '@playwright/test';

test.describe('compte facultatif', () => {
  test('sans compte, l’application ne contacte jamais le serveur', async ({ page }) => {
    const appels: string[] = [];
    page.on('request', (r) => {
      if (r.url().includes('appwrite')) appels.push(r.url());
    });
    await page.goto('/');
    await page.getByRole('link', { name: 'Réglages' }).click();
    await expect(page.getByRole('heading', { name: 'Compte et synchronisation' })).toBeVisible();
    await page.getByRole('link', { name: 'Progrès' }).click();
    await page.getByRole('link', { name: 'Parcours', exact: true }).click();
    expect(appels).toEqual([]);
  });

  test('propose le lien de connexion en Adulte, pas en Enfant', async ({ page }) => {
    await page.goto('/reglages');
    await expect(page.getByLabel('Ton adresse e-mail')).toBeVisible();
    await page.getByLabel('Ambiance', { exact: true }).selectOption({ label: 'Enfant' });
    await expect(page.getByLabel('Ton adresse e-mail')).toBeHidden();
    await expect(page.getByText('Pas de compte en ligne dans cette ambiance')).toBeVisible();
  });

  test('un lien de connexion incomplet est expliqué, et le secret quitte l’adresse', async ({
    page,
  }) => {
    await page.goto('/connexion?secret=abc');
    await expect(page.getByRole('alert')).toContainText('Ce lien ne marche plus');
    expect(page.url()).not.toContain('secret');
  });

  test('la page vie privée est accessible depuis le pied de page', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('link', { name: 'Vie privée' }).click();
    await expect(page.getByRole('heading', { name: 'Avec un compte' })).toBeVisible();
  });

  test('un serveur injoignable au démarrage ne passe pas pour une session expirée', async ({
    page,
  }) => {
    await page.route('https://appwrite.byj6n.fr/**', (route) => route.abort('failed'));
    await page.goto('/reglages');
    await expect(page.getByRole('heading', { name: 'Compte et synchronisation' })).toBeVisible();
    // Un compte a déjà été connecté sur cet appareil.
    await page.evaluate(
      () =>
        new Promise<void>((ok) => {
          const r = indexedDB.open('solfa');
          r.onsuccess = () => {
            const t = r.result.transaction('etatSynchro', 'readwrite');
            t.objectStore('etatSynchro').put({
              cle: 'compte',
              valeur: JSON.stringify(['u1', 'julien@example.com']),
            });
            t.oncomplete = () => ok();
          };
        }),
    );
    await page.reload();
    await expect(page.getByText('Connecté avec')).toBeVisible();
    await expect(page.getByText('Serveur injoignable')).toBeVisible();
    await expect(page.getByText('Ta connexion a expiré')).toBeHidden();
  });
});
