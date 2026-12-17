import { computed, inject, Injectable } from '@angular/core';
import { midiReel } from '../../domaine/instruments/trompette';
import { Hauteur } from '../../domaine/notes/hauteur';
import { Journal } from '../stockage/journal';
import { HorlogeAudio } from './horloge';
import { Sons, Timbre } from './sons';

const DELAI_S = 0.15;

/** Fait entendre des notes écrites selon le réglage « Je veux entendre ». */
@Injectable({ providedIn: 'root' })
export class Ecoute {
  private readonly journal = inject(Journal);
  private readonly horloge = inject(HorlogeAudio);
  private readonly sons = inject(Sons);

  private readonly instrument = computed(() => {
    const { instrument, entendre } = this.journal.profil();
    return instrument === 'trompette-sib' && entendre === 'instrument';
  });

  midiEntendu(h: Hauteur): number {
    return this.instrument() ? midiReel(h) : h.midi;
  }

  get timbre(): Timbre {
    return this.instrument() ? 'trompette' : 'piano';
  }

  /** Notes l'une après l'autre, à intervalles réguliers. */
  async jouerSuite(notes: readonly Hauteur[], { dureeS = 0.7, ecartS = 0.9 } = {}): Promise<void> {
    const contexte = await this.horloge.activer();
    const debut = contexte.currentTime + DELAI_S;
    this.sons.arreter();
    this.sons.jouer(
      notes.map((h, i) => ({ midi: this.midiEntendu(h), instant: debut + i * ecartS, dureeS })),
      this.timbre,
    );
  }

  arreter(): void {
    this.sons.arreter();
  }
}
