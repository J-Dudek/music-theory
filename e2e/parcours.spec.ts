import { expect, test } from '@playwright/test';
import { capturer, regler } from './outils';

test.describe('parcours et séance', () => {
  test('une première leçon faite jusqu’au bout est enregistrée et ouvre la suivante', async ({
    page,
  }) => {
    await page.goto('/');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Les cinq lignes');
    // Ce qui n'est pas encore ouvert n'est pas un lien.
    await expect(page.getByRole('link', { name: /Les interlignes/ })).toHaveCount(0);

    await page.getByRole('link', { name: 'Commencer' }).click();
    await page.getByRole('button', { name: 'Suite' }).click();
    await page.getByRole('button', { name: 'C’est parti' }).click();

    // En Adulte, chaque consigne a son « Pourquoi ? » dépliable.
    await page.getByText('Pourquoi ?').click();
    await expect(page.getByText(/Lignes et interlignes se comptent/)).toBeVisible();

    for (let i = 1; i <= 10; i++) {
      await expect(page.getByText(`Question ${i} sur 10`)).toBeVisible();
      // Au clavier : flèches puis Entrée, comme le prévoit E2.
      const premiere = page.locator('.bande[tabindex="0"]');
      await premiere.focus();
      await page.keyboard.press('ArrowDown');
      await page.keyboard.press('Enter');
      await expect(page.getByRole('status')).toBeVisible();
      await page.keyboard.press('Enter');
    }

    await expect(page.getByRole('heading', { name: /sur 10\./ })).toBeVisible();
    await expect(page.getByText(/\+\d+ XP/)).toBeVisible();

    await page.getByRole('link', { name: 'Parcours' }).first().click();
    await expect(page.getByRole('link', { name: /Les cinq lignes.*Faite/ })).toBeVisible();
    await expect(page.getByRole('link', { name: /Les interlignes.*À faire/ })).toBeVisible();

    // Le journal survit au rechargement.
    await page.reload();
    await expect(page.getByRole('link', { name: /Les cinq lignes.*Faite/ })).toBeVisible();
  });

  test('en ambiance Enfant, la séance est plus courte et le ton s’adapte', async ({ page }) => {
    // Synthèse vocale simulée : on note ce qui est lu.
    await page.addInitScript(() => {
      const dits: string[] = [];
      Object.assign(window, { dits });
      Object.defineProperty(window, 'speechSynthesis', {
        value: {
          speak: (u: SpeechSynthesisUtterance) => {
            dits.push(u.text);
            setTimeout(() => u.onend?.(new Event('end') as SpeechSynthesisEvent));
          },
          cancel: () => undefined,
          getVoices: () => [],
        },
      });
    });
    await page.goto('/reglages');
    await page.getByLabel('Ambiance', { exact: true }).selectOption({ label: 'Enfant' });
    await page.goto('/etape/n0-u1-l1');
    await page.getByRole('button', { name: 'Suite' }).click();
    await page.getByRole('button', { name: 'C’est parti' }).click();
    await expect(page.getByText('Pourquoi ?')).toHaveCount(0);
    const dits = () => page.evaluate(() => (window as unknown as { dits: string[] }).dits);
    await expect
      .poll(dits)
      .toEqual([expect.stringMatching(/^Touche l[ae] .+ \(compté depuis le bas\)\.$/)]);
    await page.getByRole('button', { name: 'Réécouter la consigne' }).click();
    await expect.poll(async () => (await dits()).length).toBe(2);
    for (let i = 1; i <= 6; i++) {
      await expect(page.getByText(`Question ${i} sur 6`)).toBeVisible();
      await page.locator('.bande').nth(3).click();
      await expect(page.getByRole('status')).toContainText(/Bravo|Presque/);
      await page.getByRole('button', { name: /Continuer|Voir le bilan/ }).click();
    }
    await expect(page.getByRole('heading', { name: /sur 6 !/ })).toBeVisible();
  });

  test('le parcours prend la forme de l’ambiance : îles, paliers ou liste', async ({ page }) => {
    await page.goto('/reglages');
    await page.getByLabel('Ambiance', { exact: true }).selectOption({ label: 'Enfant' });
    await page.getByRole('link', { name: 'Parcours', exact: true }).click();
    await expect(page.getByRole('heading', { name: /Île 1/ })).toBeVisible();
    await expect(page.locator('[aria-current="step"]')).toHaveAccessibleName(
      /Les cinq lignes, À faire/,
    );

    await page.getByRole('link', { name: 'Réglages' }).click();
    await page.getByLabel('Ambiance', { exact: true }).selectOption({ label: 'Ado' });
    await page.getByRole('link', { name: 'Parcours', exact: true }).click();
    await expect(page.getByRole('progressbar', { name: 'Paliers faits, niveau 0' })).toBeVisible();
    await expect(page.locator('[aria-current="step"]')).toContainText('À toi');
  });

  test('refuse un fichier qui n’est pas une sauvegarde', async ({ page }) => {
    await page.goto('/reglages');
    await page.getByLabel('Importer une sauvegarde').setInputFiles({
      name: 'autre.json',
      mimeType: 'application/json',
      buffer: Buffer.from('{"format":"autre"}'),
    });
    await expect(page.getByRole('alert')).toHaveText('Ce fichier n’est pas une sauvegarde solfa.');
  });

  for (const mode of ['Clair', 'Sombre'] as const) {
    test(`capture parcours et question (${mode})`, async ({ page }, info) => {
      await page.goto('/');
      await regler(page, 'Adulte', mode);
      await capturer(page, `parcours-${mode}`, info.project.name);
      await page.goto('/etape/n0-u1-l1');
      await page.getByRole('button', { name: 'Suite' }).click();
      await page.getByRole('button', { name: 'C’est parti' }).click();
      await page.locator('.bande').nth(3).click();
      await expect(page.getByRole('status')).toBeVisible();
      await capturer(page, `question-${mode}`, info.project.name);
    });
  }
});

test.describe('révision', () => {
  const seance = (
    id: string,
    leconId: string,
    resultats: [string, boolean][],
    debutMs: number,
  ) => ({
    id,
    leconId,
    debutMs,
    dureeS: 120,
    versionContenu: 1,
    resultats: resultats.map(([competence, reussi]) => ({
      type: 'toucher-ligne',
      resultat: { score: reussi ? 1 : 0, competences: [{ id: competence, reussi }] },
    })),
  });

  test('propose surtout ce qui a été raté', async ({ page }) => {
    const justes = (id: string): [string, boolean][] => Array(10).fill([id, true]);
    const sauvegarde = {
      format: 'solfa',
      version: 1,
      exporteeLe: 0,
      profil: {},
      seances: [
        seance('a', 'n0-u1-l1', justes('portee:lignes'), 1_000),
        // Les interlignes sont ratés à chaque fois.
        seance('b', 'n0-u1-l2', Array(10).fill(['portee:interlignes', false]), 2_000),
        seance('c', 'n0-u1-l3', justes('portee:lignes'), 3_000),
        seance('d', 'n0-u1-bilan', justes('portee:lignes'), 4_000),
        seance('e', 'n0-u2-l1', justes('portee:sens'), 5_000),
      ],
    };
    await page.goto('/reglages');
    await page.getByLabel('Importer une sauvegarde').setInputFiles({
      name: 'sauvegarde.json',
      mimeType: 'application/json',
      buffer: Buffer.from(JSON.stringify(sauvegarde)),
    });
    await expect(page.getByRole('status')).toContainText('5');

    await page.goto('/');
    await page.getByRole('link', { name: 'Réviser' }).click();
    let interlignes = 0;
    for (let i = 0; i < 10; i++) {
      await expect(page.getByText(`Question ${i + 1} sur 10`)).toBeVisible();
      const consigne = page.locator('app-question .consigne').first();
      if (/interligne/.test(await consigne.innerText())) interlignes++;
      const portee = page.getByRole('group', { name: 'Lignes et interlignes de la portée' });
      const choix = page.locator('app-question .choix__bouton');
      await expect(portee.or(choix.first())).toBeVisible();
      if (await portee.isVisible()) await portee.getByRole('button').nth(2).click();
      else await page.keyboard.press('1');
      await expect(page.getByRole('status')).toBeVisible();
      await page.getByRole('button', { name: /Continuer|Voir le bilan/ }).click();
    }
    await expect(page.getByText(/sur 10/)).toBeVisible();
    expect(interlignes).toBe(7);
  });
});
