import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Journal, PROFIL_LOCAL } from '../../../infra/stockage/journal';
import { Ambiance, AMBIANCES } from '../../../ui/ambiances/ambiance';

const PSEUDO_MAX = 20;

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
    })),
  );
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

  protected async supprimer(id: string, pseudo: string): Promise<void> {
    await this.journal.supprimerProfil(id);
    this.aSupprimer.set(null);
    this.message.set(`Profil de ${pseudo} supprimé, avec ses séances.`);
  }
}
