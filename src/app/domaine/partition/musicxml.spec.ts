import { describe, expect, it } from 'vitest';
import { lireNote } from '../notes/hauteur';
import { duree } from '../rythme/duree';
import { decouperEnMesures } from '../rythme/mesure';
import { lireMelodie } from '../rythme/melodie';
import {
  enchainer,
  ErreurPartition,
  lirePartition,
  Noeud,
  passages,
  sonsDuPassage,
} from './musicxml';

type Enfant = Noeud | string;

function n(nom: string, attributs: Record<string, string> = {}, ...enfants: Enfant[]): Noeud {
  return {
    nom,
    attributs,
    texte: enfants.filter((e) => typeof e === 'string').join(''),
    enfants: enfants.filter((e) => typeof e !== 'string'),
  };
}

/** Écrite comme dans le fichier : do du milieu = C4, durée en douzièmes de noire. */
function note(ecrit: string, d: number, ...plus: Noeud[]): Noeud {
  const [, step = '', alter = '', octave = ''] = /^([A-G])([#b]*)(\d)$/.exec(ecrit) ?? [];
  const valeur = alter.startsWith('#') ? alter.length : -alter.length;
  return n(
    'note',
    {},
    n(
      'pitch',
      {},
      n('step', {}, step),
      ...(valeur ? [n('alter', {}, String(valeur))] : []),
      n('octave', {}, octave),
    ),
    n('duration', {}, String(d)),
    ...plus,
  );
}
const silence = (d: number) => n('note', {}, n('rest'), n('duration', {}, String(d)));
const deplacer = (sens: 'backup' | 'forward', d: number) =>
  n(sens, {}, n('duration', {}, String(d)));
const voix = (v: number) => n('voice', {}, String(v));
const accord = n('chord');
const lie = (type: 'start' | 'stop') => n('tie', { type });

function attributs({ quintes = 0, temps = '4', unite = '4', cle = 'G', ligne = '2' } = {}): Noeud {
  return n(
    'attributes',
    {},
    n('divisions', {}, '12'),
    n('key', {}, n('fifths', {}, String(quintes))),
    n('time', {}, n('beats', {}, temps), n('beat-type', {}, unite)),
    n('clef', {}, n('sign', {}, cle), n('line', {}, ligne)),
  );
}

function partition(...mesures: Enfant[][]): Noeud {
  return n(
    'score-partwise',
    {},
    n('movement-title', {}, 'Essai'),
    n('part-list', {}, n('score-part', { id: 'P1' }, n('part-name', {}, 'Trompette'))),
    n(
      'part',
      { id: 'P1' },
      ...mesures.map((contenu, i) => n('measure', { number: String(i + 1) }, ...contenu)),
    ),
  );
}

const premiere = (racine: Noeud) => {
  const [partie] = lirePartition(racine).parties;
  if (!partie) throw new Error('Pas de partie.');
  return partie;
};
const RONDE = 48;
const NOIRE = 12;

describe('lirePartition', () => {
  it('lit titre, parties, armure, mesure et notes écrites', () => {
    const lue = lirePartition(
      partition([
        attributs({ quintes: 1 }),
        note('G4', 24),
        note('F#4', NOIRE),
        silence(6),
        note('C5', 6),
      ]),
    );
    expect(lue.titre).toBe('Essai');
    expect(lue.parties.map((p) => p.nom)).toEqual(['Trompette']);
    expect(lue.parties[0]?.mesures[0]).toMatchObject({
      numero: 1,
      cle: 'sol',
      armure: 1,
      chiffrage: { temps: 4, unite: 4 },
      jouable: true,
      evenements: lireMelodie('sol3:1/2 fa♯3:1/4 -:1/8 do4:1/8'),
    });
  });

  it('garde armure, mesure et divisions d’une mesure à l’autre, jusqu’au changement', () => {
    const { mesures } = premiere(
      partition(
        [attributs(), note('G4', RONDE)],
        [note('A4', RONDE)],
        [attributs({ quintes: -2, temps: '3', cle: 'F', ligne: '4' }), note('F3', 36)],
      ),
    );
    expect(mesures.map((m) => m.armure)).toEqual([0, 0, -2]);
    expect(mesures[2]).toMatchObject({ cle: 'fa', chiffrage: { temps: 3, unite: 4 } });
    expect(mesures.every((m) => m.jouable)).toBe(true);
  });

  it('d’un accord, garde la note du haut ; ignore les petites notes', () => {
    const { mesures } = premiere(
      partition([
        attributs(),
        n('note', {}, n('grace'), ...note('B4', 1).enfants),
        note('E4', RONDE),
        note('G4', RONDE, accord),
        note('C4', RONDE, accord),
      ]),
    );
    expect(mesures[0]?.evenements).toEqual(lireMelodie('sol3:1/1'));
  });

  it('suit une seule voix, même après un retour en arrière', () => {
    const { mesures } = premiere(
      partition([
        attributs(),
        note('G4', 24, voix(1)),
        note('A4', 24, voix(1)),
        deplacer('backup', RONDE),
        note('C4', RONDE, voix(2)),
        deplacer('backup', RONDE),
        note('D4', NOIRE, voix(1)),
      ]),
    );
    expect(mesures[0]?.evenements).toEqual(lireMelodie('sol3:1/2 la3:1/2'));
  });

  it('un saut en avant est un silence', () => {
    const { mesures } = premiere(
      partition([attributs(), note('G4', NOIRE), deplacer('forward', 18), note('A4', 18)]),
    );
    expect(mesures[0]?.evenements).toEqual(lireMelodie('sol3:1/4 -:1/4 -:1/8 la3:3/8'));
    expect(mesures[0]?.jouable).toBe(true);
  });

  it('lit un triolet, refuse un groupe incomplet', () => {
    const triolet = [note('G4', 4), note('A4', 4), note('B4', 4)];
    const { mesures } = premiere(
      partition(
        [attributs(), ...triolet, note('G4', 36)],
        [note('G4', 8), note('A4', 4), note('G4', 36)],
      ),
    );
    expect(mesures[0]?.evenements[0]?.duree).toEqual(duree(1, 12));
    expect(mesures.map((m) => m.jouable)).toEqual([true, false]);
  });

  it('écarte une mesure fausse sans perdre les autres', () => {
    const { mesures } = premiere(
      partition(
        [attributs(), note('G4', RONDE)],
        [note('G4', 24)],
        [note('G4', 60)],
        [note('G4', 45), note('A4', 3)],
        [note('G##4', RONDE)],
        [n('note', {}, n('unpitched'), n('duration', {}, '48'))],
        [n('note', {}, n('rest'))],
        [],
        [note('A4', RONDE)],
      ),
    );
    expect(mesures.map((m) => m.jouable)).toEqual([true, ...Array<boolean>(7).fill(false), true]);
  });

  it('écarte une clé ou un chiffrage que l’app ne sait pas écrire', () => {
    const seule = (a: Noeud) => premiere(partition([a, note('G4', RONDE)])).mesures[0]?.jouable;
    expect(seule(attributs({ cle: 'C', ligne: '3' }))).toBe(false);
    expect(seule(attributs({ temps: '2+2' }))).toBe(false);
    expect(seule(attributs({ quintes: 9 }))).toBe(false);
  });

  it('refuse ce qui n’est pas une partition par parties', () => {
    expect(() => lirePartition(n('html'))).toThrow(ErreurPartition);
    expect(() => lirePartition(n('score-timewise'))).toThrow(ErreurPartition);
    expect(() => lirePartition(n('score-partwise'))).toThrow(ErreurPartition);
  });

  it('prend le titre de l’œuvre à défaut, et numérote les parties sans nom', () => {
    const lue = lirePartition(
      n(
        'score-partwise',
        {},
        n('work', {}, n('work-title', {}, ' Marche ')),
        n('part', { id: 'X' }, n('measure', { number: 'A' }, attributs(), note('G4', RONDE))),
      ),
    );
    expect(lue.titre).toBe('Marche');
    expect(lue.parties[0]?.nom).toBe('Partie 1');
    expect(lue.parties[0]?.mesures[0]?.numero).toBe(1);
  });
});

describe('passages', () => {
  const ronde = [note('G4', RONDE)];

  it('coupe par quatre mesures', () => {
    const p = passages(
      premiere(partition([attributs(), ...ronde], ...Array<Noeud[]>(8).fill(ronde))),
    );
    expect(p.map(({ de, a }) => [de, a])).toEqual([
      [1, 4],
      [5, 8],
      [9, 9],
    ]);
    for (const x of p) expect(decouperEnMesures(x.evenements, x.chiffrage).ok).toBe(true);
  });

  it('saute les mesures écartées et les passages sans note, coupe à un changement', () => {
    const p = passages(
      premiere(
        partition(
          [attributs(), ...ronde],
          [note('G4', 5)],
          ...Array<Noeud[]>(2).fill(ronde),
          [attributs({ quintes: 1 }), ...ronde],
          [attributs({ quintes: 2 }), silence(RONDE)],
        ),
      ),
    );
    expect(p.map(({ de, a, armure }) => [de, a, armure])).toEqual([
      [1, 1, 0],
      [3, 4, 0],
      [5, 5, 1],
    ]);
  });

  it('lie deux mesures, mais pas au-delà du passage ni vers une autre note', () => {
    const tenue = [note('G4', RONDE, lie('start'))];
    const p = passages(
      premiere(
        partition([attributs(), ...tenue], tenue, [note('A4', RONDE, lie('start'))], tenue, ronde),
      ),
    );
    expect(p[0]?.evenements.map((e) => e.type === 'note' && e.lieeASuivante === true)).toEqual([
      true,
      false,
      false,
      false,
    ]);
  });

  it('garde l’anacrouse avec la suite et complète la dernière mesure', () => {
    const p = passages(
      premiere(partition([attributs(), note('D4', NOIRE)], ronde, [note('G4', 36)])),
    );
    expect(p).toHaveLength(1);
    expect(p[0]?.anacrouse).toEqual(duree(1, 4));
    expect(p[0]?.evenements).toEqual(lireMelodie('ré3:1/4 sol3:1/1 sol3:3/4 -:1/4'));
    expect(p[0]?.evenements[0]).toMatchObject({ hauteur: lireNote('ré3') });
  });

  it('une anacrouse seule ne se travaille pas', () => {
    expect(passages(premiere(partition([attributs(), note('D4', NOIRE)])))).toEqual([]);
  });
});

describe('enchainer', () => {
  const ronde = [note('G4', RONDE)];
  const bornes = (p: { de: number; a: number }[]) => p.map(({ de, a }) => [de, a]);

  it('remet bout à bout les passages qui se suivent, liaison comprise', () => {
    const tenue = [note('G4', RONDE, lie('start'))];
    const p = passages(
      premiere(partition([attributs(), ...ronde], ronde, ronde, tenue, ronde, ronde)),
    );
    expect(p).toHaveLength(2);
    const [entier, ...reste] = enchainer(p, []);
    expect(reste).toEqual([]);
    expect(entier).toMatchObject({ de: 1, a: 6 });
    expect(entier?.evenements).toEqual(
      lireMelodie('sol3:1/1 sol3:1/1 sol3:1/1 sol3:1/1~ sol3:1/1 sol3:1/1'),
    );
  });

  it('garde l’anacrouse du début', () => {
    const p = passages(
      premiere(
        partition([attributs(), note('D4', NOIRE)], ...Array<Noeud[]>(5).fill(ronde), [
          note('G4', 36),
        ]),
      ),
    );
    const [entier] = enchainer(p, []);
    expect(entier).toMatchObject({ de: 1, a: 7, anacrouse: duree(1, 4) });
    if (!entier) return;
    expect(decouperEnMesures(entier.evenements, entier.chiffrage, entier).ok).toBe(true);
  });

  it('rend les mesures de silence, mais s’arrête à une mesure écartée ou à un changement', () => {
    const vide = [silence(RONDE)];
    const p = passages(
      premiere(
        partition(
          [attributs(), ...ronde],
          ...Array<Noeud[]>(3).fill(ronde),
          ...Array<Noeud[]>(4).fill(vide),
          ronde,
          [note('G4', 5)],
          ronde,
          [attributs({ quintes: 1 }), ...ronde],
        ),
      ),
    );
    expect(bornes(p)).toEqual([
      [1, 4],
      [9, 9],
      [11, 11],
      [12, 12],
    ]);
    const blocs = enchainer(p, [10]);
    expect(bornes(blocs)).toEqual([
      [1, 9],
      [11, 11],
      [12, 12],
    ]);
    expect(blocs[0]?.evenements.filter((e) => e.type === 'silence')).toHaveLength(4);
  });
});

describe('sonsDuPassage', () => {
  it('place chaque note, une liaison n’en faisant qu’une', () => {
    const passage = {
      chiffrage: { temps: 4, unite: 4 },
      evenements: lireMelodie('sol3:1/4 -:1/4 la3:1/2~ la3:1/4 si3:3/4'),
    };
    expect(sonsDuPassage(passage, 60)).toEqual([
      { hauteur: lireNote('sol3'), debutMs: 0, dureeMs: 1_000 },
      { hauteur: lireNote('la3'), debutMs: 2_000, dureeMs: 3_000 },
      { hauteur: lireNote('si3'), debutMs: 5_000, dureeMs: 3_000 },
    ]);
  });
});
