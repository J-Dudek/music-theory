import { inject, Injectable } from '@angular/core';
import { Journal } from '../stockage/journal';

/** Durées en ms, vibration et pause alternées ⚙️ */
const MOTIFS = {
  juste: [15],
  faux: [30, 60, 30],
  palier: [15, 40, 35],
} as const;

/** Un retour discret sous le doigt, en plus de ce qui se voit. */
@Injectable({ providedIn: 'root' })
export class Vibration {
  private readonly journal = inject(Journal);
  /** Un ordinateur peut connaître la fonction sans avoir de quoi vibrer. */
  readonly possible = 'vibrate' in navigator && window.matchMedia('(pointer: coarse)').matches;

  repondre(retour: keyof typeof MOTIFS): void {
    if (!this.journal.profil().vibrations || !('vibrate' in navigator)) return;
    navigator.vibrate([...MOTIFS[retour]]);
  }
}
