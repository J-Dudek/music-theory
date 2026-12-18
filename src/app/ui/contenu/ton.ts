import type { Ambiance } from '../ambiances/ambiance';

/**
 * Textes qui changent avec l'ambiance. Le contenu musical, lui, ne change jamais :
 * seuls le ton et la longueur des phrases varient.
 */
export interface RetourQuestion {
  juste: boolean;
  /** Nom de la note trouvée (« le sol »), quand la question portait sur une seule note. */
  note: string | null;
  /** Réponses justes d'affilée, celle-ci comprise. */
  serie: number;
}

export interface BilanAffiche {
  titre: string;
  phrase: string;
}

const liste = (elements: readonly string[]) => elements.join(' et ');

export function verdict(ton: Ambiance, { juste, note, serie }: RetourQuestion): string {
  switch (ton) {
    case 'enfant':
      if (!juste) return 'Presque ! Regarde bien, et on continue.';
      return note ? `Bravo, tu as trouvé ${note} !` : 'Bravo !';
    case 'ado':
      if (!juste) return 'Raté. Au suivant.';
      return serie >= 3 ? `Nickel. ${serie} d’affilée.` : 'Nickel.';
    case 'adulte':
      return juste ? 'Juste.' : 'Pas cette fois.';
  }
}

export function bilanSeance(
  ton: Ambiance,
  { justes, total, aConsolider }: { justes: number; total: number; aConsolider: readonly string[] },
): BilanAffiche {
  const rien = aConsolider.length === 0;
  switch (ton) {
    case 'enfant':
      return {
        titre:
          justes === total
            ? `Tout juste : ${total} sur ${total} !`
            : `${justes} bonnes réponses sur ${total} !`,
        phrase: rien
          ? 'Tu as tout trouvé, bravo !'
          : `On s’entraînera encore sur ${liste(aConsolider)}.`,
      };
    case 'ado':
      return {
        titre: `${justes}/${total}.`,
        phrase: rien ? 'Sans faute.' : `À reprendre : ${liste(aConsolider)}.`,
      };
    case 'adulte':
      return {
        titre: `${justes} sur ${total}.`,
        phrase: rien ? 'Tout est juste. Bien joué.' : `À consolider : ${liste(aConsolider)}.`,
      };
  }
}
