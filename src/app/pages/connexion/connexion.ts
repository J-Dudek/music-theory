import { ChangeDetectionStrategy, Component, inject, input, OnInit, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import type { LienConnexion } from '../../infra/synchro/appwrite';
import { Synchro } from '../../infra/synchro/synchro';

/** Arrivée par le lien magique reçu par e-mail. */
@Component({
  selector: 'app-connexion',
  imports: [RouterLink],
  template: `
    <section class="j6n-card bloc">
      <h1>Connexion</h1>
      @switch (etat()) {
        @case ('en-cours') {
          <p role="status">Connexion en cours…</p>
        }
        @case ('reussie') {
          <p role="status">
            C’est fait : tes séances se synchronisent maintenant entre tes appareils.
          </p>
          <a class="j6n-btn" routerLink="/">Reprendre le parcours</a>
        }
        @case ('panne') {
          <p role="alert">
            La connexion n’a pas abouti : le serveur n’a pas répondu comme prévu. Ton lien n’est pas
            en cause, réessaie dans un instant.
          </p>
          <button type="button" class="j6n-btn" (click)="connecter()">Réessayer</button>
        }
        @case ('echec') {
          <p role="alert">
            Ce lien ne marche plus : il a peut-être déjà servi ou dépassé une heure. Demande un code
            de connexion depuis les réglages.
          </p>
          <a class="j6n-btn" routerLink="/reglages">Aller aux réglages</a>
        }
      }
    </section>
  `,
  styles: `
    :host {
      display: block;
      max-width: 44rem;
      margin-inline: auto;
    }
    .bloc {
      display: grid;
      gap: var(--j6n-space-3);
      justify-items: start;
    }
    h1,
    p {
      margin: 0;
    }
    h1 {
      font-size: var(--j6n-text-2xl);
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Connexion implements OnInit {
  private readonly synchro = inject(Synchro);
  readonly tokenId = input<string>();
  /** Seul paramètre des serveurs jusqu'à la 2.7 ; les suivants l'acceptent encore. */
  readonly userId = input<string>();
  readonly secret = input<string>();
  protected readonly etat = signal<'en-cours' | 'reussie' | 'panne' | 'echec'>('en-cours');

  /** Gardé en mémoire : l'adresse est nettoyée dès l'arrivée. */
  private lien: LienConnexion | null = null;

  async ngOnInit(): Promise<void> {
    const userId = this.userId();
    const tokenId = this.tokenId();
    const secret = this.secret();
    // Le secret ne doit pas rester dans l'historique ni dans l'adresse affichée.
    history.replaceState(history.state, '', '/connexion');
    if (secret && (userId || tokenId)) this.lien = { userId, tokenId, secret };
    await this.connecter();
  }

  protected async connecter(): Promise<void> {
    if (!this.lien) {
      this.etat.set('echec');
      return;
    }
    this.etat.set('en-cours');
    try {
      const issue = await this.synchro.terminerConnexion(this.lien);
      this.etat.set(issue === 'ok' ? 'reussie' : 'echec');
    } catch (erreur) {
      console.error(erreur);
      this.etat.set('panne');
    }
  }
}
