import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { Synchro } from '../../infra/synchro/synchro';
import { Journal } from '../../infra/stockage/journal';
import { AmbianceService } from '../../ui/ambiances/ambiance';
import { Compte } from '../reglages/compte/compte';
import { PSEUDO_MAX } from '../reglages/profils/profils';

/** Ce que le compte apporte, et ce qu'il ne fera jamais. */
const ENGAGEMENTS = [
  {
    icone: '🚫',
    titre: 'Aucune publicité',
    texte: 'Ni bannière, ni vidéo à regarder pour continuer. Jamais.',
  },
  {
    icone: '🕶️',
    titre: 'Aucun traçage',
    texte: 'Ni mesure d’audience, ni traceur, ni revente : seules tes séances et tes réglages sont gardés.',
  },
  {
    icone: '📱',
    titre: 'Sur tous tes appareils',
    texte: 'Commence sur le téléphone, continue sur l’ordinateur : ton parcours, ton XP et ta série suivent.',
  },
  {
    icone: '🎭',
    titre: 'Ton surnom',
    texte: 'Pas besoin de ton vrai nom : choisis celui qui s’affiche, et change-le quand tu veux.',
  },
  {
    icone: '✉️',
    titre: 'Sans mot de passe',
    texte: 'Un lien de connexion arrive par e-mail : rien à retenir, rien à se faire voler.',
  },
  {
    icone: '🗝️',
    titre: 'Tes données restent à toi',
    texte: 'Une sauvegarde en un clic, et la suppression du compte efface tout ce qui est en ligne.',
  },
] as const;

@Component({
  selector: 'app-ton-compte',
  imports: [FormsModule, RouterLink, Compte],
  templateUrl: './ton-compte.html',
  styleUrls: ['../page.css', './ton-compte.css'],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TonCompte {
  private readonly journal = inject(Journal);
  private readonly ambiance = inject(AmbianceService);
  protected readonly etat = inject(Synchro).etat;

  protected readonly engagements = ENGAGEMENTS;
  protected readonly pseudoMax = PSEUDO_MAX;
  protected readonly comptePossible = computed(() => this.ambiance.config().comptePossible);
  protected readonly pseudo = signal(this.journal.profil().pseudo);
  protected readonly enregistre = signal(false);

  protected async enregistrerPseudo(): Promise<void> {
    const pseudo = this.pseudo().trim().slice(0, PSEUDO_MAX);
    if (!pseudo || pseudo === this.journal.profil().pseudo) return;
    await this.journal.modifierProfil({ pseudo });
    this.pseudo.set(pseudo);
    this.enregistre.set(true);
  }
}
