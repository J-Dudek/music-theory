import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { RouterLink } from '@angular/router';
import { ETAT_AFFICHE } from '../contenu/libelles';
import { Parcours } from '../contenu/parcours';

const FAITS = new Set(['terminee', 'validee', 'doree', 'passee']);

/** Parcours de l'ambiance Ado : des paliers numérotés, la progression de chaque niveau. */
@Component({
  selector: 'app-parcours-paliers',
  imports: [RouterLink, NgTemplateOutlet],
  templateUrl: './parcours-paliers.html',
  styleUrl: './parcours-paliers.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ParcoursPaliers {
  private readonly parcours = inject(Parcours);

  protected readonly niveaux = computed(() => {
    const prochaine = this.parcours.prochaine()?.id;
    return this.parcours.niveaux.map((niveau, n) => {
      const paliers = this.parcours.etapes
        .filter((e) => e.niveau === n)
        .map((e, i) => {
          const etat = this.parcours.etat(e.id);
          return {
            id: e.id,
            titre: e.titre,
            genre: e.genre,
            etat,
            etatAffiche: ETAT_AFFICHE[etat],
            numero: String(i + 1).padStart(2, '0'),
            accessible: etat !== 'verrouillee',
            ici: e.id === prochaine,
          };
        });
      const faits = paliers.filter((p) => FAITS.has(p.etat)).length;
      return {
        id: niveau.id,
        titre: niveau.titre,
        numero: n,
        etat: this.parcours.etat(niveau.id),
        paliers,
        faits,
        total: paliers.length,
      };
    });
  });
}
