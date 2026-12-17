import { inject, Injectable } from '@angular/core';
import { HorlogeAudio } from './horloge';

const FREQUENCE_ACCENT = 1568; // sol5
const FREQUENCE_TEMPS = 1047; // do5
const DUREE_CLIC_S = 0.05;
const VOLUME = 0.6;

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
    const contexte = this.horloge.contexte;
    instants.forEach((instant, index) => {
      const oscillateur = contexte.createOscillator();
      const enveloppe = contexte.createGain();
      oscillateur.frequency.value =
        index % tempsParMesure === 0 ? FREQUENCE_ACCENT : FREQUENCE_TEMPS;
      // Attaque immédiate : le début du son doit tomber pile sur l'instant.
      enveloppe.gain.setValueAtTime(VOLUME, instant);
      enveloppe.gain.exponentialRampToValueAtTime(0.001, instant + DUREE_CLIC_S);
      oscillateur.connect(enveloppe).connect(contexte.destination);
      oscillateur.start(instant);
      oscillateur.stop(instant + DUREE_CLIC_S);
      this.sources.push(oscillateur);
    });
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
