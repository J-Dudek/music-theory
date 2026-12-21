import { Alteration, Hauteur, NomNote, octaveFrancaise } from './hauteur';

/** Nombre d'altérations à la clé : dièses si positif (2 = fa♯ do♯), bémols si négatif. */
export type Armure = -7 | -6 | -5 | -4 | -3 | -2 | -1 | 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7;

/** Les altérations s'ajoutent toujours dans cet ordre. */
const ORDRE_DIESES: readonly NomNote[] = ['fa', 'do', 'sol', 're', 'la', 'mi', 'si'];
const ORDRE_BEMOLS: readonly NomNote[] = ['si', 'mi', 'la', 're', 'sol', 'do', 'fa'];

/** Nom de la tonalité majeure, qui sert aussi d'identifiant : « armure:sol ». */
export const TONALITE: Record<Armure, string> = {
  [-7]: 'dob',
  [-6]: 'solb',
  [-5]: 'reb',
  [-4]: 'lab',
  [-3]: 'mib',
  [-2]: 'sib',
  [-1]: 'fa',
  0: 'do',
  1: 'sol',
  2: 're',
  3: 'la',
  4: 'mi',
  5: 'si',
  6: 'fad',
  7: 'dod',
};

/** Altération que l'armure donne à toutes les notes de ce nom. */
export function alterationDeLArmure(nom: NomNote, armure: Armure): Alteration {
  const alterees = (armure > 0 ? ORDRE_DIESES : ORDRE_BEMOLS).slice(0, Math.abs(armure));
  if (!alterees.includes(nom)) return 0;
  return armure > 0 ? 1 : -1;
}

export type Signe = 'diese' | 'bemol' | 'becarre';

/** Signe à écrire devant la note, ou null quand l'armure suffit. */
export function signeAffiche(h: Hauteur, armure: Armure): Signe | null {
  return h.alteration === alterationDeLArmure(h.nom, armure) ? null : signeDe(h);
}

function signeDe(h: Hauteur): Signe {
  return h.alteration === 1 ? 'diese' : h.alteration === -1 ? 'bemol' : 'becarre';
}

/**
 * Signes d'une mesure entière : une altération vaut jusqu'à la barre, à sa hauteur, et il
 * faut un signe pour revenir en arrière. Elle est rappelée devant chaque note altérée.
 */
export function signesDeLaMesure(hauteurs: readonly Hauteur[], armure: Armure): (Signe | null)[] {
  const enCours = new Map<string, Alteration>();
  return hauteurs.map((h) => {
    const place = `${h.nom}${octaveFrancaise(h)}`;
    const avant = enCours.get(place) ?? alterationDeLArmure(h.nom, armure);
    enCours.set(place, h.alteration);
    return signeAffiche(h, armure) ?? (avant === h.alteration ? null : signeDe(h));
  });
}
