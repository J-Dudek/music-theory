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

/** Le test de niveau s'écrit dans le journal comme une séance, niveau par niveau. */
export const idPositionnement = (niveauId: string): string => `positionnement.${niveauId}`;

/** `passee` : étape sautée, le niveau ayant été réussi d'un coup (défi ou test de niveau). */
export type EtatEtape =
  'verrouillee' | 'ouverte' | 'terminee' | 'ratee' | 'validee' | 'doree' | 'passee';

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
 * Le défi d'un niveau ouvert peut se tenter d'emblée : réussi, il fait passer tout le niveau
 * — tout comme le test de niveau, qui les enchaîne.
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
    ouvert = e === 'terminee' || e === 'validee' || e === 'doree' || e === 'passee';
    return e;
  };

  for (const niveau of parcours) {
    const niveauOuvert: boolean = ouvert;
    const verdictDefi: EtatEtape = niveauOuvert
      ? meilleur(resumes(niveau.defi), (resume) => {
          const { valide, dore } = bilanNiveau(resume, { vitesse });
          return dore ? 'doree' : valide ? 'validee' : 'ratee';
        })
      : 'verrouillee';
    const defiReussi: boolean = verdictDefi === 'validee' || verdictDefi === 'doree';
    const teste: boolean =
      niveauOuvert && resumes(idPositionnement(niveau.id)).some(({ score }) => uniteValidee(score));
    const acquis: boolean = defiReussi || teste;
    for (const unite of niveau.unites) {
      const uniteOuverte = ouvert;
      for (const lecon of unite.lecons) {
        poser(lecon, () =>
          resumes(lecon).length > 0 ? 'terminee' : acquis ? 'passee' : 'ouverte',
        );
        if (acquis) ouvert = true;
      }
      const bilan = poser(unite.bilan, () => {
        const etat = meilleur(resumes(unite.bilan), ({ score }) =>
          uniteValidee(score) ? 'validee' : 'ratee',
        );
        return acquis && etat !== 'validee' ? 'passee' : etat;
      });
      if (acquis) ouvert = true;
      etats.set(
        unite.id,
        bilan === 'validee' || bilan === 'passee'
          ? 'validee'
          : uniteOuverte
            ? 'ouverte'
            : 'verrouillee',
      );
    }
    etats.set(niveau.defi, teste && !defiReussi ? 'passee' : verdictDefi);
    ouvert = acquis;
    etats.set(
      niveau.id,
      defiReussi ? verdictDefi : teste ? 'validee' : niveauOuvert ? 'ouverte' : 'verrouillee',
    );
  }
  return etats;
}
