// Validation du contenu pédagogique (src/content/).
// Phase 0 : aucun contenu encore ; on vérifie seulement que chaque fichier JSON se lit.
// Les schémas Zod et les règles de progression arrivent avec le contenu (phase 1).
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const racine = join(import.meta.dirname, '..', 'src', 'content');

function fichiersJson(dossier) {
  if (!existsSync(dossier)) return [];
  return readdirSync(dossier, { withFileTypes: true }).flatMap((entree) => {
    const chemin = join(dossier, entree.name);
    if (entree.isDirectory()) return fichiersJson(chemin);
    return entree.name.endsWith('.json') ? [chemin] : [];
  });
}

const fichiers = fichiersJson(racine);
let erreurs = 0;
for (const fichier of fichiers) {
  try {
    JSON.parse(readFileSync(fichier, 'utf8'));
  } catch (e) {
    erreurs++;
    console.error(`${fichier} : ${e.message}`);
  }
}

console.log(`Contenu : ${fichiers.length} fichier(s) JSON, ${erreurs} erreur(s).`);
process.exit(erreurs > 0 ? 1 : 0);
