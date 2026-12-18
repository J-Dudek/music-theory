import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { dateCivile } from '../../domaine/progression/calendrier';
import { SeanceDatee, notesLentes, semainesRecentes } from '../../domaine/progression/statistiques';
import { Journal } from '../../infra/stockage/journal';
import { jourLocal, libelleCompetence } from '../../ui/contenu/libelles';

const SEMAINES = 8;
const NOTES_AFFICHEES = 5;
/** Au-delà, la note n'est pas encore lue d'un coup d'œil. */
export const SEUIL_LENTE_MS = 2000;

function secondes(ms: number): string {
  return `${(ms / 1000).toLocaleString('fr-FR', { maximumFractionDigits: 1, minimumFractionDigits: 1 })} s`;
}

@Component({
  selector: 'app-progres',
  imports: [RouterLink],
  templateUrl: './progres.html',
  styleUrl: './progres.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Progres {
  private readonly journal = inject(Journal);
  protected readonly secondes = secondes;

  private readonly seances = computed<SeanceDatee[]>(() =>
    this.journal.seances().map((s) => ({ ...s, jour: jourLocal(s.debutMs) })),
  );
  protected readonly vide = computed(() => this.seances().length === 0);

  protected readonly lentes = computed(() => {
    const toutes = notesLentes(this.seances());
    const max = Math.max(SEUIL_LENTE_MS, ...toutes.map((n) => n.medianeMs));
    return toutes.slice(0, NOTES_AFFICHEES).map((n) => ({
      nom: libelleCompetence(n.competence).replace(/^le /, ''),
      temps: secondes(n.medianeMs),
      lente: n.medianeMs > SEUIL_LENTE_MS,
      part: n.medianeMs / max,
    }));
  });

  protected readonly semaines = computed(() =>
    semainesRecentes(this.seances(), jourLocal(Date.now()), { semaines: SEMAINES })
      .map((s) => {
        const { jour, mois } = dateCivile(s.lundi);
        return {
          ...s,
          libelle: `${jour}/${mois}`,
          justes: s.exactitude === null ? '—' : `${Math.round(s.exactitude * 100)} %`,
          temps: s.medianeNoteMs === null ? '—' : secondes(s.medianeNoteMs),
        };
      })
      .reverse(),
  );

  protected readonly seuil = secondes(SEUIL_LENTE_MS);
}
