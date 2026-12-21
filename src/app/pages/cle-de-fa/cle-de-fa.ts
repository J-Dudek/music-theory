import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { RouterLink } from '@angular/router';
import { lireNote } from '../../domaine/notes/hauteur';
import { PorteeNotes } from '../../ui/composants/dessins/portee-notes';
import { ETAT_AFFICHE } from '../../ui/contenu/libelles';
import { Parcours } from '../../ui/contenu/parcours';

/** Module facultatif : ses leçons s'ouvrent dans la même page de séance que le parcours. */
@Component({
  selector: 'app-cle-de-fa',
  imports: [RouterLink, NgTemplateOutlet, PorteeNotes],
  templateUrl: './cle-de-fa.html',
  styleUrls: ['../page.css', '../../ui/parcours/etapes.css', './cle-de-fa.css'],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CleDeFa {
  protected readonly parcours = inject(Parcours);
  protected readonly module = this.parcours.module;
  protected readonly fa = [lireNote('fa2')];
  protected readonly prochaine = this.parcours.prochaineDuModule;
  /** Avant d'avoir commencé, celui qui lit déjà peut tout passer d'un coup. */
  protected readonly defiPropose = computed(
    () => this.prochaine()?.id === this.module.unites[0]?.lecons[0]?.id,
  );

  protected etat(id: string) {
    const etat = this.parcours.etat(id);
    return { ...ETAT_AFFICHE[etat], etat, accessible: etat !== 'verrouillee' };
  }
}
