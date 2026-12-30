import { NIVEAUX } from '../src/content/parcours';
import { exerciceDe } from '../src/app/domaine/contenu/convertir';
import { positionDe } from '../src/app/domaine/exercices/toucher-ligne/toucher-ligne';
import { composerPalier } from '../src/app/domaine/seance/positionnement';
import { choixDe } from '../src/app/ui/exercices/choix';
import {
  capturer,
  compterLignes,
  fixerTirage,
  noterDepart,
  regler,
  toucherEnRythme,
} from './outils';
import { expect, type Page, test } from './test';

const GRAINE = 5;
const questionsDuNiveau = (rang: number) => {
  const n = NIVEAUX[rang];
  if (!n) throw new Error('Niveau absent.');
  const exercices = [...n.unites.map((u) => u.bilan), n.defi].flatMap((e) =>
    e.exercices.map((x) => exerciceDe(x)),
  );
  return composerPalier(exercices, GRAINE).map((q) => q.question);
};

async function posee(page: Page): Promise<void> {
  await page
    .locator('main .j6n-card')
    .first()
    .evaluate((carte) =>
      Promise.all(
        carte
          .getAnimations()
          .filter((a) => a.effect?.getTiming().iterations !== Infinity)
          .map((a) => a.finished),
      ),
    );
}

/** Répond juste à une question du niveau 0. */
async function repondreJuste(
  page: Page,
  question: ReturnType<typeof questionsDuNiveau>[number],
): Promise<void> {
  if (question.type === 'toucher-ligne') {
    const position = positionDe(question.genre, question.numero);
    await page.locator(`.bande[data-position="${position}"]`).click();
  } else if (question.type === 'pulsation') {
    await page.getByRole('button', { name: 'Commencer', exact: true }).click();
    await expect(page.locator('app-zone-frappe .zone')).toBeVisible();
    await toucherEnRythme(page, question.attendusMs);
  } else {
    const bonne = choixDe(question, '')?.bonne ?? 0;
    await page.locator('app-question .choix__bouton').nth(bonne).click();
  }
  await expect(page.locator('.retour.est-juste')).toBeVisible({ timeout: 25_000 });
}

test.describe('tester mon niveau', () => {
  test('un niveau réussi est validé et ouvre le suivant, même si l’on s’arrête', async ({
    page,
  }, info) => {
    test.setTimeout(90_000);
    await fixerTirage(page, GRAINE);
    await noterDepart(page);
    await page.goto('/');
    await capturer(page, 'accueil-test-niveau', info.project.name);
    await page.getByRole('link', { name: 'Tester mon niveau' }).click();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Teste ton niveau');
    await posee(page);
    await capturer(page, 'test-niveau-intro', info.project.name);
    await page.getByRole('button', { name: 'C’est parti' }).click();

    const questions = questionsDuNiveau(0);
    // Quatre bonnes réponses suffisent : la cinquième ne changerait plus rien.
    for (const [i, question] of questions.slice(0, 4).entries()) {
      await expect(page.getByText(`Question ${i + 1} sur 5`)).toBeVisible();
      // Sur téléphone, « Ça descend » ne doit pas être coupé par le bord de son bouton.
      const coupes = await page
        .locator('app-question .choix__bouton')
        .evaluateAll((l) => l.filter((b) => b.scrollWidth > b.clientWidth).map((b) => b.innerHTML));
      expect(coupes).toEqual([]);
      if (i === 0) await expect(page.locator('app-question svg').first()).toBeVisible();
      if (i === 0) await capturer(page, 'test-niveau-question', info.project.name);
      await repondreJuste(page, question);
      await page.getByRole('button', { name: 'Continuer', exact: true }).click();
    }
    await expect(page.getByRole('heading', { name: 'Niveau 0 : validé !' })).toBeVisible();
    await posee(page);
    await capturer(page, 'test-niveau-palier', info.project.name);

    await page.getByRole('button', { name: 'Continuer le test' }).click();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Niveau 1');
    await page.getByRole('button', { name: 'Arrêter le test' }).click();
    const premiere = NIVEAUX[1]?.unites[0]?.lecons[0]?.titre ?? '';
    await expect(page.getByRole('heading', { level: 2 })).toHaveText(
      `Tu commences ici : ${premiere}`,
    );
    await posee(page);
    await capturer(page, 'test-niveau-fin', info.project.name);
    // Le niveau 1, à peine entamé, ne laisse aucune trace.
    expect(await compterLignes(page, 'seances')).toBe(1);

    await page.getByRole('link', { name: 'Voir le parcours' }).click();
    await page.reload();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(premiere);
    await expect(page.getByRole('heading', { name: /Premiers sons.*Validée/ })).toBeVisible();
    await expect(page.getByRole('link', { name: /Les cinq lignes.*Passée/ })).toBeVisible();
  });

  test('« Je ne sais pas » deux fois : le test s’arrête, rien n’est validé', async ({ page }) => {
    await page.goto('/tester-mon-niveau');
    await page.getByRole('button', { name: 'C’est parti' }).click();
    await page.getByRole('button', { name: 'Je ne sais pas' }).click();
    await expect(page.getByText('Question 2 sur 5')).toBeVisible();
    await page.getByRole('button', { name: 'Je ne sais pas' }).click();
    await expect(page.getByText('C’est le bon endroit pour toi')).toBeVisible();
    await page.getByRole('link', { name: 'Commencer' }).click();
    await expect(page).toHaveURL(/n0-u1-l1$/);
  });

  for (const ambiance of ['Enfant', 'Ado'] as const) {
    test(`capture ${ambiance}, sombre`, async ({ page }, info) => {
      await page.goto('/tester-mon-niveau');
      await regler(page, ambiance, 'Sombre');
      await posee(page);
      const nom = ambiance.toLowerCase();
      await capturer(page, `test-niveau-intro-${nom}`, info.project.name);
      await page.getByRole('button', { name: 'C’est parti' }).click();
      await capturer(page, `test-niveau-question-${nom}`, info.project.name);
      await page.goto('/');
      await capturer(page, `accueil-test-niveau-${nom}`, info.project.name);
    });
  }
});
