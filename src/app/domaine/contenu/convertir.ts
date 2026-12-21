import { ExerciceParametre } from '../exercices/registre';
import { Armure } from '../notes/armure';
import { Cle } from '../notes/cle';
import { Hauteur, lireNote } from '../notes/hauteur';
import { EtapesNiveau } from '../progression/parcours';
import { evenementsDe } from '../rythme/figures';
import { lireMelodie } from '../rythme/melodie';
import { Chiffrage, chiffrage, decouperEnMesures, Evenement } from '../rythme/mesure';
import type { ExerciceJson, IllustrationJson } from './schemas';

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
    case 'frapper-rythme':
      return {
        type: json.type,
        params: { ...json.params, chiffrage: lireChiffrage(json.params.chiffrage) },
      };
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
    case 'lire-melodie': {
      const { cle, melodie, tempos, armure } = json.params;
      const c = lireChiffrage(json.params.chiffrage);
      const evenements = lireMelodie(melodie);
      const decoupage = decouperEnMesures(evenements, c);
      if (!decoupage.ok) {
        throw new RangeError(
          `mélodie : la mesure ${decoupage.mesure} ${decoupage.raison === 'incomplete' ? 'est incomplète' : 'déborde'}.`,
        );
      }
      return { type: json.type, params: { cle, chiffrage: c, evenements, tempos, armure } };
    }
  }
}

export type Illustration =
  | { type: 'notes'; cle: Cle; notes: Hauteur[]; armure: Armure }
  | { type: 'rythme'; chiffrage: Chiffrage; evenements: Evenement[] };

export function illustrationDe(json: IllustrationJson): Illustration {
  return json.type === 'notes'
    ? { type: 'notes', cle: json.cle, notes: json.notes.map(lireNote), armure: json.armure ?? 0 }
    : {
        type: 'rythme',
        chiffrage: lireChiffrage(json.chiffrage),
        evenements: json.figures.flatMap((f) => evenementsDe(f)),
      };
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
