import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { Synchro } from '../../../infra/synchro/synchro';
import { AmbianceService } from '../../../ui/ambiances/ambiance';

type Message = { texte: string; erreur: boolean } | null;

@Component({
  selector: 'app-compte',
  imports: [FormsModule, RouterLink],
  templateUrl: './compte.html',
  styleUrl: './compte.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Compte {
  private readonly synchro = inject(Synchro);
  private readonly ambiance = inject(AmbianceService);

  protected readonly etat = this.synchro.etat;
  protected readonly email = signal('');
  protected readonly envoi = signal<'pret' | 'en-cours' | 'envoye'>('pret');
  protected readonly message = signal<Message>(null);
  protected readonly confirmerSuppression = signal(false);
  protected readonly occupe = signal(false);

  protected readonly comptePossible = computed(() => this.ambiance.config().comptePossible);
  protected readonly formulaire = computed(() => {
    const e = this.etat();
    return e.etat === 'deconnecte' ? this.comptePossible() : e.sessionPerdue;
  });
  protected readonly heure = computed(() => {
    const e = this.etat();
    if (e.etat !== 'connecte' || e.derniere === null) return null;
    return new Date(e.derniere).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
  });

  protected async envoyerLien(): Promise<void> {
    const email = this.email().trim();
    if (!email) return;
    this.envoi.set('en-cours');
    this.message.set(null);
    try {
      await this.synchro.envoyerLien(email);
      this.envoi.set('envoye');
    } catch {
      this.envoi.set('pret');
      this.message.set({
        texte: 'Envoi impossible : le serveur ne répond pas. Réessaie un peu plus tard.',
        erreur: true,
      });
    }
  }

  protected async synchroniser(): Promise<void> {
    await this.synchro.synchroniser();
  }

  protected async deconnecter(): Promise<void> {
    await this.executer(() => this.synchro.deconnecter(), 'Déconnecté. Tes séances restent ici.');
  }

  protected async supprimer(): Promise<void> {
    await this.executer(
      () => this.synchro.supprimerCompte(),
      'Compte supprimé, ainsi que tes données en ligne. Celles de cet appareil restent.',
    );
    this.confirmerSuppression.set(false);
  }

  private async executer(action: () => Promise<void>, reussite: string): Promise<void> {
    this.occupe.set(true);
    this.message.set(null);
    try {
      await action();
      this.envoi.set('pret');
      this.message.set({ texte: reussite, erreur: false });
    } catch {
      this.message.set({
        texte: 'Le serveur ne répond pas. Réessaie quand tu seras connecté à Internet.',
        erreur: true,
      });
    } finally {
      this.occupe.set(false);
    }
  }
}
