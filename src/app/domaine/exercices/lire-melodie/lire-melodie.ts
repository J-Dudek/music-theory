import { creerHasard } from '../../hasard/hasard';
import { Armure } from '../../notes/armure';
import { Cle } from '../../notes/cle';
import { Hauteur, NomNote } from '../../notes/hauteur';
import { duree } from '../../rythme/duree';
import { juger } from '../../rythme/juger';
import { attaques, Chiffrage, Evenement } from '../../rythme/mesure';
import { instantsReguliers, periodeMs } from '../../rythme/pulsation';
import { competenceNote, resultatCompetence } from '../competences';
import { verifierTempos } from '../frappes';
import { competencesDeLecture } from '../nommer-note/nommer-note';
import { Generateur, ResultatCompetence } from '../types';

export interface ParamsLireMelodie {
  cle: Cle;
  chiffrage: Chiffrage;
  evenements: readonly Evenement[];
  tempos: readonly number[];
  armure?: Armure;
}

export interface QuestionLireMelodie {
  type: 'lire-melodie';
  cle: Cle;
  armure: Armure;
  chiffrage: Chiffrage;
  evenements: readonly Evenement[];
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

/**
 * E9 : on suit une mélodie en touchant le nom de chaque note au moment où elle tombe.
 * Une seule frappe donne à la fois le nom et l'instant.
 */
export const lireMelodie: Generateur<ParamsLireMelodie, QuestionLireMelodie, ReponseLireMelodie> = {
  generer({ cle, chiffrage, evenements, tempos, armure = 0 }, graine) {
    verifierTempos(tempos);
    const bpm = creerHasard(graine).choisir(tempos);
    const debutMs = chiffrage.temps * periodeMs(bpm);
    const attendusMs = attaques(evenements, { bpm, unite: duree(1, chiffrage.unite), debutMs });
    if (attendusMs.length === 0) throw new RangeError('Une mélodie contient au moins une note.');
    const finMs = attendusMs[attendusMs.length - 1] as number;
    return {
      type: 'lire-melodie',
      cle,
      armure,
      chiffrage,
      evenements,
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
    const jugement = juger({
      attendus: question.attendusMs,
      frappes: frappes.map((f) => f.ms),
      compensationMs,
      toleranceMs,
    });
    const restantes = [...frappes];
    let justes = 0;
    const competences: ResultatCompetence[] = question.attaquees.flatMap((note, i) => {
      const frappeMs = jugement.notes[i]?.frappeMs ?? null;
      const index = restantes.findIndex((f) => f.ms === frappeMs);
      const frappe = index >= 0 ? restantes.splice(index, 1)[0] : undefined;
      const reussi = frappe?.nom === note.nom;
      if (reussi) justes++;
      return [competenceNote(note), ...competencesDeLecture(note, question.armure)].map((id) =>
        resultatCompetence(id, reussi, undefined),
      );
    });
    return { score: justes / (question.attaquees.length + jugement.enTrop.length), competences };
  },
};
