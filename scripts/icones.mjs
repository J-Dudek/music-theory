// Rend public/icones/solfa.svg en PNG pour le manifeste et iOS. À relancer si l'icône change.
import { readFileSync } from 'node:fs';
import { chromium } from '@playwright/test';

const dossier = new URL('../public/icones/', import.meta.url);
const source = readFileSync(new URL('solfa.svg', dossier), 'utf8');
// Les variantes « pleine page » laissent le système arrondir ou découper l'icône.
const pleinePage = source.replace(' rx="112"', '');

const rendus = [
  { fichier: 'solfa-192.png', taille: 192, svg: source },
  { fichier: 'solfa-512.png', taille: 512, svg: source },
  { fichier: 'solfa-maskable-512.png', taille: 512, svg: pleinePage },
  { fichier: 'apple-touch-icon.png', taille: 180, svg: pleinePage },
];

const navigateur = await chromium.launch();
try {
  for (const { fichier, taille, svg } of rendus) {
    const page = await navigateur.newPage({ viewport: { width: taille, height: taille } });
    await page.setContent(
      `<style>html,body{margin:0;background:transparent}svg{display:block;width:${taille}px;height:${taille}px}</style>${svg}`,
    );
    await page.screenshot({ path: new URL(fichier, dossier).pathname, omitBackground: true });
    await page.close();
    console.log(`${fichier} (${taille} px)`);
  }
} finally {
  await navigateur.close();
}
