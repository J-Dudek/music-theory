import { instrumentDe } from '../../domaine/instruments/instruments';
import { ECHANTILLONS, Timbre } from './echantillons';

/** Le réglage n'agit que sur le son, jamais sur le nom attendu. */
export type Entendre = 'instrument' | Timbre;

const estTimbre = (v: string): v is Timbre => Object.hasOwn(ECHANTILLONS, v);

/**
 * Ce que le réglage « Je veux entendre » donne vraiment. Un timbre choisi sonne à la hauteur
 * écrite ; seul « mon instrument » transpose. Un réglage venu d'une version plus récente, ou
 * « mon instrument » sans instrument, revient au piano.
 */
export function ecouteDe(
  entendre: string,
  instrument: string,
): { timbre: Timbre; transposition: number } {
  const joue = entendre === 'instrument' ? instrumentDe(instrument) : null;
  if (joue) return { timbre: joue.timbre, transposition: joue.transposition };
  return { timbre: estTimbre(entendre) ? entendre : 'piano', transposition: 0 };
}

/** Une corde frappée s'éteint seule : pour entendre où une note s'arrête, il faut un souffle. */
export function timbreTenu(timbre: Timbre): Timbre {
  return timbre === 'piano' ? 'trompette' : timbre;
}
