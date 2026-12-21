import { Injectable, inject, signal } from '@angular/core';
import { PitchDetector } from 'pitchy';
import { mediane } from '../../domaine/accordage/accordage';
import { HorlogeAudio } from '../audio/horloge';

export type EtatMicro = 'arrete' | 'demande' | 'ecoute' | 'refuse' | 'indisponible';

/** 4 096 échantillons : deux périodes d'un mi1 (41 Hz) à 48 kHz, en moins de 0,1 s. */
const TAILLE = 4096;
/** En dessous, c'est du bruit plutôt qu'une note tenue. */
const CLARTE_MIN = 0.9;
const VOLUME_MIN_DB = -50;
/** Une médiane sur quelques lectures écarte les sauts d'octave isolés. */
const FENETRE = 5;
/** Le dernier son reste affiché un instant quand on reprend son souffle. */
const SILENCE_MS = 600;

/**
 * Hauteur jouée au micro, analysée sur l'appareil : le son n'est ni enregistré ni envoyé,
 * et rien n'est relié aux haut-parleurs.
 */
@Injectable({ providedIn: 'root' })
export class Micro {
  private readonly horloge = inject(HorlogeAudio);
  readonly etat = signal<EtatMicro>('arrete');
  /** Fréquence lissée, en Hz ; null quand rien de net ne s'entend. */
  readonly frequence = signal<number | null>(null);

  private flux: MediaStream | null = null;
  private source: MediaStreamAudioSourceNode | null = null;
  private image = 0;
  private lectures: number[] = [];
  private derniereMs = 0;

  /** À appeler dans le gestionnaire d'un geste, comme pour le son. */
  async demarrer(): Promise<void> {
    if (this.etat() === 'ecoute' || this.etat() === 'demande') return;
    if (!navigator.mediaDevices?.getUserMedia) {
      this.etat.set('indisponible');
      return;
    }
    this.etat.set('demande');
    const contexte = await this.horloge.activer();
    try {
      // Sans traitement : il fausserait la hauteur d'une note tenue.
      this.flux = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false },
      });
    } catch (erreur) {
      const nom = erreur instanceof DOMException ? erreur.name : '';
      this.etat.set(nom === 'NotAllowedError' || nom === 'SecurityError' ? 'refuse' : 'indisponible');
      return;
    }
    // Arrêté pendant la demande d'autorisation.
    if (this.etat() !== 'demande') {
      this.couper();
      return;
    }
    this.source = contexte.createMediaStreamSource(this.flux);
    const analyseur = contexte.createAnalyser();
    analyseur.fftSize = TAILLE;
    this.source.connect(analyseur);
    const detecteur = PitchDetector.forFloat32Array(TAILLE);
    detecteur.minVolumeDecibels = VOLUME_MIN_DB;
    const echantillons = new Float32Array(TAILLE);
    this.etat.set('ecoute');

    const lire = (maintenantMs: number) => {
      analyseur.getFloatTimeDomainData(echantillons);
      const [frequence, clarte] = detecteur.findPitch(echantillons, contexte.sampleRate);
      if (clarte >= CLARTE_MIN) {
        this.lectures = [...this.lectures.slice(-(FENETRE - 1)), frequence];
        this.derniereMs = maintenantMs;
        this.frequence.set(mediane(this.lectures));
      } else if (maintenantMs - this.derniereMs > SILENCE_MS) {
        this.lectures = [];
        this.frequence.set(null);
      }
      this.image = requestAnimationFrame(lire);
    };
    this.image = requestAnimationFrame(lire);
  }

  arreter(): void {
    this.couper();
    this.etat.set('arrete');
  }

  private couper(): void {
    cancelAnimationFrame(this.image);
    this.source?.disconnect();
    this.source = null;
    for (const piste of this.flux?.getTracks() ?? []) piste.stop();
    this.flux = null;
    this.lectures = [];
    this.frequence.set(null);
  }
}
