import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { dateCivile } from '../../domaine/progression/calendrier';
import { IdJalon, jalons } from '../../domaine/progression/jalons';
import { records } from '../../domaine/progression/records';
import { joursReussis } from '../../domaine/progression/serie';
import { SeanceDatee, notesLentes, semainesRecentes } from '../../domaine/progression/statistiques';
import { Journal } from '../../infra/stockage/journal';
import { Aujourdhui } from '../../ui/contenu/aujourdhui';
import { BUT_AFFICHE, jourLocal, libelleCompetence } from '../../ui/contenu/libelles';
import { Parcours } from '../../ui/contenu/parcours';
import { AmbianceService } from '../../ui/ambiances/ambiance';
import { Collection } from '../../ui/composants/collection/collection';

const SEMAINES = 8;
const JALON_AFFICHE: Record<IdJalon, string> = {
  'huit-notes': 'Tu lis 8 notes',
  'premiere-melodie': 'Ta première mélodie',
  'deux-secondes': 'Moins de 2 s par note',
};
const NOTES_AFFICHEES = 5;
/** Au-delà, la note n'est pas encore lue d'un coup d'œil. */
export const SEUIL_LENTE_MS = 2000;

function secondes(ms: number): string {
  return `${(ms / 1000).toLocaleString('fr-FR', { maximumFractionDigits: 1, minimumFractionDigits: 1 })} s`;
}

@Component({
  selector: 'app-progres',
  imports: [RouterLink, Collection],
  templateUrl: './progres.html',
  styleUrl: './progres.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Progres {
  private readonly journal = inject(Journal);
  private readonly aujourdhui = inject(Aujourdhui);
  private readonly parcours = inject(Parcours);
  private readonly ambiance = inject(AmbianceService);
  protected readonly secondes = secondes;

  private readonly seances = computed<SeanceDatee[]>(() =>
    this.journal.seances().map((s) => ({ ...s, jour: jourLocal(s.debutMs) })),
  );
  protected readonly vide = computed(() => this.seances().length === 0);
  protected readonly recompenses = computed(() => this.ambiance.config().recompenses);
  protected readonly records = computed(() => records(this.seances()));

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
    semainesRecentes(this.seances(), this.aujourdhui.jour(), { semaines: SEMAINES })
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

  protected readonly but = computed(() => {
    const but = this.journal.profil().but;
    return but === 'aucun' ? null : BUT_AFFICHE[but];
  });

  protected readonly semaineEnCours = computed(() => {
    const objectif = this.journal.profil().objectif;
    const activites = this.journal
      .seances()
      .map((s) => ({ jour: jourLocal(s.debutMs), minutes: s.dureeS / 60 }));
    const jours = joursReussis(activites, objectif, this.aujourdhui.jour());
    return {
      jours,
      ...objectif,
      part: `${Math.min(100, (jours / objectif.joursParSemaine) * 100)}%`,
    };
  });

  protected readonly jalons = computed(() =>
    jalons(this.seances(), this.parcours.bilan().maitrises)
      .filter((j) => j.id !== 'deux-secondes' || this.ambiance.config().vitesseJugee)
      .map((j) => ({
        ...j,
        libelle: JALON_AFFICHE[j.id],
        avancee:
          j.atteint || j.valeur === null
            ? null
            : j.id === 'deux-secondes'
              ? `meilleure séance : ${secondes(j.valeur)}`
              : `${j.valeur} sur ${j.cible}`,
      })),
  );
}
