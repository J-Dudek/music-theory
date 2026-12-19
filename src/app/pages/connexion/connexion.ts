import { ChangeDetectionStrategy, Component, inject, input, OnInit, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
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
        @case ('echec') {
          <p role="alert">
            Ce lien ne marche plus : il a peut-être déjà servi ou dépassé une heure. Demande-en un
            nouveau depuis les réglages.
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
  /** Nom du paramètre sur les serveurs plus anciens. */
  readonly userId = input<string>();
  readonly secret = input<string>();
  protected readonly etat = signal<'en-cours' | 'reussie' | 'echec'>('en-cours');

  async ngOnInit(): Promise<void> {
    const id = this.tokenId() ?? this.userId();
    const secret = this.secret();
    // Le secret ne doit pas rester dans l'historique ni dans l'adresse affichée.
    history.replaceState(history.state, '', '/connexion');
    if (!id || !secret) {
      this.etat.set('echec');
      return;
    }
    try {
      await this.synchro.terminerConnexion(id, secret);
      this.etat.set('reussie');
    } catch {
      this.etat.set('echec');
    }
  }
}
