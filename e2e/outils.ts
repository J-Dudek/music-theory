import { expect, Page } from '@playwright/test';

export type Mode = 'Clair' | 'Sombre';
export type NomAmbiance = 'Enfant' | 'Ado' | 'Adulte';

function profilEnregistre(page: Page): Promise<string | null> {
  return page.evaluate(
    () =>
      new Promise<string | null>((resoudre) => {
        const ouverture = indexedDB.open('solfa');
        ouverture.onerror = () => resoudre(null);
        ouverture.onsuccess = () => {
          const base = ouverture.result;
          if (!base.objectStoreNames.contains('profils')) {
            base.close();
            resoudre(null);
            return;
          }
          const lecture = base.transaction('profils').objectStore('profils').get('local');
          lecture.onsuccess = () => {
            const p = lecture.result as { ambiance: string; mode: string } | undefined;
            resoudre(p ? `${p.ambiance}/${p.mode}` : null);
            base.close();
          };
        };
      }),
  );
}

/** Règle ambiance et couleurs dans les réglages, puis revient à la page de départ. */
export async function regler(page: Page, ambiance: NomAmbiance, mode: Mode): Promise<void> {
  const retour = page.url();
  await page.goto('/reglages');
  await page.getByLabel('Ambiance', { exact: true }).selectOption({ label: ambiance });
  await page.getByLabel('Couleurs').selectOption({ label: mode });
  await expect
    .poll(() => profilEnregistre(page))
    .toBe(`${ambiance.toLowerCase()}/${mode.toLowerCase()}`);
  await page.goto(retour);
}

/** Captures de vérification, à regarder avant de conclure ; elles ne sont pas versionnées. */
export async function capturer(page: Page, nom: string, projet: string): Promise<void> {
  await page.screenshot({ path: `e2e/captures/${projet}/${nom}.png`, fullPage: true });
}
