import { computed, inject, Injectable } from '@angular/core';
import { etapesDe, exerciceDe } from '../../domaine/contenu/convertir';
import type { EcranJson, NiveauJson } from '../../domaine/contenu/schemas';
import { EtatEtape, etatParcours } from '../../domaine/progression/parcours';
import { ExerciceDeLecon } from '../../domaine/seance/composer';
import { bilanJournal, seancesFaites } from '../../domaine/seance/journal';
import { Journal } from '../../infra/stockage/journal';
import { NIVEAUX } from '../../../content/parcours';
import { AmbianceService } from '../ambiances/ambiance';

export type GenreEtape = 'lecon' | 'bilan' | 'defi';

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

  etape(id: string): Etape | null {
    return this.etapes.find((e) => e.id === id) ?? null;
  }

  etat(id: string): EtatEtape {
    return this.etats().get(id) ?? 'verrouillee';
  }
}
