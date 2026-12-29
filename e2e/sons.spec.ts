import { Page } from '@playwright/test';
import { ECHANTILLONS } from '../src/app/infra/audio/echantillons';
import { capturer } from './outils';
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
  const attente = Promise.withResolvers<boolean>();
  await page.route('**/sons/*.mp3', async (route) => {
    await attente.promise;
    await route.continue();
  });
  await page.goto('/essai/exercices');
  await page.getByRole('button', { name: 'E16 · Binaire ou ternaire' }).click();
  await page.getByRole('button', { name: 'Écouter', exact: true }).click();
  await page.keyboard.press('2');
  await expect(page.getByRole('status')).toBeVisible();
  const charges = page.waitForResponse('**/sons/trompette-84.mp3');
  attente.resolve(true);
  await charges;
  await page.waitForTimeout(500);
  expect(await sonsJoues(page)).toEqual([]);
});

test('chaque son annoncé est livré avec l’application', async ({ request }) => {
  const fichiers = new Set(Object.values(ECHANTILLONS).flatMap((l) => l.map((e) => e.fichier)));
  for (const fichier of fichiers) {
    const reponse = await request.get(`/sons/${fichier}`);
    expect(reponse.headers()['content-type'], fichier).toBe('audio/mpeg');
  }
});

test('le son choisi dans les réglages se fait entendre partout, et reste choisi', async ({
  page,
}, info) => {
  await ecouterLesSons(page);
  const charges: string[] = [];
  page.on('response', (r) => {
    if (r.url().includes('/sons/')) charges.push(r.url().split('/').at(-1) ?? '');
  });
  await page.goto('/reglages');
  const choix = page.getByLabel('Je veux entendre');
  await expect(choix.locator('option')).toHaveText([
    'Le piano',
    'La flûte',
    'La clarinette',
    'Le hautbois',
    'Le saxophone',
    'La trompette',
    'Le trombone',
    'Le violon',
  ]);
  await expect(page.getByText('se jouent à la trompette')).toBeVisible();
  for (const [libelle, fichier] of [
    ['La clarinette', 'clarinette-62.mp3'],
    ['Le hautbois', 'hautbois-62.mp3'],
    ['Le saxophone', 'saxophone-62.mp3'],
    ['Le trombone', 'trombone-60.mp3'],
    ['Le violon', 'violon-60.mp3'],
    ['La flûte', 'flute-60.mp3'],
  ] as const) {
    await choix.selectOption({ label: libelle });
    await expect.poll(() => charges).toContain(fichier);
    const avant = (await sonsJoues(page)).length;
    await page.getByRole('button', { name: 'Écouter ce son' }).click();
    await expect.poll(async () => (await sonsJoues(page)).length).toBe(avant + 4);
  }
  expect((await sonsJoues(page)).every((s) => s.genre === 'AudioBufferSourceNode')).toBe(true);
  await expect(page.getByText('se jouent à la trompette')).toHaveCount(0);
  await capturer(page, 'reglages-son', info.project.name);

  charges.length = 0;
  await page.goto('/essai/exercices');
  await page.getByRole('button', { name: /^E5 / }).first().click();
  await page.getByRole('button', { name: 'Écouter', exact: true }).click();
  await expect
    .poll(async () => (await sonsJoues(page)).some((s) => s.genre === 'AudioBufferSourceNode'))
    .toBe(true);
  expect(charges).toContain('flute-60.mp3');
  expect(charges.some((f) => f.startsWith('trompette'))).toBe(false);
  await page.goto('/reglages');
  await expect(choix.locator('option:checked')).toHaveText('La flûte');
});

test('« Mon instrument » disparaît avec l’instrument, et le piano revient', async ({ page }) => {
  await page.goto('/reglages');
  const choix = page.getByLabel('Je veux entendre');
  await page.getByLabel('Je joue').selectOption({ label: 'De la trompette en si♭' });
  await choix.selectOption({ label: 'Mon instrument' });
  await expect(page.getByText('se jouent à la trompette')).toHaveCount(0);
  await page.getByLabel('Je joue').selectOption({ label: 'D’aucun instrument' });
  await expect(choix).not.toContainText('Mon instrument');
  await expect(choix.locator('option:checked')).toHaveText('Le piano');
});
