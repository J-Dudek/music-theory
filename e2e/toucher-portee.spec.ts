import type { Page } from '@playwright/test';
import { capturer } from './outils';
import { expect, test } from './test';

/** Un vrai défilement au doigt, qui commence sur l'élément visé. */
async function glisser(page: Page, x: number, y: number, dy: number): Promise<void> {
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] });
  for (let i = 1; i <= 8; i++) {
    await cdp.send('Input.dispatchTouchEvent', {
      type: 'touchMove',
      touchPoints: [{ x, y: y + (dy * i) / 8 }],
    });
  }
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
}

test.describe('répondre au doigt sur la portée', () => {
  test.use({ hasTouch: true, viewport: { width: 390, height: 700 } });

  test('défiler ne répond pas ; une note se corrige avant de valider', async ({ page }, info) => {
    await page.goto('/essai/exercices');
    await page.getByRole('button', { name: 'E2 · Placer une note' }).tap();
    const bande = (p: number) => page.locator(`.bande[data-position="${p}"]`);
    const valider = page.getByRole('button', { name: 'Valider' });
    await bande(1).scrollIntoViewIfNeeded();
    const boite = await bande(1).boundingBox();
    if (!boite) throw new Error('Bande invisible.');
    const avant = await page.evaluate(() => scrollY);
    await glisser(page, boite.x + 100, boite.y + 10, 160);
    await expect.poll(() => page.evaluate(() => scrollY)).toBeLessThan(avant);
    await expect(page.getByRole('status')).toHaveCount(0);
    await expect(valider).toHaveCount(0);

    await bande(0).tap();
    await expect(bande(0)).toHaveAttribute('aria-pressed', 'true');
    await expect(valider).toBeInViewport({ ratio: 1 });
    await expect(page.getByRole('status')).toHaveCount(0);
    await expect(page.locator('app-portee-positions .vf-stavenote')).not.toHaveCount(0);
    // La note tient entre la clé et la fin de la portée.
    const cadre = async (s: string) => {
      const b = await page.locator(`app-portee-positions ${s}`).first().boundingBox();
      if (!b) throw new Error(`${s} invisible.`);
      return { debut: b.x, fin: b.x + b.width };
    };
    const note = await cadre('.vf-stavenote');
    expect(note.fin).toBeLessThan((await cadre('.vf-stave')).fin);
    expect(note.debut).toBeGreaterThan((await cadre('.vf-clef')).fin);
    await capturer(page, 'placer-essai', info.project.name);

    await bande(2).tap();
    await expect(bande(0)).toHaveAttribute('aria-pressed', 'false');
    await valider.tap();
    await expect(page.getByRole('status')).toContainText('Juste');
    await expect(valider).toHaveCount(0);
  });

  test('dans une leçon, la portée et « Valider » tiennent à l’écran', async ({ page }, info) => {
    await page.goto('/etape/n0-u1-l1');
    await page.getByRole('button', { name: 'Suite' }).tap();
    await page.getByRole('button', { name: 'C’est parti' }).tap();
    const bandes = page.locator('.bande');
    await expect(bandes).toHaveCount(9);
    await expect(bandes.first()).toBeInViewport({ ratio: 1 });
    await expect(bandes.last()).toBeInViewport({ ratio: 1 });
    await bandes.nth(4).tap();
    await expect(page.getByRole('button', { name: 'Valider' })).toBeInViewport({ ratio: 1 });
    expect(await page.evaluate(() => scrollY)).toBe(0);
    // Fin de l'animation d'arrivée, pour la capture seulement.
    await page.waitForTimeout(800);
    await page.screenshot({ path: `e2e/captures/${info.project.name}/toucher-lecon.png` });
  });

  test('sur le clavier de piano, défiler ne joue pas de touche', async ({ page }) => {
    await page.goto('/essai/exercices');
    await page.getByRole('button', { name: 'E14 · Clavier : de la portée' }).tap();
    const touche = page.locator('.touche--blanche').nth(2);
    await touche.scrollIntoViewIfNeeded();
    const boite = await touche.boundingBox();
    if (!boite) throw new Error('Touche invisible.');
    await glisser(page, boite.x + 10, boite.y + boite.height - 20, 160);
    await expect(page.getByRole('status')).toHaveCount(0);
    await touche.tap();
    await expect(page.getByRole('status')).toBeVisible();
  });
});
