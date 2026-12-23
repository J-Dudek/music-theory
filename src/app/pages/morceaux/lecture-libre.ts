import { ChangeDetectionStrategy, Component, computed, input, output, signal } from '@angular/core';
import { SEUIL_REUSSITE_RYTHME } from '../../domaine/exercices/frappes';
import {
  corrigerLecture,
  DEBUT,
  notesALire,
  toucherNom,
} from '../../domaine/exercices/lire-librement/lire-librement';
import { libelleNote, NomNote } from '../../domaine/notes/hauteur';
import { Passage } from '../../domaine/partition/musicxml';
import { PartitionPassage } from '../../ui/composants/dessins/partition-passage';
import { Correction } from '../../ui/exercices/question';
import { NOM_AFFICHE } from '../../ui/exercices/textes';
import { direBilan, marquesDe } from './bilan';

const NOMS: readonly NomNote[] = ['do', 're', 'mi', 'fa', 'sol', 'la', 'si'];

/** On nomme les notes sans tempo : chacune attend la bonne réponse. */
@Component({
  selector: 'app-lecture-libre',
  imports: [PartitionPassage],
  templateUrl: './lecture-libre.html',
  styleUrl: './jeu.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '(document:keydown)': 'clavier($event)' },
})
export class LectureLibre {
  readonly passage = input.required<Passage>();
  readonly corrigee = output<Correction>();

  protected readonly noms = NOMS;
  protected readonly nomAffiche = NOM_AFFICHE;
  private readonly etat = signal(DEBUT);
  protected readonly erreur = signal<NomNote | null>(null);

  protected readonly notes = computed(() => notesALire(this.passage().evenements));
  protected readonly rang = computed(() => this.etat().rang);
  protected readonly courant = computed(() => this.notes()[this.rang()]?.place ?? null);
  protected readonly finie = computed(() => this.rang() >= this.notes().length);
  protected readonly marques = computed(() =>
    marquesDe(this.notes(), this.rang(), this.etat().ratees),
  );

  protected clavier(evenement: KeyboardEvent): void {
    if (evenement.repeat || evenement.ctrlKey || evenement.metaKey || evenement.altKey) return;
    // Les chiffres tapés dans le champ du tempo ne sont pas des réponses.
    if (evenement.target instanceof Element && evenement.target.closest('input, select')) return;
    const nom = NOMS[Number(evenement.key) - 1];
    if (!nom || this.finie()) return;
    evenement.preventDefault();
    this.repondre(nom);
  }

  protected repondre(nom: NomNote): void {
    if (this.finie()) return;
    const etat = toucherNom(this.etat(), nom, this.notes());
    this.erreur.set(etat.rang === this.rang() ? nom : null);
    this.etat.set(etat);
    if (!this.finie()) return;
    const { cle, armure } = this.passage();
    const resultat = corrigerLecture(this.notes(), etat.ratees, { cle, armure });
    const ratees = this.notes().filter((_, i) => etat.ratees.includes(i));
    this.corrigee.emit({
      resultat,
      juste: resultat.score >= SEUIL_REUSSITE_RYTHME,
      explication: direBilan(
        this.notes().length,
        ratees.map(({ note }) => libelleNote(note)),
      ),
    });
  }
}
