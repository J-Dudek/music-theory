import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import {
  ErreurPartition,
  lirePartition,
  PartieLue,
  passages,
  PartitionLue,
} from '../../domaine/partition/musicxml';
import { lireFichier } from '../../infra/musicxml/fichier';
import { BibliothequeMorceaux } from '../../infra/stockage/morceaux';
import { nouvelIdentifiant } from '../../ui/contenu/libelles';

@Component({
  selector: 'app-morceaux',
  imports: [RouterLink],
  templateUrl: './morceaux.html',
  styleUrls: ['../page.css', './morceaux.css'],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Morceaux {
  protected readonly bibliotheque = inject(BibliothequeMorceaux);
  private readonly router = inject(Router);

  protected readonly erreur = signal<string | null>(null);
  /** Partition à plusieurs parties : il faut dire laquelle est la sienne. */
  protected readonly aChoisir = signal<{ titre: string; partition: PartitionLue } | null>(null);
  /** Morceau dont on demande la suppression. */
  protected readonly aSupprimer = signal<string | null>(null);

  constructor() {
    this.bibliotheque
      .charger()
      .catch(() => this.erreur.set('Tes morceaux n’ont pas pu être lus sur cet appareil.'));
  }

  protected async importer(evenement: Event): Promise<void> {
    const champ = evenement.target as HTMLInputElement;
    const fichier = champ.files?.[0];
    if (!fichier) return;
    this.erreur.set(null);
    this.aChoisir.set(null);
    try {
      const octets = new Uint8Array(await fichier.arrayBuffer());
      const partition = lirePartition(await lireFichier(octets));
      const titre = partition.titre ?? fichier.name.replace(/\.[^.]+$/, '');
      const [seule, ...autres] = partition.parties;
      if (seule && autres.length === 0) await this.garder(titre, seule);
      else this.aChoisir.set({ titre, partition });
    } catch (erreur) {
      this.signaler(erreur);
    } finally {
      // Permet de reprendre le même fichier après une erreur.
      champ.value = '';
    }
  }

  protected async choisirPartie(titre: string, partie: PartieLue): Promise<void> {
    try {
      await this.garder(titre, partie);
    } catch (erreur) {
      this.signaler(erreur);
    }
  }

  protected async supprimer(id: string): Promise<void> {
    this.aSupprimer.set(null);
    await this.bibliotheque.supprimer(id);
  }

  private async garder(titre: string, partie: PartieLue): Promise<void> {
    const lus = passages(partie);
    if (lus.length === 0) {
      throw new ErreurPartition(
        'Aucune mesure de cette partie n’a pu être lue. Vérifie-la dans un logiciel de partition.',
      );
    }
    const id = nouvelIdentifiant();
    await this.bibliotheque.ajouter({
      id,
      titre,
      partie: partie.nom,
      ajouteLe: Date.now(),
      passages: lus,
      ecartees: partie.mesures.filter((m) => !m.jouable).map((m) => m.numero),
    });
    await this.router.navigate(['/morceaux', id]);
  }

  private signaler(erreur: unknown): void {
    if (!(erreur instanceof ErreurPartition)) console.error(erreur);
    this.erreur.set(
      erreur instanceof ErreurPartition ? erreur.message : 'Le morceau n’a pas pu être ajouté.',
    );
  }
}
