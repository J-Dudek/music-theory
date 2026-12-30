import { creerHasard, Hasard } from '../../hasard/hasard';
import { additionner, duree, dureeEnMs } from '../../rythme/duree';
import { Figure, FIGURES, lireFigures } from '../../rythme/figures';
import {
  attaques,
  Changement,
  Chiffrage,
  estCompose,
  Evenement,
  pulsationDe,
  tempsBattus,
} from '../../rythme/mesure';
import { instantsReguliers, periodeMs } from '../../rythme/pulsation';
import { jugerFrappes, ReponseFrappes, SEUIL_REUSSITE_RYTHME, verifierTempos } from '../frappes';
import { genererRythme, ParamsRythme } from '../rythmes';
import { Generateur, ResultatCompetence } from '../types';

export interface ParamsFrapperRythme extends ParamsRythme {
  tempos: readonly number[];
  /** Chiffrages qui se mêlent au premier : au moins un changement de mesure. */
  autres?: readonly Chiffrage[];
}

export interface QuestionFrapperRythme {
  type: 'frapper-rythme';
  chiffrage: Chiffrage;
  evenements: Evenement[];
  changements?: Changement[];
  /** Temps de chaque mesure battue, amorce comprise. */
  battus: number[];
  bpm: number;
  /** Une mesure d'amorce puis la pulsation pendant le rythme (ms). */
  clicsMs: number[];
  attendusMs: number[];
}

/** Un chiffrage par mesure ; la première garde celui de la leçon, une autre au moins en change. */
function tirerChangements(
  hasard: Hasard,
  { chiffrage, autres = [], mesures }: ParamsFrapperRythme,
): Changement[] {
  if (autres.length === 0) return [];
  if (mesures < 2) throw new RangeError('Un changement de mesure demande deux mesures.');
  const certain = hasard.entier(2, mesures);
  const changements: Changement[] = [];
  let courant = chiffrage;
  for (let mesure = 2; mesure <= mesures; mesure++) {
    const possibles = [chiffrage, ...autres].filter((c) => mesure !== certain || c !== courant);
    const suivant = hasard.choisir(possibles);
    if (suivant !== courant) changements.push({ mesure, chiffrage: suivant });
    courant = suivant;
  }
  return changements;
}

/** E4 : lire un rythme et le frapper, le métronome battant la pulsation. */
export const frapperRythme: Generateur<ParamsFrapperRythme, QuestionFrapperRythme, ReponseFrappes> =
  {
    generer(params, graine) {
      verifierTempos(params.tempos);
      const hasard = creerHasard(graine);
      const bpm = hasard.choisir(params.tempos);
      const changements = tirerChangements(hasard, params);
      const evenements =
        changements.length === 0
          ? genererRythme(hasard, params)
          : Array.from({ length: params.mesures }, (_, i) => {
              const change = changements.filter((x) => x.mesure <= i + 1).at(-1);
              const chiffrage = change?.chiffrage ?? params.chiffrage;
              return genererRythme(hasard, { chiffrage, mesures: 1, figures: params.figures });
            }).flat();
      const battus = tempsBattus(params.chiffrage, params.mesures, { changements });
      const { temps, unite } = pulsationDe(params.chiffrage);
      return {
        type: 'frapper-rythme',
        chiffrage: params.chiffrage,
        evenements,
        ...(changements.length > 0 && { changements }),
        battus,
        bpm,
        clicsMs: instantsReguliers({
          debutMs: 0,
          bpm,
          nombre: battus.reduce((a, b) => a + b, 0),
        }),
        attendusMs: attaques(evenements, {
          bpm,
          unite,
          debutMs: temps * periodeMs(bpm),
        }),
      };
    },

    corriger(question, reponse) {
      const { temps, unite } = pulsationDe(question.chiffrage);
      const tempo = { bpm: question.bpm, unite };
      const debutMs = temps * periodeMs(question.bpm);
      const { jugement, score, compensationMs } = jugerFrappes(
        question.attendusMs,
        debutMs,
        reponse,
      );
      const enTrop = jugement.enTrop.map((f) => f - compensationMs);
      const lues = lireFigures(question.evenements, estCompose(question.chiffrage));
      if (!lues) throw new RangeError('Ce rythme ne se lit pas figure par figure.');
      const figureDe = lues.flatMap(({ figure, longueur }) => Array<Figure>(longueur).fill(figure));

      const bilan = new Map<Figure, { justes: number; total: number; frappeEnTrop: boolean }>();
      const liaison = { vue: false, reussie: true };
      let ecoule = duree(0, 1);
      let attaque = 0;
      let prolongee = false;
      question.evenements.forEach((evenement, i) => {
        const figure = figureDe[i] as Figure;
        const ligne = bilan.get(figure) ?? { justes: 0, total: 0, frappeEnTrop: false };
        bilan.set(figure, ligne);
        const debut = debutMs + dureeEnMs(ecoule, tempo);
        const fin = debut + dureeEnMs(evenement.duree, tempo);
        const frappeDedans = enTrop.some((f) => f >= debut && f < fin);
        if (evenement.type === 'note' && !prolongee) {
          ligne.total++;
          const juste = jugement.notes[attaque++]?.verdict !== 'oubliee';
          if (juste) ligne.justes++;
          if (evenement.lieeASuivante && !juste) liaison.reussie = false;
        } else if (prolongee) {
          // Une note liée se tient sans être refrappée.
          liaison.vue = true;
          if (frappeDedans) liaison.reussie = false;
        } else if (frappeDedans) {
          ligne.frappeEnTrop = true;
        }
        prolongee = evenement.type === 'note' && evenement.lieeASuivante === true;
        ecoule = additionner(ecoule, evenement.duree);
      });

      const competences: ResultatCompetence[] = [...bilan].map(([figure, ligne]) => ({
        id: `rythme:${figure}`,
        reussi:
          !ligne.frappeEnTrop &&
          (FIGURES[figure].silence || ligne.justes / ligne.total >= SEUIL_REUSSITE_RYTHME),
      }));
      if (liaison.vue) competences.push({ id: 'rythme:liaison', reussi: liaison.reussie });
      if (question.changements) {
        competences.push({
          id: 'rythme:changement-mesure',
          reussi: score >= SEUIL_REUSSITE_RYTHME,
        });
      }
      return { score, competences };
    },
  };
