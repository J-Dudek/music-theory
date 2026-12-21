import { ExerciceParametre } from '../exercices/registre';
import { Armure } from '../notes/armure';
import { Cle } from '../notes/cle';
import { Hauteur, lireNote } from '../notes/hauteur';
import { EtapesNiveau } from '../progression/parcours';
import { ParamsLireMelodie } from '../exercices/lire-melodie/lire-melodie';
import { Structure } from '../exercices/ordre/ordre';
import { verifierAnnotations } from '../rythme/annotations';
import { Duree, duree } from '../rythme/duree';
import { evenementsDe } from '../rythme/figures';
import { lireMelodie } from '../rythme/melodie';
import { Chiffrage, chiffrage, decouperEnMesures, Evenement } from '../rythme/mesure';
import type { ExerciceJson, IllustrationJson, PartitionJson } from './schemas';

export function lireChiffrage(texte: string): Chiffrage {
  const lu = /^(\d+)\/(\d+)$/.exec(texte);
  if (!lu) throw new RangeError(`Chiffrage illisible : « ${texte} ».`);
  return chiffrage(Number(lu[1]), Number(lu[2]));
}

/** Du fichier de contenu aux paramètres des générateurs. */
export function exerciceDe(json: ExerciceJson): ExerciceParametre {
  switch (json.type) {
    case 'nommer-note':
    case 'monte-descend':
    case 'oreille':
    case 'lire-suite':
    case 'clavier':
      return {
        type: json.type,
        params: { ...json.params, notes: json.params.notes.map(lireNote) },
      } as ExerciceParametre;
    case 'placer-note':
      return {
        type: json.type,
        params: { ...json.params, notes: json.params.notes.map(lireNote) },
      };
    case 'lire-intervalle':
      return {
        type: json.type,
        params: { ...json.params, notes: json.params.notes.map(lireNote) },
      };
    case 'metre':
      return { type: json.type, params: json.params };
    case 'dictee-notes':
      return {
        type: json.type,
        params: { ...json.params, notes: json.params.notes.map(lireNote) },
      };
    case 'toucher-ligne':
    case 'pulsation':
    case 'valeurs':
      return json as ExerciceParametre;
    case 'frapper-rythme': {
      const { autres, ...params } = json.params;
      return {
        type: json.type,
        params: {
          ...params,
          chiffrage: lireChiffrage(params.chiffrage),
          ...(autres && { autres: autres.map(lireChiffrage) }),
        },
      };
    }
    case 'choisir-rythme':
      return {
        type: json.type,
        params: { ...json.params, chiffrage: lireChiffrage(json.params.chiffrage) },
      };
    case 'completer-mesure':
      return {
        type: json.type,
        params: { ...json.params, chiffrage: lireChiffrage(json.params.chiffrage) },
      };
    case 'dictee-rythmique':
      return {
        type: json.type,
        params: { ...json.params, chiffrage: lireChiffrage(json.params.chiffrage) },
      };
    case 'doigte':
      return { type: json.type, params: { notes: json.params.notes.map(lireNote) } };
    case 'mode':
      return {
        type: json.type,
        params: { ...json.params, toniques: json.params.toniques.map(lireNote) },
      };
    case 'dechiffrer': {
      const { chiffrage: c, ambitus, ...params } = json.params;
      return {
        type: json.type,
        params: {
          ...params,
          chiffrage: lireChiffrage(c),
          ambitus: { min: lireNote(ambitus.min), max: lireNote(ambitus.max) },
        },
      };
    }
    case 'symbole':
    case 'ordre':
      return json as ExerciceParametre;
    case 'lire-melodie':
      return {
        type: json.type,
        params: { ...partitionDe(json.params), tempos: json.params.tempos },
      };
  }
}

function dureeLue(texte: string): Duree {
  const { temps, unite } = lireChiffrage(texte);
  return duree(temps, unite);
}

type Partition = Omit<ParamsLireMelodie, 'tempos'>;

/** Les rangs du contenu partent de 1, ceux des annotations dans le domaine de 0. */
function partitionDe(json: PartitionJson): Partition {
  const c = lireChiffrage(json.chiffrage);
  const evenements = lireMelodie(json.melodie);
  const anacrouse = json.anacrouse === undefined ? undefined : dureeLue(json.anacrouse);
  const changements = json.changements?.map((x) => ({
    mesure: x.mesure,
    chiffrage: lireChiffrage(x.chiffrage),
  }));
  const annotations = json.annotations?.map(({ symbole, de, a = de }) => ({
    symbole,
    de: de - 1,
    a: a - 1,
  }));
  verifierAnnotations(annotations ?? [], evenements.length);
  const decoupage = decouperEnMesures(evenements, c, { anacrouse, changements });
  if (!decoupage.ok) {
    throw new RangeError(
      `mélodie : la mesure ${decoupage.mesure} ${decoupage.raison === 'incomplete' ? 'est incomplète' : 'déborde'}.`,
    );
  }
  return {
    cle: json.cle,
    chiffrage: c,
    evenements,
    armure: json.armure,
    ...(anacrouse && { anacrouse }),
    ...(changements && { changements }),
    ...(annotations && { annotations }),
  };
}

export type Illustration =
  | { type: 'notes'; cle: Cle; notes: Hauteur[]; armure: Armure }
  | { type: 'rythme'; chiffrage: Chiffrage; evenements: Evenement[] }
  | ({ type: 'melodie' } & Partition)
  | { type: 'structure'; structure: Structure };

export function illustrationDe(json: IllustrationJson): Illustration {
  switch (json.type) {
    case 'notes':
      return {
        type: 'notes',
        cle: json.cle,
        notes: json.notes.map(lireNote),
        armure: json.armure ?? 0,
      };
    case 'rythme':
      return {
        type: 'rythme',
        chiffrage: lireChiffrage(json.chiffrage),
        evenements: json.figures.flatMap((f) => evenementsDe(f)),
      };
    case 'melodie':
      return { type: 'melodie', ...partitionDe(json) };
    case 'structure': {
      const { mesures, reprise, volta, fin } = json.structure;
      return {
        type: 'structure',
        structure: {
          mesures,
          ...(reprise && { reprise: { de: reprise.de - 1, a: reprise.a - 1 } }),
          ...(volta && { volta }),
          ...(fin !== undefined && { fin: fin - 1 }),
        },
      };
    }
  }
}

interface AvecId {
  id: string;
}

interface NiveauAvecIds extends AvecId {
  unites: readonly (AvecId & { lecons: readonly AvecId[]; bilan: AvecId })[];
  defi: AvecId;
}

export function etapesDe({ id, unites, defi }: NiveauAvecIds): EtapesNiveau {
  return {
    id,
    unites: unites.map((u) => ({ id: u.id, lecons: u.lecons.map((l) => l.id), bilan: u.bilan.id })),
    defi: defi.id,
  };
}
