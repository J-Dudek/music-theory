import { chromium, FullConfig } from '@playwright/test';

/**
 * Au premier chargement, le serveur de dev découvre les dépendances des écrans et recharge la
 * page : la navigation d'un test qui tombe à ce moment est interrompue. On fait ce tour avant.
 */
export default async function prechauffer(config: FullConfig): Promise<void> {
  const base = config.projects.find((p) => p.name === 'pc')?.use.baseURL;
  if (!base) return;
  const navigateur = await chromium.launch();
  const page = await navigateur.newPage();
  for (const chemin of ['/', '/reglages', '/progres', '/etape/n0-u1-l1', '/essai/exercices']) {
    await page.goto(base + chemin, { waitUntil: 'networkidle' });
  }
  await navigateur.close();
}
