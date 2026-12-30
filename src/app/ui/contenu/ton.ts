import type { Manque } from '../../domaine/progression/etapes';
import type { Ambiance } from '../ambiances/ambiance';

/**
 * Textes qui changent avec l'ambiance. Le contenu musical, lui, ne change jamais :
 * seuls le ton et la longueur des phrases varient.
 */
export interface RetourQuestion {
  juste: boolean;
  /** Nom de la note trouvée (« le sol »), quand la question portait sur une seule note. */
  note: string | null;
}

export interface BilanAffiche {
  titre: string;
  phrase: string;
}

const liste = (elements: readonly string[]) => elements.join(' et ');

export function verdict(ton: Ambiance, { juste, note }: RetourQuestion): string {
  switch (ton) {
    case 'enfant':
      if (!juste) return 'Presque ! Regarde bien, et on continue.';
      return note ? `Bravo, tu as trouvé ${note} !` : 'Bravo !';
    case 'ado':
      return juste ? 'Nickel.' : 'Raté. Au suivant.';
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

/** Pourquoi une épreuve n'est pas validée, avec le résultat obtenu et celui qu'il faut. */
export function direManque({ critere, obtenu, requis }: Manque): string {
  const nombre = (n: number) => String(n).replace('.', ',');
  switch (critere) {
    case 'score':
      return `En moyenne, tes réponses sont justes à ${obtenu} % : il faut ${requis} %.`;
    case 'rythme':
      return `Tes frappes : ${obtenu} % de justes, il en faut ${requis} %.`;
    case 'vitesse':
      return `Ta lecture : ${nombre(obtenu)} s par note, il faut ${nombre(requis)} s au plus.`;
  }
}
