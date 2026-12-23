import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  signal,
  untracked,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import {
  JOUEURS_PAR_NIVEAU_MIN,
  libelleSurnom,
  surnomDe,
  VueClassement,
} from '../../domaine/jeux/classement';
import { Classement } from '../../ui/contenu/classement';
import { graineAuHasard } from '../../ui/contenu/libelles';

const PERIODES = [
  { id: 'semaine', nom: 'Cette semaine' },
  { id: 'toujours', nom: 'Depuis toujours' },
] as const;
const PORTEES = [
  { id: 'global', nom: 'Tout le monde' },
  { id: 'niveau', nom: 'Mon niveau' },
] as const;

/** Points du défi du jour : par semaine ou depuis toujours, tous niveaux ou le sien. */
@Component({
  selector: 'app-page-classement',
  imports: [FormsModule, RouterLink],
  templateUrl: './classement.html',
  styleUrls: ['../page.css', '../segments.css', './classement.css'],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PageClassement {
  protected readonly classement = inject(Classement);
  protected readonly periodes = PERIODES;
  protected readonly portees = PORTEES;
  protected readonly minimum = JOUEURS_PAR_NIVEAU_MIN;

  protected readonly periode = signal<(typeof PERIODES)[number]['id']>('semaine');
  protected readonly portee = signal<(typeof PORTEES)[number]['id']>('global');
  protected readonly vue = signal<VueClassement | null>(null);
  protected readonly echec = signal(false);
  protected readonly occupe = signal(false);
  protected readonly message = signal<string | null>(null);
  protected readonly confirmeDepart = signal(false);

  private readonly propose = signal(surnomDe(graineAuHasard()));
  protected readonly surnomPropose = computed(() => libelleSurnom(this.propose()));

  /** Sans inscription, seul le classement global existe. */
  protected readonly tableau = computed(() => {
    const vue = this.vue();
    if (!vue) return null;
    const periode = vue[this.periode()];
    return (this.portee() === 'niveau' ? periode.niveau : null) ?? periode.global;
  });

  constructor() {
    effect(() => {
      if (this.classement.possible() && this.classement.connecte())
        untracked(() => void this.charger());
    });
  }

  protected async charger(): Promise<void> {
    this.echec.set(false);
    const vue = await this.classement.lire();
    if ('erreur' in vue) {
      this.echec.set(true);
      return;
    }
    this.vue.set(vue);
    if (!vue.joueur) this.portee.set('global');
  }

  protected autreSurnom(): void {
    this.propose.set(surnomDe(graineAuHasard()));
    this.message.set(null);
  }

  protected async rejoindre(): Promise<void> {
    await this.agir(async () => {
      const issue = await this.classement.inscrire(this.propose());
      if (!('erreur' in issue) || issue.erreur === 'deja-inscrit') return null;
      if (issue.erreur !== 'surnom-pris') return 'Le serveur ne répond pas. Réessaie plus tard.';
      this.autreSurnom();
      return 'Ce surnom vient d’être pris : en voilà un autre.';
    });
  }

  protected async quitter(): Promise<void> {
    await this.agir(async () =>
      'erreur' in (await this.classement.quitter())
        ? 'Le serveur ne répond pas : tu es toujours au classement. Réessaie plus tard.'
        : null,
    );
    this.confirmeDepart.set(false);
  }

  /** Une action à la fois ; elle rend le message d'échec, ou null. */
  private async agir(action: () => Promise<string | null>): Promise<void> {
    if (this.occupe()) return;
    this.occupe.set(true);
    const echec = await action();
    this.message.set(echec);
    if (echec === null) await this.charger();
    this.occupe.set(false);
  }
}
