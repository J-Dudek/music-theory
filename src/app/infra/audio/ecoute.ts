import { computed, inject, Injectable } from '@angular/core';
import { instrumentDe } from '../../domaine/instruments/instruments';
import { Hauteur } from '../../domaine/notes/hauteur';
import { Journal } from '../stockage/journal';
import { HorlogeAudio } from './horloge';
import { Sons, Timbre } from './sons';

const DELAI_S = 0.15;
const ARPEGE_S = 0.4;

/** Fait entendre des notes écrites selon le réglage « Je veux entendre ». */
@Injectable({ providedIn: 'root' })
export class Ecoute {
  private readonly journal = inject(Journal);
  private readonly horloge = inject(HorlogeAudio);
  private readonly sons = inject(Sons);

  private readonly instrument = computed(() => {
    const { instrument, entendre } = this.journal.profil();
    return entendre === 'instrument' ? instrumentDe(instrument) : null;
  });

  /** Change à chaque écoute et à chaque arrêt : une écoute encore en chargement se sait périmée. */
  private demande = 0;

  /** Charge les sons avant qu'on les demande : la première écoute part aussitôt. */
  precharger(): void {
    void this.sons.charger(this.timbre);
    void this.sons.charger('trompette');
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
    return h.midi + (this.instrument()?.transposition ?? 0);
  }

  get timbre(): Timbre {
    return this.instrument() ? 'trompette' : 'piano';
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
   * Notes tenues, au timbre soufflé : on entend où chacune s'arrête, donc les silences.
   * Rend l'instant de départ (s), ou null si l'écoute a été abandonnée entre-temps.
   */
  async jouerTenues(
    notes: readonly { midi: number; debutMs: number; dureeMs: number; force?: number }[],
    avantS: number,
  ): Promise<number | null> {
    const contexte = await this.preparer('trompette');
    if (!contexte) return null;
    const debut = contexte.currentTime + DELAI_S + avantS;
    this.sons.jouer(
      notes.map((n) => ({
        midi: n.midi,
        instant: debut + n.debutMs / 1000,
        // Un léger détaché : deux notes voisines restent deux attaques.
        dureeS: (n.dureeMs * 0.85) / 1000,
        force: n.force,
      })),
      'trompette',
    );
    return debut - avantS;
  }

  /** La note telle que l'instrument doit la sonner, quel que soit le réglage « Je veux entendre ». */
  async jouerReelle(midi: number): Promise<void> {
    await this.jouerTenues([{ midi, debutMs: 0, dureeMs: 1_500 }], 0);
  }

  arreter(): void {
    this.demande++;
    this.sons.arreter();
  }
}
