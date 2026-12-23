import { inject, Injectable } from '@angular/core';
import { Question } from '../../domaine/exercices/registre';
import { lireNote } from '../../domaine/notes/hauteur';
import { Symbole } from '../../domaine/rythme/annotations';
import { HAUTEUR_RYTHME } from '../../domaine/rythme/figures';
import { Chiffrage, Evenement, pulsationDe, sonsTenus } from '../../domaine/rythme/mesure';
import { periodeMs } from '../../domaine/rythme/pulsation';
import { ECOUTES } from '../../domaine/seance/resume';
import { Ecoute } from '../../infra/audio/ecoute';
import { Metronome } from '../../infra/audio/metronome';

/** Phrase où un signe s'entend. */
const PHRASE_JOUEE = ['do3', 'ré3', 'mi3', 'fa3', 'sol3', 'fa3', 'mi3', 'ré3'].map(lireNote);
const PAS_PHRASE_MS = 380;

/** Force et longueur de chaque note, selon le signe à faire entendre. */
function jeuDe(s: Symbole, rang: number): { force: number; dureeMs: number } {
  const part = rang / (PHRASE_JOUEE.length - 1);
  switch (s) {
    case 'crescendo':
      return { force: 0.12 + 0.88 * part, dureeMs: PAS_PHRASE_MS };
    case 'decrescendo':
      return { force: 1 - 0.88 * part, dureeMs: PAS_PHRASE_MS };
    case 'staccato':
      return { force: 0.7, dureeMs: PAS_PHRASE_MS * 0.25 };
    default:
      return { force: 0.7, dureeMs: PAS_PHRASE_MS * 1.2 };
  }
}

/** Fait entendre ce qu'une question demande d'écouter. */
@Injectable({ providedIn: 'root' })
export class EcouteQuestion {
  private readonly ecoute = inject(Ecoute);
  private readonly metronome = inject(Metronome);

  preparer(q: Question): void {
    if (ECOUTES.has(q.type) || (q.type === 'symbole' && q.sens === 'entendre')) {
      this.ecoute.precharger();
    }
  }

  async jouer(q: Question): Promise<void> {
    switch (q.type) {
      case 'choisir-rythme':
        return this.jouerRythme(q.choix[q.bonne] ?? [], q);
      case 'metre':
      case 'dictee-rythmique':
        return this.jouerRythme(q.rythme, q);
      case 'dictee-notes':
        return this.ecoute.jouerSuite(q.notes);
      case 'oreille':
        return this.ecoute.jouerSuite([q.premiere, q.seconde]);
      case 'mode': {
        if (q.forme === 'accord') return this.ecoute.jouerAccord(q.notes);
        // On monte puis on redescend : la troisième note s'entend deux fois.
        const retour = q.notes.slice(0, -1).reverse();
        return this.ecoute.jouerSuite([...q.notes, ...retour], { dureeS: 0.35, ecartS: 0.4 });
      }
      case 'symbole': {
        const notes = PHRASE_JOUEE.map((h, i) => ({
          midi: this.ecoute.midiEntendu(h),
          debutMs: i * PAS_PHRASE_MS,
          ...jeuDe(q.symbole, i),
        }));
        await this.ecoute.jouerTenues(notes, 0);
      }
    }
  }

  arreter(): void {
    this.metronome.arreter();
    this.ecoute.arreter();
  }

  /** Une mesure de clics, puis le rythme en notes tenues : les silences s'entendent. */
  private async jouerRythme(
    rythme: readonly Evenement[],
    { bpm, chiffrage }: { bpm: number; chiffrage: Chiffrage },
  ): Promise<void> {
    const periodeS = periodeMs(bpm) / 1000;
    const amorce = pulsationDe(chiffrage).temps;
    const midi = this.ecoute.midiEntendu(HAUTEUR_RYTHME);
    const notes = sonsTenus(rythme, { bpm, chiffrage }).map((n) => ({ ...n, midi }));
    const debut = await this.ecoute.jouerTenues(notes, amorce * periodeS);
    if (debut === null) return;
    this.metronome.programmer(
      Array.from({ length: amorce }, (_, i) => debut + i * periodeS),
      amorce,
    );
  }
}
