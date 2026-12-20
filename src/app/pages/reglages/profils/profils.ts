import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Journal, PROFIL_LOCAL } from '../../../infra/stockage/journal';
import { Synchro } from '../../../infra/synchro/synchro';
import { Ambiance, AMBIANCES } from '../../../ui/ambiances/ambiance';

export const PSEUDO_MAX = 20;

/** Plusieurs personnes sur un même appareil : un profil chacun, sans compte. */
@Component({
  selector: 'app-profils',
  imports: [FormsModule],
  templateUrl: './profils.html',
  styleUrl: './profils.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Profils {
  private readonly journal = inject(Journal);
  private readonly synchro = inject(Synchro);

  protected readonly pseudoMax = PSEUDO_MAX;
  protected readonly ambiances = Object.values(AMBIANCES);
  protected readonly profils = computed(() =>
    this.journal.profils().map((p) => ({
      id: p.id,
      pseudo: p.pseudo,
      ambiance: AMBIANCES[p.ambiance].libelle,
      seances: this.journal.nombreSeances(p.id),
      titulaire: p.id === PROFIL_LOCAL,
      actif: p.id === this.journal.profil().id,
      synchronise: p.synchronise,
    })),
  );
  /** Seul l'adulte connecté, depuis son propre profil, choisit ce qui part sur son compte. */
  protected readonly synchroPossible = computed(() => {
    const e = this.synchro.etat();
    return e.etat === 'connecte' && !e.sessionPerdue && this.journal.profil().id === PROFIL_LOCAL;
  });
  protected readonly occupe = signal(false);
  protected readonly pseudo = signal('');
  protected readonly ambiance = signal<Ambiance>('enfant');
  protected readonly aSupprimer = signal<string | null>(null);
  protected readonly message = signal<string | null>(null);

  protected choisir(id: string, pseudo: string): void {
    this.journal.choisirProfil(id);
    this.message.set(`C’est maintenant le profil de ${pseudo}.`);
  }

  protected async creer(): Promise<void> {
    const pseudo = this.pseudo().trim().slice(0, PSEUDO_MAX);
    if (!pseudo) return;
    await this.journal.creerProfil(pseudo, this.ambiance());
    this.pseudo.set('');
    this.message.set(`Profil de ${pseudo} créé : c’est lui qui est utilisé maintenant.`);
  }

  protected async synchroniser(id: string, pseudo: string, oui: boolean): Promise<void> {
    this.occupe.set(true);
    try {
      await this.synchro.synchroniserProfil(id, oui);
      this.message.set(
        oui
          ? `Les séances de ${pseudo} partent maintenant sur ton compte.`
          : `Les données de ${pseudo} sont effacées de ton compte ; elles restent sur cet appareil.`,
      );
    } catch {
      this.message.set('Le serveur ne répond pas : réessaie quand tu seras en ligne.');
    } finally {
      this.occupe.set(false);
    }
  }

  protected async supprimer(id: string, pseudo: string): Promise<void> {
    this.occupe.set(true);
    try {
      await this.synchro.supprimerProfil(id);
      this.message.set(`Profil de ${pseudo} supprimé, avec ses séances.`);
    } catch {
      this.message.set(
        `Ses données sont aussi sur ton compte : connecte-toi pour supprimer le profil de ${pseudo}.`,
      );
    } finally {
      this.aSupprimer.set(null);
      this.occupe.set(false);
    }
  }
}
