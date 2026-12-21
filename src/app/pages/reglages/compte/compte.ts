import {
  afterNextRender,
  ChangeDetectionStrategy,
  Component,
  computed,
  ElementRef,
  inject,
  Injector,
  signal,
  viewChild,
} from '@angular/core';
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
  private readonly injecteur = inject(Injector);
  private readonly champCode = viewChild<ElementRef<HTMLInputElement>>('champCode');

  protected readonly etat = this.synchro.etat;
  protected readonly email = signal('');
  protected readonly code = signal('');
  protected readonly codeEnvoyeA = this.synchro.codeEnvoyeA;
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

  protected async envoyerCode(): Promise<void> {
    const email = this.email().trim();
    if (!email) return;
    this.occupe.set(true);
    this.message.set(null);
    try {
      await this.synchro.envoyerCode(email);
      this.code.set('');
      // Le bouton pressé disparaît : le champ suivant reprend le focus.
      afterNextRender(() => this.champCode()?.nativeElement.focus(), { injector: this.injecteur });
    } catch {
      this.message.set({
        texte: 'Envoi impossible : le serveur ne répond pas. Réessaie un peu plus tard.',
        erreur: true,
      });
    } finally {
      this.occupe.set(false);
    }
  }

  protected async validerCode(): Promise<void> {
    // Un code collé depuis l'e-mail peut porter des espaces.
    const code = this.code().replace(/\D/g, '');
    if (!code) return;
    this.occupe.set(true);
    this.message.set(null);
    try {
      if ((await this.synchro.validerCode(code)) === 'refuse') {
        this.message.set({
          texte: 'Ce code ne marche pas. Vérifie les chiffres, ou demande un nouveau code.',
          erreur: true,
        });
      }
    } catch (erreur) {
      console.error(erreur);
      this.message.set({
        texte: 'La connexion n’a pas abouti. Réessaie dans un instant.',
        erreur: true,
      });
    } finally {
      this.occupe.set(false);
    }
  }

  protected async changerAdresse(): Promise<void> {
    this.email.set(this.codeEnvoyeA() ?? '');
    this.message.set(null);
    await this.synchro.oublierCode();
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
