// Assemble la fonction « classement » : elle corrige avec le même code que l'application.
// À lancer avant `appwrite push functions`.
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

// esbuild est déjà là, avec le build d'Angular.
const { build } = createRequire(createRequire(import.meta.url).resolve('@angular/build'))(
  'esbuild',
);
const dossier = fileURLToPath(new URL('../appwrite/functions/classement/', import.meta.url));

await build({
  entryPoints: [`${dossier}src/main.js`],
  outfile: `${dossier}dist/main.js`,
  bundle: true,
  platform: 'node',
  target: 'node22',
  format: 'esm',
  external: ['node-appwrite'],
  logLevel: 'info',
});
