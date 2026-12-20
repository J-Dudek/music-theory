// Rend public/icones/solfa.svg en PNG pour le manifeste, iOS et Android. À relancer si
// l'icône change.
import { readFileSync } from 'node:fs';
import { chromium } from '@playwright/test';

const racine = new URL('../', import.meta.url);
const source = readFileSync(new URL('public/icones/solfa.svg', racine), 'utf8');
const VERT = /fill="(#[0-9a-f]{6})"/i.exec(source)?.[1] ?? '#017f31';
// Les variantes « pleine page » laissent le système arrondir ou découper l'icône.
const pleinePage = source.replace(' rx="112"', '');
// Icône adaptative Android : la note seule, dans les 72 dp centraux d'un carré de 108 dp.
const premierPlan = source
  .replace('viewBox="0 0 512 512"', 'viewBox="-128 -128 768 768"')
  .replace(/<rect id="fond"[^>]*\/>/, '');
// Écran de démarrage : la note sur le vert, au centre.
const demarrage = (l, h) => {
  const cote = Math.min(l, h) * 0.45;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${l} ${h}"><rect width="${l}" height="${h}" fill="${VERT}"/><svg x="${(l - cote) / 2}" y="${(h - cote) / 2}" width="${cote}" height="${cote}" viewBox="0 0 512 512">${pleinePage
    .replace(/^<svg[^>]*>/, '')
    .replace('</svg>', '')}</svg></svg>`;
};

const res = 'android/app/src/main/res/';
const densites = { mdpi: 1, hdpi: 1.5, xhdpi: 2, xxhdpi: 3, xxxhdpi: 4 };
const ecrans = {
  mdpi: [320, 480],
  hdpi: [480, 800],
  xhdpi: [720, 1280],
  xxhdpi: [960, 1600],
  xxxhdpi: [1280, 1920],
};

const rendus = [
  { fichier: 'public/icones/solfa-192.png', l: 192, svg: source },
  { fichier: 'public/icones/solfa-512.png', l: 512, svg: source },
  { fichier: 'public/icones/solfa-maskable-512.png', l: 512, svg: pleinePage },
  { fichier: 'public/icones/apple-touch-icon.png', l: 180, svg: pleinePage },
];
for (const [densite, f] of Object.entries(densites)) {
  const dossier = `${res}mipmap-${densite}/`;
  rendus.push(
    { fichier: `${dossier}ic_launcher.png`, l: 48 * f, svg: source },
    { fichier: `${dossier}ic_launcher_round.png`, l: 48 * f, svg: pleinePage, rond: true },
    { fichier: `${dossier}ic_launcher_foreground.png`, l: 108 * f, svg: premierPlan },
  );
  const [l, h] = ecrans[densite];
  rendus.push(
    { fichier: `${res}drawable-port-${densite}/splash.png`, l, h, svg: demarrage(l, h) },
    { fichier: `${res}drawable-land-${densite}/splash.png`, l: h, h: l, svg: demarrage(h, l) },
  );
}
rendus.push({ fichier: `${res}drawable/splash.png`, l: 480, h: 320, svg: demarrage(480, 320) });

const navigateur = await chromium.launch();
try {
  for (const { fichier, l, h = l, svg, rond = false } of rendus) {
    const page = await navigateur.newPage({ viewport: { width: l, height: h } });
    await page.setContent(
      `<style>html,body{margin:0;background:transparent}div{width:${l}px;height:${h}px;overflow:hidden;border-radius:${rond ? '50%' : '0'}}svg{display:block;width:${l}px;height:${h}px}</style><div>${svg}</div>`,
    );
    await page.screenshot({ path: new URL(fichier, racine).pathname, omitBackground: true });
    await page.close();
    console.log(`${fichier} (${l}×${h})`);
  }
} finally {
  await navigateur.close();
}
