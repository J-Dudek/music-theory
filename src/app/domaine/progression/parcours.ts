import { ResumeSeance } from '../seance/resume';
import { bilanNiveau, uniteValidee } from './etapes';

export interface EtapesUnite {
  id: string;
  lecons: readonly string[];
  bilan: string;
}

export interface EtapesNiveau {
  id: string;
  unites: readonly EtapesUnite[];
  defi: string;
}

export interface SeanceFaite {
  leconId: string;
  resume: ResumeSeance;
}

export type EtatEtape = 'verrouillee' | 'ouverte' | 'terminee' | 'ratee' | 'validee' | 'doree';

type Verdict = 'ratee' | 'validee' | 'doree';

const RANG: Record<Verdict, number> = { ratee: 0, validee: 1, doree: 2 };

/** Meilleur verdict obtenu sur une épreuve : un essai raté ne fait pas perdre un acquis. */
function meilleur(
  resumes: readonly ResumeSeance[],
  juger: (resume: ResumeSeance) => Verdict,
): EtatEtape {
  if (resumes.length === 0) return 'ouverte';
  return resumes
    .map(juger)
    .reduce((acquis, verdict) => (RANG[verdict] > RANG[acquis] ? verdict : acquis));
}

/**
 * Le parcours est linéaire : chaque leçon ouvre la suivante, quel que soit son score ;
 * le bilan d'unité ouvre l'unité suivante et le défi ouvre le niveau suivant.
 */
export function etatParcours(
  parcours: readonly EtapesNiveau[],
  seances: readonly SeanceFaite[],
  { vitesse }: { vitesse: boolean },
): Map<string, EtatEtape> {
  const faites = new Map<string, ResumeSeance[]>();
  for (const { leconId, resume } of seances)
    faites.set(leconId, [...(faites.get(leconId) ?? []), resume]);
  const resumes = (id: string) => faites.get(id) ?? [];

  const etats = new Map<string, EtatEtape>();
  let ouvert = true;
  const poser = (id: string, etat: () => EtatEtape): EtatEtape => {
    const e = ouvert ? etat() : 'verrouillee';
    etats.set(id, e);
    ouvert = e === 'terminee' || e === 'validee' || e === 'doree';
    return e;
  };

  for (const niveau of parcours) {
    const niveauOuvert = ouvert;
    for (const unite of niveau.unites) {
      const uniteOuverte = ouvert;
      for (const lecon of unite.lecons)
        poser(lecon, () => (resumes(lecon).length > 0 ? 'terminee' : 'ouverte'));
      const bilan = poser(unite.bilan, () =>
        meilleur(resumes(unite.bilan), ({ score }) => (uniteValidee(score) ? 'validee' : 'ratee')),
      );
      etats.set(
        unite.id,
        bilan === 'validee' ? 'validee' : uniteOuverte ? 'ouverte' : 'verrouillee',
      );
    }
    const defi = poser(niveau.defi, () =>
      meilleur(resumes(niveau.defi), (resume) => {
        const { valide, dore } = bilanNiveau(resume, { vitesse });
        return dore ? 'doree' : valide ? 'validee' : 'ratee';
      }),
    );
    etats.set(
      niveau.id,
      defi === 'validee' || defi === 'doree' ? defi : niveauOuvert ? 'ouverte' : 'verrouillee',
    );
  }
  return etats;
}
