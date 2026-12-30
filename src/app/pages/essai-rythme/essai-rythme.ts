import {
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  inject,
  signal,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import {
  calibrer,
  DISPERSION_MAX_CALIBRATION_MS,
  ecartsAuPlusProche,
  ResultatCalibration,
} from '../../domaine/rythme/calibration';
import { Jugement, juger } from '../../domaine/rythme/juger';
import { instantsReguliers, periodeMs } from '../../domaine/rythme/pulsation';
import { analyserTendance, BilanTendance } from '../../domaine/rythme/tendance';
import { toleranceNiveau } from '../../domaine/rythme/tolerance';
import { HorlogeAudio } from '../../infra/audio/horloge';
import { Metronome } from '../../infra/audio/metronome';
import { CompensationsAppareil, SortieAudio } from '../../infra/stockage/compensations';
import { AmbianceService } from '../../ui/ambiances/ambiance';
import { HistogrammeEcarts } from '../../ui/composants/histogramme-ecarts/histogramme-ecarts';

const TEMPS_AMORCE = 4;
const FRAPPES = 16;
/** Une calibration avec moins de frappes n'est pas assez fiable ⚙️ */
const FRAPPES_MIN_CALIBRATION = 12;
/** Objectif de la phase 0 : part des frappes jugées « bon » ou mieux. */
const OBJECTIF = 0.95;
/** Délai avant le premier clic, le temps que le son soit programmé. */
const AVANCE_S = 0.3;
/** « Frappe » précède de peu le premier temps : affiché plus tôt, il ferait partir trop tôt ⚙️ */
const INVITATION_MS = 150;
/** Personne n'anticipe un clic d'autant : plus tôt, c'est encore l'amorce ⚙️ */
const ANTICIPATION_MAX_MS = 200;

type Mode = 'calibration' | 'test';

interface Essai {
  mode: Mode;
  instantsMs: number[];
  attendusMs: number[];
  frappesMs: number[];
  periodeMs: number;
}

type Resultat =
  | { mode: 'calibration'; calibration: ResultatCalibration; enregistree: boolean }
  | {
      mode: 'test';
      jugement: Jugement;
      tendance: BilanTendance;
      compensationMs: number;
      parfaites: number;
      ecarts: number[];
    };

interface LigneHistorique {
  numero: number;
  mode: Mode;
  bpm: number;
  sortie: SortieAudio;
  resume: string;
  /** Tests seulement : de quoi cumuler sur plusieurs séries. */
  reussies?: number;
  notes?: number;
  calibree?: boolean;
}

export const SORTIES: { valeur: SortieAudio; libelle: string }[] = [
  { valeur: 'haut-parleur', libelle: 'Haut-parleur' },
  { valeur: 'casque-filaire', libelle: 'Casque filaire' },
  { valeur: 'bluetooth', libelle: 'Bluetooth' },
];

@Component({
  selector: 'app-essai-rythme',
  imports: [FormsModule, HistogrammeEcarts],
  templateUrl: './essai-rythme.html',
  styleUrl: './essai-rythme.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '(document:keydown)': 'clavier($event)', '(document:visibilitychange)': 'visibilite()' },
})
export class EssaiRythme {
  private readonly horloge = inject(HorlogeAudio);
  private readonly metronome = inject(Metronome);
  private readonly stockage = inject(CompensationsAppareil);
  private readonly ambiance = inject(AmbianceService);

  protected readonly sorties = SORTIES;
  protected readonly tempos = [60, 80, 100, 120];
  protected readonly niveaux = [0, 2, 5].map((niveau) => ({
    niveau,
    toleranceMs: toleranceNiveau(niveau),
  }));
  protected readonly frappesAttendues = FRAPPES;
  protected readonly objectif = OBJECTIF;
  protected readonly dispersionMax = DISPERSION_MAX_CALIBRATION_MS;

  protected readonly bpm = signal(80);
  protected readonly sortie = signal<SortieAudio>('haut-parleur');
  protected readonly niveau = signal(0);

  protected readonly phase = signal<'repos' | 'amorce' | 'frappe'>('repos');
  protected readonly mode = signal<Mode | null>(null);
  protected readonly tempsCourant = signal<number | null>(null);
  protected readonly nombreFrappes = signal(0);
  protected readonly resultat = signal<Resultat | null>(null);
  protected readonly message = signal<string | null>(null);
  protected readonly historique = signal<LigneHistorique[]>([]);
  protected readonly diagnostic = signal<{ libelle: string; valeur: string }[]>([]);

  private readonly compensations = signal<Partial<Record<SortieAudio, number | null>>>({});
  protected readonly compensation = computed(() => this.compensations()[this.sortie()] ?? null);
  protected readonly toleranceMs = computed(
    () => toleranceNiveau(this.niveau()) + this.ambiance.config().bonusToleranceMs,
  );
  protected readonly bonusAmbiance = computed(() => this.ambiance.config().bonusToleranceMs);
  protected readonly enCours = computed(() => this.phase() !== 'repos');
  /** Le critère de la phase 0 se juge après calibration, sur plusieurs séries, sortie par sortie. */
  protected readonly cumul = computed(() => {
    const tests = this.historique().filter(
      (l) => l.mode === 'test' && l.calibree === true && l.sortie === this.sortie(),
    );
    const reussies = tests.reduce((somme, l) => somme + (l.reussies ?? 0), 0);
    const notes = tests.reduce((somme, l) => somme + (l.notes ?? 0), 0);
    return tests.length === 0
      ? null
      : { series: tests.length, reussies, notes, taux: reussies / notes };
  });
  protected readonly tempsDansMesure = computed(() => {
    const temps = this.tempsCourant();
    return temps === null ? null : temps % 4;
  });

  private essai: Essai | null = null;
  private animation = 0;
  /** Change à chaque départ et arrêt : un départ qui attend encore le son se sait périmé. */
  private depart = 0;

  constructor() {
    const lues: Partial<Record<SortieAudio, number | null>> = {};
    for (const { valeur } of SORTIES) lues[valeur] = this.stockage.lire(valeur);
    this.compensations.set(lues);
    inject(DestroyRef).onDestroy(() => this.arreter());
  }

  protected async lancer(mode: Mode): Promise<void> {
    if (this.enCours()) return;
    const depart = ++this.depart;
    const contexte = await this.horloge.activer();
    if (depart !== this.depart) return;
    this.remplirDiagnostic(contexte);

    const periode = periodeMs(this.bpm());
    const instantsMs = instantsReguliers({
      debutMs: (contexte.currentTime + AVANCE_S) * 1000,
      bpm: this.bpm(),
      nombre: TEMPS_AMORCE + FRAPPES,
    });
    this.metronome.programmer(instantsMs.map((ms) => ms / 1000));
    this.essai = {
      mode,
      instantsMs,
      attendusMs: instantsMs.slice(TEMPS_AMORCE),
      frappesMs: [],
      periodeMs: periode,
    };
    this.mode.set(mode);
    this.resultat.set(null);
    this.message.set(null);
    this.nombreFrappes.set(0);
    this.phase.set('amorce');
    this.suivre();
  }

  protected arreter(): void {
    this.depart++;
    cancelAnimationFrame(this.animation);
    this.metronome.arreter();
    this.essai = null;
    this.phase.set('repos');
    this.tempsCourant.set(null);
  }

  protected frapper(evenement: PointerEvent): void {
    evenement.preventDefault();
    this.enregistrerFrappe(evenement.timeStamp);
  }

  protected clavier(evenement: KeyboardEvent): void {
    if (!this.enCours() || evenement.key !== ' ' || evenement.repeat) return;
    evenement.preventDefault();
    this.enregistrerFrappe(evenement.timeStamp);
  }

  protected visibilite(): void {
    if (document.visibilityState === 'hidden' && this.enCours()) {
      this.arreter();
      this.message.set(
        'Essai interrompu : l’application est passée en arrière-plan. Relance quand tu veux.',
      );
    }
  }

  private enregistrerFrappe(horodatageMs: number): void {
    if (!this.essai) return;
    const ms = this.horloge.tempsAudioDe(horodatageMs) * 1000;
    this.essai.frappesMs.push(ms);
    if (ms >= departDe(this.essai)) this.nombreFrappes.update((n) => n + 1);
  }

  private suivre(): void {
    const essai = this.essai;
    if (!essai) return;
    const maintenant = this.horloge.tempsEntendu() * 1000;
    const index = essai.instantsMs.filter((instant) => instant <= maintenant).length - 1;
    this.tempsCourant.set(index >= 0 ? index : null);
    const premier = essai.attendusMs[0] as number;
    if (this.phase() === 'amorce' && maintenant >= premier - INVITATION_MS) {
      this.phase.set('frappe');
    }
    const dernier = essai.attendusMs[essai.attendusMs.length - 1] as number;
    // Avec un casque sans fil, la dernière frappe arrive avec tout ce retard.
    const retard = Math.max(0, this.compensation() ?? 0);
    if (maintenant > dernier + essai.periodeMs / 2 + retard) {
      this.terminer(essai);
      return;
    }
    this.animation = requestAnimationFrame(() => this.suivre());
  }

  private terminer(essai: Essai): void {
    this.arreter();
    // Les frappes pendant l'amorce ne comptent pas.
    const depart = departDe(essai);
    const frappes = essai.frappesMs.filter((f) => f >= depart);
    const sortie = this.sortie();

    if (essai.mode === 'calibration') {
      if (frappes.length < FRAPPES_MIN_CALIBRATION) {
        this.message.set(
          `Seulement ${frappes.length} frappes sur ${FRAPPES} : il en faut au moins ${FRAPPES_MIN_CALIBRATION} pour calibrer. Recommence.`,
        );
        return;
      }
      const calibration = calibrer({ clics: essai.attendusMs, frappes });
      if (!calibration.fiable) {
        this.resultat.set({ mode: 'calibration', calibration, enregistree: false });
        this.ajouterHistorique(
          'calibration',
          `refusée : dispersion ${arrondi(calibration.dispersionMs)} ms, au-delà de ${DISPERSION_MAX_CALIBRATION_MS} ms`,
        );
        return;
      }
      this.stockage.enregistrer(sortie, calibration.compensationMs);
      this.compensations.update((c) => ({
        ...c,
        [sortie]: Math.round(calibration.compensationMs),
      }));
      this.resultat.set({ mode: 'calibration', calibration, enregistree: true });
      this.ajouterHistorique(
        'calibration',
        `compensation ${arrondi(calibration.compensationMs)} ms, dispersion ${arrondi(calibration.dispersionMs)} ms`,
      );
      return;
    }

    const calibree = this.compensation() !== null;
    const compensationMs = this.compensation() ?? 0;
    const jugement = juger({
      attendus: essai.attendusMs,
      frappes,
      compensationMs,
      toleranceMs: this.toleranceMs(),
    });
    const tendance = analyserTendance(jugement);
    this.resultat.set({
      mode: 'test',
      jugement,
      tendance,
      compensationMs,
      parfaites: jugement.notes.filter((n) => n.verdict === 'parfait').length,
      // Les frappes hors fenêtre comptent aussi : c'est souvent là que se lit un décalage.
      ecarts: ecartsAuPlusProche(essai.attendusMs, frappes).map((e) => e - compensationMs),
    });
    this.ajouterHistorique(
      'test',
      `${Math.round(jugement.taux * 100)} % bon ou mieux, ${jugement.enTrop.length} en trop, médiane ${tendance.medianeMs === null ? '—' : arrondi(tendance.medianeMs) + ' ms'}${calibree ? '' : ', sans calibration'}`,
      { reussies: jugement.reussies, notes: jugement.notes.length, calibree },
    );
  }

  private ajouterHistorique(
    mode: Mode,
    resume: string,
    comptes: { reussies: number; notes: number; calibree: boolean } | null = null,
  ): void {
    this.historique.update((lignes) => [
      {
        numero: lignes.length + 1,
        mode,
        bpm: this.bpm(),
        sortie: this.sortie(),
        resume,
        ...comptes,
      },
      ...lignes,
    ]);
  }

  private remplirDiagnostic(contexte: AudioContext): void {
    const ms = (s: number | undefined) =>
      s === undefined ? 'non fourni' : `${arrondi(s * 1000)} ms`;
    this.diagnostic.set([
      { libelle: 'Fréquence d’échantillonnage', valeur: `${contexte.sampleRate} Hz` },
      { libelle: 'Latence de base', valeur: ms(contexte.baseLatency) },
      { libelle: 'Latence de sortie annoncée', valeur: ms(contexte.outputLatency) },
      {
        libelle: 'getOutputTimestamp',
        valeur: typeof contexte.getOutputTimestamp === 'function' ? 'disponible' : 'absent (repli)',
      },
    ]);
  }

  protected libelleTendance(bilan: BilanTendance): string {
    const regularite = bilan.regulier ? 'Tu es régulier' : 'Tes frappes sont un peu irrégulières';
    switch (bilan.tendance) {
      case 'en-avance':
        return `${regularite}, mais un peu en avance.`;
      case 'en-retard':
        return `${regularite}, mais un peu en retard.`;
      case 'centre':
        return bilan.regulier
          ? 'Régulier et bien placé.'
          : 'Bien placé en moyenne, mais irrégulier.';
      default:
        return 'Aucune frappe n’a été reconnue : vérifie que le son est audible et frappe avec les clics.';
    }
  }

  protected libelleSortie(sortie: SortieAudio): string {
    return SORTIES.find((s) => s.valeur === sortie)?.libelle ?? sortie;
  }

  protected arrondi = arrondi;
}

/** Instant à partir duquel une frappe vise le premier temps, et non l'amorce. */
function departDe({ attendusMs, periodeMs: periode }: Essai): number {
  return (attendusMs[0] as number) - Math.min(periode / 2, ANTICIPATION_MAX_MS);
}

function arrondi(valeur: number): number {
  return Math.round(valeur);
}
