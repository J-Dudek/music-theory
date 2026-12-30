import { expect, test } from './test';
import { capturer, regler } from './outils';

test.describe('banc d’essai des exercices de la phase 2', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/essai/exercices');
  });

  test('E1 : D choisit le dièse, puis le chiffre donne le nom', async ({ page }) => {
    // E1 est déjà affiché : le clic le remplace par une nouvelle question, qu'on attend.
    const ancienne = await page.locator('app-question').elementHandle();
    await page.getByRole('button', { name: /E1 / }).click();
    await expect.poll(() => ancienne?.evaluate((e) => e.isConnected)).toBe(false);
    const alterations = page.getByRole('group', { name: /Altération/ }).getByRole('button');
    await expect(alterations).toHaveCount(3);
    await page.keyboard.press('d');
    await expect(page.getByRole('button', { name: 'Dièse' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    await page.keyboard.press('4');
    await expect(page.getByRole('status')).toContainText(/Juste|C’était un/);
  });

  test('E6 : on choisit une figure au clavier', async ({ page }) => {
    await page.getByRole('button', { name: /E6 / }).click();
    await expect(page.getByRole('group', { name: 'Figures proposées' })).toBeVisible();
    await page.keyboard.press('1');
    await expect(page.getByRole('status')).toContainText(/Juste|Pas cette fois/);
  });

  test('E7 : chaque touche nomme la note suivante, puis la suite est corrigée', async ({
    page,
  }) => {
    await page.getByRole('button', { name: /E7 / }).click();
    await expect(page.locator('app-portee-notes .vf-stavenote')).toHaveCount(8);
    await expect(page.getByText('0 / 8')).toBeVisible();
    for (let i = 0; i < 8; i++) await page.keyboard.press('3');
    await expect(page.getByRole('status')).toContainText(/sur 8/);
    await expect(page.getByText('Il fallait lire')).toBeVisible();
  });

  test('E10 : J et L enfoncent les pistons 1 et 3, Entrée valide', async ({ page }) => {
    await page.getByRole('button', { name: /E10 / }).click();
    const pistons = page.getByRole('group', { name: 'Pistons' }).getByRole('button');
    await expect(pistons).toHaveCount(3);
    await page.keyboard.press('j');
    await page.keyboard.press('l');
    await expect(pistons.nth(0)).toHaveAttribute('aria-pressed', 'true');
    await expect(pistons.nth(1)).toHaveAttribute('aria-pressed', 'false');
    await expect(page.getByText('Pistons 1-3.')).toBeVisible();
    await page.keyboard.press('Enter');
    await expect(page.getByRole('status')).toContainText(/se joue|Juste/);
  });
});

test.describe('valeurs et équivalences (E13)', () => {
  test('on répond au clavier, la solution est donnée', async ({ page }, info) => {
    await page.goto('/essai/exercices');
    await page.getByRole('button', { name: 'E13 · Valeurs : équivalences' }).click();
    await expect(page.locator('.consigne')).toHaveText(/, c’est combien de .+s \?$/);
    await expect(page.locator('.valeurs svg')).toHaveCount(2);
    await capturer(page, 'valeurs-equivalence', info.project.name);
    await page.keyboard.press('1');
    await expect(page.getByRole('status')).toContainText(/ = \d+ .+s\./);

    await page.getByRole('button', { name: 'E13 · Valeurs : en temps' }).click();
    await expect(page.locator('.consigne')).toHaveText(/^Combien de temps dure /);
    // Le chiffrage trahirait la réponse : il n'est pas dessiné.
    await expect(page.locator('.valeurs svg')).toHaveCount(1);
    await expect(page.locator('.valeurs .vf-timesignature')).toHaveCount(0);
    await page
      .getByRole('group', { name: 'Réponses proposées' })
      .getByRole('button')
      .nth(1)
      .click();
    await expect(page.getByRole('status')).toContainText(/dure \d temps\./);
    await capturer(page, 'valeurs-temps', info.project.name);
  });
});

test.describe('dictée rythmique (E12)', () => {
  test('on écrit au clavier, rien ne déborde, puis on valide', async ({ page }, info) => {
    await page.goto('/essai/exercices');
    await page.getByRole('button', { name: 'E12 · Dictée rythmique' }).click();
    const valider = page.getByRole('button', { name: 'Valider' });
    await expect(valider).toHaveAttribute('aria-disabled', 'true');
    await page.getByRole('button', { name: 'Écouter' }).click();
    // Deux blanches remplissent la mesure : une noire de plus ne rentre pas.
    await page.keyboard.press('1');
    await capturer(page, 'dictee-en-cours', info.project.name);
    await page.keyboard.press('1');
    await expect(
      page.getByRole('group', { name: 'Figures à écrire' }).getByRole('button', { name: /Noire/ }),
    ).toHaveAttribute('aria-disabled', 'true');
    await page.keyboard.press('2');
    await page.keyboard.press('Backspace');
    await page.keyboard.press('1');
    await expect(valider).toHaveAttribute('aria-disabled', 'false');
    await page.keyboard.press('Enter');
    await expect(page.getByRole('status')).toBeVisible();
    await expect(page.getByRole('img', { name: 'La mesure qui était jouée' })).toBeVisible();
    await capturer(page, 'dictee-corrigee', info.project.name);
  });
});

test.describe('clavier de piano (E14)', () => {
  test('de la portée au clavier, au toucher puis au clavier', async ({ page }, info) => {
    await page.goto('/essai/exercices');
    await page.getByRole('button', { name: 'E14 · Clavier : de la portée' }).click();
    const piano = page.getByRole('group', { name: 'Clavier de piano' });
    await expect(piano.getByRole('button')).toHaveCount(24);
    await capturer(page, 'clavier-portee', info.project.name);
    await piano.getByRole('button', { name: 'mi 3' }).click();
    await expect(page.getByRole('status')).toBeVisible();
    await capturer(page, 'clavier-corrige', info.project.name);

    // Au clavier : flèches puis Entrée.
    await page.getByRole('button', { name: 'Une autre' }).click();
    // La question suivante remplace le clavier : on attend qu'elle soit là.
    await expect(page.getByRole('status')).toHaveCount(0);
    await piano.getByRole('button', { name: 'do 3' }).focus();
    await page.keyboard.press('ArrowRight');
    await expect(piano.getByRole('button', { name: 'do♯ ou ré♭ 3' })).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(page.getByRole('status')).toBeVisible();
  });

  test('nommer la touche montrée avec les chiffres', async ({ page }, info) => {
    await page.goto('/essai/exercices');
    await page.getByRole('button', { name: 'E14 · Clavier : nommer la touche' }).click();
    await expect(page.locator('.est-marquee')).toHaveCount(1);
    await capturer(page, 'clavier-nommer', info.project.name);
    await page.keyboard.press('3');
    await expect(page.getByRole('status')).toContainText(/Juste|C’était un/);
  });
});

test.describe('dictée de notes (E15)', () => {
  test('placer les notes entendues, effacer, puis valider', async ({ page }, info) => {
    await page.goto('/essai/exercices');
    await page.getByRole('button', { name: 'E15 · Dictée de notes' }).click();
    await expect(page.getByText('Note 2 sur 3 : touche sa place.')).toBeVisible();
    const bandes = page.getByRole('group', { name: 'Lignes et interlignes de la portée' });
    await bandes.locator('[data-position="0"]').click();
    await expect(page.getByText('Note 3 sur 3 : touche sa place.')).toBeVisible();
    await capturer(page, 'dictee-notes', info.project.name);

    // Retour arrière : on efface la dernière note placée.
    await page.keyboard.press('Backspace');
    await expect(page.getByText('Note 2 sur 3 : touche sa place.')).toBeVisible();
    await bandes.locator('[data-position="1"]').click();
    await bandes.locator('[data-position="2"]').click();
    await expect(page.getByText('Toutes les notes sont placées.')).toBeVisible();
    await page.getByRole('button', { name: 'Valider' }).click();
    await expect(page.getByRole('status')).toBeVisible();
    await expect(page.getByRole('img', { name: /^Ce qui était joué : / })).toBeVisible();
    await capturer(page, 'dictee-notes-corrigee', info.project.name);
  });
});

test.describe('niveau 5', () => {
  test('mélodie avec armure, et choix d’un intervalle', async ({ page }, info) => {
    await page.goto('/essai/exercices');
    await page.getByRole('button', { name: 'E9 · Mélodie en mi♭ majeur' }).click();
    await expect(page.locator('app-rythme-ecrit .vf-stavenote')).toHaveCount(9);
    await capturer(page, 'melodie-armure', info.project.name);

    await page.getByRole('button', { name: 'E8 · Oreille : intervalles' }).click();
    await expect(page.getByRole('button', { name: /Octave/ })).toBeVisible();
    await capturer(page, 'intervalles', info.project.name);
    await page.keyboard.press('1');
    await expect(page.getByRole('status')).toContainText(/Juste|Réponse/);
  });
});

test.describe('niveau 6', () => {
  test('6/8 : deux temps battus, croches groupées par trois', async ({ page }, info) => {
    await page.goto('/essai/exercices');
    await page.getByRole('button', { name: 'E9 · Mélodie à 6/8' }).click();
    await expect(page.getByText('60 à la noire pointée')).toBeVisible();
    await expect(page.locator('app-zone-frappe .point')).toHaveCount(2);
    await expect(page.locator('app-rythme-ecrit .vf-beam')).toHaveCount(1);
    await capturer(page, 'melodie-6-8', info.project.name);
  });

  test('doubles croches et triolets s’écrivent, même en dictée', async ({ page }, info) => {
    await page.goto('/essai/exercices');
    await page.getByRole('button', { name: 'E4 · Doubles croches et triolet' }).click();
    await expect(page.locator('app-rythme-ecrit .vf-beam')).toHaveCount(8);
    await capturer(page, 'doubles-triolet', info.project.name);

    await page.getByRole('button', { name: 'E12 · Dictée avec triolet' }).click();
    await page.getByRole('button', { name: /Triolet/ }).click();
    await expect(page.locator('app-rythme-ecrit .vf-stavenote')).toHaveCount(3);
    await page.keyboard.press('1');
    await page.keyboard.press('Enter');
    await expect(page.getByRole('status')).toBeVisible();
    // Le « 3 » sous la poutre tient en entier dans le dessin.
    // On compare les lignes de base : la boîte d'un glyphe musical déborde largement de son tracé.
    const marges = await page.locator('app-rythme-ecrit svg').evaluateAll((dessins) =>
      dessins.map((svg) => {
        const bas = [...svg.querySelectorAll('text')].map((t) => {
          const base = new DOMPoint(0, t.getStartPositionOfChar(0).y);
          return base.matrixTransform(t.getScreenCTM() ?? undefined).y;
        });
        return svg.getBoundingClientRect().bottom - Math.max(...bas);
      }),
    );
    expect(marges).toHaveLength(2);
    for (const marge of marges) expect(marge).toBeGreaterThanOrEqual(0);
    await capturer(page, 'dictee-triolet', info.project.name);
  });

  test('binaire ou ternaire, puis un intervalle lu', async ({ page }, info) => {
    await page.goto('/essai/exercices');
    await page.getByRole('button', { name: 'E16 · Binaire ou ternaire' }).click();
    await page.getByRole('button', { name: 'Écouter' }).click();
    await page.keyboard.press('2');
    await expect(page.getByRole('status')).toContainText(/Juste|le temps se partage/);
    await capturer(page, 'metre', info.project.name);

    await page.getByRole('button', { name: 'E17 · Lire un intervalle' }).click();
    await expect(page.locator('app-portee-notes .vf-stavenote')).toHaveCount(2);
    await capturer(page, 'lire-intervalle', info.project.name);
    await page.keyboard.press('1');
    await expect(page.getByRole('status')).toContainText(/Juste|Réponse/);
  });
});

test('en sombre, tout le tracé suit la couleur du texte et la consigne est centrée', async ({
  page,
}, info) => {
  await page.goto('/');
  await regler(page, 'Ado', 'Sombre');
  await page.goto('/essai/exercices');
  for (const exercice of ['E4 · Doubles croches et triolet', 'E17 · Lire un intervalle']) {
    await page.getByRole('button', { name: exercice }).click();
    await expect(page.locator('app-question .vf-stavenote').first()).toBeAttached();
    const intrus = await page
      .locator('app-question svg')
      .first()
      .evaluate((svg) => {
        const encre = getComputedStyle(svg).color;
        return [...svg.querySelectorAll('path, rect, text')]
          .flatMap((e) => {
            const { fill, stroke } = getComputedStyle(e);
            return [fill, stroke].map((c) => `${e.parentElement?.getAttribute('class')} ${c}`);
          })
          .filter((c) => !c.endsWith(encre) && !/ (none|rgba\(0, 0, 0, 0\))$/.test(c));
      });
    expect([...new Set(intrus)]).toEqual([]);
  }

  await page.getByRole('button', { name: 'E16 · Binaire ou ternaire' }).click();
  await page.getByRole('button', { name: 'Écouter' }).click();
  await page.keyboard.press('2');
  await expect(page.getByRole('status')).toBeVisible();
  const milieu = (e: Element) => {
    const texte = document.createRange();
    texte.selectNodeContents(e);
    const { left, right } = texte.getBoundingClientRect();
    return (left + right) / 2;
  };
  const cadre = await page.locator('app-question').boundingBox();
  const attendu = (cadre?.x ?? 0) + (cadre?.width ?? 0) / 2;
  const consigne = await page.locator('.consigne').evaluate(milieu);
  expect(Math.abs(consigne - attendu)).toBeLessThan(3);
  await capturer(page, 'metre-sombre', info.project.name);
});

test.describe('niveau 7', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/essai/exercices');
  });

  test('majeur ou mineur : on écoute, on répond, les notes s’affichent', async ({ page }, info) => {
    for (const [forme, nombre] of [
      ['E18 · Gamme majeure ou mineure', 5],
      ['E18 · Accord majeur ou mineur', 3],
    ] as const) {
      await page.getByRole('button', { name: forme }).click();
      await page.getByRole('button', { name: 'Écouter' }).click();
      await page.keyboard.press('1');
      await expect(page.getByRole('status')).toContainText(/Juste|la troisième note est plus/);
      await expect(page.locator('app-portee-notes .vf-stavenote')).toHaveCount(nombre);
    }
    await capturer(page, 'mode', info.project.name);
  });

  test('un signe se lit et s’entend', async ({ page }, info) => {
    await page.getByRole('button', { name: 'E19 · Lire un signe' }).click();
    await expect(page.locator('app-rythme-ecrit .vf-stavenote')).toHaveCount(4);
    await expect(page.getByRole('group', { name: 'Réponses' }).getByRole('button')).toHaveCount(4);
    await capturer(page, 'signe', info.project.name);
    // Les libellés les plus longs tiennent dans leur bouton.
    const debords = await page
      .locator('.choix__bouton')
      .evaluateAll((els) => els.map((e) => e.scrollWidth - e.clientWidth));
    for (const debord of debords) expect(debord).toBeLessThanOrEqual(0);
    await page.keyboard.press('1');
    await expect(page.getByRole('status')).toBeVisible();

    await page.getByRole('button', { name: 'E19 · Entendre un signe' }).click();
    await page.getByRole('button', { name: 'Écouter' }).click();
    await page.keyboard.press('2');
    await expect(page.getByRole('status')).toBeVisible();
    await expect(page.getByRole('img', { name: 'Le signe qui correspond' })).toBeVisible();
  });

  test('l’ordre des mesures se choisit au clavier', async ({ page }, info) => {
    await page.getByRole('button', { name: 'E20 · Reprises' }).click();
    await expect(page.getByRole('img', { name: /^Mesures A, B, C/ })).toBeVisible();
    await expect(page.locator('app-structure-ecrite svg')).toBeVisible();
    // Rien n'est rogné : ni « D.C. al Fine » à droite, ni les cases 1 et 2 en haut.
    const dehors = await page.locator('app-structure-ecrite svg').evaluate((svg) => {
      const cadre = svg.getBoundingClientRect();
      return [...svg.querySelectorAll('text, path, rect')].filter((e) => {
        const b = e.getBoundingClientRect();
        return b.right > cadre.right + 1 || b.left < cadre.left - 1;
      }).length;
    });
    expect(dehors).toBe(0);
    await page.keyboard.press('3');
    await expect(page.getByRole('status')).toContainText(/Juste|On joue : A/);
    await capturer(page, 'ordre', info.project.name);
  });

  test('les points de la pulsation suivent le changement de mesure', async ({ page }, info) => {
    await page.getByRole('button', { name: 'E4 · Changement de mesure' }).click();
    await expect(page.locator('app-rythme-ecrit .vf-stavenote').first()).toBeAttached();
    const points = page.locator('app-zone-frappe .point');
    await expect(points).toHaveCount(2);
    await capturer(page, 'changement-mesure', info.project.name);
    await page.getByRole('button', { name: 'Commencer' }).click();
    await expect(points).toHaveCount(3, { timeout: 10_000 });
  });

  test('anacrouse et nuances tiennent dans le dessin', async ({ page }, info) => {
    await page.getByRole('button', { name: 'E9 · Anacrouse et nuances' }).click();
    await expect(page.getByText('Anacrouse : laisse passer')).toBeVisible();
    await expect(page.locator('app-rythme-ecrit .vf-stavenote')).toHaveCount(13);
    await capturer(page, 'anacrouse', info.project.name);
  });

  test('longue mélodie : la note en cours et les boutons restent visibles ensemble', async ({
    page,
  }, info) => {
    await page.getByRole('button', { name: 'E9 · Longue mélodie' }).click();
    await expect(page.locator('app-rythme-ecrit .vf-stavenote')).toHaveCount(48);
    await page.getByRole('button', { name: 'Commencer' }).click();
    const noms = page.getByRole('group', { name: 'Noms des notes' });
    await expect(noms).toBeVisible();
    // Une page plus large que l'écran se dézoome sur téléphone.
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth - document.body.clientWidth),
    ).toBeLessThanOrEqual(0);
    // Au départ, puis en fin de morceau : ce sont des lignes différentes sur téléphone.
    for (const rang of [0, 40]) {
      // À chaque image : au tempo, une note ne reste en cours que 250 ms.
      await page.waitForFunction((r) => {
        const notes = [...document.querySelectorAll('app-rythme-ecrit .vf-stavenote')];
        return notes.findIndex((n) => n.classList.contains('est-courante')) >= r;
      }, rang);
      const note = page.locator('app-rythme-ecrit .est-courante');
      await expect(noms).toBeInViewport({ ratio: 1 });
      await expect(async () => {
        const n = await note.boundingBox();
        const zone = await page.locator('app-zone-frappe').boundingBox();
        // Le cadre d'une note déborde de son dessin : on se fie à son milieu.
        const milieu = n ? n.y + n.height / 2 : 0;
        expect(milieu).toBeGreaterThan(40);
        expect(milieu).toBeLessThan((zone?.y ?? 0) - 40);
      }).toPass({ timeout: 1500 });
    }
    await capturer(page, 'longue-melodie', info.project.name);
  });
});

test('E21 : une mélodie inconnue s’affiche, se joue et se corrige', async ({ page }, info) => {
  // La mélodie dure à elle seule presque les 30 s accordées par défaut.
  test.setTimeout(60_000);
  await page.goto('/essai/exercices');
  await page.getByRole('button', { name: 'E21 · Déchiffrer' }).click();
  await expect(page.getByText('Mélodie inconnue.')).toBeVisible();
  await expect(page.locator('app-rythme-ecrit .vf-stavenote').first()).toBeAttached();
  await capturer(page, 'dechiffrer', info.project.name);
  await page.getByRole('button', { name: 'Commencer' }).click();
  await expect(page.locator('app-rythme-ecrit .est-courante')).toBeAttached();
  await page.keyboard.press('1');
  // Huit mesures à trois temps, plus l'amorce, à 60 à la noire.
  await expect(page.getByText(/\d+ notes sur \d+, justes et à temps/)).toBeVisible({
    timeout: 40_000,
  });
});
