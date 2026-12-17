import { inject, Injectable } from '@angular/core';
import { HorlogeAudio } from './horloge';

const FREQUENCE_ACCENT = 1568; // sol5
const FREQUENCE_TEMPS = 1047; // do5
const DUREE_CLIC_S = 0.05;
const VOLUME = 0.6;
const FREQUENCE_NOTE = 659; // mi5 : se distingue des clics
const DUREE_NOTE_S = 0.18;

/**
 * Clics programmés d'avance sur l'horloge audio : l'instant joué ne dépend ni de la charge
 * du fil principal, ni d'un minuteur.
 */
@Injectable({ providedIn: 'root' })
export class Metronome {
  private readonly horloge = inject(HorlogeAudio);
  private sources: OscillatorNode[] = [];

  /** @param instants temps audio (s) de chaque clic ; un accent tous les `tempsParMesure`. */
  programmer(instants: readonly number[], tempsParMesure = 4): void {
    this.arreter();
    instants.forEach((instant, index) =>
      this.son(
        instant,
        index % tempsParMesure === 0 ? FREQUENCE_ACCENT : FREQUENCE_TEMPS,
        DUREE_CLIC_S,
      ),
    );
  }

  /** Ajoute les notes d'un rythme à entendre, sans couper les clics déjà programmés. */
  ajouterNotes(instants: readonly number[]): void {
    for (const instant of instants) this.son(instant, FREQUENCE_NOTE, DUREE_NOTE_S);
  }

  private son(instant: number, frequence: number, dureeS: number): void {
    const contexte = this.horloge.contexte;
    const oscillateur = contexte.createOscillator();
    const enveloppe = contexte.createGain();
    oscillateur.frequency.value = frequence;
    // Attaque immédiate : le début du son doit tomber pile sur l'instant.
    enveloppe.gain.setValueAtTime(VOLUME, instant);
    enveloppe.gain.exponentialRampToValueAtTime(0.001, instant + dureeS);
    oscillateur.connect(enveloppe).connect(contexte.destination);
    oscillateur.start(instant);
    oscillateur.stop(instant + dureeS);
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
