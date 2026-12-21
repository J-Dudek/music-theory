import type { NiveauJson } from '../app/domaine/contenu/schemas';
import f1 from './modules/f1.json';
import n0 from './niveaux/n0.json';
import n1 from './niveaux/n1.json';
import n2 from './niveaux/n2.json';
import n3 from './niveaux/n3.json';
import n4 from './niveaux/n4.json';
import n5 from './niveaux/n5.json';
import n6 from './niveaux/n6.json';
import n7 from './niveaux/n7.json';
import n8 from './niveaux/n8.json';

/** Version du contenu, notée dans chaque séance : à augmenter quand une leçon change. */
export const VERSION_CONTENU = 10;

/**
 * Niveaux du parcours, dans l'ordre : une compétence sert dès qu'un niveau précédent l'a enseignée.
 * Le type est garanti par `npm run check:content`, qui valide ces fichiers en CI.
 */
export const NIVEAUX = [n0, n1, n2, n3, n4, n5, n6, n7, n8] as unknown as readonly NiveauJson[];

/** Module facultatif, hors de la suite des niveaux. */
export const MODULE_CLE_DE_FA = f1 as unknown as NiveauJson;
