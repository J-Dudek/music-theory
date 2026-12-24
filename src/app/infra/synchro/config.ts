/**
 * Adresse et projet du serveur : publics par nature, ils sont dans le build. Aucune clé
 * d'API ici : les droits viennent de la session de l'utilisateur et des permissions par ligne.
 */
/** Adresse publique de l'application : l'APK ouvre lui-même ses liens. */
export const SITE = 'https://solfa.byj6n.fr';

export const APPWRITE = {
  endpoint: 'https://appwrite.byj6n.fr/v1',
  projet: '6b253a8d0011253eee30',
  base: 'solfa',
  tableSeances: 'seances',
  tableProfils: 'profils',
  fonctionSuppression: 'supprimer-compte',
  fonctionClassement: 'classement',
} as const;
