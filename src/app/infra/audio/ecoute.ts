import { computed, inject, Injectable } from '@angular/core';
import { instrumentDe } from '../../domaine/instruments/instruments';
import { Hauteur } from '../../domaine/notes/hauteur';
import { Journal } from '../stockage/journal';
import { HorlogeAudio } from './horloge';
import { Sons, Timbre } from './sons';
import { ecouteDe, timbreTenu } from './timbres';

const DELAI_S = 0.15;
const ARPEGE_S = 0.4;
/** L'élève doit s'entendre par-dessus ⚙️ */
const FORCE_ACCOMPAGNEMENT = 0.6;

interface SonAJouer {
  /** Hauteur entendue. */
  midi: number;
  debutMs: number;
  dureeMs: number;
  force?: number;
}

/** Fait entendre des notes écrites selon le réglage « Je veux entendre ». */
@Injectable({ providedIn: 'root' })
export class Ecoute {
  private readonly journal = inject(Journal);
  private readonly horloge = inject(HorlogeAudio);
  private readonly sons = inject(Sons);

  private readonly choix = computed(() => {
    const { instrument, entendre } = this.journal.profil();
    return ecouteDe(entendre, instrument);
  });

  /** Change à chaque écoute et à chaque arrêt : une écoute encore en chargement se sait périmée. */
  private demande = 0;

  /** Charge les sons avant qu'on les demande : la première écoute part aussitôt. */
  precharger(): void {
    void this.sons.charger(this.timbre);
    void this.sons.charger(timbreTenu(this.timbre));
  }

  /** Null si une autre écoute, ou un arrêt, est passé pendant le chargement. */
  private async preparer(timbre: Timbre): Promise<AudioContext | null> {
    this.arreter();
    const demande = this.demande;
    const contexte = await this.horloge.activer();
    await this.sons.charger(timbre);
    return demande === this.demande ? contexte : null;
  }

  midiEntendu(h: Hauteur): number {
    return h.midi + this.choix().transposition;
  }

  get timbre(): Timbre {
    return this.choix().timbre;
  }

  /** Notes l'une après l'autre, à intervalles réguliers. */
  async jouerSuite(notes: readonly Hauteur[], { dureeS = 0.7, ecartS = 0.9 } = {}): Promise<void> {
    const contexte = await this.preparer(this.timbre);
    if (!contexte) return;
    const debut = contexte.currentTime + DELAI_S;
    this.sons.jouer(
      notes.map((h, i) => ({ midi: this.midiEntendu(h), instant: debut + i * ecartS, dureeS })),
      this.timbre,
    );
  }

  /** Un accord : ses notes une à une, puis ensemble. */
  async jouerAccord(notes: readonly Hauteur[]): Promise<void> {
    const contexte = await this.preparer(this.timbre);
    if (!contexte) return;
    const debut = contexte.currentTime + DELAI_S;
    const force = 1 / notes.length;
    const midis = notes.map((h) => this.midiEntendu(h));
    this.sons.jouer(
      [
        ...midis.map((midi, i) => ({ midi, instant: debut + i * ARPEGE_S, dureeS: ARPEGE_S })),
        ...midis.map((midi) => ({
          midi,
          instant: debut + midis.length * ARPEGE_S + ARPEGE_S / 2,
          dureeS: 1.6,
          force,
        })),
      ],
      this.timbre,
    );
  }

  /**
   * Notes tenues, d'un timbre qui ne s'éteint pas : on entend où chacune s'arrête, donc les silences.
   * Rend l'instant de départ (s), ou null si l'écoute a été abandonnée entre-temps.
   */
  async jouerTenues(
    notes: readonly SonAJouer[],
    avantS: number,
    timbre = timbreTenu(this.timbre),
  ): Promise<number | null> {
    const contexte = await this.preparer(timbre);
    if (!contexte) return null;
    const debut = contexte.currentTime + DELAI_S + avantS;
    this.programmer(notes, debut, timbre);
    return debut - avantS;
  }

  private programmer(notes: readonly SonAJouer[], debutS: number, timbre: Timbre): void {
    this.sons.jouer(
      notes.map((n) => ({
        midi: n.midi,
        instant: debutS + n.debutMs / 1000,
        // Un léger détaché : deux notes voisines restent deux attaques.
        dureeS: (n.dureeMs * 0.85) / 1000,
        force: n.force,
      })),
      timbre,
    );
  }

  /** À attendre avant `accompagner` ; faux si une autre écoute est passée entre-temps. */
  async preparerAccompagnement(): Promise<boolean> {
    return (await this.preparer(this.timbre)) !== null;
  }

  /** Joue sous l'élève, calé sur des clics déjà programmés ; un peu en retrait. */
  accompagner(notes: readonly SonAJouer[], debutS: number): void {
    this.programmer(
      notes.map((n) => ({ ...n, force: FORCE_ACCOMPAGNEMENT })),
      debutS,
      this.timbre,
    );
  }

  /** La note telle que l'instrument doit la sonner, quel que soit le réglage « Je veux entendre ». */
  async jouerReelle(midi: number): Promise<void> {
    const timbre = instrumentDe(this.journal.profil().instrument)?.timbre;
    await this.jouerTenues([{ midi, debutMs: 0, dureeMs: 1_500 }], 0, timbre);
  }

  arreter(): void {
    this.demande++;
    this.sons.arreter();
  }
}
