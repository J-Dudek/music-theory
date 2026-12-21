import { ChangeDetectionStrategy, Component, computed, DestroyRef, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import {
  EtatAccord,
  etatAccord,
  lireFrequence,
  nomsDuMidi,
} from '../../domaine/accordage/accordage';
import { instrumentDe } from '../../domaine/instruments/instruments';
import { Hauteur, libelleNote } from '../../domaine/notes/hauteur';
import { Micro } from '../../infra/micro/micro';
import { Journal } from '../../infra/stockage/journal';
import { AmbianceService } from '../../ui/ambiances/ambiance';
import { EtatMicro } from '../../ui/composants/micro/etat-micro';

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
  imports: [EtatMicro, RouterLink],
  templateUrl: './accordeur.html',
  styleUrls: ['../page.css', './accordeur.css'],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Accordeur {
  protected readonly micro = inject(Micro);
  private readonly journal = inject(Journal);
  private readonly ambiance = inject(AmbianceService);
  protected readonly permis = computed(() => this.ambiance.config().micro);
  protected readonly etatAffiche = ETAT_AFFICHE;

  /** Seulement s'il ne sonne pas comme il est écrit. */
  protected readonly transpositeur = computed(() => {
    const instrument = instrumentDe(this.journal.profil().instrument);
    return instrument?.transposition ? instrument : null;
  });
  protected readonly lecture = computed(() => {
    const f = this.micro.frequence();
    return f === null ? null : lireFrequence(f);
  });
  /** Un instrument en si♭ lit des notes écrites : un ton au-dessus de ce qui sonne. */
  protected readonly note = computed(() => {
    const l = this.lecture();
    if (!l) return null;
    const ecrit = l.midi - (this.transpositeur()?.transposition ?? 0);
    return {
      nom: noms(nomsDuMidi(ecrit)),
      sonReel: this.transpositeur() ? noms(nomsDuMidi(l.midi)) : null,
      cents: l.cents,
      etat: etatAccord(l.cents),
    };
  });

  constructor() {
    inject(DestroyRef).onDestroy(() => this.micro.arreter());
  }
}
