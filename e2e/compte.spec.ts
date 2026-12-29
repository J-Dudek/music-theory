import { expect, test } from './test';
import { allerAuBilan, capturer, compterLignes, regler } from './outils';

test.describe('compte facultatif', () => {
  test('sans compte, l’application ne contacte jamais le serveur', async ({ page }) => {
    const appels: string[] = [];
    page.on('request', (r) => {
      if (r.url().includes('appwrite')) appels.push(r.url());
    });
    await page.goto('/');
    await page.getByRole('link', { name: 'Réglages' }).click();
    await expect(page.getByRole('heading', { name: 'Compte et synchronisation' })).toBeVisible();
    await page.getByRole('link', { name: 'Progrès' }).click();
    await page.getByRole('link', { name: 'Parcours', exact: true }).click();
    expect(appels).toEqual([]);
  });

  test('propose la connexion par e-mail en Adulte, pas en Enfant', async ({ page }) => {
    await page.goto('/reglages');
    await expect(page.getByLabel('Ton adresse e-mail')).toBeVisible();
    await page.getByLabel('Ambiance', { exact: true }).selectOption({ label: 'Enfant' });
    await expect(page.getByLabel('Ton adresse e-mail')).toBeHidden();
    await expect(page.getByText('Pas de compte en ligne dans cette ambiance')).toBeVisible();
  });

  test('un lien de connexion incomplet est expliqué, et le secret quitte l’adresse', async ({
    page,
  }) => {
    await page.goto('/connexion?secret=abc');
    await expect(page.getByRole('alert')).toContainText('Ce lien ne marche plus');
    expect(page.url()).not.toContain('secret');
  });

  test('un lien valable connecte, avec le paramètre que le serveur attend', async ({ page }) => {
    // Le serveur 2.7 ne connaît que « userId » : il refuse tout le reste, lien neuf ou non.
    await page.route('https://appwrite.byj6n.fr/**', async (route) => {
      const r = route.request();
      const json = (corps: unknown, status = 200) =>
        route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(corps) });
      if (r.url().endsWith('/account/sessions/token')) {
        const corps = JSON.parse(r.postData() ?? '{}') as Record<string, unknown>;
        // Sans projet, le vrai serveur cherche le lien ailleurs et le dit invalide.
        if (!r.headers()['x-appwrite-project'])
          return json({ code: 401, type: 'user_invalid_token', message: 'projet' }, 401);
        return corps['userId'] === 'u1' && corps['secret'] === 'abc'
          ? json({ $id: 's1', userId: 'u1' }, 201)
          : json({ code: 400, type: 'general_argument_invalid', message: 'userId' }, 400);
      }
      if (r.url().endsWith('/account')) return json({ $id: 'u1', email: 'julien@example.com' });
      if (r.method() === 'GET' && /\/rows(\?|$)/.test(r.url())) return json({ total: 0, rows: [] });
      if (r.method() === 'GET') return json({ code: 404, type: 'row_not_found' }, 404);
      return json({ $id: 'x' }, 201);
    });
    await page.goto('/connexion?userId=u1&secret=abc&expire=2099-01-01');
    await expect(page.getByText('C’est fait')).toBeVisible();
    expect(page.url()).not.toContain('secret');
  });

  test('la synchro ignore ce qu’un autre compte montre à tous, sans se bloquer', async ({
    page,
  }) => {
    const resultats = JSON.stringify([
      { type: 'nommer-note', resultat: { score: 1, competences: [] } },
    ]);
    const ligne = (id: string, droits: string[], contenu = resultats) => ({
      $id: id,
      $permissions: droits,
      proprietaire: 'u1',
      leconId: 'n0-u1-l1',
      debutMs: 1_000,
      dureeS: 60,
      versionContenu: 1,
      resultats: contenu,
    });
    const miens = ['read("user:u1")', 'delete("user:u1")'];
    const rows = [
      ligne('intruse', ['read("users")']),
      ligne('illisible', miens, '{abîmé'),
      ligne('mienne', miens),
    ];
    await page.route('https://appwrite.byj6n.fr/**', async (route) => {
      const r = route.request();
      const json = (corps: unknown, status = 200) =>
        route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(corps) });
      if (r.url().endsWith('/account/sessions/token')) return json({ $id: 's1' }, 201);
      if (r.url().endsWith('/account')) return json({ $id: 'u1', email: 'julien@example.com' });
      if (r.method() === 'GET' && /\/seances\/rows(\?|$)/.test(r.url()))
        return json({ total: rows.length, rows });
      if (r.method() === 'GET' && /\/rows(\?|$)/.test(r.url())) return json({ total: 0, rows: [] });
      if (r.method() === 'GET') return json({ code: 404, type: 'row_not_found' }, 404);
      return json({ $id: 'x' }, 201);
    });
    await page.goto('/connexion?userId=u1&secret=abc');
    await expect(page.getByText('C’est fait')).toBeVisible();
    await expect.poll(() => compterLignes(page, 'seances')).toBe(1);
  });

  test('le code reçu par e-mail connecte l’appareil où on le tape', async ({ page }, info) => {
    let demandes = 0;
    await page.route('https://appwrite.byj6n.fr/**', async (route) => {
      const r = route.request();
      const json = (corps: unknown, status = 200) =>
        route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(corps) });
      if (r.url().endsWith('/account/tokens/email')) {
        demandes++;
        return json({ $id: 'jeton1', userId: 'u1', secret: '' }, 201);
      }
      if (r.url().endsWith('/account/sessions/token')) {
        const corps = JSON.parse(r.postData() ?? '{}') as Record<string, unknown>;
        // Comme le serveur 2.7 : « userId » obligatoire, « tokenId » inconnu.
        if (corps['userId'] !== 'u1')
          return json({ code: 400, type: 'general_argument_invalid', message: 'userId' }, 400);
        return corps['secret'] === '123456'
          ? json({ $id: 's1', userId: 'u1' }, 201)
          : json({ code: 401, type: 'user_invalid_token', message: 'code' }, 401);
      }
      if (r.url().endsWith('/account')) return json({ $id: 'u1', email: 'julien@example.com' });
      if (r.method() === 'GET' && /\/rows(\?|$)/.test(r.url())) return json({ total: 0, rows: [] });
      if (r.method() === 'GET') return json({ code: 404, type: 'row_not_found' }, 404);
      return json({ $id: 'x' }, 201);
    });
    await page.goto('/compte');
    await page.getByLabel('Ton adresse e-mail').fill('julien@example.com');
    await page.getByRole('button', { name: 'Recevoir un code' }).click();
    const code = page.getByLabel('Code reçu par e-mail');
    await expect(code).toBeFocused();
    for (const mode of ['Clair', 'Sombre'] as const) {
      await regler(page, 'Adulte', mode);
      await expect(code).toBeVisible();
      await page.evaluate(() => Promise.all(document.getAnimations().map((a) => a.finished)));
      await capturer(page, `code-${mode.toLowerCase()}`, info.project.name);
    }

    // Aucun bouton n'élargit la page, même sur un petit téléphone.
    const { width, height } = page.viewportSize() ?? { width: 1440, height: 900 };
    await page.setViewportSize({ width: 320, height });
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
    await page.setViewportSize({ width, height });

    // Le téléphone a fermé l'application pendant la lecture de l'e-mail.
    await page.reload();
    await code.fill('000000');
    await page.getByRole('button', { name: 'Me connecter' }).click();
    await expect(page.getByRole('alert')).toContainText('Ce code ne marche pas');
    await code.fill(' 123 456 ');
    await page.getByRole('button', { name: 'Me connecter' }).click();
    await expect(page.getByText('Connecté avec')).toBeVisible();
    await expect(code).toHaveCount(0);
    expect(demandes).toBe(1);
    await page.reload();
    await expect(page.getByText('Connecté avec')).toBeVisible();
  });

  test('un lien refusé et une panne du serveur ne se confondent pas', async ({ page }) => {
    let status = 503;
    await page.route('https://appwrite.byj6n.fr/**', (route) =>
      route.fulfill({
        status,
        contentType: 'application/json',
        body: JSON.stringify({ code: status, type: 'user_invalid_token', message: 'refus' }),
      }),
    );
    await page.goto('/connexion?userId=u1&secret=abc');
    await expect(page.getByRole('alert')).toContainText('La connexion n’a pas abouti');
    // Le lien n'a pas servi : on peut réessayer sans en redemander un.
    status = 401;
    await page.getByRole('button', { name: 'Réessayer' }).click();
    await expect(page.getByRole('alert')).toContainText('Ce lien ne marche plus');
  });

  test('la page vie privée est accessible depuis le pied de page', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('link', { name: 'Vie privée' }).click();
    await expect(page.getByRole('heading', { name: 'Avec un compte' })).toBeVisible();
  });

  test('un serveur injoignable au démarrage ne passe pas pour une session expirée', async ({
    page,
  }) => {
    await page.route('https://appwrite.byj6n.fr/**', (route) => route.abort('failed'));
    await page.goto('/reglages');
    await expect(page.getByRole('heading', { name: 'Compte et synchronisation' })).toBeVisible();
    // Un compte a déjà été connecté sur cet appareil.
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
            t.oncomplete = () => ok();
          };
        }),
    );
    await page.reload();
    await expect(page.getByText('Connecté avec')).toBeVisible();
    await expect(page.getByText('Serveur injoignable')).toBeVisible();
    await expect(page.getByText('Ta connexion a expiré')).toBeHidden();
  });

  test('l’adulte connecté choisit d’envoyer les séances d’un enfant sur son compte', async ({
    page,
  }) => {
    const ecrits: { methode: string; url: string; corps: string }[] = [];
    await page.route('https://appwrite.byj6n.fr/**', async (route) => {
      const r = route.request();
      const url = r.url();
      const json = (corps: unknown, status = 200) =>
        route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(corps) });
      if (r.method() !== 'GET')
        ecrits.push({ methode: r.method(), url, corps: r.postData() ?? '' });
      if (url.includes('/account')) return json({ $id: 'u1', email: 'julien@example.com' });
      if (r.method() === 'GET' && /\/rows\?|\/rows$/.test(url)) return json({ total: 0, rows: [] });
      if (r.method() === 'GET')
        return json({ message: 'absent', code: 404, type: 'row_not_found' }, 404);
      return json({ $id: 'x' }, r.method() === 'POST' ? 201 : 200);
    });
    await page.goto('/reglages');
    await expect(page.getByRole('heading', { name: 'Compte et synchronisation' })).toBeVisible();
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
            t.oncomplete = () => ok();
          };
        }),
    );
    await page.reload();
    await expect(page.getByText('Connecté avec')).toBeVisible();

    // Léa fait une séance sur l'appareil ; elle ne part pas tant que l'adulte n'a rien choisi.
    await page.getByLabel('Prénom ou surnom').fill('Léa');
    await page.getByRole('button', { name: 'Créer le profil' }).click();
    await page.getByLabel('Importer une sauvegarde').setInputFiles({
      name: 'sauvegarde.json',
      mimeType: 'application/json',
      buffer: Buffer.from(
        JSON.stringify({
          format: 'solfa',
          version: 1,
          exporteeLe: 0,
          profil: {},
          seances: [
            {
              id: 'seance-lea',
              leconId: 'n0-u1-l1',
              debutMs: 1,
              dureeS: 60,
              versionContenu: 1,
              resultats: [{ type: 'nommer-note', resultat: { score: 1, competences: [] } }],
            },
          ],
        }),
      ),
    });
    await expect(page.getByRole('status').filter({ hasText: '1' })).toBeVisible();
    // Depuis le profil de Léa, pas d'interrupteur : c'est l'adulte qui choisit.
    await expect(page.getByRole('switch', { name: /Synchroniser Léa/ })).toHaveCount(0);
    await page.getByRole('button', { name: 'Utiliser le profil de Moi' }).click();
    expect(ecrits.some((e) => e.corps.includes('seance-lea'))).toBe(false);

    await page.getByText('Synchroniser Léa avec mon compte').click();
    await expect(
      page.getByRole('switch', { name: 'Synchroniser Léa avec mon compte' }),
    ).toBeChecked();
    await expect(page.getByText('Les séances de Léa partent')).toBeVisible();
    await expect.poll(() => ecrits.some((e) => e.corps.includes('seance-lea'))).toBe(true);
    const seance = ecrits.find((e) => e.corps.includes('seance-lea'));
    expect(seance?.corps).toContain('"profilId"');
    await expect
      .poll(() =>
        ecrits.some(
          (e) => e.url.includes('/profils/rows/') && e.corps.includes('"proprietaire":"u1"'),
        ),
      )
      .toBe(true);

    // Arrêter efface ce qui est en ligne, sans toucher à l'appareil.
    await page.getByText('Synchroniser Léa avec mon compte').click();
    await expect(page.getByText('Les données de Léa sont effacées de ton compte')).toBeVisible();
    expect(ecrits.some((e) => e.methode === 'DELETE' && e.url.includes('/profils/rows/'))).toBe(
      true,
    );
    await expect(page.locator('.profil').filter({ hasText: 'Léa' })).toContainText('1 séance');
  });
});

test.describe('compte mis en avant', () => {
  test('après une première séance : bilan, carte du parcours, puis la page du compte', async ({
    page,
  }, info) => {
    await page.goto('/');
    // Avant toute séance, le parcours ne parle pas encore de compte.
    await expect(page.getByRole('heading', { name: 'Garde tes progrès partout' })).toHaveCount(0);

    await page.getByRole('link', { name: 'Commencer' }).click();
    await page.getByRole('button', { name: 'Suite' }).click();
    await page.getByRole('button', { name: 'C’est parti' }).click();
    for (let i = 1; i <= 10; i++) {
      await expect(page.getByText(`Question ${i} sur 10`)).toBeVisible();
      await page.locator('.bande[tabindex="0"]').focus();
      await page.keyboard.press('ArrowDown');
      await page.keyboard.press('Enter');
      await expect(page.getByRole('status')).toBeVisible();
      await page.keyboard.press('Enter');
    }
    await allerAuBilan(page);
    await expect(page.getByRole('link', { name: 'crée ton compte' })).toBeVisible();

    await page.getByRole('link', { name: 'Parcours', exact: true }).first().click();
    const carte = page.getByRole('region', { name: 'Garde tes progrès partout' });
    await expect(carte).toBeVisible();
    await capturer(page, 'invitation-parcours', info.project.name);
    await carte.getByRole('link', { name: 'Découvrir le compte' }).click();

    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Ton compte solfa');
    await expect(page.getByRole('heading', { name: 'Aucune publicité' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Aucun traçage' })).toBeVisible();
    await expect(page.getByLabel('Ton adresse e-mail')).toBeVisible();
    for (const mode of ['Clair', 'Sombre'] as const) {
      await regler(page, 'Adulte', mode);
      await capturer(page, `compte-${mode.toLowerCase()}`, info.project.name);
    }

    await page.getByLabel('Le nom qui s’affiche').fill('Jo');
    await page.getByRole('button', { name: 'Enregistrer' }).click();
    await expect(page.getByText('C’est noté.')).toBeVisible();

    // « Plus tard » range la carte pour de bon.
    await page.goto('/');
    await page.getByRole('button', { name: 'Plus tard' }).click();
    await expect(carte).toHaveCount(0);
    await page.reload();
    await expect(page.getByRole('heading', { name: 'Les interlignes' })).toBeVisible();
    await expect(carte).toHaveCount(0);
  });

  test('aucune invitation dans l’ambiance Enfant', async ({ page }) => {
    await page.goto('/compte');
    await regler(page, 'Enfant', 'Clair');
    await expect(page.getByLabel('Ton adresse e-mail')).toHaveCount(0);
    await expect(page.getByText('Dans cette ambiance, pas de compte en ligne')).toBeVisible();
  });
});
