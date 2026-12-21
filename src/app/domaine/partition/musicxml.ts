import { Armure } from '../notes/armure';
import { Cle } from '../notes/cle';
import { Alteration, hauteur, Hauteur, NomNote } from '../notes/hauteur';
import {
  additionner,
  BLANCHE,
  comparer,
  CROCHE,
  DOUBLE_CROCHE,
  Duree,
  duree,
  dureeEnMs,
  egales,
  NOIRE,
  pointee,
  RONDE,
  somme,
} from '../rythme/duree';
import { chiffrage, Chiffrage, dureeMesure, Evenement, pulsationDe } from '../rythme/mesure';

/** Élément XML, débarrassé du DOM. */
export interface Noeud {
  nom: string;
  attributs: Readonly<Record<string, string>>;
  texte: string;
  enfants: readonly Noeud[];
}

/** Fichier refusé ; le message s'adresse à l'utilisateur. */
export class ErreurPartition extends Error {}

export interface MesureLue {
  numero: number;
  cle: Cle;
  armure: Armure;
  chiffrage: Chiffrage;
  evenements: Evenement[];
  /** Faux si la mesure est fausse ou contient ce que l'app ne sait pas écrire. */
  jouable: boolean;
  /** Première mesure plus courte que les autres. */
  anacrouse: boolean;
}

export interface PartieLue {
  nom: string;
  mesures: MesureLue[];
}

export interface PartitionLue {
  titre: string | null;
  parties: PartieLue[];
}

/** Quelques mesures à travailler d'une traite. */
export interface Passage {
  de: number;
  a: number;
  cle: Cle;
  armure: Armure;
  chiffrage: Chiffrage;
  evenements: Evenement[];
  anacrouse?: Duree;
  /** La dernière note est liée à la première du passage suivant. */
  lieAuSuivant?: true;
}

/** ⚙️ Assez court pour tenir sur un écran de téléphone. */
export const MESURES_PAR_PASSAGE = 4;

const ZERO = duree(0, 1);
const SIMPLES = [RONDE, BLANCHE, NOIRE, CROCHE, DOUBLE_CROCHE];
const NOM_DE: Readonly<Record<string, NomNote>> = {
  C: 'do',
  D: 're',
  E: 'mi',
  F: 'fa',
  G: 'sol',
  A: 'la',
  B: 'si',
};

/** Ce que l'app ne sait pas écrire : seule la mesure concernée est écartée. */
class MesureIllisible extends Error {}

const tous = (noeud: Noeud, nom: string) => noeud.enfants.filter((e) => e.nom === nom);

function texteDe(noeud: Noeud | undefined, ...chemin: string[]): string | null {
  let courant = noeud;
  for (const nom of chemin) courant = courant?.enfants.find((e) => e.nom === nom);
  return courant?.texte.trim() || null;
}

const a = (noeud: Noeud, nom: string) => noeud.enfants.some((e) => e.nom === nom);

function retrancher(x: Duree, y: Duree): Duree {
  return comparer(x, y) <= 0 ? ZERO : duree(x.num * y.den - y.num * x.den, x.den * y.den);
}

/** Silences qui remplissent un vide, du plus long au plus court. */
function silences(vide: Duree): Evenement[] {
  const liste: Evenement[] = [];
  let reste = vide;
  for (const d of SIMPLES) {
    while (comparer(reste, d) >= 0) {
      liste.push({ type: 'silence', duree: d });
      reste = retrancher(reste, d);
    }
  }
  if (reste.num > 0) throw new MesureIllisible();
  return liste;
}

function enTriolet(d: Duree): boolean {
  return d.den % 3 === 0;
}

/** Figures simples ou pointées, et triolets de trois durées égales. */
function seDessine(evenements: readonly Evenement[]): boolean {
  let i = 0;
  while (i < evenements.length) {
    const d = (evenements[i] as Evenement).duree;
    if (enTriolet(d)) {
      const groupe = evenements.slice(i, i + 3);
      const ecrite = duree(d.num * 3, d.den * 2);
      if (groupe.length < 3 || !groupe.every((e) => egales(e.duree, d))) return false;
      if (!SIMPLES.some((s) => egales(s, ecrite))) return false;
      i += 3;
    } else {
      if (!SIMPLES.some((s) => egales(s, d) || egales(pointee(s), d))) return false;
      i++;
    }
  }
  return true;
}

/** Hauteur écrite. L'octave du fichier est anglo-saxonne : C4 = do3. */
function lireHauteur(note: Noeud): Hauteur {
  const pitch = note.enfants.find((e) => e.nom === 'pitch');
  const nom = NOM_DE[texteDe(pitch, 'step') ?? ''];
  const octave = Number(texteDe(pitch, 'octave') ?? Number.NaN);
  const alteration = Number(texteDe(pitch, 'alter') ?? 0);
  if (!nom || !Number.isInteger(octave) || ![-1, 0, 1].includes(alteration)) {
    throw new MesureIllisible();
  }
  return hauteur(nom, octave - 1, alteration as Alteration);
}

interface Contexte {
  divisions: number;
  cle: Cle | null;
  armure: Armure | null;
  chiffrage: Chiffrage | null;
}

function lireAttributs(noeud: Noeud, avant: Contexte): Contexte {
  const suite = { ...avant };
  const divisions = texteDe(noeud, 'divisions');
  if (divisions) suite.divisions = Number(divisions);
  const quintes = texteDe(noeud, 'key', 'fifths');
  if (quintes) {
    const q = Number(quintes);
    suite.armure = Number.isInteger(q) && Math.abs(q) <= 7 ? (q as Armure) : null;
  }
  if (a(noeud, 'time')) {
    try {
      suite.chiffrage = chiffrage(
        Number(texteDe(noeud, 'time', 'beats')),
        Number(texteDe(noeud, 'time', 'beat-type')),
      );
    } catch {
      suite.chiffrage = null;
    }
  }
  // Un piano a deux portées : on lit celle du haut.
  const cle = tous(noeud, 'clef').find((c) => (c.attributs['number'] ?? '1') === '1');
  if (cle) {
    const place = `${texteDe(cle, 'sign') ?? ''}${texteDe(cle, 'line') ?? ''}`;
    suite.cle =
      place === 'G2' || place === 'G' ? 'sol' : place === 'F4' || place === 'F' ? 'fa' : null;
  }
  return suite;
}

/** Une seule voix, celle de la première note : les autres se jouent en même temps. */
function lireEvenements(mesure: Noeud, divisions: number): Evenement[] {
  const evenements: Evenement[] = [];
  let voix: string | null = null;
  let position = ZERO;
  let rempli = ZERO;
  for (const noeud of mesure.enfants) {
    if (!['note', 'backup', 'forward'].includes(noeud.nom)) continue;
    if (a(noeud, 'grace') || a(noeud, 'cue')) continue;
    const d = duree(Number(texteDe(noeud, 'duration') ?? Number.NaN), 4 * divisions);
    if (noeud.nom === 'backup') {
      position = retrancher(position, d);
      continue;
    }
    if (noeud.nom === 'forward') {
      position = additionner(position, d);
      continue;
    }
    const accord = a(noeud, 'chord');
    const debut = accord ? retrancher(position, d) : position;
    if (!accord) position = additionner(position, d);
    if ((texteDe(noeud, 'staff') ?? '1') !== '1') continue;
    const sienne = texteDe(noeud, 'voice') ?? '1';
    voix ??= sienne;
    if (sienne !== voix) continue;
    const derniere = evenements.at(-1);
    if (accord) {
      // Deux notes à la fois : le pupitre du haut joue la plus aiguë.
      const h = lireHauteur(noeud);
      if (derniere?.type === 'note' && h.midi > derniere.hauteur.midi) derniere.hauteur = h;
      continue;
    }
    if (comparer(debut, rempli) < 0) continue;
    evenements.push(...silences(retrancher(debut, rempli)));
    rempli = additionner(debut, d);
    if (a(noeud, 'rest')) {
      evenements.push({ type: 'silence', duree: d });
    } else {
      const liee = tous(noeud, 'tie').some((t) => t.attributs['type'] === 'start');
      evenements.push({
        type: 'note',
        hauteur: lireHauteur(noeud),
        duree: d,
        ...(liee && { lieeASuivante: true }),
      });
    }
  }
  return evenements;
}

const total = (evenements: readonly Evenement[]) => somme(evenements.map((e) => e.duree));
const contientNote = (evenements: readonly Evenement[]) =>
  evenements.some((e) => e.type === 'note');

function lireMesure(
  noeud: Noeud,
  contexte: Contexte,
  { rang, derniere, apresAnacrouse }: { rang: number; derniere: boolean; apresAnacrouse: boolean },
): MesureLue {
  const ecrit = Number(noeud.attributs['number'] ?? Number.NaN);
  const lue: MesureLue = {
    numero: Number.isInteger(ecrit) ? ecrit : rang + 1,
    cle: contexte.cle ?? 'sol',
    armure: contexte.armure ?? 0,
    chiffrage: contexte.chiffrage ?? { temps: 4, unite: 4 },
    evenements: [],
    jouable: false,
    anacrouse: false,
  };
  if (!contexte.cle || contexte.armure === null || !contexte.chiffrage) return lue;
  try {
    const evenements = lireEvenements(noeud, contexte.divisions);
    const pleine = dureeMesure(lue.chiffrage);
    const manque = retrancher(pleine, total(evenements));
    lue.anacrouse = rang === 0 && manque.num > 0 && contientNote(evenements);
    // L'usage : la dernière mesure est raccourcie de l'anacrouse. On la complète.
    if (derniere && apresAnacrouse) evenements.push(...silences(manque));
    lue.evenements = evenements;
    lue.jouable = (lue.anacrouse || egales(total(evenements), pleine)) && seDessine(evenements);
  } catch (erreur) {
    // RangeError : durée ou octave absurde, fréquente après une reconnaissance automatique.
    if (!(erreur instanceof MesureIllisible) && !(erreur instanceof RangeError)) throw erreur;
  }
  return lue;
}

function lirePartie(partie: Noeud): MesureLue[] {
  let contexte: Contexte = { divisions: 1, cle: 'sol', armure: 0, chiffrage: null };
  const noeuds = tous(partie, 'measure');
  const mesures: MesureLue[] = [];
  noeuds.forEach((noeud, rang) => {
    for (const attributs of tous(noeud, 'attributes'))
      contexte = lireAttributs(attributs, contexte);
    mesures.push(
      lireMesure(noeud, contexte, {
        rang,
        derniere: rang > 0 && rang === noeuds.length - 1,
        apresAnacrouse: mesures[0]?.anacrouse === true,
      }),
    );
  });
  return mesures;
}

/** Lit une partition MusicXML : une voix par partie, mesure par mesure, en notes écrites. */
export function lirePartition(racine: Noeud): PartitionLue {
  if (racine.nom === 'score-timewise') {
    throw new ErreurPartition(
      'Cette partition est rangée par mesures. Exporte-la à nouveau en MusicXML « partwise ».',
    );
  }
  if (racine.nom !== 'score-partwise') {
    throw new ErreurPartition('Ce fichier n’est pas une partition MusicXML.');
  }
  const noms = new Map(
    tous(racine, 'part-list')
      .flatMap((l) => tous(l, 'score-part'))
      .map((p) => [p.attributs['id'], texteDe(p, 'part-name')]),
  );
  const parties = tous(racine, 'part').map((p, i) => ({
    nom: noms.get(p.attributs['id'] ?? '') ?? `Partie ${i + 1}`,
    mesures: lirePartie(p),
  }));
  if (parties.length === 0) throw new ErreurPartition('Cette partition est vide.');
  return {
    titre: texteDe(racine, 'movement-title') ?? texteDe(racine, 'work', 'work-title'),
    parties,
  };
}

type Ecriture = Pick<Passage, 'cle' | 'armure' | 'chiffrage'>;

function memeEcriture(x: Ecriture, y: Ecriture): boolean {
  return (
    x.cle === y.cle &&
    x.armure === y.armure &&
    x.chiffrage.temps === y.chiffrage.temps &&
    x.chiffrage.unite === y.chiffrage.unite
  );
}

/** Une liaison n'a de sens que vers la même note, dans le même passage. */
function sansLiaisonPerdue(evenements: readonly Evenement[]): Evenement[] {
  return evenements.map((e, i) => {
    if (e.type !== 'note' || !e.lieeASuivante) return e;
    const suivant = evenements[i + 1];
    if (suivant?.type === 'note' && suivant.hauteur.midi === e.hauteur.midi) return e;
    return { type: 'note', hauteur: e.hauteur, duree: e.duree };
  });
}

/** Coupe une partie en passages : mesures jouables qui se suivent, sans changer d'écriture. */
export function passages(partie: PartieLue, taille = MESURES_PAR_PASSAGE): Passage[] {
  const groupes: MesureLue[][] = [];
  let precedente: MesureLue | null = null;
  for (const mesure of partie.mesures) {
    if (mesure.jouable) {
      const groupe = groupes.at(-1);
      // L'anacrouse ne compte pas : elle accompagne la première mesure.
      const pleines = groupe?.filter((m) => !m.anacrouse).length ?? 0;
      if (groupe && precedente && pleines < taille && memeEcriture(precedente, mesure)) {
        groupe.push(mesure);
      } else {
        groupes.push([mesure]);
      }
    }
    precedente = mesure.jouable ? mesure : null;
  }
  return groupes.flatMap((groupe) => {
    const premiere = groupe[0] as MesureLue;
    const derniere = groupe.at(-1) as MesureLue;
    const evenements = sansLiaisonPerdue(groupe.flatMap((m) => m.evenements));
    if (derniere.anacrouse || !contientNote(evenements)) return [];
    const fin = derniere.evenements.at(-1);
    return [
      {
        de: premiere.numero,
        a: derniere.numero,
        cle: premiere.cle,
        armure: premiere.armure,
        chiffrage: premiere.chiffrage,
        evenements,
        ...(premiere.anacrouse && { anacrouse: total(premiere.evenements) }),
        ...(fin?.type === 'note' && fin.lieeASuivante && { lieAuSuivant: true as const }),
      },
    ];
  });
}

/**
 * Remet les passages bout à bout pour lire la partition d'une traite. Les mesures vides, absentes
 * des passages, redeviennent des silences ; une mesure écartée ou un changement coupe.
 */
export function enchainer(liste: readonly Passage[], ecartees: readonly number[]): Passage[] {
  const blocs: Passage[] = [];
  for (const passage of liste) {
    const bloc = blocs.at(-1);
    const trou = Array.from(
      { length: Math.max(0, passage.de - (bloc?.a ?? 0) - 1) },
      (_, i) => (bloc?.a ?? 0) + 1 + i,
    );
    if (
      !bloc ||
      passage.de <= bloc.a ||
      passage.anacrouse ||
      !memeEcriture(bloc, passage) ||
      trou.some((numero) => ecartees.includes(numero))
    ) {
      blocs.push({ ...passage });
      continue;
    }
    const fin = bloc.evenements.at(-1);
    const avant: Evenement[] =
      bloc.lieAuSuivant && fin?.type === 'note'
        ? [...bloc.evenements.slice(0, -1), { ...fin, lieeASuivante: true }]
        : bloc.evenements;
    bloc.evenements = sansLiaisonPerdue([
      ...avant,
      ...trou.flatMap(() => silences(dureeMesure(bloc.chiffrage))),
      ...passage.evenements,
    ]);
    bloc.a = passage.a;
    bloc.lieAuSuivant = passage.lieAuSuivant;
  }
  return blocs;
}

/** Notes à faire entendre ; `bpm` compte les temps battus. */
export function sonsDuPassage(
  passage: Pick<Passage, 'evenements' | 'chiffrage'>,
  bpm: number,
): { hauteur: Hauteur; debutMs: number; dureeMs: number }[] {
  const tempo = { bpm, unite: pulsationDe(passage.chiffrage).unite };
  const sons: { hauteur: Hauteur; debutMs: number; dureeMs: number }[] = [];
  let instantMs = 0;
  let prolongee = false;
  for (const e of passage.evenements) {
    const dureeMs = dureeEnMs(e.duree, tempo);
    if (e.type === 'note') {
      const derniere = sons.at(-1);
      if (prolongee && derniere) derniere.dureeMs += dureeMs;
      else sons.push({ hauteur: e.hauteur, debutMs: instantMs, dureeMs });
      prolongee = e.lieeASuivante === true;
    }
    instantMs += dureeMs;
  }
  return sons;
}
