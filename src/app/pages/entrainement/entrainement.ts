import { ChangeDetectionStrategy, Component, computed, inject, linkedSignal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { idCourse, meilleurScore } from '../../domaine/jeux/course';
import {
  ChoixEntrainement,
  Difficulte,
  DIFFICULTES,
  difficulteDuNiveau,
  idEntrainement,
  lireEntrainement,
  Nombre,
  NOMBRES,
  THEMES,
} from '../../domaine/seance/entrainement';
import { Journal } from '../../infra/stockage/journal';
import { AmbianceService } from '../../ui/ambiances/ambiance';
import { Classement } from '../../ui/contenu/classement';
import { Icone } from '../../ui/composants/icone/icone';
import { DIFFICULTE_AFFICHEE, THEME_AFFICHE } from '../../ui/contenu/libelles';
import { NOTES_POUR_JOUER, Parcours } from '../../ui/contenu/parcours';

const NOMBRE_PAR_DEFAUT: Nombre = 10;

/** S'entraîner sans suivre le parcours : tous les thèmes sont ouverts. */
@Component({
  selector: 'app-entrainement',
  imports: [FormsModule, Icone, RouterLink],
  templateUrl: './entrainement.html',
  styleUrls: ['../page.css', '../segments.css', './entrainement.css'],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Entrainement {
  private readonly parcours = inject(Parcours);
  private readonly ambiance = inject(AmbianceService);
  private readonly journal = inject(Journal);

  protected readonly difficultes = DIFFICULTES;
  protected readonly nombres = NOMBRES;
  protected readonly difficulteAffichee = DIFFICULTE_AFFICHEE;

  /** On retrouve les réglages du dernier entraînement. */
  private readonly dernier = computed<ChoixEntrainement | null>(() => {
    for (const s of [...this.journal.seances()].reverse()) {
      const choix = lireEntrainement(s.leconId);
      if (choix) return choix;
    }
    return null;
  });
  protected readonly difficulte = linkedSignal<Difficulte>(
    () => this.dernier()?.difficulte ?? difficulteDuNiveau(this.parcours.prochaine()?.niveau ?? 0),
  );
  protected readonly nombre = linkedSignal<Nombre>(
    () => this.dernier()?.nombre ?? NOMBRE_PAR_DEFAUT,
  );
  /** Certaines ambiances fixent elles-mêmes la longueur des séances. */
  protected readonly choixDuNombre = computed(() => this.ambiance.config().questionsMax === null);

  protected readonly themes = computed(() => {
    const difficulte = this.difficulte();
    const nombre = this.nombre();
    return THEMES.map((theme) => {
      const possibles = this.parcours.difficultesLibres(theme);
      return {
        id: theme,
        ...THEME_AFFICHE[theme],
        lien: possibles.includes(difficulte)
          ? ['/etape', idEntrainement({ theme, difficulte, nombre })]
          : null,
        ailleurs: possibles.map((d) => DIFFICULTE_AFFICHEE[d].nom.toLowerCase()).join(' et '),
      };
    });
  });

  protected readonly classementPropose = inject(Classement).possible;
  protected readonly courseProposee = computed(() => this.ambiance.config().course === 'minute');
  protected readonly record = computed(() =>
    meilleurScore(this.journal.seances(), idCourse(this.parcours.instrument()?.cle ?? 'sol')),
  );

  protected readonly jouerPropose = computed(
    () => this.ambiance.config().micro && this.parcours.notesAJouer().length >= NOTES_POUR_JOUER,
  );
}
