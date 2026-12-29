// Test d'accès croisé, contre le vrai serveur : un compte ne lit ni ne touche les données
// d'un autre. Crée deux comptes jetables, puis les supprime. La clé d'API (droits
// users.read/write, rows.read/write, execution.write) se lit dans .env, jamais commité.
import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';

const config = JSON.parse(
  readFileSync(new URL('../appwrite/appwrite.config.json', import.meta.url)),
);
try {
  process.loadEnvFile();
} catch {
  // Pas de .env : la variable peut venir de l'environnement.
}
const CLE = process.env.APPWRITE_CLE_TEST;
if (!CLE) {
  console.error('APPWRITE_CLE_TEST manque (voir .env.example).');
  process.exit(2);
}
const AVEC_FONCTION = process.argv.includes('--avec-suppression');

async function appel(chemin, { methode = 'GET', corps, cle, session } = {}) {
  const reponse = await fetch(`${config.endpoint}${chemin}`, {
    method: methode,
    headers: {
      'content-type': 'application/json',
      'x-appwrite-project': config.projectId,
      ...(cle ? { 'x-appwrite-key': cle } : {}),
      ...(session ? { 'x-appwrite-session': session } : {}),
    },
    body: corps === undefined ? undefined : JSON.stringify(corps),
  });
  const texte = await reponse.text();
  return { statut: reponse.status, corps: texte ? JSON.parse(texte) : null };
}

const lignes = (table) => `/tablesdb/solfa/tables/${table}/rows`;
let echecs = 0;
function verifier(nom, ok, detail = '') {
  console.log(`${ok ? '✓' : '✗'} ${nom}${ok ? '' : `  ${detail}`}`);
  if (!ok) echecs++;
}
const refuse = ({ statut }) => statut === 401 || statut === 404;

async function creerCompte(nom) {
  const id = `test-${randomUUID().slice(0, 8)}`;
  const u = await appel('/users', {
    methode: 'POST',
    cle: CLE,
    corps: { userId: id, email: `${id}@example.com`, name: nom },
  });
  if (u.statut !== 201)
    throw new Error(`Création de ${nom} : ${u.statut} ${JSON.stringify(u.corps)}`);
  const s = await appel(`/users/${id}/sessions`, { methode: 'POST', cle: CLE });
  if (s.statut !== 201) throw new Error(`Session de ${nom} : ${s.statut}`);
  return { id, session: s.corps.secret };
}

const comptes = [];
const intruses = [];
try {
  const a = await creerCompte('A');
  const b = await creerCompte('B');
  comptes.push(a, b);
  const seanceId = randomUUID();
  const perms = (u, ...droits) => droits.map((d) => `${d}("user:${u.id}")`);

  const creee = await appel(lignes('seances'), {
    methode: 'POST',
    session: a.session,
    corps: {
      rowId: seanceId,
      data: {
        proprietaire: a.id,
        leconId: 'n0-u1-l1',
        debutMs: Date.now(),
        dureeS: 60,
        versionContenu: 1,
        resultats: '[]',
      },
      permissions: perms(a, 'read', 'delete'),
    },
  });
  verifier(
    'A crée une séance',
    creee.statut === 201,
    `${creee.statut} ${JSON.stringify(creee.corps)}`,
  );
  const profilA = await appel(lignes('profils'), {
    methode: 'POST',
    session: a.session,
    corps: {
      rowId: a.id,
      data: { modifieLe: 1, donnees: '{}' },
      permissions: perms(a, 'read', 'update', 'delete'),
    },
  });
  verifier('A crée son profil', profilA.statut === 201, `${profilA.statut}`);

  const enfantId = randomUUID();
  const enfantA = await appel(lignes('profils'), {
    methode: 'POST',
    session: a.session,
    corps: {
      rowId: enfantId,
      data: { modifieLe: 1, donnees: '{"pseudo":"Léa"}', proprietaire: a.id },
      permissions: perms(a, 'read', 'update', 'delete'),
    },
  });
  verifier('A synchronise le profil d’un enfant', enfantA.statut === 201, `${enfantA.statut}`);
  const seanceEnfant = await appel(lignes('seances'), {
    methode: 'POST',
    session: a.session,
    corps: {
      rowId: randomUUID(),
      data: {
        proprietaire: a.id,
        profilId: enfantId,
        leconId: 'n0-u1-l1',
        debutMs: Date.now(),
        dureeS: 60,
        versionContenu: 1,
        resultats: '[]',
      },
      permissions: perms(a, 'read', 'delete'),
    },
  });
  verifier(
    'A envoie une séance de cet enfant',
    seanceEnfant.statut === 201,
    `${seanceEnfant.statut} ${JSON.stringify(seanceEnfant.corps)}`,
  );

  const luParA = await appel(`${lignes('seances')}/${seanceId}`, { session: a.session });
  verifier('A relit sa séance', luParA.statut === 200, `${luParA.statut}`);
  const modifParA = await appel(`${lignes('seances')}/${seanceId}`, {
    methode: 'PATCH',
    session: a.session,
    corps: { data: { dureeS: 1 } },
  });
  verifier(
    'A ne peut pas modifier sa séance (journal en ajout seul)',
    refuse(modifParA),
    `${modifParA.statut}`,
  );

  verifier(
    'B ne lit pas la séance de A',
    refuse(await appel(`${lignes('seances')}/${seanceId}`, { session: b.session })),
  );
  const listeB = await appel(lignes('seances'), { session: b.session });
  verifier(
    'B ne voit aucune séance de A dans la liste',
    listeB.statut === 200 && !listeB.corps.rows.some((r) => r.$id === seanceId),
    `${listeB.statut}`,
  );
  verifier(
    'B ne modifie pas la séance de A',
    refuse(
      await appel(`${lignes('seances')}/${seanceId}`, {
        methode: 'PATCH',
        session: b.session,
        corps: { data: { dureeS: 1 } },
      }),
    ),
  );
  verifier(
    'B ne supprime pas la séance de A',
    refuse(
      await appel(`${lignes('seances')}/${seanceId}`, { methode: 'DELETE', session: b.session }),
    ),
  );
  verifier(
    'B ne lit pas le profil de A',
    refuse(await appel(`${lignes('profils')}/${a.id}`, { session: b.session })),
  );
  verifier(
    'B ne lit pas le profil de l’enfant de A',
    refuse(await appel(`${lignes('profils')}/${enfantId}`, { session: b.session })),
  );
  const enfantsVusParB = await appel(
    `${lignes('profils')}?queries[]=${encodeURIComponent(
      JSON.stringify({ method: 'equal', attribute: 'proprietaire', values: [a.id] }),
    )}`,
    { session: b.session },
  );
  verifier(
    'B ne trouve pas les enfants de A en cherchant par propriétaire',
    enfantsVusParB.statut === 200 && enfantsVusParB.corps.rows.length === 0,
    `${enfantsVusParB.statut} ${JSON.stringify(enfantsVusParB.corps)}`,
  );
  const ecraseB = await appel(`${lignes('profils')}/${a.id}`, {
    methode: 'PUT',
    session: b.session,
    corps: {
      data: { modifieLe: 2, donnees: '{"pirate":true}' },
      permissions: perms(b, 'read', 'update'),
    },
  });
  verifier('B n’écrase pas le profil de A', ecraseB.statut >= 400, `${ecraseB.statut}`);
  const donneB = await appel(lignes('seances'), {
    methode: 'POST',
    session: b.session,
    corps: {
      rowId: randomUUID(),
      data: {
        proprietaire: b.id,
        leconId: 'x',
        debutMs: 0,
        dureeS: 1,
        versionContenu: 1,
        resultats: '[]',
      },
      permissions: perms(a, 'read'),
    },
  });
  verifier(
    'B ne peut pas donner des droits au compte de A',
    donneB.statut >= 400,
    `${donneB.statut}`,
  );
  // Montrer une ligne à tous reste permis : l'application reconnaît les siennes au droit de lecture
  // du compte. Essayé sur « profils », que personne ne lit sans en être le propriétaire désigné.
  const intruseId = randomUUID();
  intruses.push(intruseId);
  const intruse = await appel(lignes('profils'), {
    methode: 'POST',
    session: b.session,
    corps: {
      rowId: intruseId,
      data: { modifieLe: 1, donnees: '{}', proprietaire: a.id },
      permissions: ['read("users")'],
    },
  });
  const vueParA = await appel(`${lignes('profils')}/${intruseId}`, { session: a.session });
  verifier(
    `Une ligne de B montrée à tous (${intruse.statut}) ne porte pas le droit de lecture de A`,
    intruse.statut >= 400 ||
      (Array.isArray(vueParA.corps.$permissions) &&
        !vueParA.corps.$permissions.includes(`read("user:${a.id}")`)),
    `${intruse.statut} ${JSON.stringify(vueParA.corps)}`,
  );
  const relue = await appel(`${lignes('seances')}/${seanceId}`, { session: a.session });
  verifier(
    'La séance de A porte son droit de lecture',
    relue.corps.$permissions?.includes(`read("user:${a.id}")`),
    JSON.stringify(relue.corps),
  );
  const anonyme = await appel(lignes('seances'));
  verifier(
    'Sans session, rien n’est lisible',
    refuse(anonyme) || (anonyme.statut === 200 && anonyme.corps.rows.length === 0),
    `${anonyme.statut}`,
  );

  // Le classement ne passe que par son arbitre : aucun accès direct, pas même à sa ligne.
  for (const table of ['joueurs', 'parties']) {
    const lecture = await appel(lignes(table), { session: a.session });
    verifier(
      `A ne lit pas la table ${table}`,
      refuse(lecture) || (lecture.statut === 200 && lecture.corps.rows.length === 0),
      `${lecture.statut}`,
    );
  }
  const triche = await appel(lignes('joueurs'), {
    methode: 'POST',
    session: a.session,
    corps: {
      rowId: a.id,
      data: { surnom: 'Tricheur', pointsSemaine: 9999, pointsTotal: 9999 },
      permissions: perms(a, 'read', 'update'),
    },
  });
  verifier('A ne s’écrit pas un score', refuse(triche), `${triche.statut}`);
  const arbitre = async (demande) => {
    const { statut, corps } = await appel('/functions/classement/executions', {
      methode: 'POST',
      session: a.session,
      corps: { async: false, method: 'POST', body: JSON.stringify(demande) },
    });
    return { statut, reponse: corps?.responseBody ? JSON.parse(corps.responseBody) : corps };
  };
  const lu = await arbitre({ action: 'lire' });
  verifier(
    'L’arbitre répond, et A n’est pas inscrit',
    lu.reponse?.joueur === null && Boolean(lu.reponse?.toujours),
    `${lu.statut} ${JSON.stringify(lu.reponse)}`,
  );
  const inventee = await arbitre({ action: 'terminer', partie: randomUUID(), reponses: [] });
  verifier(
    'L’arbitre refuse une partie inventée',
    inventee.reponse?.erreur === 'partie-inconnue',
    `${inventee.statut} ${JSON.stringify(inventee.reponse)}`,
  );

  if (AVEC_FONCTION) {
    const usurpation = await appel('/functions/supprimer-compte/executions', {
      methode: 'POST',
      session: a.session,
      corps: { async: false, method: 'POST', headers: { 'x-appwrite-user-id': b.id } },
    });
    verifier(
      'A ne peut pas supprimer un compte en se faisant passer pour B',
      usurpation.statut === 400,
      `${usurpation.statut}`,
    );
    const execution = await appel('/functions/supprimer-compte/executions', {
      methode: 'POST',
      session: a.session,
      corps: { async: false, method: 'POST' },
    });
    verifier(
      'A supprime son compte par la fonction',
      execution.statut === 201 && execution.corps.responseStatusCode === 200,
      `${execution.statut} ${execution.corps?.responseStatusCode} ${execution.corps?.responseBody ?? ''}`,
    );
    verifier(
      'Le compte de A n’existe plus',
      (await appel(`/users/${a.id}`, { cle: CLE })).statut === 404,
    );
    verifier(
      'Le compte de B existe toujours',
      (await appel(`/users/${b.id}`, { cle: CLE })).statut === 200,
    );
    verifier(
      'La séance de A n’existe plus',
      (await appel(`${lignes('seances')}/${seanceId}`, { cle: CLE })).statut === 404,
    );
    verifier(
      'Le profil de l’enfant de A n’existe plus',
      (await appel(`${lignes('profils')}/${enfantId}`, { cle: CLE })).statut === 404,
    );
  }
} catch (e) {
  console.error(e);
  echecs++;
} finally {
  for (const id of intruses) {
    await appel(`${lignes('profils')}/${id}`, { methode: 'DELETE', cle: CLE });
  }
  for (const { id } of comptes) {
    const rows = await appel(
      `${lignes('seances')}?queries[]=${encodeURIComponent(JSON.stringify({ method: 'equal', attribute: 'proprietaire', values: [id] }))}`,
      { cle: CLE },
    );
    for (const r of rows.corps?.rows ?? []) {
      await appel(`${lignes('seances')}/${r.$id}`, { methode: 'DELETE', cle: CLE });
    }
    await appel(`${lignes('profils')}/${id}`, { methode: 'DELETE', cle: CLE });
    await appel(`/users/${id}`, { methode: 'DELETE', cle: CLE });
  }
}
console.log(
  echecs === 0 ? '\nAccès croisé : tout est cloisonné.' : `\n${echecs} vérification(s) en échec.`,
);
process.exit(echecs === 0 ? 0 : 1);
