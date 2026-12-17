import { ExerciceParametre } from '../exercices/registre';
import { Cle } from '../notes/cle';
import { Hauteur, lireNote } from '../notes/hauteur';
import { evenementDe } from '../rythme/figures';
import { Chiffrage, chiffrage, Evenement } from '../rythme/mesure';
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
      return {
        type: json.type,
        params: { cle: json.params.cle, notes: json.params.notes.map(lireNote) },
      };
    case 'placer-note':
      return {
        type: json.type,
        params: { ...json.params, notes: json.params.notes.map(lireNote) },
      };
    case 'toucher-ligne':
    case 'pulsation':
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
  }
}

export type Illustration =
  | { type: 'notes'; cle: Cle; notes: Hauteur[] }
  | { type: 'rythme'; chiffrage: Chiffrage; evenements: Evenement[] };

export function illustrationDe(json: IllustrationJson): Illustration {
  return json.type === 'notes'
    ? { type: 'notes', cle: json.cle, notes: json.notes.map(lireNote) }
    : {
        type: 'rythme',
        chiffrage: lireChiffrage(json.chiffrage),
        evenements: json.figures.map((f) => evenementDe(f)),
      };
}
