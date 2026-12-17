import { describe, expect, it } from 'vitest';
import { verifierContenu } from './verifier';

type Json = Record<string, unknown>;
const ex = (type: string, params: Json, nombre: number): Json => ({ type, params, nombre });
const lecon = (id: string, nouveaute: string | null, exercices: Json[]): Json => ({
  id,
  titre: 'Une leçon',
  nouveaute,
  intro: [],
  exercices,
});
const nommer = (notes: string[], nombre: number) =>
  ex('nommer-note', { cle: 'sol', notes }, nombre);

function niveauValide(): Json {
  return {
    id: 'n1',
    titre: 'Cinq notes',
    unites: [
      {
        id: 'n1-u1',
        titre: 'Le repère sol',
        lecons: [
          lecon('n1-u1-l1', 'note:sol:67', [
            ex('placer-note', { cle: 'sol', notes: ['sol3'], positions: { min: -2, max: 4 } }, 8),
          ]),
          lecon('n1-u1-l2', 'note:mi:64', [nommer(['sol3', 'mi3'], 10)]),
          lecon('n1-u1-l3', null, [
            nommer(['sol3', 'mi3'], 6),
            ex(
              'placer-note',
              { cle: 'sol', notes: ['mi3', 'sol3'], positions: { min: -2, max: 4 } },
              4,
            ),
          ]),
        ],
        bilan: { id: 'n1-u1-bilan', titre: 'Bilan', exercices: [nommer(['sol3', 'mi3'], 12)] },
      },
    ],
    defi: { id: 'n1-defi', titre: 'Défi', exercices: [nommer(['sol3', 'mi3'], 16)] },
  };
}

const verifier = (niveaux: unknown[]) => verifierContenu(niveaux, { graines: 20 });
const messages = (niveaux: unknown[]) => verifier(niveaux).map((e) => `${e.chemin} : ${e.message}`);

describe('verifierContenu', () => {
  it('accepte un niveau correct', () => {
    expect(verifier([niveauValide()])).toEqual([]);
  });

  it('signale une structure invalide, avec son chemin', () => {
    const n = niveauValide();
    delete n['titre'];
    expect(messages([n])).toEqual([expect.stringMatching(/^n1 › titre : /)]);
  });

  it('exige de 3 à 5 leçons par unité', () => {
    const n = niveauValide() as { unites: { lecons: unknown[] }[] };
    n.unites[0]?.lecons.pop();
    expect(messages([n])).toEqual([expect.stringMatching(/^n1 › unites\.0\.lecons : /)]);
  });

  it('exige de 8 à 12 exercices par leçon', () => {
    const n = niveauValide() as { unites: { lecons: { exercices: Json[] }[] }[] };
    (n.unites[0]?.lecons[1]?.exercices[0] as Json)['nombre'] = 7;
    expect(messages([n])).toEqual(['n1-u1-l2 : 7 exercices ; une leçon en compte de 8 à 12.']);
  });

  it('signale un identifiant en double', () => {
    const n = niveauValide() as { unites: { lecons: Json[] }[] };
    (n.unites[0]?.lecons[2] as Json)['id'] = 'n1-u1-l1';
    expect(messages([n])).toContain('n1-u1-l1 : identifiant déjà utilisé.');
  });

  it('refuse une compétence pas encore enseignée', () => {
    const n = niveauValide() as { unites: { lecons: { exercices: Json[] }[] }[] };
    n.unites[0]?.lecons[2]?.exercices.push(nommer(['sol3', 'fa3'], 1));
    (n.unites[0]?.lecons[2]?.exercices[0] as Json)['nombre'] = 5;
    expect(messages([n])).toEqual([
      'n1-u1-l3 › exercice 3 : note:fa:65 n’a pas encore été enseignée.',
    ]);
  });

  it('refuse une nouveauté déjà enseignée ou absente des exercices', () => {
    const n = niveauValide() as { unites: { lecons: Json[] }[] };
    (n.unites[0]?.lecons[2] as Json)['nouveaute'] = 'note:mi:64';
    expect(messages([n])).toContain('n1-u1-l3 : note:mi:64 a déjà été enseignée.');

    const m = niveauValide() as { unites: { lecons: Json[] }[] };
    (m.unites[0]?.lecons[2] as Json)['nouveaute'] = 'note:la:69';
    expect(messages([m])).toContain('n1-u1-l3 : la nouveauté note:la:69 n’est pas exercée.');
  });

  it('suit l’ordre des niveaux : ce qui est appris au niveau 1 sert au niveau 2', () => {
    const n2 = {
      id: 'n2',
      titre: 'Suite',
      unites: [
        {
          id: 'n2-u1',
          titre: 'Révision',
          lecons: ['l1', 'l2', 'l3'].map((l) =>
            lecon(`n2-u1-${l}`, null, [nommer(['sol3', 'mi3'], 8)]),
          ),
          bilan: { id: 'n2-u1-bilan', titre: 'Bilan', exercices: [nommer(['sol3', 'mi3'], 8)] },
        },
      ],
      defi: { id: 'n2-defi', titre: 'Défi', exercices: [nommer(['sol3', 'mi3'], 8)] },
    };
    expect(verifier([niveauValide(), n2])).toEqual([]);
    expect(messages([n2])).toContain(
      'n2-u1-l1 › exercice 1 : note:sol:67 n’a pas encore été enseignée.',
    );
  });

  it('signale une note illisible', () => {
    const n = niveauValide() as { unites: { lecons: { exercices: Json[] }[] }[] };
    (n.unites[0]?.lecons[1]?.exercices[0] as Json)['params'] = {
      cle: 'sol',
      notes: ['sol3', 'h3'],
    };
    expect(messages([n])).toEqual([
      expect.stringMatching(/^n1-u1-l2 › exercice 1 : Note illisible/),
    ]);
  });

  it('refuse un exercice « nommer » avec un seul nom possible', () => {
    const n = niveauValide() as { unites: { lecons: { exercices: Json[] }[] }[] };
    (n.unites[0]?.lecons[1]?.exercices[0] as Json)['params'] = {
      cle: 'sol',
      notes: ['mi3', 'mi4'],
    };
    expect(messages([n])).toContain(
      'n1-u1-l2 › exercice 1 : il faut au moins deux noms différents, sinon la réponse est donnée.',
    );
  });

  it('tire des questions sur de nombreuses graines et signale celles qui échouent', () => {
    const n = niveauValide() as { defi: { exercices: Json[] } };
    n.defi.exercices = [
      ex(
        'choisir-rythme',
        { chiffrage: '4/4', mesures: 1, figures: ['ronde'], tempos: [60], choix: 2 },
        4,
      ),
    ];
    expect(messages([n])).toContain(
      'n1-defi › exercice 1 : graine 0 : Ces figures ne donnent pas assez de rythmes différents.',
    );
  });

  it('vérifie les illustrations des écrans de théorie', () => {
    const n = niveauValide() as { unites: { lecons: Json[] }[] };
    (n.unites[0]?.lecons[0] as Json)['intro'] = [
      {
        titre: 'La noire',
        texte: ['Une noire dure un temps.'],
        illustration: { type: 'rythme', chiffrage: '4/4', figures: ['noire', 'noire', 'noire'] },
      },
      {
        titre: 'Le sol',
        texte: ['Il tourne autour de la 2e ligne.'],
        illustration: { type: 'notes', cle: 'sol', notes: ['sol3', 'x'] },
      },
    ];
    expect(messages([n])).toEqual([
      'n1-u1-l1 › écran 1 : la mesure 1 est incomplète.',
      'n1-u1-l1 › écran 2 : Note illisible : « x ».',
    ]);
  });

  it('signale une mesure qui déborde et laisse passer un écran sans illustration', () => {
    const n = niveauValide() as { unites: { lecons: Json[] }[] };
    (n.unites[0]?.lecons[0] as Json)['intro'] = [
      { titre: 'Sans image', texte: ['Juste du texte.'] },
      {
        titre: 'Trop long',
        texte: ['Ça déborde.'],
        illustration: { type: 'rythme', chiffrage: '2/4', figures: ['blanche', 'noire'] },
      },
    ];
    expect(messages([n])).toEqual(['n1-u1-l1 › écran 2 : la mesure 2 est incomplète.']);
    (n.unites[0]?.lecons[0] as Json)['intro'] = [
      {
        titre: 'Trop long',
        texte: ['Ça déborde.'],
        illustration: { type: 'rythme', chiffrage: '2/4', figures: ['noire', 'blanche'] },
      },
    ];
    expect(messages([n])).toEqual(['n1-u1-l1 › écran 1 : la mesure 1 déborde.']);
    (n.unites[0]?.lecons[0] as Json)['intro'] = [
      {
        titre: 'Juste',
        texte: ['Deux noires.'],
        illustration: { type: 'rythme', chiffrage: '2/4', figures: ['noire', 'noire'] },
      },
    ];
    expect(messages([n])).toEqual([]);
  });

  it('nomme un niveau sans identifiant par son rang', () => {
    expect(messages([null])).toEqual([expect.stringMatching(/^niveau 1 : /)]);
    const n = niveauValide();
    delete n['id'];
    expect(messages([n])).toEqual([expect.stringMatching(/^niveau 1 › id : /)]);
  });

  it('lit le chiffrage et refuse un chiffrage impossible', () => {
    const n = niveauValide() as { defi: { exercices: Json[] } };
    n.defi.exercices = [
      ex('frapper-rythme', { chiffrage: '3/5', mesures: 1, figures: ['noire'], tempos: [60] }, 2),
    ];
    expect(messages([n])).toEqual(['n1-defi › exercice 1 : Chiffrage impossible : 3/5.']);
  });
});
