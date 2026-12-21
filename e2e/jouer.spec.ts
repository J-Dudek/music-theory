import type { Page } from '@playwright/test';
import { serieAJouer } from '../src/app/domaine/exercices/jouer-note/jouer-note';
import { lireNote } from '../src/app/domaine/notes/hauteur';
import { capturer, regler } from './outils';
import { expect, test } from './test';

const GRAINE = 7;

type Fenetre = Window & { solfaSouffler?: (hz: number | null) => void };

/** Remplace le micro par un instrument que le test joue, et fixe le tirage des notes. */
async function installerInstrument(page: Page): Promise<void> {
  await page.addInitScript((graine) => {
    const tirer = crypto.getRandomValues.bind(crypto);
    crypto.getRandomValues = <T extends ArrayBufferView | null>(t: T): T => {
      if (t instanceof Uint32Array) {
        t.fill(graine);
        return t;
      }
      return tirer(t as never) as T;
    };
    navigator.mediaDevices.getUserMedia = async () => {
      const contexte = new AudioContext();
      await contexte.resume();
      const source = contexte.createOscillator();
      const volume = contexte.createGain();
      const sortie = contexte.createMediaStreamDestination();
      volume.gain.value = 0;
      source.connect(volume).connect(sortie);
      source.start();
      (window as Fenetre).solfaSouffler = (hz) => {
        volume.gain.value = hz === null ? 0 : 0.4;
        if (hz !== null) source.frequency.value = hz;
      };
      return sortie.stream;
    };
  }, GRAINE);
}

const souffler = (page: Page, midi: number | null) =>
  page.evaluate(
    (hz) => (window as Fenetre).solfaSouffler?.(hz),
    midi === null ? null : 440 * 2 ** ((midi - 69) / 12),
  );

/** Tout le niveau 0 et la première unité de lecture : mi, fa et sol sont connus. */
async function savoirLireTroisNotes(page: Page, trompette: boolean): Promise<void> {
  const lecons = ['n0-defi', 'n1-u1-l1', 'n1-u1-l2', 'n1-u1-l3'];
  await page.goto('/reglages');
  await page.getByLabel('Importer une sauvegarde').setInputFiles({
    name: 'sauvegarde.json',
    mimeType: 'application/json',
    buffer: Buffer.from(
      JSON.stringify({
        format: 'solfa',
        version: 1,
        exporteeLe: 0,
        profil: {},
        seances: lecons.map((leconId, i) => ({
          id: `s${i}`,
          leconId,
          debutMs: (i + 1) * 1_000,
          dureeS: 60,
          versionContenu: 1,
          resultats: Array(10).fill({
            type: 'nommer-note',
            resultat: { score: 1, competences: [{ id: 'note:sol:67', reussi: true }] },
          }),
        })),
      }),
    ),
  });
  await expect(page.getByRole('status')).toContainText('4');
  if (trompette) {
    await page.getByLabel('Je joue').selectOption({ label: 'De la trompette en si♭' });
    await expect(page.getByLabel('Je veux entendre')).toBeVisible();
  }
}

const serie = (transposition: number) =>
  serieAJouer(
    {
      notes: ['mi3', 'fa3', 'sol3'].map(lireNote),
      transposition,
      toleranceCents: 50,
      octaveLibre: transposition === 0,
    },
    8,
    GRAINE,
  );

test.describe('joue la note', () => {
  test('à la trompette : juste, fausse, puis passée, et la série est gardée', async ({
    page,
  }, info) => {
    await installerInstrument(page);
    await savoirLireTroisNotes(page, true);
    await page.goto('/');
    await capturer(page, 'jouer-accueil', info.project.name);
    await page.getByRole('link', { name: 'Jouer', exact: true }).click();
    await capturer(page, 'jouer-pret', info.project.name);
    const bouton = await page.getByRole('button', { name: 'Activer le micro' }).boundingBox();
    const carte = await page.locator('app-jouer .j6n-card').boundingBox();
    if (!bouton || !carte) throw new Error('Écran absent.');
    expect(bouton.x + bouton.width).toBeLessThanOrEqual(carte.x + carte.width);
    await page.getByRole('button', { name: 'Activer le micro' }).click();
    await expect(page.getByText('Note 1 sur 8')).toBeVisible();
    await expect(page.getByText('Je t’écoute…')).toBeVisible();
    const notes = serie(-2);
    const [a, b] = notes;
    if (!a || !b) throw new Error('Série vide.');

    await souffler(page, a.midiReel);
    await expect(page.getByText('Oui, tiens-la !')).toBeVisible();
    await expect(page.getByRole('status')).toContainText('Oui, c’est');
    await capturer(page, 'jouer-juste', info.project.name);

    // La note d'avant sonne encore : elle ne compte pas pour la suivante.
    await page.getByRole('button', { name: 'Continuer' }).click();
    await expect(page.getByText('Note 2 sur 8')).toBeVisible();
    await page.waitForTimeout(1_200);
    await expect(page.getByRole('status')).toHaveCount(0);
    await souffler(page, null);
    await page.waitForTimeout(300);

    // Un peu bas : on guide, sans juger.
    await souffler(page, b.midiReel - 0.6);
    await expect(page.getByText('Presque : monte un peu.')).toBeVisible();
    await capturer(page, 'jouer-guide', info.project.name);
    // Le son réel de la note écrite, sans transposer, est une autre note.
    await souffler(page, b.midiReel + 2);
    await expect(page.getByRole('status')).toContainText('Pas encore');
    await expect(page.getByRole('status')).toContainText(
      /J’ai entendu .+ est .+, (à vide|pistons? [123])/,
    );
    await capturer(page, 'jouer-autre', info.project.name);
    await page.getByRole('button', { name: 'Écouter la note' }).click();
    await souffler(page, null);

    for (let i = 3; i <= 8; i++) {
      await page.getByRole('button', { name: 'Continuer' }).click();
      await expect(page.getByText(`Note ${i} sur 8`)).toBeVisible();
      await page.getByRole('button', { name: 'Je ne sais pas' }).click();
      await expect(page.getByRole('status')).toContainText('C’était');
    }
    await page.getByRole('button', { name: 'Continuer' }).click();
    await expect(page.getByText('1 note juste sur 8.')).toBeVisible();
    await expect(page.getByText(/^\+\d+ XP$/)).toBeVisible();
    await expect(page.getByText('Le micro est coupé.')).toBeVisible();
    await capturer(page, 'jouer-fin', info.project.name);
  });

  test('sans instrument, une autre octave convient', async ({ page }, info) => {
    await installerInstrument(page);
    await savoirLireTroisNotes(page, false);
    await page.goto('/jouer');
    await regler(page, 'Ado', 'Sombre');
    await capturer(page, 'jouer-pret-sombre', info.project.name);
    await page.getByRole('button', { name: 'Activer le micro' }).click();
    await expect(page.getByText('Note 1 sur 8')).toBeVisible();
    await souffler(page, (serie(0)[0]?.midiReel ?? 0) - 12);
    await expect(page.getByRole('status')).toContainText('Oui, c’est');
    await capturer(page, 'jouer-juste-sombre', info.project.name);
  });

  test('micro refusé : on l’explique', async ({ page }) => {
    await page.addInitScript(() => {
      navigator.mediaDevices.getUserMedia = () =>
        Promise.reject(new DOMException('non', 'NotAllowedError'));
    });
    await savoirLireTroisNotes(page, false);
    await page.goto('/jouer');
    await page.getByRole('button', { name: 'Activer le micro' }).click();
    await expect(page.getByRole('alert')).toContainText('n’est pas autorisé');
  });

  test('sans note connue, renvoie au parcours ; absent en Enfant', async ({ page }) => {
    await page.goto('/jouer');
    await expect(page.getByRole('heading', { name: 'Encore quelques leçons' })).toBeVisible();
    await regler(page, 'Enfant', 'Clair');
    await expect(page.getByText('il n’est pas proposé dans cette ambiance')).toBeVisible();
    await page.goto('/reglages');
    await expect(page.getByRole('link', { name: 'Jouer les notes que je sais lire' })).toHaveCount(
      0,
    );
  });
});
