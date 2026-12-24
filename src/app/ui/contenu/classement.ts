import { computed, effect, inject, Injectable, signal } from '@angular/core';
import type {
  DemandeClassement,
  PartieComptee,
  PartieOuverte,
  Refus,
  Surnom,
  VueClassement,
} from '../../domaine/jeux/classement';
import type { ReponseRapide } from '../../domaine/jeux/defi';
import { Journal } from '../../infra/stockage/journal';
import { Synchro } from '../../infra/synchro/synchro';
import { AmbianceService } from '../ambiances/ambiance';
import { Parcours } from './parcours';

/** Surnom au classement, retenu pour savoir hors ligne si le défi peut compter. */
const SURNOM = 'classement';
/** Au-delà, mieux vaut jouer sans être classé que d'attendre ⚙️ */
const ATTENTE_MS = 12_000;

export type Issue<T> = T | { erreur: Refus | 'injoignable' };

/** Le classement vu de l'application : elle demande, l'arbitre du serveur décide. */
@Injectable({ providedIn: 'root' })
export class Classement {
  private readonly synchro = inject(Synchro);
  private readonly journal = inject(Journal);
  private readonly ambiance = inject(AmbianceService);
  private readonly parcours = inject(Parcours);

  /** Réservé au titulaire du compte, là où un compte en ligne est permis. */
  readonly possible = computed(
    () => this.ambiance.config().comptePossible && this.journal.parTitulaire(),
  );
  readonly connecte = this.synchro.connecte;
  private readonly courant = signal<string | null>(null);
  readonly surnom = this.courant.asReadonly();
  /** Le prochain défi du jour peut-il compter ? */
  readonly actif = computed(() => this.possible() && this.connecte() && this.courant() !== null);

  constructor() {
    effect(() => {
      if (this.connecte()) {
        void this.journal.lireEtatSynchro(SURNOM).then((s) => this.courant.set(s));
      } else {
        this.courant.set(null);
      }
    });
  }

  /** Inscrit depuis un autre appareil ? Celui-ci ne le sait qu'en demandant. */
  async verifier(): Promise<void> {
    if (this.possible() && this.connecte() && this.courant() === null) await this.lire();
  }

  async lire(): Promise<Issue<VueClassement>> {
    const vue = await this.demander<VueClassement>({ action: 'lire' });
    if (!('erreur' in vue)) await this.retenir(vue.joueur?.surnom ?? null);
    return vue;
  }

  async inscrire(surnom: Surnom): Promise<Issue<{ joueur: { surnom: string } }>> {
    const issue = await this.demander<{ joueur: { surnom: string } }>({
      action: 'inscrire',
      surnom,
      ...this.parcours.progression(),
    });
    if (!('erreur' in issue)) await this.retenir(issue.joueur.surnom);
    return issue;
  }

  async quitter(): Promise<Issue<{ parti: true }>> {
    const issue = await this.demander<{ parti: true }>({ action: 'quitter' });
    if (!('erreur' in issue)) await this.retenir(null);
    return issue;
  }

  async commencer(): Promise<Issue<PartieOuverte>> {
    const issue = await this.demander<PartieOuverte>({
      action: 'commencer',
      ...this.parcours.progression(),
    });
    // Sorti du classement depuis un autre appareil.
    if ('erreur' in issue && issue.erreur === 'non-inscrit') await this.retenir(null);
    return issue;
  }

  terminer(
    partie: string,
    reponses: readonly (ReponseRapide | null)[],
  ): Promise<Issue<PartieComptee>> {
    return this.demander<PartieComptee>({ action: 'terminer', partie, reponses });
  }

  private async demander<T>(demande: DemandeClassement): Promise<Issue<T>> {
    let delai: ReturnType<typeof setTimeout> | undefined;
    try {
      return (await Promise.race([
        this.synchro.demanderArbitre(demande),
        new Promise((_, rejeter) => {
          delai = setTimeout(() => rejeter(new Error('Trop long.')), ATTENTE_MS);
        }),
      ])) as Issue<T>;
    } catch (e) {
      console.warn('Classement injoignable', e);
      return { erreur: 'injoignable' };
    } finally {
      clearTimeout(delai);
    }
  }

  private async retenir(surnom: string | null): Promise<void> {
    this.courant.set(surnom);
    await this.journal.ecrireEtatSynchro(SURNOM, surnom);
  }
}
