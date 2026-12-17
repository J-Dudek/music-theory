import { Page } from '@playwright/test';

export type Mode = 'Clair' | 'Sombre';
export type NomAmbiance = 'Enfant' | 'Ado' | 'Adulte';

export async function regler(page: Page, ambiance: NomAmbiance, mode: Mode): Promise<void> {
  await page.getByLabel('Ambiance').selectOption({ label: ambiance });
  await page.getByLabel('Couleurs').selectOption({ label: mode });
}

/** Captures de vérification, à regarder avant de conclure ; elles ne sont pas versionnées. */
export async function capturer(page: Page, nom: string, projet: string): Promise<void> {
  await page.screenshot({ path: `e2e/captures/${projet}/${nom}.png`, fullPage: true });
}
