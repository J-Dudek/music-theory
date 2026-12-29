// Sert le build de production, pour tester le service worker (ng serve ne le fournit pas).
import { createReadStream, readFileSync, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { extname, join, normalize, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const racine = fileURLToPath(new URL('../dist/solfa/browser/', import.meta.url));
const port = Number(process.argv[2] ?? 4301);

// Mêmes en-têtes de sécurité qu'en production : une violation de la CSP se voit dès les tests.
const enTetesSecurite = Object.fromEntries(
  [
    ...readFileSync(
      new URL('../deploiement/en-tetes-securite.conf', import.meta.url),
      'utf8',
    ).matchAll(/^add_header ([\w-]+) "([^"]*)"/gm),
  ].map(([, nom, valeur]) => [nom, valeur]),
);
const types = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json',
  '.webmanifest': 'application/manifest+json',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.mp3': 'audio/mpeg',
  '.woff2': 'font/woff2',
  '.txt': 'text/plain; charset=utf-8',
};

function fichierDe(url) {
  const chemin = normalize(join(racine, decodeURIComponent(new URL(url, 'http://x').pathname)));
  if (!chemin.startsWith(racine.endsWith(sep) ? racine : racine + sep)) return null;
  try {
    if (statSync(chemin).isFile()) return chemin;
  } catch {
    // Route de l'application : c'est index.html qui répond.
  }
  // Même repli que nginx : un fichier manquant est une vraie erreur.
  return /\.(js|css|json|mp3|png|svg|txt|woff2)$/i.test(chemin) ? null : join(racine, 'index.html');
}

createServer((requete, reponse) => {
  const fichier = fichierDe(requete.url ?? '/');
  if (!fichier) {
    reponse.writeHead(404).end();
    return;
  }
  reponse.writeHead(200, {
    ...enTetesSecurite,
    'Content-Type': types[extname(fichier)] ?? 'application/octet-stream',
    'Cache-Control': 'no-cache',
  });
  createReadStream(fichier).pipe(reponse);
}).listen(port, () => console.log(`Build servi sur http://localhost:${port}`));
