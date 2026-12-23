import { Essai, estMaitrisee, maitrise } from '../progression/maitrise';
import { SeanceFaite } from '../progression/parcours';
import { xpLecon } from '../progression/xp';
import { competencesMesurees, ResultatQuestion, resumerSeance } from './resume';

/** Ligne du journal : on n'en modifie ni n'en supprime jamais une. */
export interface SeanceEnregistree {
  /** UUID : deux appareils fusionnent leurs journaux sans conflit. */
  id: string;
  leconId: string;
  /** Instant du début (ms depuis 1970). */
  debutMs: number;
  dureeS: number;
  resultats: ResultatQuestion[];
  versionContenu: number;
}

export interface BilanJournal {
  xp: number;
  xpParSeance: Map<string, number>;
  maitrises: Map<string, number>;
  /** Début de la dernière séance où chaque compétence a été vue (ms). */
  derniereVue: Map<string, number>;
}

function maitriseDe(essais: readonly Essai[], vitesse: boolean): number {
  // Une compétence sans temps mesuré (rythme) se juge à l'exactitude seule.
  const avecTemps = vitesse && essais.some((e) => e.tempsMs !== undefined);
  return maitrise(essais, { avecTemps });
}

/** Maîtrise et XP se recalculent toujours à partir du journal. */
export function bilanJournal(
  seances: readonly SeanceEnregistree[],
  { vitesse }: { vitesse: boolean },
): BilanJournal {
  const essais = new Map<string, Essai[]>();
  const xpParSeance = new Map<string, number>();
  const derniereVue = new Map<string, number>();
  let xp = 0;
  for (const s of [...seances].sort((a, b) => a.debutMs - b.debutMs)) {
    const touchees = new Set<string>();
    const avant = new Map<string, boolean>();
    for (const question of s.resultats) {
      for (const { id, reussi, tempsMs } of competencesMesurees(question)) {
        const liste = essais.get(id) ?? [];
        if (!touchees.has(id)) {
          touchees.add(id);
          avant.set(id, estMaitrisee(maitriseDe(liste, vitesse)));
        }
        liste.push(tempsMs === undefined ? { reussi } : { reussi, tempsMs });
        derniereVue.set(id, s.debutMs);
        essais.set(id, liste);
      }
    }
    const nouvellesMaitrisees = [...touchees].filter(
      (id) => !avant.get(id) && estMaitrisee(maitriseDe(essais.get(id) ?? [], vitesse)),
    ).length;
    const gagne = xpLecon({ score: resumerSeance(s.resultats).score, nouvellesMaitrisees });
    xpParSeance.set(s.id, gagne);
    xp += gagne;
  }
  const maitrises = new Map([...essais].map(([id, e]) => [id, maitriseDe(e, vitesse)]));
  return { xp, xpParSeance, maitrises, derniereVue };
}

export function seancesFaites(seances: readonly SeanceEnregistree[]): SeanceFaite[] {
  return seances.map(({ leconId, resultats }) => ({ leconId, resume: resumerSeance(resultats) }));
}
