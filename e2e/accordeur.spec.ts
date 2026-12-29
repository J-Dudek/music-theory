import { writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { capturer, regler } from './outils';
import { expect, test } from './test';

/** Un la 440 Hz tenu, en WAV 16 bits mono : Chromium le prend pour le micro, en boucle. */
function laEnWav(): string {
  const taux = 48_000;
  const n = taux * 2;
  const tampon = Buffer.alloc(44 + n * 2);
  tampon.write('RIFF', 0);
  tampon.writeUInt32LE(36 + n * 2, 4);
  tampon.write('WAVEfmt ', 8);
  tampon.writeUInt32LE(16, 16);
  tampon.writeUInt16LE(1, 20);
  tampon.writeUInt16LE(1, 22);
  tampon.writeUInt32LE(taux, 24);
  tampon.writeUInt32LE(taux * 2, 28);
  tampon.writeUInt16LE(2, 32);
  tampon.writeUInt16LE(16, 34);
  tampon.write('data', 36);
  tampon.writeUInt32LE(n * 2, 40);
  for (let i = 0; i < n; i++) {
    tampon.writeInt16LE(Math.round(Math.sin((2 * Math.PI * 440 * i) / taux) * 12_000), 44 + i * 2);
  }
  const chemin = join(tmpdir(), 'solfa-la440.wav');
  writeFileSync(chemin, tampon);
  return chemin;
}

test.use({
  permissions: ['microphone'],
  launchOptions: {
    args: [
      '--use-fake-ui-for-media-stream',
      '--use-fake-device-for-media-stream',
      `--use-file-for-fake-audio-capture=${laEnWav()}`,
    ],
  },
});

test.describe('accordeur', () => {
  test('entend un la 440 juste, puis coupe le micro', async ({ page }, info) => {
    await page.goto('/accordeur');
    await expect(page.getByRole('heading', { name: 'Accordeur', level: 1 })).toBeVisible();
    await page.getByRole('button', { name: 'Activer le micro' }).click();
    await expect(page.getByText('la3', { exact: true })).toBeVisible();
    await expect(page.getByText('Juste', { exact: true })).toBeVisible();
    await capturer(page, 'accordeur', info.project.name);
    await page.getByRole('button', { name: 'Arrêter le micro' }).click();
    await expect(page.getByRole('button', { name: 'Activer le micro' })).toBeVisible();
    await expect(page.getByText('la3', { exact: true })).toHaveCount(0);
  });

  test('pour la trompette en si♭, nomme la note écrite', async ({ page }) => {
    await page.goto('/reglages');
    await page.getByLabel('Je joue').selectOption({ label: 'De la trompette en si♭' });
    await page.getByRole('link', { name: 'Accorder mon instrument' }).click();
    await page.getByRole('button', { name: 'Activer le micro' }).click();
    // Un la qui sonne est un si écrit pour la trompette.
    await expect(page.getByText('si3', { exact: true })).toBeVisible();
    await expect(page.getByText('il sonne la3')).toBeVisible();
  });

  test('pour le saxophone alto en mi♭, nomme la note écrite', async ({ page }) => {
    await page.goto('/reglages');
    await page.getByLabel('Je joue').selectOption({ label: 'Du saxophone alto' });
    await expect(page.getByText('Un do écrit sonne mi♭ sur ton saxophone alto')).toBeVisible();
    await page.getByRole('link', { name: 'Accorder mon instrument' }).click();
    await page.getByRole('button', { name: 'Activer le micro' }).click();
    // Le saxophone alto sonne une sixte majeure sous la note écrite.
    await expect(page.getByText('fa♯4 ou sol♭4', { exact: true })).toBeVisible();
    await expect(page.getByText('il sonne la3')).toBeVisible();
  });

  test('absent de l’ambiance Enfant', async ({ page }, info) => {
    await page.goto('/accordeur');
    await regler(page, 'Enfant', 'Clair');
    await expect(
      page.getByText('L’accordeur n’est pas proposé dans cette ambiance.'),
    ).toBeVisible();
    await expect(page.getByRole('button', { name: 'Activer le micro' })).toHaveCount(0);
    await expect(page.getByRole('link', { name: 'Accordeur' })).toHaveCount(0);
    await regler(page, 'Adulte', 'Sombre');
    await expect(page.getByRole('link', { name: 'Accordeur' })).toBeVisible();
    await page.getByRole('button', { name: 'Activer le micro' }).click();
    await expect(page.getByText('Juste', { exact: true })).toBeVisible();
    await capturer(page, 'accordeur-sombre', info.project.name);
  });
});
