import { computed, inject, Injectable } from '@angular/core';
import { etapesDe, exerciceDe } from '../../domaine/contenu/convertir';
import type { EcranJson, NiveauJson } from '../../domaine/contenu/schemas';
import { notesAJouer } from '../../domaine/exercices/jouer-note/jouer-note';
import { doigteDe } from '../../domaine/instruments/trompette';
import { EtatEtape, etatParcours } from '../../domaine/progression/parcours';
import { ExerciceDeLecon } from '../../domaine/seance/composer';
import { bilanJournal, seancesFaites } from '../../domaine/seance/journal';
import { catalogueRevision, composerRevision } from '../../domaine/seance/revision';
import { Journal } from '../../infra/stockage/journal';
import { NIVEAUX } from '../../../content/parcours';
import { AmbianceService } from '../ambiances/ambiance';
import { jourLocal } from './libelles';

export type GenreEtape = 'lecon' | 'bilan' | 'defi' | 'revision';

export const REVISION = 'revision';
/** Une révision n'a de sens qu'avec quelques compétences déjà travaillées ⚙️ */
const COMPETENCES_POUR_REVISER = 3;
/** En dessous, la série se répéterait trop ⚙️ */
export const NOTES_POUR_JOUER = 3;

export interface Etape {
  id: string;
  genre: GenreEtape;
  titre: string;
  niveau: number;
  intro: EcranJson[];
  exercices: ExerciceDeLecon[];
}

function etapeDe(
  niveau: number,
  genre: GenreEtape,
  e: { id: string; titre: string; intro?: EcranJson[]; exercices: NiveauJson['defi']['exercices'] },
): Etape {
  return {
    id: e.id,
    genre,
    titre: e.titre,
    niveau,
    intro: e.intro ?? [],
    exercices: e.exercices.map((x) => ({ exercice: exerciceDe(x), nombre: x.nombre })),
  };
}

/** Le parcours tel que l'utilisateur le voit : contenu + ce que dit le journal. */
@Injectable({ providedIn: 'root' })
export class Parcours {
  private readonly journal = inject(Journal);
  private readonly ambiance = inject(AmbianceService);

  readonly niveaux = NIVEAUX;
  /** Toutes les étapes dans l'ordre du parcours. */
  readonly etapes: readonly Etape[] = NIVEAUX.flatMap((n, i) => [
    ...n.unites.flatMap((u) => [
      ...u.lecons.map((l) => etapeDe(i, 'lecon', l)),
      etapeDe(i, 'bilan', u.bilan),
    ]),
    etapeDe(i, 'defi', n.defi),
  ]);

  private readonly vitesse = computed(() => this.ambiance.config().vitesseJugee);

  readonly etats = computed(() =>
    etatParcours(NIVEAUX.map(etapesDe), seancesFaites(this.journal.seances()), {
      vitesse: this.vitesse(),
    }),
  );

  readonly bilan = computed(() =>
    bilanJournal(this.journal.seances(), { vitesse: this.vitesse() }),
  );

  /** Première étape ouverte ou ratée : celle à proposer en premier. */
  readonly prochaine = computed(() => {
    const etats = this.etats();
    return this.etapes.find((e) => ['ouverte', 'ratee'].includes(etats.get(e.id) ?? '')) ?? null;
  });

  /** Exercices des étapes déjà ouvertes : la révision ne montre rien de neuf. */
  private readonly catalogue = computed(() =>
    catalogueRevision(
      this.etapes
        .filter((e) => this.etat(e.id) !== 'verrouillee')
        .flatMap((e) => e.exercices.map((x) => x.exercice)),
    ),
  );

  /** Notes des étapes déjà faites, que l'instrument choisi sait jouer. */
  readonly notesAJouer = computed(() => {
    const trompette = this.journal.profil().instrument === 'trompette-sib';
    return notesAJouer(
      this.etapes
        .filter((e) => !['verrouillee', 'ouverte'].includes(this.etat(e.id)))
        .flatMap((e) => e.exercices.map((x) => x.exercice)),
      (note) => !trompette || doigteDe(note) !== null,
    );
  });

  private readonly etatsCompetences = computed(() => {
    const { maitrises, derniereVue } = this.bilan();
    const aujourdhui = jourLocal(Date.now());
    return new Map(
      [...maitrises].map(([id, maitrise]) => [
        id,
        {
          maitrise,
          joursDepuisDerniereVue: Math.max(0, aujourdhui - jourLocal(derniereVue.get(id) ?? 0)),
        },
      ]),
    );
  });

  readonly revisionPossible = computed(
    () =>
      [...this.etatsCompetences().keys()].filter((id) => this.catalogue().has(id)).length >=
      COMPETENCES_POUR_REVISER,
  );

  /** Questions d'une révision, recomposées à chaque fois d'après le journal. */
  exercicesRevision(graine: number): ExerciceDeLecon[] {
    return composerRevision(this.etatsCompetences(), this.catalogue(), { graine });
  }

  etape(id: string): Etape | null {
    if (id === REVISION) {
      const niveau = this.prochaine()?.niveau ?? NIVEAUX.length - 1;
      return {
        id,
        genre: 'revision',
        titre: 'Révision, 5 minutes',
        niveau,
        intro: [],
        exercices: [],
      };
    }
    return this.etapes.find((e) => e.id === id) ?? null;
  }

  etat(id: string): EtatEtape {
    if (id === REVISION) return this.revisionPossible() ? 'ouverte' : 'verrouillee';
    return this.etats().get(id) ?? 'verrouillee';
  }
}
