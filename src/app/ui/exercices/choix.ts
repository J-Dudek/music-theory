import { choisirRythme } from '../../domaine/exercices/choisir-rythme/choisir-rythme';
import { clavier } from '../../domaine/exercices/clavier/clavier';
import { completerMesure } from '../../domaine/exercices/completer-mesure/completer-mesure';
import { lireIntervalle } from '../../domaine/exercices/lire-intervalle/lire-intervalle';
import { metre } from '../../domaine/exercices/metre/metre';
import { mode } from '../../domaine/exercices/mode/mode';
import { monteDescend, sensEntre } from '../../domaine/exercices/monte-descend/monte-descend';
import { nommerNote } from '../../domaine/exercices/nommer-note/nommer-note';
import { ordre } from '../../domaine/exercices/ordre/ordre';
import { entendu, oreille } from '../../domaine/exercices/oreille/oreille';
import { Question } from '../../domaine/exercices/registre';
import { symbole } from '../../domaine/exercices/symbole/symbole';
import { Resultat } from '../../domaine/exercices/types';
import { valeurs } from '../../domaine/exercices/valeurs/valeurs';
import type { ReponseRapide } from '../../domaine/jeux/defi';
import { Alteration } from '../../domaine/notes/hauteur';
import {
  ENTENDU_AFFICHE,
  FIGURE_AFFICHE,
  lettres,
  majuscule,
  METRE_AFFICHE,
  MODE_AFFICHE,
  NOM_AFFICHE,
  nomComplet,
  NOMS_NATURELS,
  SENS_AFFICHE,
  solutionValeurs,
  SYMBOLE_AFFICHE,
} from './textes';

export interface Choix {
  libelles: string[];
  /** Rang de la bonne réponse. */
  bonne: number;
}

function parRang<T>(choix: readonly T[], libelle: (c: T) => string, bonne: number): Choix {
  return { libelles: choix.map(libelle), bonne };
}

function parValeur<T>(choix: readonly T[], libelle: (c: T) => string, juste: T | null): Choix {
  return parRang(choix, libelle, juste === null ? -1 : choix.indexOf(juste));
}

/** Boutons d'une question à choix ; null si elle se répond autrement. */
export function choixDe(q: Question, signeChoisi: string): Choix | null {
  switch (q.type) {
    case 'nommer-note': {
      const signe = q.alterations ? signeChoisi : '';
      return parValeur(q.choix, (n) => `${NOM_AFFICHE[n]}${signe}`, q.note.nom);
    }
    case 'clavier':
      return q.variante === 'vers-clavier'
        ? null
        : parValeur(NOMS_NATURELS, (n) => NOM_AFFICHE[n], q.note.nom);
    case 'monte-descend':
      return parValeur(q.choix, (c) => SENS_AFFICHE[c], sensEntre(q.premiere, q.seconde, q.cle));
    case 'oreille':
      return parValeur(
        q.choix,
        (c) => ENTENDU_AFFICHE[c],
        entendu(q.variante, q.premiere, q.seconde),
      );
    case 'metre':
      return parValeur(q.choix, (c) => METRE_AFFICHE[c].nom, q.reponse);
    case 'mode':
      return parValeur(q.choix, (c) => MODE_AFFICHE[c].nom, q.reponse);
    case 'completer-mesure':
      return parRang(q.choix, (c) => FIGURE_AFFICHE[c], q.bonne);
    case 'lire-intervalle':
      return parRang(q.choix, (c) => ENTENDU_AFFICHE[c], q.bonne);
    case 'symbole':
      return parRang(q.choix, (c) => SYMBOLE_AFFICHE[c].sens, q.bonne);
    case 'ordre':
      return parRang(q.choix, (c) => lettres(c), q.bonne);
    case 'valeurs':
      return parRang(q.choix, (c) => `${c}`, q.bonne);
    default:
      return null;
  }
}

/** Ce que dit le bouton de rang `indice`, tel que l'arbitre du classement le corrigera. */
export function reponseAuChoix(q: Question, indice: number, alteration: Alteration): ReponseRapide {
  switch (q.type) {
    case 'nommer-note':
      return { nom: q.choix[indice], alteration: q.alterations ? alteration : 0 };
    case 'clavier':
      return { nom: NOMS_NATURELS[indice] };
    case 'monte-descend':
      return { sens: q.choix[indice] };
    default:
      return { choix: indice };
  }
}

export interface CorrectionChoix {
  resultat: Resultat;
  explication: string;
}

/** Corrige le bouton de rang `indice` et dit ce qu'il fallait répondre. */
export function corrigerChoix(
  q: Question,
  indice: number,
  { alteration, tempsMs }: { alteration: Alteration; tempsMs: number },
): CorrectionChoix | null {
  /** Le choix touché, dans la liste où les boutons ont été pris. */
  const pris = <T>(choix: readonly T[]) => choix[indice] as T;
  switch (q.type) {
    case 'nommer-note':
      return {
        resultat: nommerNote.corriger(q, {
          nom: pris(q.choix),
          alteration: q.alterations ? alteration : 0,
          tempsMs,
        }),
        explication: `C’était un ${nomComplet(q.note)}.`,
      };
    case 'monte-descend':
      return {
        resultat: monteDescend.corriger(q, { sens: pris(q.choix), tempsMs }),
        explication: `${SENS_AFFICHE[sensEntre(q.premiere, q.seconde, q.cle)]}.`,
      };
    case 'choisir-rythme':
      return {
        resultat: choisirRythme.corriger(q, { choix: indice, tempsMs }),
        explication: `C’était l’écriture ${q.bonne + 1}.`,
      };
    case 'completer-mesure': {
      const figure = q.choix[q.bonne];
      return {
        resultat: completerMesure.corriger(q, { choix: indice, tempsMs }),
        explication: `Il manquait : ${figure ? FIGURE_AFFICHE[figure].toLowerCase() : ''}.`,
      };
    }
    case 'clavier':
      if (q.variante === 'vers-clavier') return null;
      return {
        resultat: clavier.corriger(q, { nom: pris(NOMS_NATURELS), tempsMs }),
        explication: `C’était un ${nomComplet(q.note)}.`,
      };
    case 'valeurs':
      return {
        resultat: valeurs.corriger(q, { choix: indice, tempsMs }),
        explication: solutionValeurs(q),
      };
    case 'metre': {
      const { nom, aide } = METRE_AFFICHE[q.reponse];
      return {
        resultat: metre.corriger(q, { reponse: pris(q.choix), tempsMs }),
        explication: `${nom} : ${aide}.`,
      };
    }
    case 'mode': {
      const { nom, aide } = MODE_AFFICHE[q.reponse];
      return {
        resultat: mode.corriger(q, { reponse: pris(q.choix), tempsMs }),
        explication: `${nom} : ${aide}.`,
      };
    }
    case 'symbole': {
      const { nom, sens } = SYMBOLE_AFFICHE[q.symbole];
      return {
        resultat: symbole.corriger(q, { choix: indice, tempsMs }),
        explication: `${majuscule(nom)} : ${sens.toLowerCase()}.`,
      };
    }
    case 'ordre':
      return {
        resultat: ordre.corriger(q, { choix: indice, tempsMs }),
        explication: `On joue : ${lettres(q.choix[q.bonne] ?? [])}.`,
      };
    case 'lire-intervalle': {
      const juste = q.choix[q.bonne];
      return {
        resultat: lireIntervalle.corriger(q, { choix: indice, tempsMs }),
        explication: `Réponse : ${juste ? ENTENDU_AFFICHE[juste].toLowerCase() : ''}.`,
      };
    }
    case 'oreille': {
      const juste = entendu(q.variante, q.premiere, q.seconde);
      return {
        resultat: oreille.corriger(q, { reponse: pris(q.choix), tempsMs }),
        explication: `Réponse : ${juste ? ENTENDU_AFFICHE[juste].toLowerCase() : ''}.`,
      };
    }
    default:
      return null;
  }
}
