import { Query } from 'node-appwrite';

const BASE = { databaseId: 'solfa' };
const JOUEURS = { ...BASE, tableId: 'joueurs' };
const PARTIES = { ...BASE, tableId: 'parties' };

const introuvable = (e) => e?.code === 404;
const existeDeja = (e) => e?.code === 409;

async function ouNull(ligne) {
  try {
    return await ligne;
  } catch (e) {
    if (introuvable(e)) return null;
    throw e;
  }
}

const joueurDe = (r) => ({
  id: r.$id,
  surnom: r.surnom,
  niveau: r.niveau,
  etapes: r.etapes,
  cleDeFa: r.cleDeFa,
  jour: r.jour,
  essais: r.essais,
  pointsJour: r.pointsJour,
  semaine: r.semaine,
  pointsSemaine: r.pointsSemaine,
  pointsTotal: r.pointsTotal,
});

const colonne = ({ semaine }) => (semaine === null ? 'pointsTotal' : 'pointsSemaine');
const conditions = ({ semaine, niveau }) => [
  ...(semaine === null ? [] : [Query.equal('semaine', semaine)]),
  ...(niveau === null ? [] : [Query.equal('niveau', niveau)]),
];

/** Tables sans aucun droit pour les joueurs : seule cette fonction les lit et les écrit. */
export function depotAppwrite(tables) {
  return {
    async joueur(id) {
      const r = await ouNull(tables.getRow({ ...JOUEURS, rowId: id }));
      return r && joueurDe(r);
    },
    async inscrire({ id, ...data }) {
      try {
        await tables.createRow({ ...JOUEURS, rowId: id, data, permissions: [] });
        return 'ok';
      } catch (e) {
        if (existeDeja(e)) return 'surnom-pris';
        throw e;
      }
    },
    async modifier(id, data) {
      await tables.updateRow({ ...JOUEURS, rowId: id, data });
    },
    async effacer(id) {
      await ouNull(tables.deleteRow({ ...PARTIES, rowId: id }));
      await ouNull(tables.deleteRow({ ...JOUEURS, rowId: id }));
    },
    async poserPartie(id, { jeton, debutMs, questions }) {
      const data = { jeton, debutMs, questions: JSON.stringify(questions) };
      await tables.upsertRow({ ...PARTIES, rowId: id, data, permissions: [] });
    },
    async lirePartie(id) {
      const r = await ouNull(tables.getRow({ ...PARTIES, rowId: id }));
      return r && { jeton: r.jeton, debutMs: r.debutMs, questions: JSON.parse(r.questions) };
    },
    async consommerPartie(id) {
      return (await ouNull(tables.deleteRow({ ...PARTIES, rowId: id }))) !== null;
    },
    async premiers(filtre, limite) {
      const { rows } = await tables.listRows({
        ...JOUEURS,
        queries: [
          ...conditions(filtre),
          Query.greaterThan(colonne(filtre), 0),
          Query.orderDesc(colonne(filtre)),
          Query.limit(limite),
        ],
      });
      return rows.map(joueurDe);
    },
    async compter(filtre, plusDe) {
      const { total } = await tables.listRows({
        ...JOUEURS,
        queries: [
          ...conditions(filtre),
          Query.greaterThan(colonne(filtre), plusDe),
          Query.limit(1),
        ],
      });
      return total;
    },
  };
}
