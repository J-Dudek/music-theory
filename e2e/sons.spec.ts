import { Page } from '@playwright/test';
import { expect, test } from './test';

/** Note chaque son programmé : ses instants, et s'il vient d'un échantillon ou de la synthèse. */
async function ecouterLesSons(page: Page): Promise<void> {
  await page.addInitScript(() => {
    const sons: { genre: string; debut: number; fin: number }[] = [];
    Object.assign(window, { sons });
    for (const classe of [AudioBufferSourceNode, OscillatorNode]) {
      const { start, stop } = classe.prototype;
      const rangs = new WeakMap<AudioScheduledSourceNode, (typeof sons)[number]>();
      classe.prototype.start = function (this: AudioScheduledSourceNode, ...args: [number?]) {
        const son = { genre: classe.name, debut: args[0] ?? 0, fin: 0 };
        rangs.set(this, son);
        sons.push(son);
        return Reflect.apply(start, this, args);
      };
      classe.prototype.stop = function (this: AudioScheduledSourceNode, quand?: number) {
        const son = rangs.get(this);
        if (son && quand !== undefined) son.fin = quand;
        return Reflect.apply(stop, this, quand === undefined ? [] : [quand]);
      };
    }
  });
}

const sonsJoues = (page: Page) =>
  page.evaluate(
    () => (window as unknown as { sons: { genre: string; debut: number; fin: number }[] }).sons,
  );

test('E5 : le rythme se joue en vraies notes tenues, après une mesure de clics', async ({
  page,
}) => {
  await ecouterLesSons(page);
  await page.goto('/essai/exercices');
  await page.getByRole('button', { name: /^E5 / }).first().click();
  await page.getByRole('button', { name: 'Écouter', exact: true }).click();
  await expect
    .poll(async () => (await sonsJoues(page)).filter((s) => s.genre === 'OscillatorNode').length)
    .toBeGreaterThanOrEqual(3);
  const sons = await sonsJoues(page);
  const clics = sons.filter((s) => s.genre === 'OscillatorNode');
  const notes = sons.filter((s) => s.genre === 'AudioBufferSourceNode');
  expect(notes.length).toBeGreaterThan(0);
  const dernierClic = Math.max(...clics.map((c) => c.debut));
  for (const n of notes) {
    expect(n.debut).toBeGreaterThan(dernierClic);
    // Un clic durait 0,18 s quelle que soit la figure : on n'entendait pas les silences.
    expect(n.fin - n.debut).toBeGreaterThan(0.2);
  }
});

test('sans les fichiers de sons, la synthèse prend le relais', async ({ page }) => {
  await ecouterLesSons(page);
  await page.route('**/sons/*.mp3', (route) => route.abort());
  await page.goto('/essai/exercices');
  await page.getByRole('button', { name: 'E16 · Binaire ou ternaire' }).click();
  await page.getByRole('button', { name: 'Écouter', exact: true }).click();
  // Deux clics d'amorce au moins, et les notes en plus.
  await expect.poll(async () => (await sonsJoues(page)).length).toBeGreaterThan(4);
  expect((await sonsJoues(page)).every((s) => s.genre === 'OscillatorNode')).toBe(true);
});

test('répondre pendant le chargement des sons annule l’écoute', async ({ page }) => {
  await ecouterLesSons(page);
  let liberer = () => {};
  const attente = new Promise<void>((r) => (liberer = r));
  await page.route('**/sons/*.mp3', async (route) => {
    await attente;
    await route.continue();
  });
  await page.goto('/essai/exercices');
  await page.getByRole('button', { name: 'E16 · Binaire ou ternaire' }).click();
  await page.getByRole('button', { name: 'Écouter', exact: true }).click();
  await page.keyboard.press('2');
  await expect(page.getByRole('status')).toBeVisible();
  const charges = page.waitForResponse('**/sons/trompette-84.mp3');
  liberer();
  await charges;
  await page.waitForTimeout(500);
  expect(await sonsJoues(page)).toEqual([]);
});
