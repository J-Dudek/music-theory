import {
  afterNextRender,
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  ElementRef,
  inject,
  Injector,
  signal,
  viewChild,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { idPositionnement } from '../../domaine/progression/parcours';
import type { QuestionPrevue } from '../../domaine/seance/composer';
import {
  composerPalier,
  QUESTIONS_PAR_PALIER,
  verdictPalier,
} from '../../domaine/seance/positionnement';
import type { ResultatQuestion } from '../../domaine/seance/resume';
import { Vibration } from '../../infra/natif/vibration';
import { Journal } from '../../infra/stockage/journal';
import { AmbianceService } from '../../ui/ambiances/ambiance';
import { Fete } from '../../ui/composants/fete/fete';
import { Mascotte } from '../../ui/composants/mascotte/mascotte';
import { graineAuHasard, seanceFinie } from '../../ui/contenu/libelles';
import { Parcours } from '../../ui/contenu/parcours';
import { verdict } from '../../ui/contenu/ton';
import { Correction, QuestionExercice } from '../../ui/exercices/question';

type Phase = 'intro' | 'question' | 'palier' | 'fin';

/**
 * Test de niveau : un pêle-mêle par niveau, du premier non validé jusqu'au premier raté. Chaque
 * niveau s'enregistre dès qu'il est tranché : s'arrêter en route ne perd rien.
 */
@Component({
  selector: 'app-positionnement',
  imports: [Fete, Mascotte, QuestionExercice, RouterLink],
  templateUrl: './positionnement.html',
  styleUrls: ['../seance/seance.css', './positionnement.css'],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Positionnement {
  private readonly parcours = inject(Parcours);
  private readonly journal = inject(Journal);
  private readonly ambiance = inject(AmbianceService);
  private readonly vibration = inject(Vibration);
  private readonly injector = inject(Injector);

  protected readonly guide = computed(() => this.ambiance.config().guide);
  protected readonly enIles = computed(() => this.ambiance.config().niveauxEnIles);
  protected readonly parPalier = QUESTIONS_PAR_PALIER;

  protected readonly phase = signal<Phase>('intro');
  /** Niveau en cours de test ; null quand tout est validé. */
  protected readonly rang = signal(this.parcours.niveauATester());
  protected readonly questions = signal<readonly QuestionPrevue[]>([]);
  protected readonly resultats = signal<readonly ResultatQuestion[]>([]);
  protected readonly correction = signal<Correction | null>(null);
  /** Niveaux validés pendant ce test. */
  protected readonly valides = signal<readonly number[]>([]);
  protected readonly erreur = signal(false);
  private debutMs = 0;
  /** Un double appui ne doit pas enregistrer deux fois le même niveau. */
  private enregistre = false;

  protected readonly position = signal(0);
  protected readonly courante = computed(() => this.questions()[this.position()] ?? null);
  protected readonly progression = computed(() =>
    Math.round((this.resultats().length / QUESTIONS_PAR_PALIER) * 100),
  );
  protected readonly suite = this.parcours.prochaine;
  protected readonly verdict = computed(() =>
    verdict(this.ambiance.ambiance(), { juste: this.correction()?.juste ?? false, note: null }),
  );

  private readonly boutonSuite = viewChild<ElementRef<HTMLButtonElement>>('boutonSuite');
  private readonly zoneQuestion = viewChild('zoneQuestion', { read: ElementRef });

  constructor() {
    // Entrée ou Espace passent à la suite, comme dans une séance.
    effect(() => this.boutonSuite()?.nativeElement.focus());
  }

  /** « le niveau 2 » ou « l'île 3 » : les îles se comptent à partir de 1. */
  protected nom(rang: number): string {
    return this.enIles() ? `Île ${rang + 1}` : `Niveau ${rang}`;
  }

  protected titre(rang: number): string {
    return this.parcours.niveaux[rang]?.titre ?? '';
  }

  protected commencerPalier(): void {
    const rang = this.parcours.niveauATester();
    this.rang.set(rang);
    if (rang === null) {
      this.phase.set('fin');
      return;
    }
    this.questions.set(composerPalier(this.parcours.epreuves(rang), graineAuHasard()));
    this.resultats.set([]);
    this.position.set(0);
    this.correction.set(null);
    this.debutMs = Date.now();
    this.phase.set('question');
    this.viserQuestion();
  }

  protected corrigee(correction: Correction): void {
    this.vibration.repondre(correction.juste ? 'juste' : 'faux');
    this.noter(correction.resultat);
    this.correction.set(correction);
  }

  /** Ne pas savoir n'est pas une erreur à retenir : la question compte, pas ses compétences. */
  protected passer(): void {
    if (this.correction() || this.enregistre) return;
    this.noter({ score: 0, competences: [] });
    void this.continuer();
  }

  private noter(resultat: ResultatQuestion['resultat']): void {
    const type = this.courante()?.question.type;
    if (type) this.resultats.update((r) => [...r, { type, resultat }]);
  }

  protected async continuer(): Promise<void> {
    const rang = this.rang();
    if (rang === null || this.enregistre) return;
    const verdict = verdictPalier(this.resultats().map((r) => r.resultat.score));
    if (verdict === null) {
      this.correction.set(null);
      this.position.update((p) => p + 1);
      this.viserQuestion();
      return;
    }
    this.enregistre = true;
    const fait = await this.enregistrer(rang);
    this.enregistre = false;
    if (verdict === 'rate' || !fait) {
      this.phase.set('fin');
      return;
    }
    this.valides.update((v) => [...v, rang]);
    this.phase.set(this.parcours.niveauATester() === null ? 'fin' : 'palier');
  }

  protected arreter(): void {
    this.phase.set('fin');
  }

  private async enregistrer(rang: number): Promise<boolean> {
    const niveau = this.parcours.niveaux[rang];
    if (!niveau) return false;
    try {
      await this.journal.ajouter(
        seanceFinie(idPositionnement(niveau.id), this.debutMs, [...this.resultats()]),
      );
      return true;
    } catch (erreur) {
      console.error(erreur);
      this.erreur.set(true);
      return false;
    }
  }

  /** Le bouton touché disparaît : le focus va à la question, pas en haut de page. */
  private viserQuestion(): void {
    afterNextRender(() => this.zoneQuestion()?.nativeElement.focus(), { injector: this.injector });
  }
}
