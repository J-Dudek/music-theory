import { creerHasard } from '../../hasard/hasard';
import { egales } from '../../rythme/duree';
import { Figure, FIGURES, lireFigures } from '../../rythme/figures';
import { Chiffrage, estCompose, Evenement } from '../../rythme/mesure';
import { genererRythme } from '../rythmes';
import { Generateur } from '../types';

export interface ParamsCompleterMesure {
  chiffrage: Chiffrage;
  figures: readonly Figure[];
  /** De 2 à 4 figures proposées. */
  choix: number;
}

export interface QuestionCompleterMesure {
  type: 'completer-mesure';
  chiffrage: Chiffrage;
  /** La mesure entière ; les `taille` événements dès `trou` sont cachés à l'écran. */
  evenements: Evenement[];
  trou: number;
  taille: number;
  choix: Figure[];
  bonne: number;
}

export interface ReponseCompleterMesure {
  choix: number;
  tempsMs?: number;
}

const ESSAIS = 50;

/** E6 : une mesure à laquelle il manque une figure ; on choisit celle qui la complète. */
export const completerMesure: Generateur<
  ParamsCompleterMesure,
  QuestionCompleterMesure,
  ReponseCompleterMesure
> = {
  generer(params, graine) {
    if (!Number.isInteger(params.choix) || params.choix < 2 || params.choix > 4) {
      throw new RangeError('De 2 à 4 choix.');
    }
    const hasard = creerHasard(graine);
    for (let essai = 0; essai < ESSAIS; essai++) {
      const evenements = genererRythme(hasard, { ...params, mesures: 1 });
      const lue = hasard.choisir(lireFigures(evenements, estCompose(params.chiffrage)) ?? []);
      const manquante = lue.figure;
      // Une seule figure proposée doit pouvoir combler le trou : les autres durent autre chose.
      const autres = hasard
        .melanger(params.figures.filter((f) => !egales(FIGURES[f].duree, FIGURES[manquante].duree)))
        .filter(
          (f, i, liste) => liste.findIndex((g) => egales(FIGURES[g].duree, FIGURES[f].duree)) === i,
        )
        .slice(0, params.choix - 1);
      if (autres.length < params.choix - 1) continue;
      const bonne = hasard.entier(0, autres.length);
      autres.splice(bonne, 0, manquante);
      return {
        type: 'completer-mesure',
        chiffrage: params.chiffrage,
        evenements,
        trou: lue.debut,
        taille: lue.longueur,
        choix: autres,
        bonne,
      };
    }
    throw new RangeError('Ces figures n’ont pas assez de durées différentes.');
  },

  corriger(question, { choix, tempsMs }) {
    const manquante = question.choix[question.bonne];
    if (!manquante) throw new RangeError('La bonne réponse ne figure pas parmi les choix.');
    const reussi = choix === question.bonne;
    const id = `rythme:${manquante}`;
    return {
      score: reussi ? 1 : 0,
      competences: [tempsMs === undefined ? { id, reussi } : { id, reussi, tempsMs }],
    };
  },
};
