import { computed, inject, Injectable } from '@angular/core';
import { etapesDe, exerciceDe } from '../../domaine/contenu/convertir';
import type { EcranJson, NiveauJson } from '../../domaine/contenu/schemas';
import type { ExerciceParametre } from '../../domaine/exercices/registre';
import { notesAJouer } from '../../domaine/exercices/jouer-note/jouer-note';
import { estJouable, instrumentDe } from '../../domaine/instruments/instruments';
import type { Progression } from '../../domaine/jeux/classement';
import { composerDefi } from '../../domaine/jeux/defi';
import { EtatEtape, etatParcours } from '../../domaine/progression/parcours';
import { ExerciceDeLecon } from '../../domaine/seance/composer';
import { estReprenable } from '../../domaine/seance/deroulement';
import { bilanJournal, seancesFaites } from '../../domaine/seance/journal';
import { catalogueRevision, composerRevision } from '../../domaine/seance/revision';
import {
  composerEntrainement,
  Difficulte,
  difficultesDe,
  ExerciceSitue,
  lireEntrainement,
  niveauDe,
  Theme,
} from '../../domaine/seance/entrainement';
import { Journal } from '../../infra/stockage/journal';
import { MODULE_CLE_DE_FA, NIVEAUX, VERSION_CONTENU } from '../../../content/parcours';
import { AmbianceService } from '../ambiances/ambiance';
import { Aujourdhui } from './aujourdhui';
import { DIFFICULTE_AFFICHEE, jourLocal, THEME_AFFICHE } from './libelles';

export type GenreEtape = 'lecon' | 'bilan' | 'defi' | 'revision' | 'libre';

export const REVISION = 'revision';
/** Une révision n'a de sens qu'avec quelques compétences déjà travaillées ⚙️ */
const COMPETENCES_POUR_REVISER = 3;
/** En dessous, la série se répéterait trop ⚙️ */
export const NOTES_POUR_JOUER = 3;

const NIVEAUX_PAR_UNITE_DU_MODULE = 2;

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

/** Leçons, bilans et défi d'un niveau, dans l'ordre. */
function etapesDuNiveau(n: NiveauJson, rang: number): Etape[] {
  return [
    ...n.unites.flatMap((u) => [
      ...u.lecons.map((l) => etapeDe(rang, 'lecon', l)),
      etapeDe(rang, 'bilan', u.bilan),
    ]),
    etapeDe(rang, 'defi', n.defi),
  ];
}

/** Le parcours tel que l'utilisateur le voit : contenu + ce que dit le journal. */
@Injectable({ providedIn: 'root' })
export class Parcours {
  private readonly journal = inject(Journal);
  private readonly ambiance = inject(AmbianceService);
  private readonly aujourdhui = inject(Aujourdhui);

  readonly niveaux = NIVEAUX;
  /** Toutes les étapes dans l'ordre du parcours. */
  readonly etapes: readonly Etape[] = NIVEAUX.flatMap(etapesDuNiveau);

  /** Clé de fa : facultative, à côté des niveaux. Jugée comme le niveau 1, où l'on apprend à lire. */
  readonly module = MODULE_CLE_DE_FA;
  private readonly etapesModule: readonly Etape[] = etapesDuNiveau(MODULE_CLE_DE_FA, 1);

  private readonly toutes: readonly Etape[] = [...this.etapes, ...this.etapesModule];

  /** Tout le contenu, ouvert ou non : l'entraînement libre ne suit pas le parcours. */
  private readonly situes: readonly ExerciceSitue[] = [
    ...this.etapes.flatMap((e) =>
      e.exercices.map(({ exercice }) => ({ niveau: e.niveau, exercice })),
    ),
    // Le module n'a pas de niveaux : ses unités s'étalent du facile à l'avancé.
    ...MODULE_CLE_DE_FA.unites.flatMap((u, rang) =>
      [...u.lecons, u.bilan].flatMap((e) =>
        e.exercices.map((x) => ({
          niveau: rang * NIVEAUX_PAR_UNITE_DU_MODULE,
          exercice: exerciceDe(x),
        })),
      ),
    ),
  ];

  private readonly vitesse = computed(() => this.ambiance.config().vitesseJugee);

  readonly etats = computed(() =>
    etatParcours(NIVEAUX.map(etapesDe), seancesFaites(this.journal.seances()), {
      vitesse: this.vitesse(),
    }),
  );

  /**
   * Deux clés à la fois embrouillent un débutant : le module attend le niveau 3, sauf pour qui
   * joue d'un instrument écrit en clé de fa. Une fois commencé, il reste ouvert.
   */
  readonly moduleOuvert = computed(() => {
    const ouvert = (rang: number) => this.etats().get(NIVEAUX[rang]?.id ?? '') !== 'verrouillee';
    const ids = new Set(this.etapesModule.map((e) => e.id));
    return (
      ouvert(3) ||
      (this.instrument()?.cle === 'fa' && ouvert(1)) ||
      this.journal.seances().some((s) => ids.has(s.leconId))
    );
  });

  readonly instrument = computed(() => instrumentDe(this.journal.profil().instrument));

  private readonly etatsModule = computed(() =>
    this.moduleOuvert()
      ? etatParcours([etapesDe(MODULE_CLE_DE_FA)], seancesFaites(this.journal.seances()), {
          vitesse: this.vitesse(),
        })
      : new Map<string, EtatEtape>(),
  );

  readonly bilan = computed(() =>
    bilanJournal(this.journal.seances(), { vitesse: this.vitesse() }),
  );

  /** Première étape ouverte ou ratée : celle à proposer en premier. */
  readonly prochaine = computed(() => this.aFaire(this.etapes));
  readonly prochaineDuModule = computed(() => this.aFaire(this.etapesModule));

  /** Séance laissée en route, tant qu'elle peut encore se reprendre. */
  readonly aReprendre = computed(() => {
    const seance = this.journal.enCours();
    const contexte = { versionContenu: VERSION_CONTENU, maintenant: Date.now() };
    if (!seance || !estReprenable(seance, contexte)) return null;
    const etape = this.etape(seance.leconId);
    return etape && this.etat(etape.id) !== 'verrouillee' ? { seance, etape } : null;
  });

  /** Premier niveau que le test de niveau peut encore valider ; null si tous le sont. */
  readonly niveauATester = computed(() => {
    const rang = NIVEAUX.findIndex((n) => this.etat(n.id) === 'ouverte');
    return rang === -1 ? null : rang;
  });

  /** Ce que demandent les bilans et le défi d'un niveau : ses leçons commencent plus bas. */
  epreuves(rang: number): ExerciceParametre[] {
    return this.etapes
      .filter((e) => e.niveau === rang && e.genre !== 'lecon')
      .flatMap((e) => e.exercices.map((x) => x.exercice));
  }

  private aFaire(etapes: readonly Etape[]): Etape | null {
    return etapes.find((e) => ['ouverte', 'ratee'].includes(this.etat(e.id))) ?? null;
  }

  estDuModule(id: string): boolean {
    return this.etapesModule.some((e) => e.id === id);
  }

  /** Exercices des étapes déjà ouvertes : la révision ne montre rien de neuf. */
  private readonly catalogue = computed(() =>
    catalogueRevision(
      this.toutes
        .filter((e) => this.etat(e.id) !== 'verrouillee')
        .flatMap((e) => e.exercices.map((x) => x.exercice)),
    ),
  );

  /** Notes des étapes déjà faites, que l'instrument choisi sait jouer. */
  readonly notesAJouer = computed(() => {
    const instrument = this.instrument();
    return notesAJouer(
      this.toutes
        .filter((e) => !['verrouillee', 'ouverte'].includes(this.etat(e.id)))
        .flatMap((e) => e.exercices.map((x) => x.exercice)),
      instrument?.cle ?? 'sol',
      (note) => instrument === null || estJouable(instrument, note),
    );
  });

  /**
   * À la mesure de l'élève : ce que lui ont appris les étapes faites avant aujourd'hui, pour que
   * les questions ne changent pas entre deux essais du même jour. Le premier jour, tout compte.
   */
  private readonly apprises = computed(() => {
    const jour = this.aujourdhui.jour();
    const seances = this.journal.seances();
    const avant = seances.filter((s) => jourLocal(s.debutMs) < jour);
    const faites = seancesFaites(avant.length > 0 ? avant : seances);
    const options = { vitesse: this.vitesse() };
    const etats = new Map([
      ...etatParcours(NIVEAUX.map(etapesDe), faites, options),
      ...etatParcours([etapesDe(MODULE_CLE_DE_FA)], faites, options),
    ]);
    return new Set(
      this.toutes
        .filter((e) => !['verrouillee', 'ouverte'].includes(etats.get(e.id) ?? 'verrouillee'))
        .map((e) => e.id),
    );
  });

  readonly defiDuJour = computed(() =>
    composerDefi(
      this.aujourdhui.jour(),
      this.toutes
        .filter((e) => this.apprises().has(e.id))
        .flatMap((e) => e.exercices.map((x) => x.exercice)),
    ),
  );

  /** Où l'élève en est, pour que l'arbitre du classement pose des questions à son niveau. */
  readonly progression = computed<Progression>(() => {
    const suite = (etapes: readonly Etape[]) => {
      const rang = etapes.findIndex((e) => !this.apprises().has(e.id));
      return rang === -1 ? etapes.length : rang;
    };
    return { etapes: suite(this.etapes), cleDeFa: suite(this.etapesModule) };
  });

  private readonly etatsCompetences = computed(() => {
    const { maitrises, derniereVue } = this.bilan();
    const aujourdhui = this.aujourdhui.jour();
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

  difficultesLibres(theme: Theme): Difficulte[] {
    return difficultesDe(this.situes, theme);
  }

  /** Questions d'un entraînement libre, tirées dans tout le contenu. */
  exercicesLibres(id: string, graine: number): ExerciceDeLecon[] {
    const choix = lireEntrainement(id);
    return choix ? composerEntrainement(this.situes, choix, graine) : [];
  }

  private etapeLibre(id: string): Etape | null {
    const choix = lireEntrainement(id);
    if (!choix || !this.difficultesLibres(choix.theme).includes(choix.difficulte)) return null;
    const { nom } = DIFFICULTE_AFFICHEE[choix.difficulte];
    return {
      id,
      genre: 'libre',
      titre: `${THEME_AFFICHE[choix.theme].titre}, ${nom.toLowerCase()}`,
      niveau: niveauDe(choix.difficulte),
      intro: [],
      exercices: [],
    };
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
    return this.toutes.find((e) => e.id === id) ?? this.etapeLibre(id);
  }

  etat(id: string): EtatEtape {
    if (id === REVISION) return this.revisionPossible() ? 'ouverte' : 'verrouillee';
    if (lireEntrainement(id)) return 'ouverte';
    return this.etats().get(id) ?? this.etatsModule().get(id) ?? 'verrouillee';
  }
}
