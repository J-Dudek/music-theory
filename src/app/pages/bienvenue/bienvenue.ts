import { ChangeDetectionStrategy, Component, DestroyRef, inject, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { HorlogeAudio } from '../../infra/audio/horloge';
import { Sons } from '../../infra/audio/sons';
import { CROCHE_S, DUREE_JINGLE_S, JINGLE, jingleAJouer } from '../../ui/contenu/jingle';
import { InvitationCompte } from '../../ui/compte/invitation';
import { retenirBienvenue } from './premiere-ouverture';

const INTERLIGNE = 10;
const BAS = 70;
const PREMIERE_X = 40;
const PAS_X = 34;

/** Écran d'ouverture : la portée se dessine, puis « Entrer » joue le jingle de solfa. */
@Component({
  selector: 'app-bienvenue',
  imports: [RouterLink],
  templateUrl: './bienvenue.html',
  styleUrl: './bienvenue.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Bienvenue {
  private readonly router = inject(Router);
  private readonly horloge = inject(HorlogeAudio);
  private readonly sons = inject(Sons);
  protected readonly invitation = inject(InvitationCompte);
  private minuteur = 0;

  protected readonly lignes = [0, 2, 4, 6, 8].map((p) => BAS - (p * INTERLIGNE) / 2);
  /** Les notes de même début forment un accord, sur la même colonne. */
  protected readonly notes = JINGLE.map((n) => ({
    x: PREMIERE_X + n.debut * PAS_X,
    y: BAS - (n.position * INTERLIGNE) / 2,
    // Ligne supplémentaire du do grave, sous la portée.
    ajoutee: n.position <= -2,
    /** L'accord final se tient : têtes blanches, sans hampe. */
    tenue: n.duree >= 4,
    hampeEnHaut: n.position < 4,
    delaiS: n.debut * CROCHE_S,
    apparition: `${0.6 + n.debut * 0.08}s`,
  }));
  protected readonly largeur = PREMIERE_X * 2 + Math.max(...JINGLE.map((n) => n.debut)) * PAS_X;
  protected readonly joue = signal(false);

  constructor() {
    inject(DestroyRef).onDestroy(() => clearTimeout(this.minuteur));
  }

  protected retenir(): void {
    retenirBienvenue();
  }

  protected async entrer(): Promise<void> {
    // Un second appui passe la musique.
    if (this.joue()) return this.continuer();
    retenirBienvenue();
    this.joue.set(true);
    try {
      const contexte = await this.horloge.activer();
      this.sons.synthetiser(jingleAJouer(contexte.currentTime + 0.05), 'piano');
      this.minuteur = window.setTimeout(() => this.continuer(), DUREE_JINGLE_S * 1000);
    } catch {
      // Pas de son sur cet appareil : on entre tout de suite.
      this.continuer();
    }
  }

  private continuer(): void {
    clearTimeout(this.minuteur);
    void this.router.navigateByUrl('/', { replaceUrl: true });
  }
}
