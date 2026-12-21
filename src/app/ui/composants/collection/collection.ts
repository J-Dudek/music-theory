import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { Parcours } from '../../contenu/parcours';
import { Instrument, NomInstrument } from './instrument';

/** Un instrument par niveau, dans l'ordre du parcours. */
const INSTRUMENTS: { nom: NomInstrument; libelle: string }[] = [
  { nom: 'tambour', libelle: 'Le tambour' },
  { nom: 'flute', libelle: 'La flûte' },
  { nom: 'xylophone', libelle: 'Le xylophone' },
  { nom: 'violon', libelle: 'Le violon' },
  { nom: 'trompette', libelle: 'La trompette' },
  { nom: 'piano', libelle: 'Le piano' },
];
const SIGNES = ['♪', '♫', '♩', '♬'];
const OBTENU = new Set(['validee', 'doree']);

/** Récompenses de l'ambiance Enfant : un autocollant par unité, un instrument par niveau. */
@Component({
  selector: 'app-collection',
  imports: [Instrument],
  templateUrl: './collection.html',
  styleUrl: './collection.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Collection {
  private readonly parcours = inject(Parcours);

  protected readonly instruments = computed(() =>
    this.parcours.niveaux.map((niveau, i) => {
      const instrument = INSTRUMENTS[i % INSTRUMENTS.length] ?? INSTRUMENTS[0];
      return {
        id: niveau.id,
        ...instrument,
        obtenu: OBTENU.has(this.parcours.etat(niveau.id)),
        ile: i + 1,
      };
    }),
  );

  protected readonly autocollants = computed(() =>
    this.parcours.niveaux.flatMap((niveau) =>
      niveau.unites.map((unite, i) => ({
        id: unite.id,
        titre: unite.titre,
        signe: SIGNES[i % SIGNES.length],
        obtenu: OBTENU.has(this.parcours.etat(unite.id)),
      })),
    ),
  );

  protected readonly nombreAutocollants = computed(
    () => this.autocollants().filter((a) => a.obtenu).length,
  );
}
