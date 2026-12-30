import {
  afterNextRender,
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  effect,
  ElementRef,
  inject,
  Injector,
  input,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { illustrationDe } from '../../domaine/contenu/convertir';
import type { TypeExercice } from '../../domaine/exercices/registre';
import { composerSeance, ExerciceDeLecon } from '../../domaine/seance/composer';
import {
  demarrer,
  estFinie,
  repondre,
  rouvrir,
  SeanceEnCours,
  versJournal,
} from '../../domaine/seance/deroulement';
import { meilleureSerie, palierDElan, serieEnCours } from '../../domaine/seance/elan';
import { manqueAuBilan } from '../../domaine/progression/etapes';
import { resumerSeance } from '../../domaine/seance/resume';
import { apresEssai, aRevoir, QuestionARevoir } from '../../domaine/seance/rattrapage';
import { Vibration } from '../../infra/natif/vibration';
import { Journal } from '../../infra/stockage/journal';
import { VERSION_CONTENU } from '../../../content/parcours';
import { PorteeNotes } from '../../ui/composants/dessins/portee-notes';
import { StructureEcrite } from '../../ui/composants/dessins/structure-ecrite';
import { RythmeEcrit } from '../../ui/composants/dessins/rythme-ecrit';
import { Etape, GenreEtape, Parcours } from '../../ui/contenu/parcours';
import { graineAuHasard, libelleCompetence, nouvelIdentifiant } from '../../ui/contenu/libelles';
import { AnneauScore } from '../../ui/composants/fete/anneau-score';
import { Elan } from '../../ui/composants/fete/elan';
import { Fete } from '../../ui/composants/fete/fete';
import { Mascotte } from '../../ui/composants/mascotte/mascotte';
import { AmbianceService } from '../../ui/ambiances/ambiance';
import { InvitationCompte } from '../../ui/compte/invitation';
import { bilanSeance, direManque, verdict } from '../../ui/contenu/ton';
import { Correction, QuestionExercice } from '../../ui/exercices/question';

/** Part de bonnes réponses qui mérite une fête ⚙️ */
const SEUIL_FETE = 0.8;

/** Un bilan ou un défi mesure : on n'y revient pas sur ses erreurs. */
const GENRES_A_REVOIR: ReadonlySet<GenreEtape> = new Set(['lecon', 'revision', 'libre']);

/** Le temps de lire le verdict avant la question suivante ⚙️ */
const PAUSE_ENCHAINEMENT_MS = 1_100;
/** Leur retour se lit ou se réécoute : on n'en chasse personne. */
const A_RELIRE: ReadonlySet<TypeExercice> = new Set([
  'pulsation',
  'frapper-rythme',
  'lire-suite',
  'lire-melodie',
  'dechiffrer',
  'dictee-rythmique',
  'dictee-notes',
]);

type Phase = 'intro' | 'question' | 'fin';

const TITRE_GENRE = {
  lecon: 'Leçon',
  bilan: 'Bilan d’unité',
  defi: 'Défi du niveau',
  revision: 'Points faibles et acquis',
  libre: 'Entraînement',
} as const;

const ORIGINES = {
  parcours: { lien: '/', nom: 'Parcours', revenir: 'Revenir au parcours' },
  cleDeFa: { lien: '/cle-de-fa', nom: 'La clé de fa', revenir: 'Revenir à la clé de fa' },
  exercices: { lien: '/exercices', nom: 'Autres exercices', revenir: 'Revenir aux exercices' },
} as const;

@Component({
  selector: 'app-seance',
  imports: [
    AnneauScore,
    Elan,
    Fete,
    Mascotte,
    RouterLink,
    QuestionExercice,
    PorteeNotes,
    RythmeEcrit,
    StructureEcrite,
  ],
  templateUrl: './seance.html',
  styleUrl: './seance.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '(document:keydown)': 'devancer($event)' },
})
export class Seance {
  /** Identifiant de l'étape, lu dans l'URL. */
  readonly id = input.required<string>();

  private readonly parcours = inject(Parcours);
  private readonly journal = inject(Journal);
  private readonly ambiance = inject(AmbianceService);
  private readonly vibration = inject(Vibration);
  protected readonly invitation = inject(InvitationCompte);

  // Une révision est figée à l'ouverture : le journal qui change en fin de séance ne la relance pas.
  protected readonly etape = computed(() => this.parcours.etape(this.id()), {
    equal: (a, b) => a?.id === b?.id,
  });
  protected readonly accessible = computed(() => this.parcours.etat(this.id()) !== 'verrouillee');
  protected readonly titreGenre = TITRE_GENRE;
  protected readonly illustrationDe = illustrationDe;

  protected readonly phase = signal<Phase>('intro');
  protected readonly ecran = signal(0);
  private readonly deroulement = signal<SeanceEnCours | null>(null);
  protected readonly questions = computed(() => this.deroulement()?.questions ?? []);
  protected readonly corrections = computed(() => this.deroulement()?.reponses ?? []);
  protected readonly rang = signal(0);
  /** La séance vient d'être retrouvée là où elle s'était arrêtée. */
  protected readonly reprise = signal(false);
  protected readonly correction = signal<Correction | null>(null);
  /** La question suivante arrive seule : pas de bouton, qu'on toucherait juste trop tard. */
  protected readonly enchaine = signal(false);
  private minuteur: ReturnType<typeof setTimeout> | undefined;
  private corrigeeA = 0;
  protected readonly enregistrement = signal<'en-cours' | 'fait' | 'erreur'>('en-cours');
  protected readonly xpGagne = signal<number | null>(null);

  /** Une fois la séance comptée, ce qui a été raté revient ; null avant cela. */
  protected readonly rattrapage = signal<readonly QuestionARevoir[] | null>(null);
  protected readonly rattrapees = signal(0);

  protected readonly courante = computed(() => {
    const revue = this.rattrapage()?.[0];
    if (!revue) return this.questions()[this.rang()] ?? null;
    const question = this.questions()[revue.rang];
    // Une copie : la même question revenue deux fois de suite doit repartir de zéro.
    return question ? { ...question } : null;
  });
  protected readonly progression = computed(() => {
    if (this.rattrapage()) return 100;
    const total = this.questions().length;
    return total === 0
      ? 0
      : Math.round(((this.rang() + (this.correction() ? 1 : 0)) / total) * 100);
  });
  protected readonly justes = computed(() => this.corrections().filter((c) => c.juste).length);
  protected readonly serie = computed(() => serieEnCours(this.corrections()));
  /** Plus longue série de la séance, si elle mérite d'être dite. */
  protected readonly plusBelleSerie = computed(() => {
    const serie = meilleureSerie(this.corrections());
    return palierDElan(serie) > 0 ? serie : null;
  });
  protected readonly fete = computed(
    () => this.questions().length > 0 && this.justes() / this.questions().length >= SEUIL_FETE,
  );
  protected readonly guide = computed(() => this.ambiance.config().guide);
  protected readonly aConsolider = computed(() => {
    const ratees = new Map<string, number>();
    for (const c of this.corrections()) {
      for (const { id, reussi } of c.resultat.competences) {
        if (!reussi) ratees.set(id, (ratees.get(id) ?? 0) + 1);
      }
    }
    return [...ratees.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 2)
      .map(([id]) => libelleCompetence(id));
  });
  protected readonly bilan = computed(() =>
    bilanSeance(this.ambiance.ambiance(), {
      justes: this.justes(),
      total: this.questions().length,
      aConsolider: this.aConsolider(),
    }),
  );
  protected readonly verdict = computed(() => {
    const c = this.correction();
    if (!c) return '';
    const notes = new Set(
      c.resultat.competences.filter(({ id }) => id.startsWith('note:')).map(({ id }) => id),
    );
    const note = notes.size === 1 ? libelleCompetence([...notes][0] ?? '') : null;
    return verdict(this.ambiance.ambiance(), { juste: c.juste, note });
  });
  protected readonly etatFinal = computed(() =>
    this.enregistrement() === 'fait' ? this.parcours.etat(this.id()) : null,
  );
  /** Ce qui a manqué à cet essai : le compte des bonnes réponses ne le dit pas. */
  protected readonly manque = computed(() => {
    const genre = this.etape()?.genre;
    const seance = this.deroulement();
    if (!seance || !estFinie(seance) || (genre !== 'bilan' && genre !== 'defi')) return null;
    const manque = manqueAuBilan(genre, resumerSeance(versJournal(seance).resultats), {
      vitesse: this.ambiance.config().vitesseJugee,
    });
    return manque && direManque(manque);
  });
  private readonly duModule = computed(() => this.parcours.estDuModule(this.id()));
  /** D'où vient la séance, et où l'on revient. */
  protected readonly origine = computed(() => {
    if (this.etape()?.genre === 'libre') return ORIGINES.exercices;
    return this.duModule() ? ORIGINES.cleDeFa : ORIGINES.parcours;
  });
  protected readonly suivante = computed(() => {
    if (this.etape()?.genre === 'libre') return null;
    return this.duModule() ? this.parcours.prochaineDuModule() : this.parcours.prochaine();
  });

  private readonly boutonContinuer = viewChild<ElementRef<HTMLButtonElement>>('boutonSuite');
  private readonly zoneQuestion = viewChild('zoneQuestion', { read: ElementRef });
  private readonly injector = inject(Injector);

  constructor() {
    effect(() => {
      const etape = this.etape();
      if (!etape) return;
      untracked(() => {
        if (!this.reprendre()) this.recommencer();
      });
    });
    inject(DestroyRef).onDestroy(() => clearTimeout(this.minuteur));
    // Après une correction, Entrée ou Espace passent à la suite.
    effect(() => this.boutonContinuer()?.nativeElement.focus());
  }

  protected recommencer(): void {
    const etape = this.etape();
    if (!etape) return;
    const exercices = this.exercicesDe(etape);
    if (exercices.length === 0) return;
    const max = this.ambiance.config().questionsMax;
    const prevues = composerSeance(exercices, graineAuHasard());
    this.deroulement.set(
      demarrer(
        {
          id: nouvelIdentifiant(),
          leconId: etape.id,
          versionContenu: VERSION_CONTENU,
          questions: max === null ? prevues : prevues.slice(0, max),
        },
        Date.now(),
      ),
    );
    clearTimeout(this.minuteur);
    this.rang.set(0);
    this.rattrapage.set(null);
    this.rattrapees.set(0);
    this.reprise.set(false);
    this.correction.set(null);
    this.ecran.set(0);
    this.xpGagne.set(null);
    this.enregistrement.set('en-cours');
    this.phase.set(etape.intro.length > 0 ? 'intro' : 'question');
  }

  /** Reprend la séance laissée en route sur cette étape, s'il y en a une. */
  private reprendre(): boolean {
    const laissee = this.parcours.aReprendre()?.seance;
    if (laissee?.leconId !== this.id()) return false;
    this.deroulement.set(rouvrir(laissee, Date.now()));
    this.rang.set(laissee.reponses.length);
    this.reprise.set(true);
    this.correction.set(null);
    this.xpGagne.set(null);
    this.enregistrement.set('en-cours');
    this.phase.set('question');
    return true;
  }

  private exercicesDe(etape: Etape): readonly ExerciceDeLecon[] {
    switch (etape.genre) {
      case 'revision':
        return this.parcours.exercicesRevision(graineAuHasard());
      case 'libre':
        return this.parcours.exercicesLibres(etape.id, graineAuHasard());
      default:
        return etape.exercices;
    }
  }

  protected ecranSuivant(): void {
    const etape = this.etape();
    if (!etape) return;
    if (this.ecran() < etape.intro.length - 1) this.ecran.update((e) => e + 1);
    else this.phase.set('question');
    // Sinon la suite s'ouvrirait avec le défilement d'une longue introduction.
    afterNextRender(() => window.scrollTo({ top: 0, behavior: 'instant' }), {
      injector: this.injector,
    });
  }

  protected corrigee(correction: Correction): void {
    const avant = this.deroulement();
    if (!avant) return;
    this.preparerLaSuite(correction);
    if (this.rattrapage()) {
      this.vibration.repondre(correction.juste ? 'juste' : 'faux');
      this.correction.set(correction);
      return;
    }
    const seance = repondre(avant, correction, Date.now());
    const palier = palierDElan(this.serie());
    this.deroulement.set(seance);
    this.vibration.repondre(
      !correction.juste ? 'faux' : palierDElan(this.serie()) > palier ? 'palier' : 'juste',
    );
    this.correction.set(correction);
    this.reprise.set(false);
    // Une séance quittée après la dernière réponse compte : on n'attend pas l'écran de fin.
    if (estFinie(seance)) void this.enregistrer(seance);
    else void this.garder(seance);
  }

  private async garder(seance: SeanceEnCours): Promise<void> {
    try {
      await this.journal.garderEnCours(seance);
    } catch (erreur) {
      // Sans place pour la garder, la séance continue : seule la reprise est perdue.
      console.warn('Séance en cours non gardée', erreur);
    }
  }

  private preparerLaSuite({ resultat, explication }: Correction): void {
    const type = this.courante()?.question.type;
    const seule =
      this.journal.profil().enchainer &&
      resultat.score === 1 &&
      explication === null &&
      type !== undefined &&
      !A_RELIRE.has(type);
    this.enchaine.set(seule);
    this.corrigeeA = performance.now();
    clearTimeout(this.minuteur);
    if (seule) this.minuteur = setTimeout(() => this.continuer(), PAUSE_ENCHAINEMENT_MS);
  }

  /** Entrée ou Espace n'attendent pas l'enchaînement ; la touche qui vient de répondre ne compte pas. */
  protected devancer(evenement: KeyboardEvent): void {
    if (!this.correction() || !this.enchaine() || evenement.repeat) return;
    if (evenement.key !== 'Enter' && evenement.key !== ' ') return;
    if (evenement.timeStamp <= this.corrigeeA) return;
    evenement.preventDefault();
    this.continuer();
  }

  protected continuer(): void {
    clearTimeout(this.minuteur);
    const juste = this.correction()?.juste ?? false;
    this.correction.set(null);
    if (!this.passerALaSuivante(juste)) {
      this.phase.set('fin');
      return;
    }
    // Le bouton Continuer disparaît : le focus passe à la question suivante, pas en haut de page.
    afterNextRender(() => this.zoneQuestion()?.nativeElement.focus(), { injector: this.injector });
  }

  /** Faux quand il n'y a plus rien à demander. */
  private passerALaSuivante(juste: boolean): boolean {
    const file = this.rattrapage();
    if (!file && this.rang() < this.questions().length - 1) {
      this.rang.update((r) => r + 1);
      return true;
    }
    if (file && juste) this.rattrapees.update((n) => n + 1);
    const genre = this.etape()?.genre;
    const revenir = genre !== undefined && GENRES_A_REVOIR.has(genre);
    const suite = file ? apresEssai(file, juste) : revenir ? aRevoir(this.corrections()) : [];
    if (suite.length > 0) this.rattrapage.set(suite);
    return suite.length > 0;
  }

  protected voirLeBilan(): void {
    clearTimeout(this.minuteur);
    this.correction.set(null);
    this.phase.set('fin');
  }

  private async enregistrer(seance: SeanceEnCours): Promise<void> {
    try {
      await this.journal.ajouter(versJournal(seance));
      this.xpGagne.set(this.parcours.bilan().xpParSeance.get(seance.id) ?? null);
      this.enregistrement.set('fait');
    } catch (erreur) {
      console.error(erreur);
      this.enregistrement.set('erreur');
    }
  }
}
