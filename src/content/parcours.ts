import n0 from './niveaux/n0.json';
import n1 from './niveaux/n1.json';

/** Niveaux du parcours, dans l'ordre : une compétence sert dès qu'un niveau précédent l'a enseignée. */
export const NIVEAUX: readonly unknown[] = [n0, n1];
