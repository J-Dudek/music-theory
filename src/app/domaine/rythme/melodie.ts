import { lireNote } from '../notes/hauteur';
import { duree } from './duree';
import { Evenement } from './mesure';

const JETON = /^(-|[^:~]+):(\d+)\/(\d+)(~?)$/;

/**
 * Lit une mélodie écrite « sol3:1/4 la3:1/8 -:1/4 do4:1/2~ do4:1/4 » :
 * note (ou « - » pour un silence), durée en fraction de ronde, « ~ » pour lier à la suivante.
 */
export function lireMelodie(texte: string): Evenement[] {
  const jetons = texte.trim().split(/\s+/).filter(Boolean);
  if (jetons.length === 0) throw new RangeError('Mélodie vide.');
  return jetons.map((jeton): Evenement => {
    const lu = JETON.exec(jeton);
    if (!lu) throw new RangeError(`Mélodie illisible près de « ${jeton} ».`);
    const [, note, num, den, liee] = lu as unknown as [string, string, string, string, string];
    const d = duree(Number(num), Number(den));
    if (note === '-') {
      if (liee) throw new RangeError(`Un silence ne se lie pas : « ${jeton} ».`);
      return { type: 'silence', duree: d };
    }
    const evenement: Evenement = { type: 'note', hauteur: lireNote(note), duree: d };
    return liee ? { ...evenement, lieeASuivante: true } : evenement;
  });
}
