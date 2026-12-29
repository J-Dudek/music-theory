import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  ElementRef,
  inject,
  input,
  output,
  signal,
  viewChild,
  ViewEncapsulation,
} from '@angular/core';
import { Cle } from '../../../domaine/notes/cle';
import { dessinerPositions, PositionDessinee } from '../../../infra/partition/dessins-notes';
import { AmbianceService } from '../../ambiances/ambiance';
import { suivreLargeur, variableCss } from './largeur';

const LARGEUR_MAX_PX = 480;
/** Largeur minimale de la portée, en hauteurs de bande. */
const LARGEUR_EN_BANDES = 11;

/** « 2e ligne », « 3e interligne »… : de quoi répondre sans voir la portée. */
export function nomPosition(p: number): string {
  const rang = (n: number) => (n === 1 ? '1re' : `${n}e`);
  if (p >= 0 && p <= 8)
    return p % 2 === 0
      ? `${rang(p / 2 + 1)} ligne`
      : `${(p + 1) / 2 === 1 ? '1er' : `${(p + 1) / 2}e`} interligne`;
  const dessous = p < 0;
  const ecart = dessous ? -p : p - 8;
  const cote = dessous ? 'en dessous' : 'au-dessus';
  return ecart % 2 === 0
    ? `${rang(ecart / 2)} ligne supplémentaire ${cote}`
    : ecart === 1
      ? dessous
        ? 'juste sous la portée'
        : 'juste au-dessus de la portée'
      : `${dessous ? 'sous' : 'au-dessus de'} la ${rang((ecart - 1) / 2)} ligne supplémentaire`;
}

/**
 * Portée dont chaque ligne et interligne se touche : flèches haut/bas puis Entrée au clavier.
 * Au doigt, moins précis qu'une souris, on peut demander une confirmation (`confirmer`).
 */
@Component({
  selector: 'app-portee-positions',
  templateUrl: './portee-positions.html',
  styleUrl: './portee-positions.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
  // Le SVG est créé par VexFlow, hors du gabarit : styles non encapsulés, préfixés par l'hôte.
  encapsulation: ViewEncapsulation.None,
})
export class PorteePositions {
  readonly cle = input<Cle>('sol');
  /** Sans clé, la portée ne sert qu'à compter lignes et interlignes. */
  readonly avecCle = input(true);
  readonly min = input.required<number>();
  readonly max = input.required<number>();
  /** Note à montrer une fois la réponse donnée. */
  readonly note = input<number | null>(null);
  readonly choisie = input<number | null>(null);
  readonly correcte = input<number | null>(null);
  readonly verrouillee = input(false);
  /** Au doigt, le toucher place sans répondre : on ajuste, puis on valide. */
  readonly confirmer = input(false);
  readonly touchee = output<number>();
  /** Place essayée, avant validation. */
  readonly essayee = output<number>();

  protected readonly positions = signal<PositionDessinee[]>([]);
  protected readonly bande = signal(24);
  protected readonly active = signal<number | null>(null);
  protected readonly erreur = signal(false);
  protected readonly nomPosition = nomPosition;
  protected readonly essai = signal<number | null>(null);
  protected readonly montree = computed(() => this.choisie() ?? this.essai());
  protected pointeur = '';
  protected readonly tabulable = computed(() => this.active() ?? this.positions()[0]?.position);

  private readonly zone = viewChild.required<ElementRef<HTMLDivElement>>('zone');
  private readonly largeur = suivreLargeur();
  private readonly ambiance = inject(AmbianceService);
  private readonly hote = inject<ElementRef<HTMLElement>>(ElementRef);

  constructor() {
    effect(() => {
      const largeur = Math.min(this.largeur(), LARGEUR_MAX_PX);
      const options = {
        cle: this.cle(),
        avecCle: this.avecCle(),
        min: this.min(),
        max: this.max(),
        // Sans clé, on montre une ligne, pas une note.
        note: this.note() ?? (this.avecCle() && !this.verrouillee() ? this.essai() : null),
      };
      this.ambiance.ambiance();
      this.ambiance.grandConfort();
      if (largeur === 0) return;
      const zone = this.zone().nativeElement;
      // Une bande de toucher par demi-interligne : l'échelle découle de la cible tactile.
      // Bornée par la largeur, pour que la clé et la note tiennent côte à côte.
      const cible = variableCss(zone, '--solfa-cible-tactile', 48) / 2;
      const bande = Math.max(24, Math.min(cible, largeur / LARGEUR_EN_BANDES));
      dessinerPositions(zone, {
        ...options,
        note: options.note ?? undefined,
        largeurPx: largeur,
        echelle: bande / 5,
      }).then(
        (positions) => {
          this.bande.set(bande);
          this.positions.set(positions);
          this.erreur.set(false);
        },
        () => this.erreur.set(true),
      );
    });
  }

  /** Sur « click » et non « pointerdown » : faire défiler la page n'est pas répondre. */
  protected toucher(position: number): void {
    const auDoigt = this.pointeur === 'touch' || this.pointeur === 'pen';
    this.pointeur = '';
    if (!this.confirmer() || !auDoigt) return this.choisir(position);
    if (this.verrouillee()) return;
    this.active.set(position);
    this.essai.set(position);
    this.essayee.emit(position);
  }

  protected valider(): void {
    const position = this.essai();
    if (position !== null) this.choisir(position);
  }

  protected clavier(evenement: KeyboardEvent, position: number): void {
    const liste = this.positions();
    const i = liste.findIndex((p) => p.position === position);
    const cible =
      evenement.key === 'ArrowUp'
        ? liste[i - 1]
        : evenement.key === 'ArrowDown'
          ? liste[i + 1]
          : undefined;
    if (cible) {
      evenement.preventDefault();
      this.active.set(cible.position);
      this.hote.nativeElement
        .querySelector<HTMLButtonElement>(`[data-position="${cible.position}"]`)
        ?.focus();
    } else if ((evenement.key === 'Enter' || evenement.key === ' ') && !evenement.repeat) {
      evenement.preventDefault();
      this.choisir(position);
    }
  }

  private choisir(position: number): void {
    if (this.verrouillee()) return;
    this.active.set(position);
    this.touchee.emit(position);
  }
}
