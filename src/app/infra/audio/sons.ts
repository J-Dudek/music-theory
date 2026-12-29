import { inject, Injectable } from '@angular/core';
import { Boucle, ECHANTILLONS, echantillonPour, Timbre } from './echantillons';
import { HorlogeAudio } from './horloge';

export type { Timbre };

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

const VOLUME_PIANO = 0.8;
/** Les sons tenus sont tous mis au même niveau par scripts/sons.mjs. */
const VOLUME_TENU = 1.15;
/** Extinction après la note : l'étouffoir du piano, ou la fin du souffle. */
const EXTINCTION_PIANO_S = 0.25;
const EXTINCTION_TENU_S = 0.06;
/** Au-delà, mieux vaut un son de synthèse qu'une attente. */
const ATTENTE_MAX_MS = 5000;
const SEUIL_ATTAQUE = 0.05;
const AVANCE_S = 0.005;

interface Tampon {
  son: AudioBuffer;
  /** Début du son (s) : l'encodage MP3 ajoute un silence qui varie selon le navigateur. */
  debutS: number;
}

function debutDuSon(son: AudioBuffer): number {
  const x = son.getChannelData(0);
  const crete = x.reduce((max, v) => Math.max(max, Math.abs(v)), 0);
  const attaque = x.findIndex((v) => Math.abs(v) > crete * SEUIL_ATTAQUE);
  return Math.max(0, attaque / son.sampleRate - AVANCE_S);
}

/**
 * Notes échantillonnées, programmées sur l'horloge audio. Sans les fichiers (premier passage
 * hors ligne), des notes de synthèse les remplacent : elles suffisent pour comparer des hauteurs.
 */
@Injectable({ providedIn: 'root' })
export class Sons {
  private readonly horloge = inject(HorlogeAudio);
  private sources: AudioScheduledSourceNode[] = [];
  private readonly tampons = new Map<string, Tampon>();
  private readonly chargements = new Map<Timbre, Promise<void>>();

  /** Prépare un timbre ; n'échoue jamais, et réessaie la fois suivante s'il a manqué. */
  charger(timbre: Timbre): Promise<void> {
    const connu = this.chargements.get(timbre);
    if (connu) return connu;
    const chargement = this.lireFichiers(timbre).catch(() => {
      this.chargements.delete(timbre);
    });
    this.chargements.set(timbre, chargement);
    return chargement;
  }

  private async lireFichiers(timbre: Timbre): Promise<void> {
    // Décoder n'attend pas de geste, contrairement au contexte qui joue.
    const decodeur = new OfflineAudioContext(1, 1, 44_100);
    const signal = AbortSignal.timeout(ATTENTE_MAX_MS);
    await Promise.all(
      ECHANTILLONS[timbre].map(async ({ fichier }) => {
        const reponse = await fetch(`sons/${fichier}`, { signal });
        if (!reponse.ok) throw new Error(`Son absent : ${fichier}`);
        const son = await decodeur.decodeAudioData(await reponse.arrayBuffer());
        this.tampons.set(fichier, { son, debutS: debutDuSon(son) });
      }),
    );
  }

  jouer(notes: readonly NoteJouee[], timbre: Timbre): void {
    const pret = ECHANTILLONS[timbre].every(({ fichier }) => this.tampons.has(fichier));
    if (!pret) return this.synthetiser(notes, timbre);
    for (const note of notes) {
      const { fichier, vitesse, boucle } = echantillonPour(timbre, note.midi);
      this.echantillon(note, timbre, this.tampons.get(fichier) as Tampon, vitesse, boucle);
    }
  }

  private echantillon(
    { instant, dureeS, force = 1 }: NoteJouee,
    timbre: Timbre,
    { son, debutS }: Tampon,
    vitesse: number,
    boucle: Boucle | undefined,
  ): void {
    const contexte = this.horloge.contexte;
    const source = contexte.createBufferSource();
    const enveloppe = contexte.createGain();
    const volume = (timbre === 'piano' ? VOLUME_PIANO : VOLUME_TENU) * force;
    const fin = instant + dureeS;
    const arret = fin + (timbre === 'piano' ? EXTINCTION_PIANO_S : EXTINCTION_TENU_S);
    source.buffer = son;
    source.playbackRate.value = vitesse;
    if (boucle) {
      source.loop = true;
      source.loopStart = debutS + boucle[0];
      source.loopEnd = debutS + boucle[1];
    }
    enveloppe.gain.setValueAtTime(volume, instant);
    enveloppe.gain.setValueAtTime(volume, fin);
    enveloppe.gain.linearRampToValueAtTime(0, arret);
    source.connect(enveloppe).connect(contexte.destination);
    source.start(instant, debutS);
    source.stop(arret);
    this.sources.push(source);
  }

  synthetiser(notes: readonly NoteJouee[], timbre: Timbre): void {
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
