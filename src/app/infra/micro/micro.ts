import { Injectable, inject, signal } from '@angular/core';
import { PitchDetector } from 'pitchy';
import { mediane } from '../../domaine/rythme/statistiques';
import { EtatNiveau, NIVEAU_MUET, suivreNiveau } from '../../domaine/accordage/attaque';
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
/** Pour juger une note tenue, le silence doit se voir tout de suite ; un raté isolé passe. */
const SILENCE_DIRECT_MS = 100;
/** Le volume se mesure sur la fin du son capté : 20 ms, pour voir un coup de langue. */
const TAILLE_NIVEAU = 1024;

function niveauDb(echantillons: Float32Array): number {
  let somme = 0;
  for (const x of echantillons) somme += x * x;
  return 10 * Math.log10(somme / echantillons.length);
}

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
  /** La même, qui retombe à null dès que le son s'arrête. */
  readonly frequenceDirecte = signal<number | null>(null);

  /** Compte les débuts de son : la même note rejouée ne change pas la fréquence. */
  readonly attaques = signal(0);

  private niveau: EtatNiveau = NIVEAU_MUET;
  private flux: MediaStream | null = null;
  private source: MediaStreamAudioSourceNode | null = null;
  /** Change à chaque démarrage et arrêt : une autorisation tardive se reconnaît périmée. */
  private session = 0;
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
    const session = ++this.session;
    const contexte = await this.horloge.activer();
    if (session !== this.session) return;
    let flux: MediaStream;
    try {
      // Sans traitement : il fausserait la hauteur d'une note tenue.
      flux = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false },
      });
    } catch (erreur) {
      if (session !== this.session) return;
      const nom = erreur instanceof DOMException ? erreur.name : '';
      this.etat.set(
        nom === 'NotAllowedError' || nom === 'SecurityError' ? 'refuse' : 'indisponible',
      );
      return;
    }
    // Arrêté pendant la demande d'autorisation.
    if (session !== this.session) {
      for (const piste of flux.getTracks()) piste.stop();
      return;
    }
    this.flux = flux;
    this.source = contexte.createMediaStreamSource(this.flux);
    const analyseur = contexte.createAnalyser();
    analyseur.fftSize = TAILLE;
    this.source.connect(analyseur);
    const detecteur = PitchDetector.forFloat32Array(TAILLE);
    detecteur.minVolumeDecibels = VOLUME_MIN_DB;
    const echantillons = new Float32Array(TAILLE);
    this.niveau = NIVEAU_MUET;
    this.etat.set('ecoute');

    const lire = (maintenantMs: number) => {
      analyseur.getFloatTimeDomainData(echantillons);
      const { etat, attaque } = suivreNiveau(
        this.niveau,
        niveauDb(echantillons.subarray(-TAILLE_NIVEAU)),
        maintenantMs,
      );
      this.niveau = etat;
      if (attaque) this.attaques.update((n) => n + 1);
      const [frequence, clarte] = detecteur.findPitch(echantillons, contexte.sampleRate);
      if (clarte >= CLARTE_MIN) {
        this.lectures = [...this.lectures.slice(-(FENETRE - 1)), frequence];
        this.derniereMs = maintenantMs;
        const lissee = mediane(this.lectures);
        this.frequence.set(lissee);
        this.frequenceDirecte.set(lissee);
      } else {
        const silenceMs = maintenantMs - this.derniereMs;
        if (silenceMs > SILENCE_DIRECT_MS) {
          this.lectures = [];
          this.frequenceDirecte.set(null);
        }
        if (silenceMs > SILENCE_MS) this.frequence.set(null);
      }
      this.image = requestAnimationFrame(lire);
    };
    this.image = requestAnimationFrame(lire);
  }

  arreter(): void {
    this.session++;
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
    this.frequenceDirecte.set(null);
  }
}
