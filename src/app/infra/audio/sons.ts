import { inject, Injectable } from '@angular/core';
import { HorlogeAudio } from './horloge';

export type Timbre = 'piano' | 'trompette';

export interface NoteJouee {
  /** Hauteur entendue (MIDI) : déjà transposée pour un instrument transpositeur. */
  midi: number;
  /** Temps audio (s). */
  instant: number;
  dureeS: number;
  /** Part du volume habituel, de 0 à 1 (nuances, notes d'un accord). */
  force?: number;
}

const VOLUME = 0.35;

function frequence(midi: number): number {
  return 440 * 2 ** ((midi - 69) / 12);
}

/**
 * Notes de synthèse, programmées sur l'horloge audio. En attendant des échantillons libres
 * de droits, le timbre reste simple : il suffit pour comparer des hauteurs.
 */
@Injectable({ providedIn: 'root' })
export class Sons {
  private readonly horloge = inject(HorlogeAudio);
  private sources: AudioScheduledSourceNode[] = [];

  jouer(notes: readonly NoteJouee[], timbre: Timbre): void {
    for (const note of notes) this.note(note, timbre);
  }

  private note({ midi, instant, dureeS, force = 1 }: NoteJouee, timbre: Timbre): void {
    const volume = VOLUME * force;
    const contexte = this.horloge.contexte;
    const oscillateur = contexte.createOscillator();
    const enveloppe = contexte.createGain();
    oscillateur.frequency.value = frequence(midi);
    let sortie: AudioNode = enveloppe;
    if (timbre === 'piano') {
      oscillateur.type = 'triangle';
      // Attaque franche puis extinction, comme une corde frappée.
      enveloppe.gain.setValueAtTime(volume, instant);
      enveloppe.gain.exponentialRampToValueAtTime(0.001, instant + Math.max(dureeS, 0.4) + 0.3);
    } else {
      oscillateur.type = 'sawtooth';
      const filtre = contexte.createBiquadFilter();
      filtre.type = 'lowpass';
      filtre.frequency.value = Math.min(4 * frequence(midi), 5000);
      enveloppe.connect(filtre);
      sortie = filtre;
      // Le souffle met un instant à s'établir, puis la note tient.
      enveloppe.gain.setValueAtTime(0.001, instant);
      enveloppe.gain.exponentialRampToValueAtTime(volume * 0.6, instant + 0.04);
      enveloppe.gain.setValueAtTime(volume * 0.6, instant + dureeS);
      enveloppe.gain.exponentialRampToValueAtTime(0.001, instant + dureeS + 0.08);
    }
    oscillateur.connect(enveloppe);
    sortie.connect(contexte.destination);
    oscillateur.start(instant);
    oscillateur.stop(instant + Math.max(dureeS, 0.4) + 0.4);
    this.sources.push(oscillateur);
  }

  arreter(): void {
    for (const source of this.sources) {
      try {
        source.stop();
      } catch {
        // Ancien Safari : stop() une seconde fois lève une erreur.
      }
      source.disconnect();
    }
    this.sources = [];
  }
}
