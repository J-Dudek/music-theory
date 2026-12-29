import {
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  inject,
  signal,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { Vibration } from '../../infra/natif/vibration';
import { Rappel } from '../../infra/natif/rappel';
import { CompensationsAppareil, SortieAudio } from '../../infra/stockage/compensations';
import { instrumentDe, INSTRUMENTS } from '../../domaine/instruments/instruments';
import { Ecoute } from '../../infra/audio/ecoute';
import { Timbre } from '../../infra/audio/echantillons';
import { ecouteDe, Entendre } from '../../infra/audio/timbres';
import { lireNote } from '../../domaine/notes/hauteur';
import { But, Instrument } from '../../infra/stockage/base';
import { Journal } from '../../infra/stockage/journal';
import { Ambiance, AMBIANCES, AmbianceService, ModeCouleur } from '../../ui/ambiances/ambiance';
import { BUT_AFFICHE, TIMBRE_AFFICHE } from '../../ui/contenu/libelles';
import { SORTIES } from '../essai-rythme/essai-rythme';
import { Compte } from './compte/compte';
import { Profils } from './profils/profils';

/** Do, mi, sol, do : assez pour reconnaître un timbre. */
const ESSAI = ['do3', 'mi3', 'sol3', 'do4'].map(lireNote);

@Component({
  selector: 'app-reglages',
  imports: [FormsModule, RouterLink, Compte, Profils],
  templateUrl: './reglages.html',
  styleUrl: './reglages.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Reglages {
  constructor() {
    inject(DestroyRef).onDestroy(() => this.ecoute.arreter());
  }

  protected readonly ambiance = inject(AmbianceService);
  protected readonly journal = inject(Journal);
  private readonly compensations = inject(CompensationsAppareil);
  protected readonly vibration = inject(Vibration);
  protected readonly rappel = inject(Rappel);
  protected readonly heures = Array.from({ length: 15 }, (_, i) => i + 7);
  protected readonly messageRappel = signal<string | null>(null);

  protected readonly ambiances = Object.values(AMBIANCES);
  protected readonly modes: { valeur: ModeCouleur; libelle: string }[] = [
    { valeur: 'auto', libelle: 'Comme l’appareil' },
    { valeur: 'clair', libelle: 'Clair' },
    { valeur: 'sombre', libelle: 'Sombre' },
  ];
  protected readonly minutes = [5, 10, 15];
  protected readonly jours = [3, 4, 5, 6, 7];
  protected readonly buts = Object.entries(BUT_AFFICHE) as [But, string][];
  protected readonly sorties = SORTIES;
  protected readonly sortie = signal(this.compensations.sortieChoisie());
  protected readonly compensation = signal(this.compensations.lire(this.sortie()));
  protected readonly message = signal<{ texte: string; erreur: boolean } | null>(null);

  protected async choisirRappel(heure: number | null): Promise<void> {
    if (heure === null) {
      await this.rappel.annuler();
      this.messageRappel.set('Plus de rappel.');
    } else if ((await this.rappel.programmer(heure)) === 'refuse') {
      this.messageRappel.set(
        'Les notifications sont bloquées pour solfa : autorise-les dans les réglages du téléphone.',
      );
    } else {
      this.messageRappel.set(`Rappel chaque jour à ${heure} h.`);
    }
  }

  protected choisirAmbiance(ambiance: Ambiance): void {
    this.ambiance.choisirAmbiance(ambiance);
    void this.journal.modifierProfil({ ambiance });
  }

  protected readonly instruments = Object.entries(INSTRUMENTS).map(([id, { je }]) => ({ id, je }));
  protected readonly timbres = Object.entries(TIMBRE_AFFICHE) as [Timbre, string][];
  private readonly ecoute = inject(Ecoute);
  /** Ce qu'on entend vraiment : « mon instrument » ne vaut que si l'on en joue un. */
  protected readonly entendre = computed<Entendre>(() => {
    const { entendre, instrument } = this.journal.profil();
    return entendre === 'instrument' && this.instrument()
      ? 'instrument'
      : ecouteDe(entendre, instrument).timbre;
  });
  protected readonly instrument = computed(() => instrumentDe(this.journal.profil().instrument));

  protected choisirMode(mode: ModeCouleur): void {
    this.ambiance.choisirMode(mode);
    void this.journal.modifierProfil({ mode });
  }

  protected choisirGrandConfort(grandConfort: boolean): void {
    this.ambiance.choisirGrandConfort(grandConfort);
    void this.journal.modifierProfil({ grandConfort });
  }

  protected choisirEnchainer(enchainer: boolean): void {
    void this.journal.modifierProfil({ enchainer });
  }

  protected async choisirVibrations(vibrations: boolean): Promise<void> {
    await this.journal.modifierProfil({ vibrations });
    if (vibrations) this.vibration.repondre('juste');
  }

  protected choisirObjectif(modification: {
    minutesParJour?: number;
    joursParSemaine?: number;
  }): void {
    void this.journal.modifierProfil({
      objectif: { ...this.journal.profil().objectif, ...modification },
    });
  }

  protected choisirBut(but: But): void {
    void this.journal.modifierProfil({ but });
  }

  protected choisirInstrument(instrument: Instrument): void {
    void this.journal.modifierProfil({ instrument });
  }

  /** Le son choisi se télécharge aussitôt : il servira même hors ligne. */
  protected async choisirEntendre(entendre: Entendre): Promise<void> {
    this.ecoute.arreter();
    await this.journal.modifierProfil({ entendre });
    this.ecoute.precharger();
  }

  protected ecouter(): void {
    void this.ecoute.jouerSuite(ESSAI, { dureeS: 0.45, ecartS: 0.5 });
  }

  protected choisirSortie(sortie: SortieAudio): void {
    this.compensations.choisirSortie(sortie);
    this.sortie.set(sortie);
    this.compensation.set(this.compensations.lire(sortie));
  }

  protected exporter(): void {
    const contenu = JSON.stringify(this.journal.exporter(), null, 2);
    const url = URL.createObjectURL(new Blob([contenu], { type: 'application/json' }));
    const lien = document.createElement('a');
    lien.href = url;
    lien.download = `solfa-sauvegarde-${new Date().toISOString().slice(0, 10)}.json`;
    lien.click();
    URL.revokeObjectURL(url);
  }

  protected async importer(evenement: Event): Promise<void> {
    const champ = evenement.target as HTMLInputElement;
    const fichier = champ.files?.[0];
    champ.value = '';
    if (!fichier) return;
    try {
      const ajoutees = await this.journal.importer(await fichier.text());
      this.message.set({
        texte:
          ajoutees === 0
            ? 'Rien de nouveau : toutes ces séances étaient déjà là.'
            : `${ajoutees} séance${ajoutees > 1 ? 's' : ''} ajoutée${ajoutees > 1 ? 's' : ''}.`,
        erreur: false,
      });
    } catch (erreur) {
      this.message.set({
        texte: erreur instanceof Error ? erreur.message : 'Import impossible.',
        erreur: true,
      });
    }
  }
}
