import { mediane } from '../rythme/statistiques';
import { competencesMesurees } from '../seance/resume';
import { estMaitrisee } from './maitrise';
import { SeanceDatee } from './statistiques';

export type IdJalon = 'huit-notes' | 'premiere-melodie' | 'deux-secondes';

export interface Jalon {
  id: IdJalon;
  atteint: boolean;
  /** Où l'on en est ; null tant que rien n'a été mesuré. */
  valeur: number | null;
  cible: number;
}

const NOTES_A_LIRE = 8;
const MELODIE_REUSSIE = 0.8;
const TEMPS_VISE_MS = 2000;
/** En dessous, un temps médian dépend trop d'une ou deux réponses. */
const NOTES_PAR_SEANCE = 10;

/** Jalons concrets, recalculés à partir du journal comme le reste de la progression. */
export function jalons(
  seances: readonly SeanceDatee[],
  maitrises: ReadonlyMap<string, number>,
): Jalon[] {
  const notes = [...maitrises].filter(
    ([id, m]) => id.startsWith('note:') && estMaitrisee(m),
  ).length;
  const melodie = seances.some((s) =>
    s.resultats.some(
      ({ type, resultat }) => type === 'lire-melodie' && resultat.score >= MELODIE_REUSSIE,
    ),
  );
  const medianes = seances.flatMap((s) => {
    const temps = s.resultats.flatMap((r) =>
      competencesMesurees(r).flatMap(({ id, tempsMs }) =>
        id.startsWith('note:') && tempsMs !== undefined ? [tempsMs] : [],
      ),
    );
    return temps.length >= NOTES_PAR_SEANCE ? [mediane(temps)] : [];
  });
  const meilleur = medianes.length === 0 ? null : Math.min(...medianes);
  return [
    { id: 'huit-notes', atteint: notes >= NOTES_A_LIRE, valeur: notes, cible: NOTES_A_LIRE },
    { id: 'premiere-melodie', atteint: melodie, valeur: melodie ? 1 : 0, cible: 1 },
    {
      id: 'deux-secondes',
      atteint: meilleur !== null && meilleur < TEMPS_VISE_MS,
      valeur: meilleur,
      cible: TEMPS_VISE_MS,
    },
  ];
}
