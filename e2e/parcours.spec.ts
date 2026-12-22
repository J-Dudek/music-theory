import { expect, test } from './test';
import { allerAuBilan, capturer, continuer, compterLignes, fixerTirage, regler } from './outils';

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

    await allerAuBilan(page);
    await expect(page.getByRole('heading', { name: /sur 10\./ })).toBeVisible();
    await expect(page.getByText(/\+\d+ XP/)).toBeVisible();

    await page.getByRole('link', { name: 'Parcours' }).first().click();
    await expect(page.getByRole('link', { name: /Les cinq lignes.*Faite/ })).toBeVisible();
    await expect(page.getByRole('link', { name: /Les interlignes.*À faire/ })).toBeVisible();

    // Le journal survit au rechargement.
    await page.reload();
    await expect(page.getByRole('link', { name: /Les cinq lignes.*Faite/ })).toBeVisible();
  });

  test('une séance quittée en route se reprend à la même question, une seule fois', async ({
    page,
  }) => {
    await page.goto('/etape/libre.signes.avance.10');
    const repondre = async (rang: number) => {
      await expect(page.getByText(`Question ${rang} sur 10`)).toBeVisible();
      await page.locator('app-question .choix__bouton').first().click();
      await expect(page.locator('.retour')).toBeVisible();
    };
    for (let i = 1; i <= 3; i++) {
      await repondre(i);
      await continuer(page);
    }
    await expect(page.getByText('Question 4 sur 10')).toBeVisible();
    const consigne = await page.locator('app-question').innerText();

    // L'application est fermée puis rouverte : tout vient de l'appareil.
    await page.goto('/');
    await expect(page.getByText('Séance en cours')).toBeVisible();
    await expect(page.getByText('Question 4 sur 10')).toBeVisible();
    await page.getByRole('link', { name: 'Reprendre' }).click();
    await expect(page.getByRole('status')).toContainText('On reprend');
    await expect(page.locator('app-question')).toHaveText(consigne, { useInnerText: true });

    for (let i = 4; i <= 10; i++) {
      await repondre(i);
      if (i < 10) await continuer(page);
    }
    // Quittée sans passer par l'écran de fin, elle est quand même comptée.
    await page.goto('/');
    await expect(page.getByText('Séance en cours')).toHaveCount(0);
    expect(await compterLignes(page, 'seances')).toBe(1);
    expect(await compterLignes(page, 'enCours')).toBe(0);
  });

  test('ce qui a été raté revient en fin de séance, sans changer le score', async ({
    page,
  }, info) => {
    await fixerTirage(page, 7);
    await page.goto('/etape/libre.signes.avance.5');
    const choix = page.locator('app-question .choix__bouton');
    const bonnes: number[] = [];
    for (let i = 1; i <= 5; i++) {
      await expect(page.getByText(`Question ${i} sur 5`)).toBeVisible();
      await choix.first().click();
      await expect(page.locator('.retour')).toBeVisible();
      const bonne = await choix.evaluateAll((b) =>
        b.findIndex((x) => x.classList.contains('est-correct')),
      );
      if (bonne !== 0) bonnes.push(bonne);
      await continuer(page);
    }
    expect(bonnes.length).toBeGreaterThan(0);
    // La séance est déjà comptée : quitter maintenant ne perd rien.
    expect(await compterLignes(page, 'seances')).toBe(1);

    for (let reste = bonnes.length; reste > 0; reste--) {
      await expect(page.getByText(`encore ${reste}`)).toBeVisible();
      await capturer(page, 'seance-a-revoir', info.project.name);
      await choix.nth(bonnes[bonnes.length - reste] ?? 0).click();
      await continuer(page);
    }
    await expect(page.locator('.fin h2')).toHaveText(`${5 - bonnes.length} sur 5.`);
    await expect(page.getByText(/rattrapées? ensuite/)).toBeVisible();
    expect(await compterLignes(page, 'seances')).toBe(1);
  });

  test('sans faute, les questions s’enchaînent seules et la série se voit', async ({
    page,
  }, info) => {
    // Deux séances identiques : la première donne les réponses de la seconde.
    await fixerTirage(page, 7);
    await page.goto('/etape/libre.signes.avance.5');
    const choix = page.locator('app-question .choix__bouton');
    const bonnes: number[] = [];
    for (let i = 1; i <= 5; i++) {
      await expect(page.getByText(`Question ${i} sur 5`)).toBeVisible();
      await choix.first().click();
      await expect(page.locator('.retour')).toBeVisible();
      bonnes.push(
        await choix.evaluateAll((b) => b.findIndex((x) => x.classList.contains('est-correct'))),
      );
      await continuer(page);
    }
    await allerAuBilan(page);
    await page.getByRole('button', { name: 'Refaire' }).click();

    for (const [i, bonne] of bonnes.entries()) {
      // Personne ne touche « Continuer ».
      await expect(page.getByText(`Question ${i + 1} sur 5`)).toBeVisible();
      await choix.nth(bonne).click();
      await expect(page.locator('.retour')).toBeVisible();
      await expect(page.getByRole('button', { name: 'Continuer' })).toHaveCount(0);
      if (i === 2) {
        await expect(page.getByText('3 d’affilée')).toBeVisible();
        await capturer(page, 'seance-elan', info.project.name);
        // Aucun mot ne déborde de son bouton.
        expect(
          await choix.evaluateAll((b) => b.filter((x) => x.scrollWidth > x.clientWidth).length),
        ).toBe(0);
      }
    }
    await expect(page.getByText('Ta plus belle série : 5 bonnes réponses')).toBeVisible();
    await capturer(page, 'seance-sans-faute', info.project.name);
  });

  test('l’enchaînement se coupe dans les réglages', async ({ page }) => {
    await fixerTirage(page, 7);
    await page.goto('/reglages');
    await page.getByText('passer seul à la question suivante').click();
    await expect(page.getByRole('switch', { name: /passer seul/ })).not.toBeChecked();
    await page.goto('/etape/libre.signes.avance.5');
    for (let i = 1; i <= 5; i++) {
      await expect(page.getByText(`Question ${i} sur 5`)).toBeVisible();
      await page.locator('app-question .choix__bouton').first().click();
      await page.getByRole('button', { name: 'Continuer' }).click();
    }
    await allerAuBilan(page);
  });

  test('en ambiance Enfant, la séance est plus courte et le ton s’adapte', async ({ page }) => {
    await page.goto('/reglages');
    await page.getByLabel('Ambiance', { exact: true }).selectOption({ label: 'Enfant' });
    await page.goto('/etape/n0-u1-l1');
    await page.getByRole('button', { name: 'Suite' }).click();
    await page.getByRole('button', { name: 'C’est parti' }).click();
    await expect(page.getByText('Pourquoi ?')).toHaveCount(0);
    for (let i = 1; i <= 6; i++) {
      await expect(page.getByText(`Question ${i} sur 6`)).toBeVisible();
      await page.locator('.bande').nth(3).click();
      await expect(page.getByRole('status')).toContainText(/Bravo|Presque/);
      await continuer(page);
    }
    await allerAuBilan(page);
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
      await continuer(page);
    }
    await allerAuBilan(page);
    await expect(page.getByText(/sur 10/)).toBeVisible();
    expect(interlignes).toBe(7);
  });
});
