export interface ResultatCompetence {
  id: string;
  reussi: boolean;
  tempsMs?: number;
}

export interface Resultat {
  competences: ResultatCompetence[];
  /** De 0 à 1. */
  score: number;
}

/** Un exercice se rejoue à l'identique à partir de ses paramètres et de sa graine. */
export interface Generateur<P, Q, R> {
  generer(params: P, graine: number): Q;
  corriger(question: Q, reponse: R): Resultat;
}
