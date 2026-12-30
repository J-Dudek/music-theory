import { expect, Locator, Page } from '@playwright/test';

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

/** Nombre de lignes d'une table de l'appareil. */
export function compterLignes(page: Page, table: 'seances' | 'enCours'): Promise<number> {
  return page.evaluate(
    (nom) =>
      new Promise<number>((resoudre, rejeter) => {
        const ouverture = indexedDB.open('solfa');
        ouverture.onerror = () => rejeter(ouverture.error);
        ouverture.onsuccess = () => {
          const compte = ouverture.result.transaction(nom).objectStore(nom).count();
          compte.onsuccess = () => {
            ouverture.result.close();
            resoudre(compte.result);
          };
        };
      }),
    table,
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

/** Importe une sauvegarde où ces étapes sont réussies ; laisse sur la page des réglages. */
export async function importerSeances(page: Page, lecons: readonly string[]): Promise<void> {
  await page.goto('/reglages');
  await page.getByLabel('Importer une sauvegarde').setInputFiles({
    name: 'sauvegarde.json',
    mimeType: 'application/json',
    buffer: Buffer.from(
      JSON.stringify({
        format: 'solfa',
        version: 1,
        exporteeLe: 0,
        profil: {},
        seances: lecons.map((leconId, i) => ({
          id: `s${i}`,
          leconId,
          debutMs: (i + 1) * 1_000,
          dureeS: 60,
          versionContenu: 1,
          resultats: Array(10).fill({
            type: 'nommer-note',
            resultat: { score: 1, competences: [{ id: 'note:sol:67', reussi: true }] },
          }),
        })),
      }),
    ),
  });
  await expect(page.getByRole('status')).toContainText(String(lecons.length));
}

type Fenetre = Window & {
  solfaSouffler?: (hz: number | null) => void;
  solfaLangue?: () => void;
  solfaDepartMs?: number;
  solfaPhrase?: (notes: { hz: number; ms: number; dureeMs: number }[]) => void;
};

/** Fixe le tirage des questions : la même graine donne la même séance. */
export async function fixerTirage(page: Page, graine: number): Promise<void> {
  await page.addInitScript((tirage) => {
    const tirer = crypto.getRandomValues.bind(crypto);
    crypto.getRandomValues = <T extends ArrayBufferView | null>(t: T): T => {
      if (t instanceof Uint32Array) {
        t.fill(tirage);
        return t;
      }
      return tirer(t as never) as T;
    };
  }, graine);
}

/** Passe à la suite, que la question suivante arrive seule ou attende « Continuer ». */
export async function continuer(page: Page): Promise<void> {
  const bouton = page.getByRole('button', { name: 'Continuer' });
  if (await bouton.isVisible()) await bouton.click();
  else await page.keyboard.press('Enter');
}

/** Après la dernière question : passe les erreurs à revoir s'il y en a. */
export async function allerAuBilan(page: Page): Promise<void> {
  const bilan = page.getByRole('button', { name: 'Voir le bilan' });
  const fin = page.locator('.fin h2');
  await expect(bilan.or(fin)).toBeVisible();
  if (await bilan.isVisible()) await bilan.click();
  await expect(fin).toBeVisible();
}

/**
 * Les clics du métronome sont des oscillateurs programmés d'avance : le premier donne le départ,
 * gardé dans `solfaDepartMs`. À appeler avant d'ouvrir la page.
 */
export async function noterDepart(page: Page): Promise<void> {
  await page.addInitScript(() => {
    const { start } = OscillatorNode.prototype;
    let dernierMs = -Infinity;
    OscillatorNode.prototype.start = function (this: OscillatorNode, quand = 0) {
      const maintenant = performance.now();
      if (quand > 0 && maintenant - dernierMs > 200) {
        (window as Fenetre).solfaDepartMs = maintenant + (quand - this.context.currentTime) * 1000;
      }
      if (quand > 0) dernierMs = maintenant;
      return start.call(this, quand);
    };
  });
}

/** Touche la zone de frappe à ces instants, comptés depuis le premier clic. */
export const toucherEnRythme = (page: Page, instantsMs: readonly number[]) =>
  page.evaluate((instants) => {
    const depart = (window as Fenetre).solfaDepartMs ?? performance.now();
    for (const ms of instants) {
      setTimeout(
        () => {
          const appui = new PointerEvent('pointerdown', { bubbles: true, cancelable: true });
          // Comme un vrai toucher, daté par le matériel : une machine chargée ne le retarde pas.
          Object.defineProperty(appui, 'timeStamp', { value: depart + ms });
          document.querySelector('app-zone-frappe .zone')?.dispatchEvent(appui);
        },
        depart + ms - performance.now(),
      );
    }
  }, instantsMs);

/** Remplace le micro par un instrument que le test joue, et fixe le tirage des notes. */
export async function installerInstrument(page: Page, graine = 1): Promise<void> {
  await fixerTirage(page, graine);
  await noterDepart(page);
  await page.addInitScript(() => {
    navigator.mediaDevices.getUserMedia = async () => {
      const contexte = new AudioContext();
      await contexte.resume();
      const source = contexte.createOscillator();
      const volume = contexte.createGain();
      const sortie = contexte.createMediaStreamDestination();
      volume.gain.value = 0;
      source.connect(volume).connect(sortie);
      source.start();
      (window as Fenetre).solfaSouffler = (hz) => {
        volume.gain.value = hz === null ? 0 : 0.4;
        if (hz !== null) source.frequency.value = hz;
      };
      // Un coup de langue : 40 ms de creux, trop court pour passer pour un silence.
      (window as Fenetre).solfaLangue = () => {
        const t = contexte.currentTime;
        volume.gain.setValueAtTime(0.02, t);
        volume.gain.setValueAtTime(0.4, t + 0.04);
      };
      // Une phrase calée sur le premier clic de l'app, dans l'horloge audio : au temps près.
      (window as Fenetre).solfaPhrase = (notes) => {
        const depart = (window as Fenetre).solfaDepartMs ?? performance.now();
        const zero = contexte.currentTime + (depart - performance.now()) / 1000;
        for (const { hz, ms, dureeMs } of notes) {
          const t = zero + ms / 1000;
          source.frequency.setValueAtTime(hz, t);
          volume.gain.setValueAtTime(0.4, t);
          volume.gain.setValueAtTime(0, t + dureeMs / 1000);
        }
      };
      return sortie.stream;
    };
  });
}

export const souffler = (page: Page, midi: number | null) =>
  page.evaluate(
    (hz) => (window as Fenetre).solfaSouffler?.(hz),
    midi === null ? null : 440 * 2 ** ((midi - 69) / 12),
  );

/**
 * Un coup de langue, répété s'il passe entre deux lectures : une machine chargée en saute.
 * `vu` dit que l'app l'a entendu.
 */
export async function rejouer(page: Page, vu: Locator): Promise<void> {
  await expect(async () => {
    await page.evaluate(() => (window as Fenetre).solfaLangue?.());
    await expect(vu).toBeVisible({ timeout: 1_500 });
  }).toPass({ timeout: 10_000 });
}

/** Le souffle s'arrête, et l'app l'a remarqué : la note suivante sera bien une nouvelle note. */
export async function seTaire(page: Page): Promise<void> {
  await souffler(page, null);
  await expect(page.getByText('Je t’écoute…')).toBeVisible();
}

/** Joue une phrase en rythme ; `ms` compte depuis le premier clic. À appeler dès le départ. */
export const jouerPhrase = (
  page: Page,
  notes: readonly { midi: number; ms: number; dureeMs: number }[],
) =>
  page.evaluate(
    (liste) => (window as Fenetre).solfaPhrase?.(liste),
    notes.map(({ midi, ms, dureeMs }) => ({ hz: 440 * 2 ** ((midi - 69) / 12), ms, dureeMs })),
  );
