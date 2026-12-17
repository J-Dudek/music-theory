import { z } from 'zod';
import { competencesDe, genererQuestion } from '../exercices/registre';
import { decouperEnMesures } from '../rythme/mesure';
import { exerciceDe, illustrationDe } from './convertir';
import { EcranJson, ExerciceJson, schemaNiveau } from './schemas';

export interface ErreurContenu {
  chemin: string;
  message: string;
}

const EXERCICES_PAR_LECON = { min: 8, max: 12 };

/**
 * Règles du contenu : forme des fichiers, identifiants uniques, une nouveauté par leçon,
 * aucune compétence utilisée avant d'être enseignée, questions valides sur `graines` graines.
 * Les niveaux sont lus dans l'ordre du parcours.
 */
export function verifierContenu(
  niveaux: readonly unknown[],
  { graines = 1000 }: { graines?: number } = {},
): ErreurContenu[] {
  z.config(z.locales.fr());
  const erreurs: ErreurContenu[] = [];
  const signaler = (chemin: string, message: string) => erreurs.push({ chemin, message });
  const ids = new Set<string>();
  const noter = (id: string) => {
    if (ids.has(id)) signaler(id, 'identifiant déjà utilisé.');
    ids.add(id);
  };
  const enseignees = new Set<string>();

  const verifierEcrans = (chemin: string, ecrans: readonly EcranJson[] = []) =>
    ecrans.forEach((ecran, i) => {
      if (!ecran.illustration) return;
      const ici = `${chemin} › écran ${i + 1}`;
      try {
        const illustration = illustrationDe(ecran.illustration);
        if (illustration.type === 'rythme') {
          const decoupage = decouperEnMesures(illustration.evenements, illustration.chiffrage);
          if (!decoupage.ok) {
            signaler(
              ici,
              `la mesure ${decoupage.mesure} ${decoupage.raison === 'incomplete' ? 'est incomplète' : 'déborde'}.`,
            );
          }
        }
      } catch (e) {
        signaler(ici, (e as Error).message);
      }
    });

  /** Renvoie les compétences exercées, ou null si un exercice est illisible. */
  const verifierExercices = (
    chemin: string,
    exercices: readonly ExerciceJson[],
    permises: ReadonlySet<string>,
  ): Set<string> | null => {
    const utilisees = new Set<string>();
    let lisibles = true;
    exercices.forEach((json, i) => {
      const ici = `${chemin} › exercice ${i + 1}`;
      let exercice;
      try {
        exercice = exerciceDe(json);
      } catch (e) {
        signaler(ici, (e as Error).message);
        lisibles = false;
        return;
      }
      if (
        exercice.type === 'nommer-note' &&
        new Set(exercice.params.notes.map((n) => n.nom)).size < 2
      ) {
        signaler(ici, 'il faut au moins deux noms différents, sinon la réponse est donnée.');
      }
      for (const competence of competencesDe(exercice)) {
        utilisees.add(competence);
        if (!permises.has(competence)) {
          signaler(ici, `${competence} n’a pas encore été enseignée.`);
        }
      }
      for (let graine = 0; graine < graines; graine++) {
        try {
          genererQuestion(exercice, graine);
        } catch (e) {
          signaler(ici, `graine ${graine} : ${(e as Error).message}`);
          break;
        }
      }
    });
    return lisibles ? utilisees : null;
  };

  niveaux.forEach((brut, i) => {
    const lu = schemaNiveau.safeParse(brut);
    if (!lu.success) {
      const id = (brut as { id?: unknown } | null)?.id;
      const nom = typeof id === 'string' ? id : `niveau ${i + 1}`;
      for (const probleme of lu.error.issues) {
        const chemin = probleme.path.join('.');
        signaler(chemin ? `${nom} › ${chemin}` : nom, probleme.message);
      }
      return;
    }
    const niveau = lu.data;
    noter(niveau.id);
    for (const unite of niveau.unites) {
      noter(unite.id);
      for (const lecon of unite.lecons) {
        noter(lecon.id);
        const total = lecon.exercices.reduce((somme, e) => somme + e.nombre, 0);
        if (total < EXERCICES_PAR_LECON.min || total > EXERCICES_PAR_LECON.max) {
          signaler(
            lecon.id,
            `${total} exercices ; une leçon en compte de ${EXERCICES_PAR_LECON.min} à ${EXERCICES_PAR_LECON.max}.`,
          );
        }
        verifierEcrans(lecon.id, lecon.intro);
        const nouveaute = lecon.nouveaute;
        if (nouveaute !== null && enseignees.has(nouveaute)) {
          signaler(lecon.id, `${nouveaute} a déjà été enseignée.`);
        }
        const permises = new Set(enseignees);
        if (nouveaute !== null) permises.add(nouveaute);
        const utilisees = verifierExercices(lecon.id, lecon.exercices, permises);
        if (nouveaute !== null && utilisees && !utilisees.has(nouveaute)) {
          signaler(lecon.id, `la nouveauté ${nouveaute} n’est pas exercée.`);
        }
        if (nouveaute !== null) enseignees.add(nouveaute);
      }
      noter(unite.bilan.id);
      verifierEcrans(unite.bilan.id, unite.bilan.intro);
      verifierExercices(unite.bilan.id, unite.bilan.exercices, enseignees);
    }
    noter(niveau.defi.id);
    verifierEcrans(niveau.defi.id, niveau.defi.intro);
    verifierExercices(niveau.defi.id, niveau.defi.exercices, enseignees);
  });
  return erreurs;
}
