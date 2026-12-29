import type { Page } from '@playwright/test';
import { capturer, installerInstrument, regler, rejouer, seTaire, souffler } from './outils';
import { expect, test } from './test';

const DIVISIONS = 2;

const note = (step: string, octave: number, duree: number, alter = 0) =>
  `<note><pitch><step>${step}</step>${alter ? `<alter>${alter}</alter>` : ''}` +
  `<octave>${octave}</octave></pitch><duration>${duree}</duration></note>`;
const mesure = (numero: number, contenu: string) =>
  `<measure number="${numero}">${contenu}</measure>`;
const ATTRIBUTS =
  `<attributes><divisions>${DIVISIONS}</divisions><key><fifths>1</fifths></key>` +
  '<time><beats>4</beats><beat-type>4</beat-type></time>' +
  '<clef><sign>G</sign><line>2</line></clef></attributes>';

/** « Au clair de la lune », domaine public, en sol ; la mesure 6 est fausse exprès. */
const PHRASE = [
  note('G', 4, 2) + note('G', 4, 2) + note('G', 4, 2) + note('A', 4, 2),
  note('B', 4, 4) + note('A', 4, 4),
  note('G', 4, 2) + note('B', 4, 2) + note('A', 4, 2) + note('A', 4, 2),
  note('G', 4, 8),
];
const FIN = [
  note('F', 4, 2, 1) + note('F', 4, 2) + note('F', 4, 2, 1) + note('G', 4, 2),
  note('G', 4, 3),
  note('G', 4, 8),
];
const partie = (id: string) =>
  `<part id="${id}">` +
  [...PHRASE, ...FIN].map((m, i) => mesure(i + 1, (i === 0 ? ATTRIBUTS : '') + m)).join('') +
  '</part>';
const partition = (...noms: string[]) =>
  '<?xml version="1.0" encoding="UTF-8"?><score-partwise version="4.0">' +
  '<movement-title>Au clair de la lune</movement-title><part-list>' +
  noms.map((n, i) => `<score-part id="P${i}"><part-name>${n}</part-name></score-part>`).join('') +
  `</part-list>${noms.map((_, i) => partie(`P${i}`)).join('')}</score-partwise>`;

/** La phrase répétée, d'un seul tenant. */
const longuePartition = (mesures: number) =>
  '<?xml version="1.0" encoding="UTF-8"?><score-partwise version="4.0">' +
  '<movement-title>Au clair de la lune</movement-title><part-list>' +
  '<score-part id="P0"><part-name>Trompette</part-name></score-part></part-list><part id="P0">' +
  Array.from({ length: mesures }, (_, i) =>
    mesure(i + 1, (i === 0 ? ATTRIBUTS : '') + PHRASE[i % PHRASE.length]),
  ).join('') +
  '</part></score-partwise>';

async function importer(page: Page, contenu: string, nom = 'lune.musicxml'): Promise<void> {
  await page.getByLabel('Choisir un fichier').setInputFiles({
    name: nom,
    mimeType: 'application/octet-stream',
    buffer: Buffer.from(contenu),
  });
}

test.describe('tes morceaux', () => {
  test('importe, travaille un passage, le retrouve, puis supprime', async ({ page }, info) => {
    test.setTimeout(60_000);
    const sorties: string[] = [];
    page.on('request', (r) => {
      if (r.method() !== 'GET') sorties.push(r.url());
    });
    await page.goto('/morceaux');
    await importer(page, partition('Trompette'));
    await expect(page.getByRole('heading', { name: 'Au clair de la lune' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Mesures 1 à 4', exact: true })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Mesure 7', exact: true })).toBeVisible();
    await expect(page.getByText('Mesure laissée de côté : 6.')).toBeVisible();
    // Toute la partition est là : la mesure 6 écartée la coupe en deux.
    const ecrites = page.locator('app-rythme-ecrit svg');
    await expect(ecrites).toHaveCount(2);
    await expect(ecrites.first().locator('.vf-stavenote')).toHaveCount(15);
    await expect(ecrites.last().locator('.vf-stavenote')).toHaveCount(1);
    await capturer(page, 'morceau-passages', info.project.name);

    await page.getByRole('button', { name: 'Mesures 1 à 4' }).click();
    await expect(page.getByRole('link', { name: 'Aller au contenu' })).not.toBeInViewport();
    await page.getByLabel('Tempo (à la noire)').fill('132');
    await expect(page.getByText('(132 à la noire)')).toBeVisible();
    await page.getByRole('button', { name: 'Écouter le passage' }).click();
    await expect(page.locator('app-rythme-ecrit svg .vf-stavenote')).toHaveCount(11);
    await capturer(page, 'morceau-passage', info.project.name);
    await page.getByRole('button', { name: /commencer/i }).click();
    // Sans frappe : raté, mais dit sans reproche et enregistré.
    await expect(page.locator('.retour')).toContainText('Ça vient.', { timeout: 30_000 });
    await expect(page.locator('.retour')).toContainText('0 notes sur 11');
    await capturer(page, 'morceau-retour', info.project.name);
    await page.getByRole('button', { name: 'Passage suivant' }).click();
    await expect(page.getByRole('heading', { name: 'Mesure 5' })).toBeVisible();
    // Fa♯ de l'armure, fa bécarre, puis fa♯ rappelé.
    await expect(page.locator('app-rythme-ecrit svg .vf-stavenote')).toHaveCount(4);
    const signes = await page
      .locator('app-rythme-ecrit svg .vf-stavenote')
      .evaluateAll((notes) => notes.map((n) => n.querySelectorAll('text').length - 1));
    expect(signes).toEqual([0, 1, 1, 0]);
    await capturer(page, 'morceau-becarre', info.project.name);

    await page.goto('/morceaux');
    await page.getByRole('link', { name: 'Travailler' }).click();
    await expect(page.getByRole('button', { name: 'Mesure 5' })).toBeVisible();
    await page.getByRole('link', { name: 'Tes morceaux' }).first().click();
    await page.getByRole('button', { name: 'Supprimer Au clair de la lune' }).click();
    await page.getByRole('button', { name: 'Oui, supprimer' }).click();
    await expect(page.getByRole('heading', { name: 'Au clair de la lune' })).toHaveCount(0);
    expect(sorties).toEqual([]);
  });

  test('montre un long morceau en entier et le lit d’une traite', async ({ page }, info) => {
    await page.goto('/morceaux');
    await importer(page, longuePartition(24));
    await expect(page.getByRole('heading', { name: 'La partition' })).toBeVisible();
    await expect(page.locator('app-rythme-ecrit svg .vf-stavenote')).toHaveCount(66);
    await capturer(page, 'morceau-entier', info.project.name);
    await page.getByRole('button', { name: 'Travailler par petits passages' }).click();
    await expect(page.getByRole('heading', { name: 'Choisis un passage' })).toBeInViewport();

    await page.getByRole('button', { name: 'Lire d’une traite' }).click();
    await expect(page.getByRole('heading', { name: 'Mesures 1 à 24' })).toBeVisible();
    await expect(page.locator('app-rythme-ecrit svg .vf-stavenote')).toHaveCount(66);
    await page.getByLabel('Tempo (à la noire)').fill('132');
    await expect(page.getByText('(132 à la noire)')).toBeVisible();
    // Sans descendre jusqu'en bas de la partition.
    const commencer = page.getByRole('button', { name: /commencer/i });
    await expect(commencer).toBeInViewport({ ratio: 1 });
    await page.screenshot({ path: `e2e/captures/${info.project.name}/morceau-pret.png` });
    await commencer.click();
    // La page suit la note en cours, sur plusieurs lignes, au-dessus des boutons.
    const notes = page.locator('app-rythme-ecrit svg .vf-stavenote');
    const courante = () =>
      notes.evaluateAll((l) => l.findIndex((n) => n.classList.contains('est-courante')));
    await expect.poll(courante).toBe(0);
    await expect(notes.first()).toBeInViewport({ ratio: 1 });
    await expect.poll(courante, { timeout: 30_000 }).toBeGreaterThan(17);
    const hautDesBoutons = (await page.getByRole('group', { name: 'Noms des notes' }).boundingBox())
      ?.y;
    // Le temps du défilement doux.
    await expect
      .poll(async () => {
        const boite = await page.locator('app-rythme-ecrit .est-courante').boundingBox();
        return boite !== null && boite.y > 0 && boite.y + boite.height < (hautDesBoutons ?? 0);
      })
      .toBe(true);
    await page.screenshot({ path: `e2e/captures/${info.project.name}/morceau-suivi.png` });
    await page.getByRole('button', { name: 'Toute la partition' }).click();
    await expect(page.getByRole('heading', { name: 'La partition' })).toBeVisible();
  });

  test('le tempo se règle à la main', async ({ page }, info) => {
    await page.goto('/morceaux');
    await importer(page, longuePartition(4));
    await page.getByRole('button', { name: 'Lire d’une traite' }).click();
    const champ = page.getByLabel('Tempo (à la noire)');
    await page.getByRole('button', { name: 'Accélérer' }).click();
    await expect(champ).toHaveValue('65');
    await champ.fill('93');
    await expect(page.getByText('(93 à la noire)')).toBeVisible();
    await capturer(page, 'morceau-tempo', info.project.name);
    // Hors bornes, puis vide : on corrige en sortant du champ.
    await champ.fill('999');
    await champ.blur();
    await expect(champ).toHaveValue('240');
    await expect(page.getByRole('button', { name: 'Accélérer' })).toBeDisabled();
    await champ.fill('');
    await champ.blur();
    await expect(champ).toHaveValue('240');
    // Taper puis lancer aussitôt : un seul toucher suffit.
    await champ.fill('');
    await champ.pressSequentially('118');
    await page.getByRole('button', { name: /commencer/i }).click();
    await expect(page.getByRole('group', { name: 'Noms des notes' })).toBeVisible();
    await expect(page.getByText('(118 à la noire)')).toBeVisible();
  });

  test('en touchant les noms à sa vitesse : la note attend', async ({ page }, info) => {
    await page.goto('/morceaux');
    await regler(page, 'Enfant', 'Clair');
    await importer(page, longuePartition(4));
    await page.getByRole('button', { name: 'Lire d’une traite' }).click();
    const reponse = page.getByLabel('Je réponds');
    // Pas de micro en Enfant, mais ces façons de lire et de jouer sont pour tous.
    await expect(reponse.locator('option')).toHaveText([
      'En touchant les noms, en rythme',
      'En touchant les noms, à ma vitesse',
      'En jouant avec l’app, sans être jugé',
    ]);
    await reponse.selectOption({ label: 'En touchant les noms, à ma vitesse' });
    await expect(page.getByText('Note 1 sur 11')).toBeVisible();
    const noms = page.getByRole('group', { name: 'Noms des notes' });
    const toucher = (nom: string) => noms.getByRole('button', { name: nom }).click();

    await toucher('la');
    await expect(page.getByText('Pas la, essaie encore.')).toBeVisible();
    await toucher('sol');
    await expect(page.getByText('Note 2 sur 11')).toBeVisible();
    // Un chiffre répond aussi, sauf dans le champ du tempo.
    await page.keyboard.press('5');
    await expect(page.getByText('Note 3 sur 11')).toBeVisible();
    const notes = page.locator('app-rythme-ecrit svg .vf-stavenote');
    await expect(notes.nth(0)).toHaveClass(/est-ratee/);
    await expect(notes.nth(1)).toHaveClass(/est-jouee/);
    await expect(notes.nth(2)).toHaveClass(/est-courante/);
    await page.screenshot({ path: `e2e/captures/${info.project.name}/morceau-libre.png` });
    for (const nom of ['sol', 'la', 'si', 'la', 'sol', 'si', 'la', 'la', 'sol']) await toucher(nom);
    await expect(page.locator('.retour')).toContainText('Passage réussi !');
    await expect(page.locator('.retour')).toContainText(
      '10 sur 11 du premier coup. À revoir : sol3.',
    );
    await expect(noms).toHaveCount(0);
    await capturer(page, 'morceau-libre-fin', info.project.name);

    await page.getByRole('button', { name: 'Refaire' }).click();
    await page.getByLabel('Tempo (à la noire)').fill('');
    await page.getByLabel('Tempo (à la noire)').pressSequentially('55');
    await expect(page.getByText('Note 1 sur 11')).toBeVisible();
    await page.getByRole('button', { name: 'Toute la partition' }).click();
    await expect(page.getByRole('button', { name: /Mesures 1 à 4\s*, réussi/ })).toBeVisible();
  });

  test('au micro, la partition avance à chaque note juste', async ({ page }, info) => {
    await installerInstrument(page);
    await page.goto('/reglages');
    await page.getByLabel('Je joue').selectOption({ label: 'De la trompette en si♭' });
    await expect(page.getByLabel('Je veux entendre')).toContainText('Mon instrument');
    await page.goto('/morceaux');
    await importer(page, partition('Trompette'));
    await page.getByRole('button', { name: 'Mesures 1 à 4', exact: true }).click();
    await page.getByLabel('Je réponds').selectOption({ label: 'Au micro, à ma vitesse' });
    await capturer(page, 'morceau-micro-pret', info.project.name);
    await page.getByRole('button', { name: 'Activer le micro' }).click();
    await expect(page.getByText('Note 1 sur 11')).toBeVisible();

    // Sons réels de la trompette, un ton sous la note écrite.
    const [SOL, LA, SI] = [65, 67, 69];
    await souffler(page, SOL);
    await expect(page.getByText('Note 2 sur 11')).toBeVisible();
    // La même note qui dure ne compte pas deux fois ; un coup de langue, si.
    await expect(page.getByText('Oui ! Rejoue-la.')).toBeVisible();
    await page.waitForTimeout(800);
    await expect(page.getByText('Note 2 sur 11')).toBeVisible();
    await rejouer(page, page.getByText('Note 3 sur 11'));
    await rejouer(page, page.getByText('Note 4 sur 11'));

    // Une fausse note se dit, et se rattrape.
    await souffler(page, SI);
    await expect(page.getByText('J’entends si3…')).toBeVisible();
    await page.waitForTimeout(600);
    await souffler(page, LA);
    await expect(page.getByText('Note 5 sur 11')).toBeVisible();
    const notes = page.locator('app-rythme-ecrit svg .vf-stavenote');
    await expect(notes.nth(0)).toHaveClass(/est-jouee/);
    await expect(notes.nth(3)).toHaveClass(/est-ratee/);
    await expect(notes.nth(4)).toHaveClass(/est-courante/);
    await page.screenshot({ path: `e2e/captures/${info.project.name}/morceau-micro-jeu.png` });

    // Sans quoi le la qui sonne encore compterait pour la note suivante, un la aussi.
    await seTaire(page);
    await page.getByRole('button', { name: 'Passer cette note' }).click();
    await expect(page.getByText('C’était si3, piston 2.')).toBeVisible();
    for (const [i, midi] of [LA, SOL, SI, LA, LA, SOL].entries()) {
      await expect(page.getByText(`Note ${i + 6} sur 11`)).toBeVisible();
      await seTaire(page);
      await souffler(page, midi);
    }
    await expect(page.locator('.retour')).toContainText('Passage réussi !');
    await expect(page.locator('.retour')).toContainText('9 sur 11 du premier coup.');
    await expect(page.locator('.retour')).toContainText(
      'À revoir : la3, pistons 1-2 ; si3, piston 2.',
    );
    await expect(page.getByText('Le micro est coupé.')).toBeVisible();
    await capturer(page, 'morceau-micro-fin', info.project.name);
    await page.getByRole('button', { name: 'Toute la partition' }).click();
    await expect(page.getByRole('button', { name: /Mesures 1 à 4\s*, réussi/ })).toBeVisible();
  });

  test('en chantant, à son octave ; micro refusé ; absent en Enfant', async ({ page }, info) => {
    await installerInstrument(page);
    await page.goto('/morceaux');
    await regler(page, 'Ado', 'Sombre');
    await importer(page, longuePartition(4));
    await capturer(page, 'morceau-entier-sombre', info.project.name);
    await page.getByRole('button', { name: 'Jouer au micro' }).click();
    await page.getByRole('button', { name: 'Activer le micro' }).click();
    await souffler(page, 67 - 12);
    await expect(page.getByText('Note 2 sur 11')).toBeVisible();
    await page.screenshot({
      path: `e2e/captures/${info.project.name}/morceau-micro-sombre.png`,
    });
    await page.getByRole('button', { name: 'Arrêter' }).click();
    await page.evaluate(() => {
      navigator.mediaDevices.getUserMedia = () =>
        Promise.reject(new DOMException('non', 'NotAllowedError'));
    });
    await page.getByRole('button', { name: 'Activer le micro' }).click();
    await expect(page.getByRole('alert')).toContainText('n’est pas autorisé');

    await regler(page, 'Enfant', 'Clair');
    await expect(page.getByRole('button', { name: 'Lire d’une traite' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Jouer au micro' })).toHaveCount(0);
  });

  test('demande la partie quand il y en a plusieurs', async ({ page }, info) => {
    await page.goto('/morceaux');
    await regler(page, 'Ado', 'Sombre');
    await importer(page, partition('Trompette 1', 'Trompette 2'));
    await expect(page.getByText('quelle est ta partie ?')).toBeVisible();
    await capturer(page, 'morceaux-parties-sombre', info.project.name);
    await page.getByRole('button', { name: 'Trompette 2' }).click();
    await expect(page.getByText('Trompette 2', { exact: true })).toBeVisible();
    await page.getByRole('button', { name: 'Mesures 1 à 4' }).click();
    await expect(page.locator('app-rythme-ecrit svg .vf-stavenote')).toHaveCount(11);
    await capturer(page, 'morceau-passage-sombre', info.project.name);
    await page.goto('/morceaux');
    await expect(page.getByRole('link', { name: 'Travailler' })).toBeVisible();
    await capturer(page, 'morceaux-liste-sombre', info.project.name);
  });

  test('explique un fichier refusé et un morceau absent', async ({ page }) => {
    await page.goto('/morceaux');
    await importer(page, '%PDF-1.7', 'partition.pdf');
    await expect(page.getByRole('alert')).toContainText('n’est pas une partition MusicXML');
    await page.goto('/morceaux/inconnu');
    await expect(page.getByRole('heading', { name: 'Morceau introuvable' })).toBeVisible();
  });
});
