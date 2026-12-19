import { Injectable } from '@angular/core';

/** Une voix française de l'appareil, de préférence locale : elle marche hors ligne. */
export function choisirVoix(voix: readonly SpeechSynthesisVoice[]): SpeechSynthesisVoice | null {
  const francaises = voix.filter((v) => v.lang.toLowerCase().startsWith('fr'));
  const rang = (v: SpeechSynthesisVoice) =>
    (v.localService ? 0 : 2) + (v.lang.toLowerCase() === 'fr-fr' ? 0 : 1);
  return [...francaises].sort((a, b) => rang(a) - rang(b))[0] ?? null;
}

/** Consignes lues par la synthèse vocale du système : rien n'est téléchargé ni envoyé. */
@Injectable({ providedIn: 'root' })
export class Voix {
  private readonly synthese = typeof speechSynthesis === 'undefined' ? null : speechSynthesis;
  readonly disponible = this.synthese !== null;

  /** Se résout à la fin de la lecture, ou dès qu'elle est interrompue. */
  dire(texte: string): Promise<void> {
    const synthese = this.synthese;
    if (!synthese || !texte.trim()) return Promise.resolve();
    synthese.cancel();
    const enonce = new SpeechSynthesisUtterance(texte);
    enonce.lang = 'fr-FR';
    enonce.rate = 0.9;
    const voix = choisirVoix(synthese.getVoices());
    if (voix) enonce.voice = voix;
    return new Promise((fin) => {
      enonce.onend = () => fin();
      enonce.onerror = () => fin();
      synthese.speak(enonce);
    });
  }

  taire(): void {
    this.synthese?.cancel();
  }
}
