import { MODULE_CLE_DE_FA, NIVEAUX } from '../src/content/parcours';
import { arbitrer, Contexte } from '../src/app/domaine/jeux/arbitre';
import { DepotEnMemoire } from '../src/app/domaine/jeux/depot-memoire';
import { choixDe } from '../src/app/ui/exercices/choix';
import { capturer, importerSeances, regler } from './outils';
import { expect, Page, test } from './test';

const SERVEUR = 'https://appwrite.byj6n.fr/**';

/** Le vrai arbitre, sur des tables en mémoire ; `panne` le rend muet. */
async function brancherServeur(page: Page) {
  const depot = new DepotEnMemoire();
  const etat = { panne: false, avanceMs: 0, demandes: [] as Record<string, unknown>[] };
  let graine = 1;
  const contexte: Contexte = {
    depot,
    maintenant: () => Date.now() + etat.avanceMs,
    graine: () => graine++,
    jeton: () => `jeton-${graine++}`,
    niveaux: NIVEAUX,
    module: MODULE_CLE_DE_FA,
  };
  await page.route(SERVEUR, async (route) => {
    const r = route.request();
    const json = (corps: unknown, status = 200) =>
      route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(corps) });
    if (r.url().includes('/functions/classement/executions')) {
      if (etat.panne) return json({ code: 503, type: 'general', message: 'panne' }, 503);
      const { body } = JSON.parse(r.postData() ?? '{}') as { body: string };
      const demande = JSON.parse(body) as Record<string, unknown>;
      etat.demandes.push(demande);
      const reponse = await arbitrer('u1', demande, contexte);
      return json(
        { $id: 'e1', responseStatusCode: 200, responseBody: JSON.stringify(reponse) },
        201,
      );
    }
    if (r.url().endsWith('/account')) return json({ $id: 'u1', email: 'julien@example.com' });
    if (r.method() === 'GET' && /\/rows(\?|$)/.test(r.url())) return json({ total: 0, rows: [] });
    if (r.method() === 'GET') return json({ code: 404, type: 'row_not_found' }, 404);
    return json({ $id: 'x' }, 201);
  });
  return { depot, etat, contexte };
}

async function connecter(page: Page): Promise<void> {
  await page.evaluate(
    () =>
      new Promise<void>((ok) => {
        const r = indexedDB.open('solfa');
        r.onsuccess = () => {
          const t = r.result.transaction('etatSynchro', 'readwrite');
          t.objectStore('etatSynchro').put({
            cle: 'compte',
            valeur: JSON.stringify(['u1', 'julien@example.com']),
          });
          t.oncomplete = () => {
            r.result.close();
            ok();
          };
        };
      }),
  );
}

/** Des adversaires déjà classés cette semaine, à un autre niveau que l'élève. */
async function peupler({ depot, contexte }: Awaited<ReturnType<typeof brancherServeur>>) {
  const noms = ['Alto agile 12', 'Cor malicieux 7', 'Vibraphone astucieux 431'];
  for (const [i, surnom] of noms.entries()) {
    const id = `v${i}`;
    const nom = { nom: 0, adjectif: 0, numero: i + 1 };
    await arbitrer(id, { action: 'inscrire', surnom: nom, etapes: 4, cleDeFa: 0 }, contexte);
    await arbitrer(id, { action: 'commencer', etapes: 4, cleDeFa: 0 }, contexte);
    await depot.modifier(id, {
      surnom,
      pointsJour: 20 + i,
      pointsSemaine: 20 + i,
      pointsTotal: 90 - 10 * i,
    });
  }
}

const defiPret = (page: Page) => page.getByRole('button', { name: 'C’est parti' });

test.describe('classement', () => {
  test('sans compte, il invite à se connecter sans rien demander au serveur', async ({ page }) => {
    const appels: string[] = [];
    page.on('request', (r) => {
      if (r.url().includes('appwrite')) appels.push(r.url());
    });
    await page.goto('/exercices');
    await page.getByRole('link', { name: /Classement/ }).click();
    await expect(page.getByRole('link', { name: 'Me connecter' })).toBeVisible();
    await page.goto('/defi-du-jour');
    await expect(defiPret(page)).toBeVisible();
    expect(appels).toEqual([]);
    await regler(page, 'Enfant', 'Clair');
    await page.goto('/exercices');
    await expect(
      page.getByRole('link', { name: /Course|Accordeur|Morceaux/ }).first(),
    ).toBeVisible();
    await expect(page.getByRole('link', { name: /Classement/ })).toHaveCount(0);
  });

  test('s’inscrire, jouer un défi classé, se voir dans la liste, puis partir', async ({
    page,
  }, info) => {
    const serveur = await brancherServeur(page);
    await peupler(serveur);
    await importerSeances(page, ['n0-defi', 'n1-defi']);
    await connecter(page);
    await page.goto('/classement');
    const table = page.getByRole('table');
    await expect(table.getByRole('row')).toHaveCount(4);
    await expect(page.getByText('Mon niveau')).toHaveCount(0);

    const propose = page.locator('strong[aria-live]');
    const premier = await propose.innerText();
    await page.getByRole('button', { name: 'Un autre surnom' }).click();
    await expect(propose).not.toHaveText(premier);
    const surnom = await propose.innerText();
    await capturer(page, 'classement-rejoindre', info.project.name);
    await page.getByRole('button', { name: 'Rejoindre' }).click();
    await expect(page.getByRole('heading', { name: new RegExp(surnom) })).toBeVisible();

    await page.getByRole('link', { name: 'Jouer le défi du jour' }).click();
    await expect(page.getByText('5 essais par jour')).toBeVisible();
    await capturer(page, 'defi-classe-pret', info.project.name);
    await page.clock.install();
    await defiPret(page).click();
    const jeu = page.locator('app-question');
    await expect(jeu).toBeVisible();
    let justes = 0;
    const questions = serveur.depot.parties.get('u1')?.questions ?? [];
    for (const q of questions.slice(0, 6)) {
      const bonne = choixDe(q, '')?.bonne ?? 0;
      await jeu.locator('.choix__bouton').or(jeu.getByRole('button')).nth(bonne).click();
      await expect(page.locator('.verdict')).not.toBeEmpty();
      if ((await page.locator('.verdict').innerText()).includes('✓')) justes++;
      await page.clock.runFor(1_500);
    }
    expect(justes).toBeGreaterThan(0);
    // L'arbitre a sa propre horloge ; il lui faut au moins une seconde par réponse.
    serveur.etat.avanceMs = 40_000;
    // Par petits pas : d'un bond, le délai d'attente du serveur s'écoulerait aussi.
    const rejouer = page.getByRole('button', { name: 'Rejouer' });
    for (let i = 0; i < 62 && !(await rejouer.isVisible()); i++) await page.clock.runFor(1_000);
    await expect(page.getByText(/^\s*Classement : \d+ points?\s*$/)).toContainText(`${justes}`);
    await expect(page.getByText('Encore 4 essais classés')).toBeVisible();
    await page.waitForTimeout(800);
    await capturer(page, 'defi-classe-fin', info.project.name);
    const fin = serveur.etat.demandes.at(-1);
    expect(Object.keys(fin ?? {}).sort()).toEqual(['action', 'partie', 'reponses']);
    expect(serveur.depot.joueurs.get('u1')?.pointsTotal).toBe(justes);

    // Un score visible, quel que soit le hasard des réponses.
    await serveur.depot.modifier('u1', { pointsSemaine: 21, pointsTotal: 21 });
    for (const mode of ['Clair', 'Sombre'] as const) {
      await regler(page, 'Adulte', mode);
      await page.goto('/classement');
      await expect(table.locator('.est-moi')).toContainText(surnom);
      await expect(table.locator('.est-moi .rang')).toHaveText('2');
      await page.waitForTimeout(800);
      await capturer(page, `classement-${mode.toLowerCase()}`, info.project.name);
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
      page.viewportSize()?.width ?? 0,
    );
    await page.getByText('Depuis toujours').click();
    await expect(table.locator('.est-moi .rang')).toHaveText('4');
    await page.locator('.segment', { hasText: /Niveau \d/ }).click();
    await expect(page.getByText('Pas encore assez de joueurs')).toBeVisible();

    await page.getByRole('button', { name: 'Quitter le classement' }).click();
    await page.getByRole('button', { name: 'Oui, quitter' }).click();
    await expect(page.getByRole('heading', { name: 'Rejoindre le classement' })).toBeVisible();
    expect(serveur.depot.joueurs.has('u1')).toBe(false);
  });

  test('serveur en panne : le défi se joue quand même, et le dit', async ({ page }) => {
    const { etat, contexte } = await brancherServeur(page);
    await arbitrer(
      'u1',
      {
        action: 'inscrire',
        surnom: { nom: 0, adjectif: 0, numero: 1 },
        etapes: 0,
        cleDeFa: 0,
      },
      contexte,
    );
    await importerSeances(page, ['n0-defi', 'n1-defi']);
    await connecter(page);
    // Inscrit depuis un autre appareil : celui-ci l'apprend en ouvrant le défi.
    await page.goto('/defi-du-jour');
    await expect(page.getByText('5 essais par jour')).toBeVisible();
    etat.panne = true;
    await page.clock.install();
    await defiPret(page).click();
    await page.locator('app-question').getByRole('button').first().click();
    await page.clock.runFor(62_000);
    await expect(page.getByText('Le classement ne répond pas')).toBeVisible();
    await page.goto('/classement');
    await expect(page.getByRole('alert')).toContainText('ne répond pas');
    etat.panne = false;
    await page.getByRole('button', { name: 'Réessayer' }).click();
    await expect(page.getByRole('heading', { name: /Tu joues sous le nom/ })).toBeVisible();
  });
});
