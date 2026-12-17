import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { RouterLink } from '@angular/router';
import { serie } from '../../domaine/progression/serie';
import { Journal } from '../../infra/stockage/journal';
import { ETAT_AFFICHE, jourLocal } from '../../ui/contenu/libelles';
import { Parcours } from '../../ui/contenu/parcours';

@Component({
  selector: 'app-accueil',
  imports: [RouterLink, NgTemplateOutlet],
  templateUrl: './accueil.html',
  styleUrl: './accueil.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Accueil {
  protected readonly parcours = inject(Parcours);
  private readonly journal = inject(Journal);
  protected readonly etatAffiche = ETAT_AFFICHE;

  protected readonly prochaine = this.parcours.prochaine;
  protected readonly xp = computed(() => this.parcours.bilan().xp);
  protected readonly semaines = computed(() => {
    const activites = this.journal.seances().map((s) => ({
      jour: jourLocal(s.debutMs),
      minutes: s.dureeS / 60,
    }));
    return serie(activites, this.journal.profil().objectif, jourLocal(Date.now())).semaines;
  });
  protected readonly debut = computed(() => this.journal.vide());

  protected etat(id: string) {
    return this.etatAffiche[this.parcours.etat(id)];
  }

  protected accessible(id: string): boolean {
    return this.parcours.etat(id) !== 'verrouillee';
  }
}
