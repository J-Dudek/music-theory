import { ChangeDetectionStrategy, Component, computed, DestroyRef, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import {
  EtatAccord,
  etatAccord,
  lireFrequence,
  nomsDuMidi,
} from '../../domaine/accordage/accordage';
import { TRANSPOSITION_TROMPETTE } from '../../domaine/instruments/trompette';
import { Hauteur, libelleNote } from '../../domaine/notes/hauteur';
import { Micro } from '../../infra/micro/micro';
import { Journal } from '../../infra/stockage/journal';
import { AmbianceService } from '../../ui/ambiances/ambiance';

const ETAT_AFFICHE: Record<EtatAccord, string> = {
  bas: 'Un peu bas',
  juste: 'Juste',
  haut: 'Un peu haut',
};

function noms(hauteurs: readonly Hauteur[]): string {
  return hauteurs.map(libelleNote).join(' ou ');
}

@Component({
  selector: 'app-accordeur',
  imports: [RouterLink],
  templateUrl: './accordeur.html',
  styleUrl: './accordeur.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Accordeur {
  protected readonly micro = inject(Micro);
  private readonly journal = inject(Journal);
  private readonly ambiance = inject(AmbianceService);
  protected readonly permis = computed(() => this.ambiance.config().micro);
  protected readonly etatAffiche = ETAT_AFFICHE;

  protected readonly trompette = computed(
    () => this.journal.profil().instrument === 'trompette-sib',
  );
  protected readonly lecture = computed(() => {
    const f = this.micro.frequence();
    return f === null ? null : lireFrequence(f);
  });
  /** La trompette lit des notes écrites : un ton au-dessus de ce qui sonne. */
  protected readonly note = computed(() => {
    const l = this.lecture();
    if (!l) return null;
    const ecrit = this.trompette() ? l.midi - TRANSPOSITION_TROMPETTE : l.midi;
    return {
      nom: noms(nomsDuMidi(ecrit)),
      sonReel: this.trompette() ? noms(nomsDuMidi(l.midi)) : null,
      cents: l.cents,
      etat: etatAccord(l.cents),
    };
  });

  constructor() {
    inject(DestroyRef).onDestroy(() => this.micro.arreter());
  }
}
