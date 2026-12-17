import {
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  inject,
  input,
  output,
  signal,
} from '@angular/core';
import { choisirRythme } from '../../domaine/exercices/choisir-rythme/choisir-rythme';
import { frapperRythme } from '../../domaine/exercices/frapper-rythme/frapper-rythme';
import { SEUIL_REUSSITE_RYTHME } from '../../domaine/exercices/frappes';
import { monteDescend, Sens, sensEntre } from '../../domaine/exercices/monte-descend/monte-descend';
import { nommerNote } from '../../domaine/exercices/nommer-note/nommer-note';
import { placerNote } from '../../domaine/exercices/placer-note/placer-note';
import { pulsation, TEMPS_AMORCE } from '../../domaine/exercices/pulsation/pulsation';
import { Question } from '../../domaine/exercices/registre';
import { positionDe, toucherLigne } from '../../domaine/exercices/toucher-ligne/toucher-ligne';
import { Resultat } from '../../domaine/exercices/types';
import { positionSurPortee } from '../../domaine/notes/cle';
import { NomNote } from '../../domaine/notes/hauteur';
import { duree } from '../../domaine/rythme/duree';
import { attaques, decouperEnMesures, Evenement } from '../../domaine/rythme/mesure';
import { periodeMs } from '../../domaine/rythme/pulsation';
import { toleranceNiveau } from '../../domaine/rythme/tolerance';
import { HorlogeAudio } from '../../infra/audio/horloge';
import { Metronome } from '../../infra/audio/metronome';
import { CompensationsAppareil } from '../../infra/stockage/compensations';
import { AmbianceService } from '../ambiances/ambiance';
import { nomPosition, PorteePositions } from '../composants/dessins/portee-positions';
import { PorteeNotes } from '../composants/dessins/portee-notes';
import { RythmeEcrit } from '../composants/dessins/rythme-ecrit';
import { ZoneFrappe } from '../composants/zone-frappe/zone-frappe';

export interface Correction {
  resultat: Resultat;
  juste: boolean;
  /** Ce qu'il fallait répondre, ou le détail d'un rythme. */
  explication: string | null;
}

export const NOM_AFFICHE: Record<NomNote, string> = {
  do: 'do',
  re: 'ré',
  mi: 'mi',
  fa: 'fa',
  sol: 'sol',
  la: 'la',
  si: 'si',
};

const SENS_AFFICHE: Record<Sens, string> = {
  monte: 'Ça monte',
  descend: 'Ça descend',
  pareil: 'C’est pareil',
};

const DELAI_ECOUTE_S = 0.3;

function nombreMesures(
  evenements: readonly Evenement[],
  q: { chiffrage: { temps: number; unite: number } },
): number {
  const decoupage = decouperEnMesures(evenements, q.chiffrage);
  return decoupage.ok ? decoupage.mesures.length : 1;
}

@Component({
  selector: 'app-question',
  imports: [PorteeNotes, PorteePositions, RythmeEcrit, ZoneFrappe],
  templateUrl: './question.html',
  styleUrl: './question.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '(document:keydown)': 'raccourci($event)' },
})
export class QuestionExercice {
  readonly question = input.required<Question>();
  readonly niveau = input.required<number>();
  readonly corrigee = output<Correction>();

  private readonly horloge = inject(HorlogeAudio);
  private readonly metronome = inject(Metronome);
  private readonly compensations = inject(CompensationsAppareil);
  private readonly ambiance = inject(AmbianceService);
  private readonly debut = performance.now();

  /** Indice du choix, position touchée… selon le type ; null tant qu'on n'a pas répondu. */
  protected readonly reponse = signal<number | null>(null);
  protected readonly verrouillee = computed(() => this.reponse() !== null);
  protected readonly nomAffiche = NOM_AFFICHE;
  protected readonly sensAffiche = SENS_AFFICHE;
  protected readonly nombreMesures = nombreMesures;

  protected readonly nommer = computed(() => this.si('nommer-note'));
  protected readonly placer = computed(() => this.si('placer-note'));
  protected readonly toucher = computed(() => this.si('toucher-ligne'));
  protected readonly sens = computed(() => this.si('monte-descend'));
  protected readonly battre = computed(() => this.si('pulsation'));
  protected readonly frapper = computed(() => this.si('frapper-rythme'));
  protected readonly choisir = computed(() => this.si('choisir-rythme'));

  protected readonly positionAttendue = computed(() => {
    const p = this.placer();
    if (p) return positionSurPortee(p.note, p.cle);
    const t = this.toucher();
    return t ? positionDe(t.genre, t.numero) : null;
  });
  protected readonly sensAttendu = computed(() => {
    const q = this.sens();
    return q ? sensEntre(q.premiere, q.seconde, q.cle) : null;
  });
  protected readonly amorce = computed(() => {
    const q = this.frapper();
    return q ? q.chiffrage.temps : TEMPS_AMORCE;
  });
  protected readonly nombreChoix = computed(() => {
    const q = this.question();
    return q.type === 'nommer-note' || q.type === 'monte-descend' || q.type === 'choisir-rythme'
      ? q.choix.length
      : 0;
  });

  constructor() {
    inject(DestroyRef).onDestroy(() => this.metronome.arreter());
  }

  private si<T extends Question['type']>(type: T): Extract<Question, { type: T }> | null {
    const q = this.question();
    return q.type === type ? (q as Extract<Question, { type: T }>) : null;
  }

  private temps(): number {
    return Math.round(performance.now() - this.debut);
  }

  protected raccourci(evenement: KeyboardEvent): void {
    if (
      this.verrouillee() ||
      evenement.repeat ||
      evenement.ctrlKey ||
      evenement.metaKey ||
      evenement.altKey
    )
      return;
    const rang = Number(evenement.key);
    if (!Number.isInteger(rang) || rang < 1 || rang > this.nombreChoix()) return;
    evenement.preventDefault();
    this.repondreChoix(rang - 1);
  }

  protected repondreChoix(indice: number): void {
    if (this.verrouillee()) return;
    this.reponse.set(indice);
    const tempsMs = this.temps();
    const n = this.nommer();
    if (n) {
      const nom = n.choix[indice] as NomNote;
      const resultat = nommerNote.corriger(n, { nom, tempsMs });
      this.emettre(resultat, `C’était un ${NOM_AFFICHE[n.note.nom]}.`);
      return;
    }
    const s = this.sens();
    if (s) {
      const resultat = monteDescend.corriger(s, { sens: s.choix[indice] as Sens, tempsMs });
      this.emettre(resultat, `${SENS_AFFICHE[this.sensAttendu() as Sens]}.`);
      return;
    }
    const c = this.choisir();
    if (c) {
      this.metronome.arreter();
      const resultat = choisirRythme.corriger(c, { choix: indice, tempsMs });
      this.emettre(resultat, `C’était l’écriture ${c.bonne + 1}.`);
    }
  }

  protected repondrePosition(position: number): void {
    if (this.verrouillee()) return;
    this.reponse.set(position);
    const tempsMs = this.temps();
    const p = this.placer();
    if (p) {
      const resultat = placerNote.corriger(p, { position, tempsMs });
      const attendue = this.positionAttendue() as number;
      this.emettre(
        resultat,
        `Le ${NOM_AFFICHE[p.note.nom]} se place ici : ${nomPosition(attendue)}.`,
      );
      return;
    }
    const t = this.toucher();
    if (t) {
      const resultat = toucherLigne.corriger(t, { position, tempsMs });
      this.emettre(resultat, 'La bonne place est marquée d’un ✓.');
    }
  }

  protected repondreFrappes(frappesMs: number[]): void {
    const q = this.battre() ?? this.frapper();
    if (!q || this.verrouillee()) return;
    this.reponse.set(0);
    // Les frappes de la mesure d'amorce ne comptent pas.
    const periode = periodeMs(q.bpm);
    const debut = (q.clicsMs[this.amorce()] ?? 0) - periode / 2;
    const reponse = {
      frappesMs: frappesMs.filter((f) => f >= debut),
      compensationMs: this.compensations.lire(this.compensations.sortieChoisie()) ?? 0,
      toleranceMs: toleranceNiveau(this.niveau()) + this.ambiance.config().bonusToleranceMs,
    };
    const resultat =
      q.type === 'pulsation' ? pulsation.corriger(q, reponse) : frapperRythme.corriger(q, reponse);
    this.emettre(resultat, `${Math.round(resultat.score * 100)} % de frappes justes.`, true);
  }

  protected async ecouter(): Promise<void> {
    const q = this.choisir();
    if (!q) return;
    const contexte = await this.horloge.activer();
    const debut = contexte.currentTime + DELAI_ECOUTE_S;
    const periodeS = periodeMs(q.bpm) / 1000;
    const amorce = q.chiffrage.temps;
    this.metronome.programmer(
      Array.from({ length: amorce }, (_, i) => debut + i * periodeS),
      amorce,
    );
    const instants = attaques(q.choix[q.bonne] as Evenement[], {
      bpm: q.bpm,
      unite: duree(1, q.chiffrage.unite),
      debutMs: amorce * periodeS * 1000,
    });
    this.metronome.ajouterNotes(instants.map((ms) => debut + ms / 1000));
  }

  private emettre(resultat: Resultat, explication: string, toujours = false): void {
    const juste = resultat.score >= SEUIL_REUSSITE_RYTHME;
    this.corrigee.emit({ resultat, juste, explication: juste && !toujours ? null : explication });
  }
}
