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
  /** Faux pour Enfant : la vitesse de lecture n'entre ni dans la maîtrise ni dans les bilans. */
  vitesseJugee: boolean;
  /** Pas de compte en ligne proposé aux mineurs : aucun e-mail ni consentement à recueillir. */
  comptePossible: boolean;
  /** Questions au plus par séance ⚙️ ; null : le nombre prévu par la leçon. */
  questionsMax: number | null;
  /** Temps restant : caché (Enfant), barre seule (Adulte), barre et secondes (Ado). */
  chrono: 'masque' | 'discret' | 'visible';
  /** Course contre la montre, ou même jeu sans chrono et de longueur fixe. */
  course: 'minute' | 'calme';
  /** Seul écran qui change de forme : carte d'îles, paliers ou liste. */
  vueParcours: 'carte' | 'paliers' | 'liste';
  /** Sur la carte, le niveau n est l'île n + 1 : les textes doivent suivre. */
  niveauxEnIles: boolean;
  /** Page Progrès : collection d'instruments et d'autocollants, records ou statistiques. */
  recompenses: 'collection' | 'records' | 'statistiques';
  /** Un « Pourquoi ? » dépliable sous chaque consigne. */
  pourquoi: boolean;
  /** Accordeur et notes jouées au micro : pas pour les plus jeunes. */
  micro: boolean;
  /** La mascotte accompagne l'accueil et la fin des séances. */
  guide: boolean;
}

export const AMBIANCES: Record<Ambiance, AmbianceConfig> = {
  enfant: {
    id: 'enfant',
    libelle: 'Enfant',
    bonusToleranceMs: 30,
    themeJ6n: 'nature',
    vitesseJugee: false,
    comptePossible: false,
    questionsMax: 6,
    chrono: 'masque',
    course: 'calme',
    vueParcours: 'carte',
    niveauxEnIles: true,
    recompenses: 'collection',
    pourquoi: false,
    micro: false,
    guide: true,
  },
  ado: {
    id: 'ado',
    libelle: 'Ado',
    bonusToleranceMs: 0,
    themeJ6n: 'moderne',
    vitesseJugee: true,
    comptePossible: false,
    questionsMax: null,
    chrono: 'visible',
    course: 'minute',
    vueParcours: 'paliers',
    niveauxEnIles: false,
    recompenses: 'records',
    pourquoi: false,
    micro: true,
    guide: false,
  },
  adulte: {
    id: 'adulte',
    libelle: 'Adulte',
    bonusToleranceMs: 0,
    themeJ6n: 'nature',
    vitesseJugee: true,
    comptePossible: true,
    questionsMax: null,
    chrono: 'discret',
    course: 'minute',
    vueParcours: 'liste',
    niveauxEnIles: false,
    recompenses: 'statistiques',
    pourquoi: true,
    micro: true,
    guide: false,
  },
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
  private readonly grandConfortActif = signal(false);

  readonly ambiance = this.ambianceCourante.asReadonly();
  readonly mode = this.modeCourant.asReadonly();
  readonly grandConfort = this.grandConfortActif.asReadonly();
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

  /** Portée et texte agrandis, contraste renforcé, animations réduites. */
  choisirGrandConfort(actif: boolean): void {
    if (actif) this.racine.dataset['grandConfort'] = '';
    else delete this.racine.dataset['grandConfort'];
    this.grandConfortActif.set(actif);
  }

  choisirMode(mode: ModeCouleur): void {
    const valeur = ATTRIBUT_THEME[mode];
    if (valeur === null) delete this.racine.dataset['theme'];
    else this.racine.dataset['theme'] = valeur;
    this.modeCourant.set(mode);
  }
}
