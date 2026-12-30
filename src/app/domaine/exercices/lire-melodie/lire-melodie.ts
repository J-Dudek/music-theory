import { creerHasard } from '../../hasard/hasard';
import { Armure } from '../../notes/armure';
import { Cle } from '../../notes/cle';
import { Hauteur, NomNote } from '../../notes/hauteur';
import { Annotation } from '../../rythme/annotations';
import { Duree, dureeEnMs } from '../../rythme/duree';
import {
  attaques,
  Changement,
  Chiffrage,
  decouperEnMesures,
  dureeMesure,
  Evenement,
  pulsationDe,
  tempsBattus,
} from '../../rythme/mesure';
import { instantsReguliers, periodeMs } from '../../rythme/pulsation';
import { competenceNote, resultatCompetence } from '../competences';
import { jugerFrappes, SEUIL_REUSSITE_RYTHME, verifierTempos } from '../frappes';
import { competencesDeLecture } from '../nommer-note/nommer-note';
import { Generateur, ResultatCompetence } from '../types';

export interface ParamsLireMelodie {
  cle: Cle;
  chiffrage: Chiffrage;
  evenements: readonly Evenement[];
  tempos: readonly number[];
  armure?: Armure;
  /** Durée des notes placées avant la première mesure. */
  anacrouse?: Duree;
  changements?: readonly Changement[];
  /** Nuances et articulations : écrites, pas jugées. */
  annotations?: readonly Annotation[];
}

export interface QuestionLireMelodie {
  type: 'lire-melodie';
  cle: Cle;
  armure: Armure;
  chiffrage: Chiffrage;
  evenements: readonly Evenement[];
  anacrouse?: Duree;
  changements?: readonly Changement[];
  annotations?: readonly Annotation[];
  /** Mélodie inconnue, tirée au sort (E21). */
  aVue?: boolean;
  /** Temps de chaque mesure battue, amorce comprise. */
  battus: number[];
  bpm: number;
  /** Une mesure d'amorce puis la pulsation pendant la mélodie (ms). */
  clicsMs: number[];
  attendusMs: number[];
  /** Note à nommer à chaque attaque. */
  attaquees: Hauteur[];
  choix: readonly NomNote[];
}

export interface FrappeNommee {
  nom: NomNote;
  ms: number;
}

export interface ReponseLireMelodie {
  frappes: readonly FrappeNommee[];
  compensationMs: number;
  toleranceMs: number;
}

const NOMS: readonly NomNote[] = ['do', 're', 'mi', 'fa', 'sol', 'la', 'si'];

/** Notes réellement attaquées : une note liée à la précédente ne se rejoue pas. */
function notesAttaquees(evenements: readonly Evenement[]): Hauteur[] {
  const notes: Hauteur[] = [];
  let prolongee = false;
  for (const e of evenements) {
    if (e.type !== 'note') continue;
    if (!prolongee) notes.push(e.hauteur);
    prolongee = e.lieeASuivante === true;
  }
  return notes;
}

function decouper({ evenements, chiffrage, anacrouse, changements }: Partition): Evenement[][] {
  const decoupage = decouperEnMesures(evenements, chiffrage, { anacrouse, changements });
  if (!decoupage.ok) throw new RangeError(`La mesure ${decoupage.mesure} n’est pas juste.`);
  return decoupage.mesures;
}

type Partition = Pick<ParamsLireMelodie, 'evenements' | 'chiffrage' | 'anacrouse' | 'changements'>;

/** Premier instant à jouer : après l'amorce, ou sur la levée, car sa mesure bat d'abord à vide. */
export function departMelodie({
  anacrouse,
  attendusMs,
  clicsMs,
  chiffrage,
}: Pick<QuestionLireMelodie, 'anacrouse' | 'attendusMs' | 'clicsMs' | 'chiffrage'>): number {
  return (anacrouse ? attendusMs[0] : clicsMs[pulsationDe(chiffrage).temps]) ?? 0;
}

/**
 * E9 : on suit une mélodie en touchant le nom de chaque note au moment où elle tombe.
 * Une seule frappe donne à la fois le nom et l'instant.
 */
export const lireMelodie: Generateur<ParamsLireMelodie, QuestionLireMelodie, ReponseLireMelodie> = {
  generer(params, graine) {
    const { cle, chiffrage, evenements, tempos, armure = 0 } = params;
    const { anacrouse, changements, annotations } = params;
    verifierTempos(tempos);
    const bpm = creerHasard(graine).choisir(tempos);
    const { temps, unite } = pulsationDe(chiffrage);
    const amorceMs = temps * periodeMs(bpm);
    // L'anacrouse occupe la fin de sa mesure : le début, vide, se bat quand même.
    const videMs = anacrouse
      ? dureeEnMs(dureeMesure(chiffrage), { bpm, unite }) - dureeEnMs(anacrouse, { bpm, unite })
      : 0;
    const debutMs = amorceMs + videMs;
    const attendusMs = attaques(evenements, { bpm, unite, debutMs });
    if (attendusMs.length === 0) throw new RangeError('Une mélodie contient au moins une note.');
    const finMs = attendusMs[attendusMs.length - 1] as number;
    const nombre = decouper(params).length;
    return {
      type: 'lire-melodie',
      cle,
      armure,
      chiffrage,
      evenements,
      ...(anacrouse && { anacrouse }),
      ...(changements && { changements }),
      ...(annotations && { annotations }),
      battus: tempsBattus(chiffrage, nombre, { anacrouse, changements }),
      bpm,
      clicsMs: instantsReguliers({
        debutMs: 0,
        bpm,
        nombre: Math.floor(finMs / periodeMs(bpm)) + 1,
      }),
      attendusMs,
      attaquees: notesAttaquees(evenements),
      choix: NOMS,
    };
  },

  corriger(question, { frappes, compensationMs, toleranceMs }) {
    const { jugement, enTrop } = jugerFrappes(question.attendusMs, departMelodie(question), {
      frappesMs: frappes.map((f) => f.ms),
      compensationMs,
      toleranceMs,
    });
    const restantes = [...frappes];
    const reussies: boolean[] = [];
    const competences: ResultatCompetence[] = question.attaquees.flatMap((note, i) => {
      const frappeMs = jugement.notes[i]?.frappeMs ?? null;
      const index = restantes.findIndex((f) => f.ms === frappeMs);
      const frappe = index >= 0 ? restantes.splice(index, 1)[0] : undefined;
      const reussi = frappe?.nom === note.nom;
      reussies.push(reussi);
      return [
        competenceNote(note, question.cle),
        ...competencesDeLecture(note, question.armure),
      ].map((id) => resultatCompetence(id, reussi, undefined));
    });
    const mesures = decouper(question).map((m) => m.length);
    const attaquesAvant = (nombre: number) =>
      notesAttaquees(
        question.evenements.slice(
          0,
          mesures.slice(0, nombre).reduce((a, b) => a + b, 0),
        ),
      ).length;
    const part = (liste: readonly boolean[]) => liste.filter(Boolean).length / liste.length;
    if (question.anacrouse) {
      const reussi = part(reussies.slice(0, attaquesAvant(1))) >= SEUIL_REUSSITE_RYTHME;
      competences.push({ id: 'rythme:anacrouse', reussi });
    }
    const [changement] = question.changements ?? [];
    if (changement) {
      const avant = changement.mesure - (question.anacrouse ? 0 : 1);
      const reussi = part(reussies.slice(attaquesAvant(avant))) >= SEUIL_REUSSITE_RYTHME;
      competences.push({ id: 'rythme:changement-mesure', reussi });
    }
    const justes = reussies.filter(Boolean).length;
    const score = justes / (question.attaquees.length + enTrop);
    if (question.aVue) {
      competences.push({ id: 'lecture:vue', reussi: score >= SEUIL_REUSSITE_RYTHME });
    }
    return { score, competences };
  },
};
