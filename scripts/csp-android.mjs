// L'APK sert ses fichiers sans nginx, donc sans en-têtes : la même CSP passe par une balise.
// Lancé par `cap copy` et `cap sync` (crochet capacitor:copy:after).
import { readFileSync, writeFileSync } from 'node:fs';

const lire = (chemin) => readFileSync(new URL(chemin, import.meta.url), 'utf8');
const page = new URL('../android/app/src/main/assets/public/index.html', import.meta.url);

const csp = lire('../deploiement/en-tetes-securite.conf')
  .match(/^add_header Content-Security-Policy "([^"]*)"/m)?.[1]
  // Ignorée dans une balise ; l'application Android n'est de toute façon pas encadrable.
  .replace(/;\s*frame-ancestors [^;]*/, '');
const html = readFileSync(page, 'utf8');
if (!csp || !html.includes('<head>')) throw new Error('CSP non ajoutée à l’application Android.');
if (!html.includes('http-equiv="Content-Security-Policy"')) {
  writeFileSync(
    page,
    html.replace('<head>', `<head><meta http-equiv="Content-Security-Policy" content="${csp}">`),
  );
}
