import { describe, expect, it } from 'vitest';
import type { NiveauJson } from '../contenu/schemas';
import type { Question } from '../exercices/registre';
import { arbitrer, Contexte, jourAParis } from './arbitre';
import {
  compterPoints,
  etapesEnseignees,
  libelleSurnom,
  POINTS_MAX,
  surnomDe,
  surnomValable,
  SURNOMS_ADJECTIFS,
  SURNOMS_NOMS,
} from './classement';
import { corrigerRapide, ReponseRapide } from './defi';
import { DepotEnMemoire } from './depot-memoire';
import { sensEntre } from '../exercices/monte-descend/monte-descend';
import { positionDe } from '../exercices/toucher-ligne/toucher-ligne';

const nommer = (notes: string[]) => ({
  type: 'nommer-note',
  nombre: 5,
  params: { cle: 'sol', notes },
});
const lecon = (id: string, notes: string[]) => ({
  id,
  titre: id,
  nouveaute: '',
  intro: [],
  exercices: [nommer(notes)],
});
const niveau = (id: string, notes: string[]) =>
  ({
    id,
    titre: id,
    unites: [
      {
        id: `${id}-u1`,
        titre: '',
        lecons: [lecon(`${id}-l1`, notes)],
        bilan: lecon(`${id}-b`, notes),
      },
    ],
    defi: lecon(`${id}-d`, notes),
  }) as unknown as NiveauJson;
const NIVEAUX = [niveau('n0', ['sol3', 'mi3']), niveau('n1', ['sol3', 'mi3', 'do3', 'la3'])];
const MODULE = niveau('f1', ['fa2', 'do2']);

/** La bonne réponse, comme la trouverait un élève qui sait tout. */
function bonne(q: Question): ReponseRapide {
  switch (q.type) {
    case 'nommer-note':
      return { nom: q.note.nom, alteration: q.note.alteration };
    case 'clavier':
      return q.variante === 'vers-clavier' ? { touche: q.note.midi } : { nom: q.note.nom };
    case 'monte-descend':
      return { sens: sensEntre(q.premiere, q.seconde, q.cle) };
    case 'toucher-ligne':
      return { position: positionDe(q.genre, q.numero) };
    case 'valeurs':
    case 'lire-intervalle':
    case 'symbole':
      return { choix: q.bonne };
    default:
      throw new Error(`Type inattendu : ${q.type}`);
  }
}

/** Jeudi 24 décembre 2026, 10 h à Paris. */
const MATIN = Date.UTC(2026, 11, 24, 9);
const JOUR_MS = 86_400_000;

function banc() {
  const depot = new DepotEnMemoire();
  let ms = MATIN;
  let graine = 1;
  const contexte: Contexte = {
    depot,
    maintenant: () => ms,
    graine: () => graine++,
    jeton: () => `jeton-${graine++}`,
    niveaux: NIVEAUX,
    module: MODULE,
  };
  const demander = (id: string, demande: unknown) => arbitrer(id, demande, contexte);
  const inscrire = (id: string, numero: number, etapes = 3) =>
    demander(id, {
      action: 'inscrire',
      surnom: { nom: 0, adjectif: 0, numero },
      etapes,
      cleDeFa: 0,
    });
  const commencer = async (id: string, etapes = 3) => {
    const r = await demander(id, { action: 'commencer', etapes, cleDeFa: 0 });
    if (!('questions' in r)) throw new Error(JSON.stringify(r));
    return r;
  };
  /** Une partie d'une minute, avec ce nombre de bonnes réponses. */
  const jouer = async (id: string, justes: number, etapes = 3) => {
    const { partie, questions } = await commencer(id, etapes);
    ms += 60_000;
    return demander(id, {
      action: 'terminer',
      partie,
      reponses: questions.slice(0, justes).map(bonne),
    });
  };
  return { depot, demander, inscrire, commencer, jouer, avancer: (d: number) => (ms += d) };
}

describe('surnoms', () => {
  it('se composent de mots choisis d’avance : rien de personnel ni d’insultant', () => {
    expect(libelleSurnom({ nom: 0, adjectif: 0, numero: 7 })).toBe(
      `${SURNOMS_NOMS[0]} ${SURNOMS_ADJECTIFS[0]} 7`,
    );
    for (let g = 0; g < 200; g++) expect(surnomValable(surnomDe(g))).toBe(true);
    expect(
      new Set(Array.from({ length: 200 }, (_, g) => libelleSurnom(surnomDe(g)))).size,
    ).toBeGreaterThan(150);
  });

  it('refuse tout ce qui n’est pas dans les listes', () => {
    for (const s of [
      null,
      'Julien',
      {},
      { nom: 0, adjectif: 0 },
      { nom: -1, adjectif: 0, numero: 1 },
      { nom: 0, adjectif: 999, numero: 1 },
      { nom: 0, adjectif: 0, numero: 1.5 },
      { nom: 0, adjectif: 0, numero: 1000 },
      { nom: '__proto__', adjectif: 0, numero: 1 },
    ])
      expect(surnomValable(s)).toBe(false);
  });
});

describe('compterPoints', () => {
  const q = { type: 'toucher-ligne', genre: 'ligne', numero: 2 } as const;
  const juste = { position: 2 };
  const faux = { position: 0 };
  const cent = Array<Question>(100).fill(q);

  it('compte les bonnes réponses', () => {
    expect(compterPoints(cent, [juste, faux, juste], 60_000)).toBe(2);
    expect(compterPoints(cent, [], 60_000)).toBe(0);
  });

  it('ne compte pas plus de réponses que le temps écoulé n’en permet', () => {
    expect(compterPoints(cent, Array(100).fill(juste), 5_000)).toBe(5);
    expect(compterPoints(cent, Array(100).fill(juste), 60_000)).toBe(POINTS_MAX);
    // Rallonger la partie ne donne pas plus de points.
    expect(compterPoints(cent, Array(100).fill(juste), 600_000)).toBe(POINTS_MAX);
  });

  it('répondre au hasard à toute vitesse coûte du temps', () => {
    const reponses = Array.from({ length: 100 }, (_, i) => (i % 5 === 4 ? juste : faux));
    expect(compterPoints(cent, reponses, 60_000)).toBeLessThan(10);
  });

  it('ignore les réponses en trop ou mal formées', () => {
    expect(compterPoints([q], [juste, juste, juste], 60_000)).toBe(1);
    expect(compterPoints(cent, [null, 3, 'x', [], {}, juste], 60_000)).toBe(1);
  });
});

describe('corrigerRapide', () => {
  it('refuse une réponse vide, quel que soit le type', () => {
    const questions: Question[] = [
      { type: 'toucher-ligne', genre: 'ligne', numero: 1 },
      { type: 'symbole', sens: 'lire', symbole: 'forte', choix: ['forte', 'piano'], bonne: 0 },
    ];
    for (const q of questions) {
      expect(corrigerRapide(q, {})).toBe(false);
      expect(corrigerRapide(q, bonne(q))).toBe(true);
    }
    expect(corrigerRapide({ type: 'pulsation' } as unknown as Question, { choix: 0 })).toBe(false);
  });
});

describe('étapes enseignées', () => {
  it('suivent l’ordre du parcours et disent le niveau en cours', () => {
    expect(etapesEnseignees(NIVEAUX, MODULE, { etapes: 0, cleDeFa: 0 })).toMatchObject({
      niveau: 0,
      exercices: [],
    });
    expect(etapesEnseignees(NIVEAUX, MODULE, { etapes: 3, cleDeFa: 1 })).toMatchObject({
      niveau: 1,
    });
    expect(etapesEnseignees(NIVEAUX, MODULE, { etapes: 3, cleDeFa: 1 }).exercices).toHaveLength(4);
    expect(etapesEnseignees(NIVEAUX, MODULE, { etapes: 999, cleDeFa: 999 })).toMatchObject({
      niveau: 1,
    });
  });
});

describe('le jour de l’arbitre', () => {
  it('change à minuit à Paris, été comme hiver', () => {
    const j = Date.UTC(2026, 11, 24) / JOUR_MS;
    expect(jourAParis(Date.UTC(2026, 11, 23, 22, 59))).toBe(j - 1);
    expect(jourAParis(Date.UTC(2026, 11, 23, 23, 0))).toBe(j);
    expect(jourAParis(Date.UTC(2026, 6, 1, 22, 0))).toBe(Date.UTC(2026, 6, 2) / JOUR_MS);
  });
});

describe('arbitre', () => {
  it('compte une partie jouée jusqu’au bout', async () => {
    const b = banc();
    await b.inscrire('a', 1);
    expect(await b.jouer('a', 12)).toEqual({ points: 12, meilleur: 12, essaisRestants: 4 });
    expect(b.depot.joueurs.get('a')).toMatchObject({
      pointsTotal: 12,
      pointsSemaine: 12,
      niveau: 1,
    });
  });

  it('garde le meilleur essai du jour, additionne les jours, repart le lundi', async () => {
    const b = banc();
    await b.inscrire('a', 1);
    await b.jouer('a', 12);
    await b.jouer('a', 8);
    expect(await b.jouer('a', 15)).toMatchObject({ points: 15, meilleur: 15 });
    expect(b.depot.joueurs.get('a')).toMatchObject({ pointsTotal: 15, pointsSemaine: 15 });
    b.avancer(JOUR_MS);
    await b.jouer('a', 10);
    expect(b.depot.joueurs.get('a')).toMatchObject({ pointsTotal: 25, pointsSemaine: 25 });
    b.avancer(3 * JOUR_MS);
    await b.jouer('a', 5);
    expect(b.depot.joueurs.get('a')).toMatchObject({ pointsTotal: 30, pointsSemaine: 5 });
  });

  it('un score envoyé par le client est ignoré', async () => {
    const b = banc();
    await b.inscrire('a', 1);
    const { partie, questions } = await b.commencer('a');
    b.avancer(60_000);
    await b.demander('a', {
      action: 'terminer',
      partie,
      points: 9_999,
      questions: questions.slice(0, 1),
      reponses: [bonne(questions[0] as Question)],
    });
    expect(b.depot.joueurs.get('a')?.pointsTotal).toBe(1);
  });

  it('une partie inventée, rejouée ou volée ne rapporte rien', async () => {
    const b = banc();
    await b.inscrire('a', 1);
    await b.inscrire('b', 2);
    const refus = { erreur: 'partie-inconnue' };
    expect(await b.demander('a', { action: 'terminer', partie: 'x', reponses: [] })).toEqual(refus);
    const { partie, questions } = await b.commencer('a');
    b.avancer(60_000);
    const fin = { action: 'terminer', partie, reponses: questions.slice(0, 5).map(bonne) };
    expect(await b.demander('b', fin)).toEqual(refus);
    expect(await b.demander('a', fin)).toMatchObject({ points: 5 });
    expect(await b.demander('a', fin)).toEqual(refus);
    expect(b.depot.joueurs.get('a')?.pointsTotal).toBe(5);
  });

  it('deux envois simultanés de la même partie ne comptent qu’une fois', async () => {
    const b = banc();
    await b.inscrire('a', 1);
    const { partie, questions } = await b.commencer('a');
    b.avancer(60_000);
    const fin = { action: 'terminer', partie, reponses: questions.slice(0, 5).map(bonne) };
    const issues = await Promise.all([b.demander('a', fin), b.demander('a', fin)]);
    expect(issues.filter((i) => 'points' in i)).toHaveLength(1);
  });

  it('commencer une autre partie annule la précédente : pas de parties en parallèle', async () => {
    const b = banc();
    await b.inscrire('a', 1);
    const premiere = await b.commencer('a', 6);
    const seconde = await b.commencer('a', 6);
    expect(seconde.questions).not.toEqual(premiere.questions);
    b.avancer(60_000);
    expect(
      await b.demander('a', { action: 'terminer', partie: premiere.partie, reponses: [] }),
    ).toEqual({ erreur: 'partie-inconnue' });
  });

  it('refuse une réponse trop tardive, et borne une réponse trop rapide', async () => {
    const b = banc();
    await b.inscrire('a', 1);
    const lente = await b.commencer('a');
    b.avancer(90_000);
    expect(
      await b.demander('a', {
        action: 'terminer',
        partie: lente.partie,
        reponses: lente.questions.map(bonne),
      }),
    ).toEqual({ erreur: 'trop-tard' });
    const eclair = await b.commencer('a');
    b.avancer(2_000);
    expect(
      await b.demander('a', {
        action: 'terminer',
        partie: eclair.partie,
        reponses: eclair.questions.map(bonne),
      }),
    ).toMatchObject({ points: 2 });
  });

  it('limite les essais du jour, et les rend le lendemain', async () => {
    const b = banc();
    await b.inscrire('a', 1);
    for (let i = 0; i < 5; i++) await b.commencer('a');
    const encore = { action: 'commencer', etapes: 3, cleDeFa: 0 };
    expect(await b.demander('a', encore)).toEqual({ erreur: 'essais-epuises' });
    b.avancer(JOUR_MS);
    expect(await b.demander('a', encore)).toHaveProperty('questions');
  });

  it('ne laisse pas redescendre de niveau pour des questions plus faciles', async () => {
    const b = banc();
    await b.inscrire('a', 1, 3);
    await b.jouer('a', 3, 0);
    expect(b.depot.joueurs.get('a')).toMatchObject({ niveau: 1, etapes: 3 });
    const { questions } = await b.commencer('a', 0);
    expect(questions[0]?.type).toBe('nommer-note');
  });

  it('exige une inscription, avec un surnom libre et une seule fois', async () => {
    const b = banc();
    expect(await b.demander('a', { action: 'commencer', etapes: 1, cleDeFa: 0 })).toEqual({
      erreur: 'non-inscrit',
    });
    expect(await b.inscrire('a', 1)).toHaveProperty('joueur');
    expect(await b.inscrire('b', 1)).toEqual({ erreur: 'surnom-pris' });
    expect(await b.inscrire('a', 9)).toEqual({ erreur: 'deja-inscrit' });
  });

  it('quitter efface tout', async () => {
    const b = banc();
    await b.inscrire('a', 1);
    await b.commencer('a');
    expect(await b.demander('a', { action: 'quitter' })).toEqual({ parti: true });
    expect(b.depot.joueurs.size + b.depot.parties.size).toBe(0);
  });

  it('refuse les demandes mal formées', async () => {
    const b = banc();
    await b.inscrire('a', 1);
    for (const d of [
      null,
      'x',
      [],
      {},
      { action: 'gagner' },
      { action: 'commencer', etapes: -1, cleDeFa: 0 },
      { action: 'commencer', etapes: '3', cleDeFa: 0 },
      { action: 'commencer', etapes: 3 },
      { action: 'inscrire', surnom: 'Bob', etapes: 0, cleDeFa: 0 },
      { action: 'terminer', partie: 3, reponses: [] },
      { action: 'terminer', partie: 'x', reponses: 'tout' },
    ])
      expect(await b.demander('a', d)).toEqual({ erreur: 'demande-invalide' });
  });

  it('classe par semaine et depuis toujours, en global et par niveau', async () => {
    const b = banc();
    // a, b, c au niveau 1 ; d au niveau 0.
    for (const [id, n, etapes] of [
      ['a', 1, 3],
      ['b', 2, 3],
      ['c', 3, 3],
      ['d', 4, 1],
    ] as const)
      await b.inscrire(id, n, etapes);
    await b.jouer('a', 20);
    b.avancer(7 * JOUR_MS);
    await b.jouer('b', 10);
    await b.jouer('c', 10);
    await b.jouer('d', 12, 1);
    const vue = await b.demander('b', { action: 'lire' });
    if (!('semaine' in vue)) throw new Error('vue attendue');
    expect(vue.joueur).toEqual({
      surnom: libelleSurnom({ nom: 0, adjectif: 0, numero: 2 }),
      niveau: 1,
    });
    expect(vue.toujours.global.lignes.map((l) => [l.rang, l.points, l.moi])).toEqual([
      [1, 20, false],
      [2, 12, false],
      [3, 10, true],
      [3, 10, false],
    ]);
    expect(vue.semaine.global.lignes.map((l) => l.points)).toEqual([12, 10, 10]);
    expect(vue.toujours.niveau?.lignes.map((l) => l.points)).toEqual([20, 10, 10]);
    // Deux joueurs seulement cette semaine à ce niveau : pas de classement.
    expect(vue.semaine.niveau).toEqual({ joueurs: 2, lignes: [], moi: null });
    // Aucun identifiant de compte ne sort.
    expect(JSON.stringify(vue)).not.toMatch(/"id"|proprietaire/);
  });

  it('dit son rang à qui n’est pas dans les premiers, et montre le global sans inscription', async () => {
    const b = banc();
    for (let i = 0; i < 25; i++) {
      await b.inscrire(`j${i}`, i);
      await b.jouer(`j${i}`, 30 - i);
    }
    const vue = await b.demander('j24', { action: 'lire' });
    if (!('semaine' in vue)) throw new Error('vue attendue');
    expect(vue.semaine.global.lignes).toHaveLength(20);
    expect(vue.semaine.global.moi).toMatchObject({ rang: 25, points: 6, moi: true });
    const visiteur = await b.demander('inconnu', { action: 'lire' });
    expect(visiteur).toMatchObject({
      joueur: null,
      semaine: { niveau: null, global: { joueurs: 25 } },
    });
  });
});
