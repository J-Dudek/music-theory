import type { Page } from '@playwright/test';
import { capturer, installerInstrument, jouerPhrase, regler } from './outils';
import { expect, test } from './test';

const note = (step: string, duree: number) =>
  `<note><pitch><step>${step}</step><octave>4</octave></pitch><duration>${duree}</duration></note>`;
/** sol la si sol | la (blanche) sol (blanche), à 4/4. */
const PARTITION =
  '<?xml version="1.0" encoding="UTF-8"?><score-partwise version="4.0">' +
  '<movement-title>Petite phrase</movement-title><part-list><score-part id="P0">' +
  '<part-name>Trompette</part-name></score-part></part-list><part id="P0"><measure number="1">' +
  '<attributes><divisions>1</divisions><key><fifths>0</fifths></key>' +
  '<time><beats>4</beats><beat-type>4</beat-type></time>' +
  '<clef><sign>G</sign><line>2</line></clef></attributes>' +
  `${note('G', 1)}${note('A', 1)}${note('B', 1)}${note('G', 1)}</measure>` +
  `<measure number="2">${note('A', 2)}${note('G', 2)}</measure></part></score-partwise>`;
const NOTES = [
  { midi: 67, temps: 0, duree: 1 },
  { midi: 69, temps: 1, duree: 1 },
  { midi: 71, temps: 2, duree: 1 },
  { midi: 67, temps: 3, duree: 1 },
  { midi: 69, temps: 4, duree: 2 },
  { midi: 67, temps: 6, duree: 2 },
];

async function ouvrirPassage(page: Page, bpm: number): Promise<void> {
  await page.goto('/morceaux');
  await page.getByLabel('Choisir un fichier').setInputFiles({
    name: 'phrase.musicxml',
    mimeType: 'application/octet-stream',
    buffer: Buffer.from(PARTITION),
  });
  await page.getByRole('button', { name: 'Mesures 1 à 2', exact: true }).click();
  await page.getByLabel(/^Tempo/).fill(`${bpm}`);
}

/** La phrase après une mesure de clics ; `retardMs` décale chaque note. */
const phrase = (bpm: number, retardMs: (i: number) => number = () => 0, ecart = 0) =>
  NOTES.map(({ midi, temps, duree }, i) => ({
    midi: midi + ecart,
    ms: ((4 + temps) * 60_000) / bpm + retardMs(i),
    dureeMs: (duree * 60_000 * 0.85) / bpm,
  }));

/** Sons programmés par l'app : combien de clics, combien de notes. */
async function compterSons(page: Page): Promise<() => Promise<{ clics: number; notes: number }>> {
  await page.addInitScript(() => {
    const sons = { clics: 0, notes: 0 };
    Object.assign(window, { solfaSons: sons });
    const jouer = AudioBufferSourceNode.prototype.start;
    AudioBufferSourceNode.prototype.start = function (...args) {
      sons.notes++;
      return Reflect.apply(jouer, this, args);
    };
    const cliquer = OscillatorNode.prototype.start;
    OscillatorNode.prototype.start = function (quand?: number) {
      if (quand) sons.clics++;
      return Reflect.apply(cliquer, this, [quand]);
    };
  });
  return () =>
    page.evaluate(
      () => (window as unknown as { solfaSons: { clics: number; notes: number } }).solfaSons,
    );
}

test.describe('jouer en rythme', () => {
  test('au micro : juste malgré le retard de l’appareil, puis bancal', async ({ page }, info) => {
    test.setTimeout(60_000);
    const sons = await compterSons(page);
    await installerInstrument(page);
    await ouvrirPassage(page, 100);
    await page.getByLabel('Je réponds').selectOption({ label: 'Au micro, en rythme' });
    await capturer(page, 'rythme-micro-pret', info.project.name);
    await page.getByRole('button', { name: 'Commencer' }).click();
    await expect(page.getByText('Écoute…', { exact: true })).toBeVisible();
    // Tout est en retard de 80 ms, comme sur un téléphone : ce n'est pas une faute.
    await jouerPhrase(
      page,
      phrase(100, () => 80),
    );
    // Sans casque : les quatre clics de départ, et aucune note qui brouillerait le micro.
    expect(await sons()).toEqual({ clics: 4, notes: 0 });
    // Au quatrième clic (1 800 ms), il reste un temps avant de jouer.
    await page.waitForFunction(
      () =>
        performance.now() >
        ((window as { solfaDepartMs?: number }).solfaDepartMs ?? Infinity) + 1_950,
    );
    await expect(page.getByText('Écoute…', { exact: true })).toBeVisible({ timeout: 1 });
    await expect(page.getByText('À toi !')).toBeVisible();
    await page.screenshot({ path: `e2e/captures/${info.project.name}/rythme-micro-jeu.png` });
    await expect(page.locator('.retour')).toContainText('Passage réussi !', { timeout: 15_000 });
    await expect(page.locator('.retour')).toContainText('6 notes sur 6, justes et en rythme.');
    await capturer(page, 'rythme-micro-fin', info.project.name);

    await page.getByRole('button', { name: 'Refaire' }).click();
    await page.getByRole('button', { name: 'Commencer' }).click();
    await expect(page.getByText('Écoute…', { exact: true })).toBeVisible();
    await jouerPhrase(
      page,
      phrase(100, (i) => (i === 1 || i === 3 ? 270 : 0)),
    );
    await expect(page.locator('.retour')).toContainText('Ça vient.', { timeout: 15_000 });
    await expect(page.locator('.retour')).toContainText('Pas à temps : la3, sol3.');

    await page.getByRole('button', { name: 'Toute la partition' }).click();
    await expect(page.getByRole('button', { name: /Mesures 1 à 2\s*, réussi/ })).toBeVisible();
  });

  test('dans le silence, rien n’est noté ; au casque, l’app joue aussi', async ({ page }) => {
    const sons = await compterSons(page);
    await installerInstrument(page);
    await ouvrirPassage(page, 200);
    await page.getByLabel('Je réponds').selectOption({ label: 'Au micro, en rythme' });
    await page.getByText('J’ai un casque').click();
    await page.getByRole('button', { name: 'Commencer' }).click();
    await expect(page.getByRole('alert')).toContainText('Je n’ai rien entendu', {
      timeout: 15_000,
    });
    await expect(page.locator('.retour')).toHaveCount(0);
    const { clics, notes } = await sons();
    expect(notes).toBe(6);
    expect(clics).toBeGreaterThan(8);
  });

  test('avec l’app, sans être jugé, même en Enfant', async ({ page }, info) => {
    const sons = await compterSons(page);
    await page.goto('/morceaux');
    await regler(page, 'Enfant', 'Clair');
    await ouvrirPassage(page, 200);
    const maniere = page.getByLabel('Je réponds');
    await expect(maniere).not.toContainText('Au micro');
    await maniere.selectOption({ label: 'En jouant avec l’app, sans être jugé' });
    await page.getByRole('button', { name: 'Commencer' }).click();
    await expect(page.locator('.vf-stavenote.est-courante')).toHaveCount(1);
    await capturer(page, 'accompagnement', info.project.name);
    await expect(page.getByText('C’est fini. On recommence ?')).toBeVisible({ timeout: 15_000 });
    expect((await sons()).notes).toBe(6);
    // Rejouer repart aussitôt.
    await page.getByRole('button', { name: 'Rejouer' }).click();
    await expect(page.getByText('Écoute…', { exact: true })).toBeVisible();
    await page.getByRole('button', { name: 'Arrêter' }).click();
    await expect(page.getByRole('button', { name: 'Commencer' })).toBeVisible();
  });

  test('le son se change sans quitter le morceau', async ({ page }) => {
    const charges: string[] = [];
    page.on('request', (q) => {
      if (q.url().includes('/sons/')) charges.push(q.url().split('/').at(-1) ?? '');
    });
    await ouvrirPassage(page, 200);
    const ecouter = page.getByRole('button', { name: 'Écouter le passage' });
    await ecouter.click();
    await expect.poll(() => charges.some((f) => f.startsWith('piano'))).toBe(true);
    // Le piano choisi joue le morceau : la trompette ne le remplace que pour les rythmes.
    expect(charges.some((f) => f.startsWith('trompette'))).toBe(false);
    await page.getByLabel('Je veux entendre').selectOption({ label: 'Le saxophone' });
    await expect.poll(() => charges.some((f) => f.startsWith('saxophone'))).toBe(true);
    await expect(page.getByRole('heading', { name: 'Mesures 1 à 2' })).toBeVisible();
    await page.goto('/reglages');
    await expect(page.getByLabel('Je veux entendre').locator('option:checked')).toHaveText(
      'Le saxophone',
    );
  });

  test('lisible en sombre', async ({ page }, info) => {
    await page.goto('/morceaux');
    await regler(page, 'Adulte', 'Sombre');
    await installerInstrument(page);
    await ouvrirPassage(page, 200);
    await page.getByLabel('Je réponds').selectOption({ label: 'Au micro, en rythme' });
    await page.getByText('En boucle, un peu plus vite').click();
    await page.getByText('J’ai un casque').click();
    await expect(page.getByLabel('Jusqu’à')).toBeVisible();
    await page.waitForTimeout(600);
    await capturer(page, 'rythme-micro-sombre', info.project.name);
  });

  test('en boucle : accélère après une réussite, puis atteint la cible', async ({ page }, info) => {
    test.setTimeout(60_000);
    await installerInstrument(page);
    await ouvrirPassage(page, 115);
    await page.getByLabel('Je réponds').selectOption({ label: 'Au micro, en rythme' });
    await page.getByText('En boucle, un peu plus vite').click();
    await expect(page.getByLabel('Jusqu’à')).toHaveValue(/150/);
    await page.getByLabel('Jusqu’à').selectOption({ label: '120' });
    await page.getByRole('button', { name: 'Commencer' }).click();
    await expect(page.getByText('Écoute…', { exact: true })).toBeVisible();
    await jouerPhrase(page, phrase(115));
    await expect(page.locator('.retour')).toContainText('On accélère : 120.', { timeout: 15_000 });
    await expect(page.getByRole('button', { name: 'Arrêter la boucle' })).toBeVisible();
    await capturer(page, 'boucle', info.project.name);
    // L'essai suivant part tout seul, au nouveau tempo.
    await expect(page.getByText('Écoute…', { exact: true })).toBeVisible({ timeout: 10_000 });
    await expect(page.getByLabel(/^Tempo/)).toHaveValue('120');
    await jouerPhrase(page, phrase(120));
    await expect(page.locator('.retour')).toContainText('Tempo visé atteint : 120 à la noire.', {
      timeout: 15_000,
    });
    await expect(page.getByRole('button', { name: 'Arrêter la boucle' })).toHaveCount(0);
  });

  test('en boucle en touchant les noms : un raté repart, puis on arrête', async ({ page }) => {
    test.setTimeout(60_000);
    await ouvrirPassage(page, 240);
    await page.getByText('En boucle, un peu plus vite').click();
    await page.getByRole('button', { name: 'Commencer' }).click();
    await expect(page.locator('.retour')).toContainText('Encore une fois à 240.', {
      timeout: 15_000,
    });
    await expect(page.locator('.retour')).toHaveCount(0, { timeout: 10_000 });
    await expect(page.locator('.retour')).toContainText('On ralentit un peu : 235.', {
      timeout: 15_000,
    });
    await page.getByRole('button', { name: 'Arrêter la boucle' }).click();
    await page.waitForTimeout(3_000);
    await expect(page.locator('.retour')).toBeVisible();
  });
});
