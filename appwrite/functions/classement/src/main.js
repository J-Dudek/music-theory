import { randomInt, randomUUID } from 'node:crypto';
import { Client, TablesDB } from 'node-appwrite';
import { arbitrer } from '../../../../src/app/domaine/jeux/arbitre';
import { MODULE_CLE_DE_FA, NIVEAUX } from '../../../../src/content/parcours';
import { depotAppwrite } from './depot';

const GRAINE_MAX = 2 ** 31 - 1;

/**
 * Arbitre du classement. Le joueur est celui de la session, écrit par le serveur et non par
 * l'application ; la clé vient de l'exécution (éphémère, limitée aux droits déclarés).
 */
export default async ({ req, res, error }) => {
  const id = req.headers['x-appwrite-user-id'];
  if (!id) return res.json({ erreur: 'connexion-requise' }, 401);

  let demande;
  try {
    demande = JSON.parse(req.bodyText);
  } catch {
    return res.json({ erreur: 'demande-invalide' }, 400);
  }
  const client = new Client()
    .setEndpoint(process.env.APPWRITE_FUNCTION_API_ENDPOINT)
    .setProject(process.env.APPWRITE_FUNCTION_PROJECT_ID)
    .setKey(req.headers['x-appwrite-key']);
  try {
    return res.json(
      await arbitrer(id, demande, {
        depot: depotAppwrite(new TablesDB(client)),
        maintenant: () => Date.now(),
        graine: () => randomInt(GRAINE_MAX),
        jeton: () => randomUUID(),
        niveaux: NIVEAUX,
        module: MODULE_CLE_DE_FA,
      }),
    );
  } catch (e) {
    error(e instanceof Error ? (e.stack ?? e.message) : JSON.stringify(e));
    return res.json({ erreur: 'panne' }, 500);
  }
};
