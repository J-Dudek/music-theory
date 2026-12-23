import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { RouterLink } from '@angular/router';
import { meilleurScore } from '../../domaine/jeux/course';
import { serie } from '../../domaine/progression/serie';
import { Journal } from '../../infra/stockage/journal';
import { Aujourdhui } from '../../ui/contenu/aujourdhui';
import { ETAT_AFFICHE, jourLocal, VEDETTE_AFFICHEE } from '../../ui/contenu/libelles';
import { NOTES_POUR_JOUER, Parcours } from '../../ui/contenu/parcours';
import { AmbianceService } from '../../ui/ambiances/ambiance';
import { PorteeAnimee } from '../../ui/composants/dessins/portee-animee';
import { Icone } from '../../ui/composants/icone/icone';
import { Mascotte } from '../../ui/composants/mascotte/mascotte';
import { InvitationCompte } from '../../ui/compte/invitation';
import { ParcoursCarte } from '../../ui/parcours/parcours-carte';
import { ParcoursPaliers } from '../../ui/parcours/parcours-paliers';

@Component({
  selector: 'app-accueil',
  imports: [
    Icone,
    Mascotte,
    NgTemplateOutlet,
    ParcoursCarte,
    ParcoursPaliers,
    PorteeAnimee,
    RouterLink,
  ],
  templateUrl: './accueil.html',
  styleUrls: ['../../ui/parcours/etapes.css', './accueil.css'],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Accueil {
  protected readonly parcours = inject(Parcours);
  protected readonly invitation = inject(InvitationCompte);
  private readonly aujourdhui = inject(Aujourdhui);
  private readonly journal = inject(Journal);
  protected readonly etatAffiche = ETAT_AFFICHE;
  private readonly ambiance = inject(AmbianceService);
  protected readonly vue = computed(() => this.ambiance.config().vueParcours);
  protected readonly guide = computed(() => this.ambiance.config().guide);
  /** Avec plusieurs profils sur l'appareil, on dit à qui est ce parcours. */
  protected readonly pseudo = computed(() =>
    this.journal.profils().length > 1 ? this.journal.profil().pseudo : null,
  );

  protected readonly prochaine = this.parcours.prochaine;
  /** Au début d'un niveau, celui qui lit déjà peut le passer en réussissant son défi. */
  protected readonly defiPourPasser = computed(() => {
    const p = this.prochaine();
    if (!p || p.genre !== 'lecon') return null;
    const premiere = this.parcours.etapes.find((e) => e.niveau === p.niveau);
    const defi = this.parcours.etapes.find((e) => e.niveau === p.niveau && e.genre === 'defi');
    return premiere?.id === p.id && defi && this.parcours.etat(defi.id) === 'ouverte'
      ? {
          ...defi,
          ...(this.ambiance.config().niveauxEnIles
            ? { du: `de l’île ${p.niveau + 1}`, tout: 'toute l’île' }
            : { du: `du niveau ${p.niveau}`, tout: 'tout le niveau' }),
        }
      : null;
  });
  protected readonly xp = computed(() => this.parcours.bilan().xp);
  protected readonly semaines = computed(() => {
    const activites = this.journal.seances().map((s) => ({
      jour: jourLocal(s.debutMs),
      minutes: s.dureeS / 60,
    }));
    return serie(activites, this.journal.profil().objectif, this.aujourdhui.jour()).semaines;
  });
  /** Attend une première séance : débuter par un défi découragerait. */
  protected readonly defiDuJour = computed(() => {
    if (this.journal.vide()) return null;
    const { leconId, vedette } = this.parcours.defiDuJour();
    return {
      vedette: VEDETTE_AFFICHEE[vedette],
      score: meilleurScore(this.journal.seances(), leconId),
    };
  });
  protected readonly jouerPropose = computed(
    () =>
      this.ambiance.config().micro &&
      this.parcours.instrument() !== null &&
      this.parcours.notesAJouer().length >= NOTES_POUR_JOUER,
  );
  protected readonly debut = computed(() => this.journal.vide());

  protected etat(id: string) {
    return this.etatAffiche[this.parcours.etat(id)];
  }

  protected accessible(id: string): boolean {
    return this.parcours.etat(id) !== 'verrouillee';
  }
}
