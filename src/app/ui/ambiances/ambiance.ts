import { computed, Injectable, signal } from '@angular/core';

export type Ambiance = 'enfant' | 'ado' | 'adulte';
export type ModeCouleur = 'auto' | 'clair' | 'sombre';

/** Tout ce qui varie selon l'ambiance passe par ici, jamais par un test sur son nom. */
export interface AmbianceConfig {
  id: Ambiance;
  libelle: string;
  /** Ajouté à la tolérance du niveau pour juger une frappe ⚙️ */
  bonusToleranceMs: number;
  /** Thème visuel de design-j6n sur lequel s'appuie l'ambiance. */
  themeJ6n: 'nature' | 'moderne';
}

export const AMBIANCES: Record<Ambiance, AmbianceConfig> = {
  enfant: { id: 'enfant', libelle: 'Enfant', bonusToleranceMs: 30, themeJ6n: 'nature' },
  ado: { id: 'ado', libelle: 'Ado', bonusToleranceMs: 0, themeJ6n: 'moderne' },
  adulte: { id: 'adulte', libelle: 'Adulte', bonusToleranceMs: 0, themeJ6n: 'nature' },
};

const ATTRIBUT_THEME: Record<ModeCouleur, string | null> = {
  auto: null,
  clair: 'light',
  sombre: 'dark',
};

@Injectable({ providedIn: 'root' })
export class AmbianceService {
  private readonly racine = document.documentElement;
  private readonly ambianceCourante = signal<Ambiance>('adulte');
  private readonly modeCourant = signal<ModeCouleur>('auto');

  readonly ambiance = this.ambianceCourante.asReadonly();
  readonly mode = this.modeCourant.asReadonly();
  readonly config = computed(() => AMBIANCES[this.ambianceCourante()]);

  constructor() {
    this.choisirAmbiance('adulte');
  }

  // Attributs posés avant le signal : les composants qui relisent les variables CSS
  // en réaction au signal voient déjà les nouvelles valeurs.
  choisirAmbiance(ambiance: Ambiance): void {
    this.racine.dataset['ambiance'] = ambiance;
    const theme = AMBIANCES[ambiance].themeJ6n;
    if (theme === 'nature') delete this.racine.dataset['j6nTheme'];
    else this.racine.dataset['j6nTheme'] = theme;
    this.ambianceCourante.set(ambiance);
  }

  choisirMode(mode: ModeCouleur): void {
    const valeur = ATTRIBUT_THEME[mode];
    if (valeur === null) delete this.racine.dataset['theme'];
    else this.racine.dataset['theme'] = valeur;
    this.modeCourant.set(mode);
  }
}
