import { Client, Query, TablesDB, Users } from 'node-appwrite';

const BASE = 'solfa';
const PAR_PAGE = 100;

/**
 * Efface le compte qui appelle, ses séances, ses profils (le sien et ceux des enfants) et sa place au
 * classement. La clé vient de l'exécution (éphémère, limitée aux droits déclarés) : aucune clé d'API n'est stockée.
 */
export default async ({ req, res, error }) => {
  const utilisateurId = req.headers['x-appwrite-user-id'];
  if (!utilisateurId) return res.json({ erreur: 'Connexion requise.' }, 401);

  const client = new Client()
    .setEndpoint(process.env.APPWRITE_FUNCTION_API_ENDPOINT)
    .setProject(process.env.APPWRITE_FUNCTION_PROJECT_ID)
    .setKey(req.headers['x-appwrite-key']);
  const tables = new TablesDB(client);

  try {
    for (;;) {
      const { rows } = await tables.listRows({
        databaseId: BASE,
        tableId: 'seances',
        queries: [Query.equal('proprietaire', utilisateurId), Query.limit(PAR_PAGE)],
      });
      if (rows.length === 0) break;
      for (const r of rows) {
        await tables.deleteRow({ databaseId: BASE, tableId: 'seances', rowId: r.$id });
      }
    }
    // Profils des enfants que l'adulte avait choisi de synchroniser.
    for (;;) {
      const { rows } = await tables.listRows({
        databaseId: BASE,
        tableId: 'profils',
        queries: [Query.equal('proprietaire', utilisateurId), Query.limit(PAR_PAGE)],
      });
      if (rows.length === 0) break;
      for (const r of rows) {
        await tables.deleteRow({ databaseId: BASE, tableId: 'profils', rowId: r.$id });
      }
    }
    try {
      await tables.deleteRow({ databaseId: BASE, tableId: 'profils', rowId: utilisateurId });
    } catch (e) {
      if (e.code !== 404) throw e;
    }
    for (const tableId of ['joueurs', 'parties']) {
      try {
        await tables.deleteRow({ databaseId: BASE, tableId, rowId: utilisateurId });
      } catch (e) {
        if (e.code !== 404) throw e;
      }
    }
    await new Users(client).delete({ userId: utilisateurId });
    return res.json({ supprime: true });
  } catch (e) {
    error(String(e));
    return res.json({ erreur: 'Suppression interrompue, à relancer.' }, 500);
  }
};
