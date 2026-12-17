export interface Hasard {
  /** Réel dans [0, 1[. */
  reel(): number;
  /** Entier entre `min` et `max`, bornes comprises. */
  entier(min: number, max: number): number;
  choisir<T>(liste: readonly T[]): T;
  melanger<T>(liste: readonly T[]): T[];
}

/**
 * Générateur à graine (mulberry32) : un exercice se rejoue à l'identique à partir
 * de ses paramètres et de sa graine. Jamais de Math.random() dans le domaine.
 */
export function creerHasard(graine: number): Hasard {
  if (!Number.isInteger(graine)) throw new RangeError('La graine doit être un entier.');
  let etat = graine | 0;
  const reel = () => {
    etat = (etat + 0x6d2b79f5) | 0;
    let t = Math.imul(etat ^ (etat >>> 15), 1 | etat);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const entier = (min: number, max: number) => {
    if (!Number.isInteger(min) || !Number.isInteger(max) || min > max) {
      throw new RangeError(`Bornes invalides : ${min}, ${max}.`);
    }
    return min + Math.floor(reel() * (max - min + 1));
  };
  return {
    reel,
    entier,
    choisir: <T>(liste: readonly T[]): T => {
      if (liste.length === 0) throw new RangeError('Rien à choisir dans une liste vide.');
      return liste[entier(0, liste.length - 1)] as T;
    },
    melanger: <T>(liste: readonly T[]): T[] => {
      const copie = [...liste];
      for (let i = copie.length - 1; i > 0; i--) {
        const j = entier(0, i);
        [copie[i], copie[j]] = [copie[j] as T, copie[i] as T];
      }
      return copie;
    },
  };
}
