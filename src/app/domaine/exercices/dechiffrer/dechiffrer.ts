import { creerHasard, Hasard } from '../../hasard/hasard';
import { alterationDeLArmure, Armure, TONALITE } from '../../notes/armure';
import { Cle, hauteurAPosition, positionSurPortee } from '../../notes/cle';
import { Hauteur, NomNote } from '../../notes/hauteur';
import { Figure } from '../../rythme/figures';
import { Chiffrage, dureeMesure, Evenement } from '../../rythme/mesure';
import { lireMelodie, QuestionLireMelodie, ReponseLireMelodie } from '../lire-melodie/lire-melodie';
import { Mode } from '../mode/mode';
import { genererRythme } from '../rythmes';
import { Generateur } from '../types';

export interface ParamsDechiffrer {
  cle: Cle;
  chiffrage: Chiffrage;
  /** Dernière mesure comprise : une seule note, tenue. */
  mesures: number;
  figures: readonly Figure[];
  armure: Armure;
  mode: Mode;
  ambitus: { min: Hauteur; max: Hauteur };
  /** Écart maximal entre deux notes, en positions (1 = la note voisine). */
  sautMax: number;
  tempos: readonly number[];
}

const NOMS: readonly NomNote[] = ['do', 're', 'mi', 'fa', 'sol', 'la', 'si'];
const ESSAIS = 200;
/** Surtout des notes voisines : c'est ce qui rend une phrase chantable. */
const POIDS: readonly number[] = [1, 6, 3, 1, 1];

/** Notes de la gamme entre deux bornes, l'armure donnant leurs altérations. */
export function gammeEntre(min: Hauteur, max: Hauteur, cle: Cle, armure: Armure): Hauteur[] {
  const notes: Hauteur[] = [];
  for (let p = positionSurPortee(min, cle); p <= positionSurPortee(max, cle); p++) {
    const { nom } = hauteurAPosition(p, cle);
    notes.push(hauteurAPosition(p, cle, alterationDeLArmure(nom, armure)));
  }
  return notes;
}

/** Rang (0 à 6) de la tonique : la gamme mineure part deux degrés sous sa relative majeure. */
function rangTonique(armure: Armure, mode: Mode): number {
  const majeure = NOMS.indexOf(TONALITE[armure].replace(/b$/, '') as NomNote);
  return (majeure + (mode === 'mineur' ? 5 : 0)) % NOMS.length;
}

/** Marche à rebours depuis la tonique finale : `null` si elle s'enferme ou commence mal. */
function tirerNotes(
  hasard: Hasard,
  { nombre, notes, tonique, sautMax }: Tirage,
): readonly Hauteur[] | null {
  const degre = (n: Hauteur) => (NOMS.indexOf(n.nom) - tonique + NOMS.length) % NOMS.length;
  const finales = notes.flatMap((n, i) => (degre(n) === 0 ? [i] : []));
  if (finales.length === 0) throw new RangeError('La tonique est hors de l’ambitus.');
  const rangs = [hasard.choisir(finales)];
  let precedent = 0;
  while (rangs.length < nombre) {
    const ici = rangs[0] as number;
    const avantDerniere = rangs.length === 1;
    const possibles: number[] = [];
    for (let ecart = -sautMax; ecart <= sautMax; ecart++) {
      const taille = Math.abs(ecart);
      const interdit =
        notes[ici + ecart] === undefined ||
        (avantDerniere && taille !== 1) ||
        (taille > 2 && precedent > 2) ||
        (!avantDerniere && taille === 0 && precedent === 0);
      if (!interdit) possibles.push(...Array<number>(POIDS[taille] ?? 1).fill(ecart));
    }
    if (possibles.length === 0) return null;
    const ecart = hasard.choisir(possibles);
    rangs.unshift(ici + ecart);
    precedent = Math.abs(ecart);
  }
  const suite = rangs.map((r) => notes[r] as Hauteur);
  // Partir d'une note de l'accord de tonique installe la tonalité.
  return [0, 2, 4].includes(degre(suite[0] as Hauteur)) ? suite : null;
}

interface Tirage {
  nombre: number;
  notes: readonly Hauteur[];
  tonique: number;
  sautMax: number;
}

/** E21 : une mélodie jamais vue, à lire au tempo, sans s'arrêter. Se corrige comme E9. */
export const dechiffrer: Generateur<ParamsDechiffrer, QuestionLireMelodie, ReponseLireMelodie> = {
  generer(params, graine) {
    const { cle, chiffrage, mesures, figures, armure, mode, ambitus, sautMax, tempos } = params;
    if (mesures < 2) throw new RangeError('Une mélodie à déchiffrer a au moins deux mesures.');
    const hasard = creerHasard(graine);
    const corps = genererRythme(hasard, { chiffrage, mesures: mesures - 1, figures });
    const tirage: Tirage = {
      nombre: corps.filter((e) => e.type === 'note').length + 1,
      notes: gammeEntre(ambitus.min, ambitus.max, cle, armure),
      tonique: rangTonique(armure, mode),
      sautMax,
    };
    let suite: readonly Hauteur[] | null = null;
    for (let essai = 0; essai < ESSAIS && !suite; essai++) suite = tirerNotes(hasard, tirage);
    if (!suite) throw new RangeError('Aucune mélodie possible avec ces réglages.');
    let rang = 0;
    const evenements: Evenement[] = [
      ...corps.map((e): Evenement =>
        e.type === 'note' ? { ...e, hauteur: suite[rang++] as Hauteur } : e,
      ),
      { type: 'note', hauteur: suite.at(-1) as Hauteur, duree: dureeMesure(chiffrage) },
    ];
    const question = lireMelodie.generer({ cle, chiffrage, evenements, tempos, armure }, graine);
    return { ...question, aVue: true };
  },

  corriger: (question, reponse) => lireMelodie.corriger(question, reponse),
};
