import type { Page } from '@playwright/test';
import { expect, test } from './test';
import { noterDepart } from './outils';

type Fenetre = Window & { solfaDepartMs?: number; solfaClics?: number };

/** Le son met un moment à se réveiller, comme au premier appui sur un téléphone. */
async function sonLent(page: Page): Promise<void> {
  await page.addInitScript(() => {
    const { resume } = AudioContext.prototype;
    AudioContext.prototype.resume = async function (this: AudioContext) {
      await new Promise((r) => setTimeout(r, 600));
      return resume.call(this);
    };
    const { start } = OscillatorNode.prototype;
    (window as Fenetre).solfaClics = 0;
    OscillatorNode.prototype.start = function (this: OscillatorNode, quand = 0) {
      (window as Fenetre).solfaClics = ((window as Fenetre).solfaClics ?? 0) + 1;
      return start.call(this, quand);
    };
  });
}

const clics = (page: Page) => page.evaluate(() => (window as Fenetre).solfaClics ?? 0);

/** Attend cet instant, compté depuis le premier clic. */
const attendre = (page: Page, ms: number) =>
  page.waitForFunction(
    (cible) => performance.now() > ((window as Fenetre).solfaDepartMs ?? Infinity) + cible,
    ms,
  );

async function ouvrir(page: Page, exercice: string): Promise<void> {
  await page.goto('/essai/exercices');
  await page.getByRole('button', { name: exercice, exact: true }).click();
}

test.describe('départ d’un exercice en rythme', () => {
  test('un double appui sur « Commencer » ne lance qu’une fois', async ({ page }) => {
    await sonLent(page);
    await ouvrir(page, 'E4 · Croches et liaison');
    await page.getByRole('button', { name: 'Commencer', exact: true }).dblclick();
    await expect(page.locator('app-zone-frappe .zone')).toBeVisible();
    await page.waitForTimeout(700);
    // Une mesure d'amorce, deux mesures à frapper.
    expect(await clics(page)).toBe(12);
  });

  test('quitter pendant le réveil du son : aucun clic ne part', async ({ page }) => {
    await sonLent(page);
    await ouvrir(page, 'E4 · Croches et liaison');
    await page.getByRole('button', { name: 'Commencer', exact: true }).click();
    await page.getByRole('button', { name: 'E2 · Placer une note' }).click();
    await expect(page.locator('app-zone-frappe')).toHaveCount(0);
    await page.waitForTimeout(900);
    expect(await clics(page)).toBe(0);
  });

  test('banc d’essai : un double appui ne lance qu’une calibration', async ({ page }) => {
    await sonLent(page);
    await page.goto('/essai/rythme');
    await page.getByRole('button', { name: 'Calibrer' }).dblclick();
    await expect(page.getByRole('button', { name: 'Arrêter' })).toBeVisible();
    await page.waitForTimeout(700);
    expect(await clics(page)).toBe(20);
  });

  test('avant une levée, l’écran n’invite pas à jouer pendant les temps vides', async ({
    page,
  }) => {
    await noterDepart(page);
    await ouvrir(page, 'E9 · Anacrouse et nuances');
    await page.getByRole('button', { name: 'Commencer', exact: true }).click();
    const compte = page.locator('app-zone-frappe .compte');
    // À 6/8, deux temps d'amorce, puis la levée tombe sur la dernière croche du quatrième.
    await attendre(page, 2_600);
    await expect(compte).toContainText('ne touche pas encore', { timeout: 1 });
    await expect(compte).toContainText('À toi !', { timeout: 3_000 });
  });

  test('la note montrée est celle qui tombe, même en croches', async ({ page }) => {
    await noterDepart(page);
    await ouvrir(page, 'E9 · Longue mélodie');
    await page.getByRole('button', { name: 'Commencer', exact: true }).click();
    // Deux temps d'amorce à 120, puis une croche toutes les 250 ms : relevé sur chaque attaque.
    const montrees = await page.evaluate(
      () =>
        new Promise<number[]>((fini) => {
          const vues: number[] = [];
          const suivre = () => {
            const ms = performance.now() - ((window as Fenetre).solfaDepartMs ?? Infinity);
            const attendue = vues.length;
            if (ms >= 1_000 + attendue * 250 + 60) {
              const notes = [...document.querySelectorAll('app-question .vf-stavenote')];
              vues.push(notes.findIndex((n) => n.classList.contains('est-courante')));
            }
            if (vues.length === 6) fini(vues);
            else requestAnimationFrame(suivre);
          };
          suivre();
        }),
    );
    expect(montrees).toEqual([0, 1, 2, 3, 4, 5]);
  });

  test('en Bluetooth, la dernière frappe a le temps d’arriver', async ({ page }) => {
    await page.addInitScript(() => {
      localStorage.setItem('solfa.sortie', 'bluetooth');
      localStorage.setItem('solfa.compensation.bluetooth', '400');
    });
    await noterDepart(page);
    await ouvrir(page, 'E9 · Longue mélodie');
    await page.getByRole('button', { name: 'Commencer', exact: true }).click();
    // La mélodie finit à 12 750 ms : à cet instant, l'élève n'a pas encore entendu la fin.
    await attendre(page, 12_750 + 330);
    await expect(page.locator('app-zone-frappe .compte')).toBeVisible({ timeout: 1 });
    await expect(page.locator('app-zone-frappe')).toContainText('Terminé.');
  });
});

test('une question s’ouvre en haut de l’écran, même après une longue introduction', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 480 });
  await page.goto('/etape/n0-u1-l1');
  await page.getByRole('button', { name: 'Suite' }).click();
  await page.getByRole('button', { name: 'C’est parti' }).click();
  await expect(page.locator('.bande')).toHaveCount(9);
  await expect.poll(() => page.evaluate(() => scrollY)).toBe(0);
});
