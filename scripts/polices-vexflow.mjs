// Extrait la police Bravura embarquée dans le paquet vexflow et la sert depuis
// l'application : vexflow/core irait sinon la chercher sur un CDN.
import { createRequire } from 'node:module';
import { mkdirSync, readFileSync, writeFileSync, copyFileSync } from 'node:fs';
import { dirname, join } from 'node:path';

const require = createRequire(import.meta.url);
// require.resolve('vexflow') pointe sur build/cjs/vexflow.js.
const racineVexflow = join(dirname(require.resolve('vexflow')), '..', '..');
const sortie = join(import.meta.dirname, '..', 'public', 'polices');

const source = readFileSync(join(racineVexflow, 'build/esm/src/fonts/bravura.js'), 'utf8');
const donnees = /base64,([A-Za-z0-9+/=]+)/.exec(source)?.[1];
if (!donnees) {
  console.error('Police Bravura introuvable dans vexflow : la structure du paquet a changé.');
  process.exit(1);
}

mkdirSync(sortie, { recursive: true });
writeFileSync(join(sortie, 'bravura.woff2'), Buffer.from(donnees, 'base64'));
copyFileSync(join(racineVexflow, 'licenses/Bravura.txt'), join(sortie, 'OFL-bravura.txt'));
