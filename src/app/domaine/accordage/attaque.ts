interface LectureNiveau {
  ms: number;
  db: number;
}

export interface EtatNiveau {
  /** Niveau le plus haut depuis la dernière attaque (dB). */
  sommet: number;
  /** Dernières lectures depuis ce sommet, de la plus ancienne à la plus récente. */
  recentes: readonly LectureNiveau[];
}

/** Creux puis remontée qui séparent deux notes ⚙️ Plus qu'un vibrato, moins qu'un silence. */
const RELIEF_DB = 6;
/** Un coup de langue remonte d'un coup ⚙️ Un souffle qui enfle prend plus de temps. */
const MONTEE_MS = 150;
/** Un vibrato remonte moins vite, ou moins haut, qu'une nouvelle note ⚙️ */
const MONTEE_NETTE_MS = 50;
const RELIEF_NET_DB = 10;
const SILENCE_DB = -90;

export const NIVEAU_MUET: EtatNiveau = { sommet: 0, recentes: [{ ms: 0, db: SILENCE_DB }] };

/**
 * Repère le début d'un son à son volume. La même note rejouée d'un coup de langue garde sa
 * hauteur : seul ce creux dit qu'il y en a deux. `nette` écarte le vibrato, quand une note de
 * trop compterait comme une faute.
 */
export function suivreNiveau(
  { sommet, recentes }: EtatNiveau,
  niveauDb: number,
  maintenantMs: number,
  { nette = false }: { nette?: boolean } = {},
): { etat: EtatNiveau; attaque: boolean } {
  const lecture = { ms: maintenantMs, db: Math.max(niveauDb, SILENCE_DB) };
  // La dernière lecture compte toujours : un appareil lent peut en sauter.
  const gardees = recentes.filter(
    ({ ms }, i) => i === recentes.length - 1 || maintenantMs - ms <= MONTEE_MS,
  );
  const creux = Math.min(...gardees.map(({ db }) => db));
  const creuxRecent = Math.min(
    ...gardees
      .filter(({ ms }, i) => i === gardees.length - 1 || maintenantMs - ms <= MONTEE_NETTE_MS)
      .map(({ db }) => db),
  );
  const attaque =
    sommet - creux >= RELIEF_DB &&
    lecture.db - creux >= RELIEF_DB &&
    (!nette || lecture.db - creuxRecent >= RELIEF_DB || lecture.db - creux >= RELIEF_NET_DB);
  return attaque || lecture.db > sommet
    ? { etat: { sommet: lecture.db, recentes: [lecture] }, attaque }
    : { etat: { sommet, recentes: [...gardees, lecture] }, attaque };
}
