import { expect, type Page, test } from './test';
import { capturer, importerSeances, noterDepart, regler, toucherEnRythme } from './outils';

const AMORCE = 4;
/** À 80 à la noire : 4 clics d'amorce puis 16 temps à frapper. */
const temps = Array.from({ length: AMORCE + 16 }, (_, i) => i * 750);
const aFrapper = temps.slice(AMORCE);
/** Pendant l'amorce, puis juste avant le départ : ce n'est pas encore le moment. */
const TROP_TOT = [750, 1500, 2250, 2700];
/** Avance habituelle face à un métronome, mesurée sur un téléphone. */
const AVANCE = 90;

/** Bilan « La pulsation » laissé avant sa dernière question, les sept autres à ce score. */
async function ouvrirDerniereQuestion(page: Page, score: number): Promise<void> {
  await importerSeances(page, [
    'n0-u1-l1',
    'n0-u1-l2',
    'n0-u1-l3',
    'n0-u1-bilan',
    'n0-u2-l1',
    'n0-u2-l2',
    'n0-u2-l3',
    'n0-u2-bilan',
    'n0-u3-l1',
    'n0-u3-l2',
    'n0-u3-l3',
  ]);
  await page.evaluate(
    ({ clicsMs, attendusMs, score }) =>
      new Promise<void>((resoudre, rejeter) => {
        const ouverture = indexedDB.open('solfa');
        ouverture.onerror = () => rejeter(ouverture.error);
        ouverture.onsuccess = () => {
          const base = ouverture.result;
          const question = { type: 'pulsation', bpm: 80, clicsMs, attendusMs };
          const ecriture = base.transaction('enCours', 'readwrite');
          ecriture.objectStore('enCours').put({
            profilId: 'local',
            id: 'bilan-en-cours',
            leconId: 'n0-u3-bilan',
            versionContenu: 10,
            questions: Array.from({ length: 8 }, (_, graine) => ({
              exercice: 0,
              graine,
              question,
            })),
            reponses: Array.from({ length: 7 }, () => ({
              juste: score >= 0.8,
              explication: null,
              resultat: {
                score,
                competences: [{ id: 'rythme:pulsation', reussi: score >= 0.8 }],
              },
            })),
            actifMs: 60_000,
            majMs: Date.now(),
          });
          ecriture.oncomplete = () => {
            base.close();
            resoudre();
          };
          ecriture.onerror = () => rejeter(ecriture.error);
        };
      }),
    { clicsMs: temps, attendusMs: aFrapper, score },
  );
  await page.goto('/etape/n0-u3-bilan');
  await expect(page.getByText('Question 8 sur 8')).toBeVisible();
}

test.describe('bilan de la pulsation', () => {
  test.beforeEach(async ({ page }) => {
    test.setTimeout(60_000);
    await noterDepart(page);
  });

  test('les appuis d’avant le départ ne comptent pas, une avance régulière non plus', async ({
    page,
  }, info) => {
    await ouvrirDerniereQuestion(page, 0.8);
    await page.getByRole('button', { name: 'Commencer', exact: true }).click();
    const zone = page.locator('app-zone-frappe .zone');
    await expect(zone).toContainText('Ne frappe pas encore');
    await toucherEnRythme(page, [...TROP_TOT, ...aFrapper.map((t) => t - AVANCE)]);
    await page.waitForFunction(
      (ms) => performance.now() > ((window as { solfaDepartMs?: number }).solfaDepartMs ?? 0) + ms,
      2_400,
    );
    // Au quatrième clic, il reste un temps à attendre : l'écran ne doit pas inviter à frapper.
    await expect(zone).toContainText('Ne frappe pas encore');
    await page.screenshot({ path: `e2e/captures/${info.project.name}/pulsation-amorce.png` });
    await expect(zone).toContainText('Frappe !');
    await expect(zone).toContainText('3 frappes');
    await page.screenshot({ path: `e2e/captures/${info.project.name}/pulsation-frappe.png` });
    await expect(page.locator('.retour')).toContainText('16 frappes justes sur 16.', {
      timeout: 20_000,
    });
    await expect(page.locator('.retour')).toContainText('Tu frappes un peu avant le clic.');
    await capturer(page, 'pulsation-retour', info.project.name);
    await page.getByRole('button', { name: 'Continuer' }).click();
    await expect(page.getByText('Unité validée.')).toBeVisible();
  });

  for (const mode of ['Clair', 'Sombre'] as const) {
    test(`raté, il dit le score obtenu et celui qu’il faut (${mode})`, async ({ page }, info) => {
      await regler(page, 'Adulte', mode);
      await ouvrirDerniereQuestion(page, 0.75);
      await page.getByRole('button', { name: 'Commencer', exact: true }).click();
      await expect(page.locator('app-zone-frappe .zone')).toBeVisible();
      // Deux frappes à côté : deux fautes, pas quatre.
      await toucherEnRythme(
        page,
        aFrapper.map((t, i) => (i === 5 || i === 9 ? t + 330 : t)),
      );
      await expect(page.locator('.retour')).toContainText('14 frappes justes sur 16. 2 à côté.', {
        timeout: 20_000,
      });
      await page.getByRole('button', { name: 'Continuer' }).click();
      await expect(
        page.getByText('En moyenne, tes réponses sont justes à 76 % : il faut 80 %.'),
      ).toBeVisible();
      // La carte arrive en fondu : on la capture une fois posée.
      await page.locator('.fin').evaluate(async (carte) => {
        const finies = carte.getAnimations().map((a) => a.finished);
        await Promise.all(finies);
      });
      await capturer(page, `bilan-rate-${mode}`.toLowerCase(), info.project.name);
    });
  }
});
