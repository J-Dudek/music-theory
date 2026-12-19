import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { RouterLink } from '@angular/router';
import { ETAT_AFFICHE } from '../contenu/libelles';
import { Parcours } from '../contenu/parcours';
import { Mascotte } from '../composants/mascotte/mascotte';

/** Zigzag du chemin : position horizontale de chaque pierre, de 0 (bord) à 1 (autre bord). */
const ZIGZAG = [0.15, 0.5, 0.85, 0.5];
/** Hauteur d'une rangée du chemin, en px : une pierre de 64 px et de quoi respirer. */
const RANGEE = 96;

/** Parcours de l'ambiance Enfant : une île par niveau, des pierres à suivre. */
@Component({
  selector: 'app-parcours-carte',
  imports: [RouterLink, NgTemplateOutlet, Mascotte],
  templateUrl: './parcours-carte.html',
  styleUrl: './parcours-carte.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ParcoursCarte {
  private readonly parcours = inject(Parcours);
  protected readonly rangee = RANGEE;

  protected readonly iles = computed(() => {
    const prochaine = this.parcours.prochaine()?.id;
    return this.parcours.niveaux.map((niveau, n) => {
      const pierres = this.parcours.etapes
        .filter((e) => e.niveau === n)
        .map((e, i) => {
          const etat = this.parcours.etat(e.id);
          // Le numéro affiché fait partie du nom : « clique sur 2 » marche en commande vocale.
          const numeroVisible = etat === 'ouverte' && e.genre !== 'defi';
          return {
            nom: `${numeroVisible ? `${i + 1}. ` : ''}${e.titre}, ${ETAT_AFFICHE[etat].libelle}`,
            id: e.id,
            titre: e.titre,
            genre: e.genre,
            etat,
            numero: i + 1,
            decalage: ZIGZAG[i % ZIGZAG.length] ?? 0.5,
            accessible: etat !== 'verrouillee',
            ici: e.id === prochaine,
          };
        });
      const chemin = pierres
        .map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.decalage * 100} ${i * RANGEE + RANGEE / 2}`)
        .join(' ');
      return {
        id: niveau.id,
        titre: niveau.titre,
        numero: n + 1,
        etat: this.parcours.etat(niveau.id),
        pierres,
        chemin,
        hauteur: pierres.length * RANGEE,
      };
    });
  });
}
