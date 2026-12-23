import type { Depot, Filtre, Joueur, PartieClassee } from './arbitre';

const structuredCloneJson = <T>(x: T): T => JSON.parse(JSON.stringify(x)) as T;

/** Pour les tests : les mêmes règles que les tables du serveur. */
export class DepotEnMemoire implements Depot {
  readonly joueurs = new Map<string, Joueur>();
  readonly parties = new Map<string, PartieClassee>();
  async joueur(id: string) {
    return this.joueurs.get(id) ?? null;
  }
  async inscrire(j: Joueur) {
    if ([...this.joueurs.values()].some((x) => x.surnom === j.surnom)) return 'surnom-pris';
    this.joueurs.set(j.id, j);
    return 'ok';
  }
  async modifier(id: string, champs: Partial<Joueur>) {
    this.joueurs.set(id, { ...(this.joueurs.get(id) as Joueur), ...champs });
  }
  async effacer(id: string) {
    this.joueurs.delete(id);
    this.parties.delete(id);
  }
  async poserPartie(id: string, p: PartieClassee) {
    this.parties.set(id, structuredCloneJson(p));
  }
  async lirePartie(id: string) {
    return this.parties.get(id) ?? null;
  }
  async consommerPartie(id: string) {
    return this.parties.delete(id);
  }
  private tries({ semaine, niveau: n }: Filtre) {
    const points = (j: Joueur) => (semaine === null ? j.pointsTotal : j.pointsSemaine);
    return [...this.joueurs.values()]
      .filter((j) => points(j) > 0)
      .filter((j) => (semaine === null || j.semaine === semaine) && (n === null || j.niveau === n))
      .map((j) => ({ joueur: j, points: points(j) }))
      .sort((a, b) => b.points - a.points);
  }
  async premiers(filtre: Filtre, limite: number) {
    return this.tries(filtre)
      .slice(0, limite)
      .map(({ joueur }) => joueur);
  }
  async compter(filtre: Filtre, plusDe: number) {
    return this.tries(filtre).filter((x) => x.points > plusDe).length;
  }
}
