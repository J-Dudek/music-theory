import { Injectable, signal } from '@angular/core';

/** Correspondance entre l'horloge audio (s) et celle des événements (ms, base performance.now). */
export interface RepereSortie {
  contextTime: number;
  performanceTime: number;
}

export type ContexteHorloge = Pick<
  AudioContext,
  'currentTime' | 'baseLatency' | 'outputLatency' | 'getOutputTimestamp'
>;

/** Un son sort après avoir été calculé, jamais avant ; même en Bluetooth, moins d'une seconde après. */
const AVANCE_MAX_S = 0.1;
const RETARD_MAX_S = 1;

/**
 * getOutputTimestamp() relie l'échantillon qui sort des haut-parleurs à l'instant où il sort :
 * la latence de sortie annoncée par le navigateur est donc déjà prise en compte.
 */
export function lireRepere(contexte: ContexteHorloge, maintenantMs: number): RepereSortie {
  const repere = contexte.getOutputTimestamp?.();
  // Avant le premier rendu, certains navigateurs renvoient des zéros.
  if (repere?.contextTime !== undefined && repere.performanceTime) {
    const { contextTime, performanceTime } = repere;
    // Au réveil du son, ce repère peut dater d'avant la pause : il décalerait toutes les frappes.
    const retard =
      contexte.currentTime - versTempsAudio(maintenantMs, { contextTime, performanceTime });
    if (retard >= -AVANCE_MAX_S && retard <= RETARD_MAX_S) return { contextTime, performanceTime };
  }
  const latence = contexte.outputLatency || contexte.baseLatency || 0;
  return { contextTime: contexte.currentTime - latence, performanceTime: maintenantMs };
}

export function versTempsAudio(horodatageMs: number, repere: RepereSortie): number {
  return repere.contextTime + (horodatageMs - repere.performanceTime) / 1000;
}

/** Seule horloge musicale de l'application : AudioContext.currentTime. */
@Injectable({ providedIn: 'root' })
export class HorlogeAudio {
  private contexteAudio: AudioContext | null = null;
  readonly active = signal(false);

  /** À appeler dans le gestionnaire d'un geste : le navigateur bloque le son avant. */
  async activer(): Promise<AudioContext> {
    this.contexteAudio ??= new AudioContext({ latencyHint: 'interactive' });
    await this.contexteAudio.resume();
    this.active.set(true);
    return this.contexteAudio;
  }

  get contexte(): AudioContext {
    if (!this.contexteAudio) throw new Error('Horloge audio non activée.');
    return this.contexteAudio;
  }

  /** Convertit `event.timeStamp` en temps audio (s). */
  tempsAudioDe(horodatageMs: number): number {
    return versTempsAudio(horodatageMs, lireRepere(this.contexte, performance.now()));
  }

  /** Temps audio (s) du son qui sort en ce moment. */
  tempsEntendu(): number {
    return this.tempsAudioDe(performance.now());
  }
}
