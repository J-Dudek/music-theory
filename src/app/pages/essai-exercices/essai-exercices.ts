import { ChangeDetectionStrategy, Component, computed, signal } from '@angular/core';
import { ExerciceParametre, genererQuestion } from '../../domaine/exercices/registre';
import { lireNote } from '../../domaine/notes/hauteur';
import { lireMelodie } from '../../domaine/rythme/melodie';
import { chiffrage } from '../../domaine/rythme/mesure';
import { Correction, QuestionExercice } from '../../ui/exercices/question';

const notes = (...n: string[]) => n.map(lireNote);

/** Un exemple de chaque exercice de la phase 2, pour les essayer hors du parcours. */
const EXEMPLES: { libelle: string; exercice: ExerciceParametre }[] = [
  {
    libelle: 'E1 · Armure et bécarre',
    exercice: {
      type: 'nommer-note',
      params: { cle: 'sol', notes: notes('fa3', 'fa♯3', 'sol3', 'mi3'), armure: 1 },
    },
  },
  {
    libelle: 'E4 · Croches et liaison',
    exercice: {
      type: 'frapper-rythme',
      params: {
        chiffrage: chiffrage(4, 4),
        mesures: 2,
        figures: ['noire', 'deux-croches', 'demi-soupir', 'blanche'],
        liaisons: true,
        tempos: [60],
      },
    },
  },
  {
    libelle: 'E6 · Compléter la mesure',
    exercice: {
      type: 'completer-mesure',
      params: {
        chiffrage: chiffrage(4, 4),
        figures: ['blanche', 'noire', 'demi-soupir', 'deux-croches', 'ronde'],
        choix: 3,
      },
    },
  },
  {
    libelle: 'E7 · Lire une suite',
    exercice: {
      type: 'lire-suite',
      params: {
        cle: 'sol',
        notes: notes('do3', 're3', 'mi3', 'fa3', 'sol3', 'la3', 'si3', 'do4'),
        longueur: 8,
        limiteMs: 16000,
      },
    },
  },
  {
    libelle: 'E8 · Oreille : grave ou aigu',
    exercice: {
      type: 'oreille',
      params: { variante: 'hauteur', notes: notes('do3', 'sol3', 'do4') },
    },
  },
  {
    libelle: 'E8 · Oreille : voisine ou saut',
    exercice: {
      type: 'oreille',
      params: { variante: 'mouvement', notes: notes('do3', 're3', 'mi3', 'sol3', 'do4') },
    },
  },
  {
    libelle: 'E9 · Lire une mélodie',
    exercice: {
      type: 'lire-melodie',
      params: {
        cle: 'sol',
        chiffrage: chiffrage(4, 4),
        // Frère Jacques, air traditionnel (domaine public).
        evenements: lireMelodie(
          'do3:1/4 ré3:1/4 mi3:1/4 do3:1/4 mi3:1/4 fa3:1/4 sol3:1/2 ' +
            'sol3:1/8 la3:1/8 sol3:1/8 fa3:1/8 mi3:1/4 do3:1/4 do3:1/4 sol2:1/4 do3:1/2',
        ),
        tempos: [60],
      },
    },
  },
  {
    libelle: 'E9 · Mélodie en mi♭ majeur',
    exercice: {
      type: 'lire-melodie',
      params: {
        cle: 'sol',
        chiffrage: chiffrage(4, 4),
        evenements: lireMelodie(
          'mi♭4:1/8 ré4:1/4 do4:1/8 si♭3:1/2 la♭3:1/4 sol3:1/4 la3:1/4 si♭3:1/4 mi♭4:1/1',
        ),
        tempos: [60],
        armure: -3,
      },
    },
  },
  {
    libelle: 'E8 · Oreille : intervalles',
    exercice: {
      type: 'oreille',
      params: {
        variante: 'intervalle',
        notes: notes('do3', 're3', 'mi3', 'fa3', 'sol3', 'la3', 'si3', 'do4'),
      },
    },
  },
  {
    libelle: 'E9 · Mélodie à 6/8',
    exercice: {
      type: 'lire-melodie',
      params: {
        cle: 'sol',
        chiffrage: chiffrage(6, 8),
        evenements: lireMelodie(
          'do3:3/8 mi3:3/8 sol3:1/4 mi3:1/8 do3:3/8 re3:1/8 mi3:1/8 fa3:1/8 sol3:1/4 re3:1/8 do3:3/4',
        ),
        tempos: [60],
      },
    },
  },
  {
    libelle: 'E4 · Doubles croches et triolet',
    exercice: {
      type: 'frapper-rythme',
      params: {
        chiffrage: chiffrage(4, 4),
        mesures: 2,
        figures: ['quatre-doubles', 'croche-deux-doubles', 'deux-doubles-croche', 'triolet'],
        tempos: [50],
      },
    },
  },
  {
    libelle: 'E12 · Dictée avec triolet',
    exercice: {
      type: 'dictee-rythmique',
      params: {
        chiffrage: chiffrage(2, 4),
        mesures: 1,
        figures: ['triolet', 'noire'],
        tempos: [60],
      },
    },
  },
  {
    libelle: 'E16 · Binaire ou ternaire',
    exercice: { type: 'metre', params: { tempos: [60] } },
  },
  {
    libelle: 'E17 · Lire un intervalle',
    exercice: {
      type: 'lire-intervalle',
      params: {
        cle: 'sol',
        notes: notes('do3', 're3', 'mi3', 'fa3', 'sol3', 'la3', 'si3', 'do4'),
      },
    },
  },
  {
    libelle: 'E10 · Doigté (trompette)',
    exercice: { type: 'doigte', params: { notes: notes('do3', 're3', 'mi3', 'fa3', 'sol3') } },
  },
  {
    libelle: 'E12 · Dictée rythmique',
    exercice: {
      type: 'dictee-rythmique',
      params: {
        chiffrage: chiffrage(4, 4),
        mesures: 1,
        figures: ['blanche', 'noire', 'soupir', 'deux-croches'],
        tempos: [60],
      },
    },
  },
  {
    libelle: 'E15 · Dictée de notes',
    exercice: {
      type: 'dictee-notes',
      params: {
        cle: 'sol',
        notes: notes('do3', 're3', 'mi3', 'fa3', 'sol3'),
        longueur: 3,
        sautMax: 2,
        positions: { min: -2, max: 4 },
      },
    },
  },
  {
    libelle: 'E14 · Clavier : de la portée',
    exercice: {
      type: 'clavier',
      params: {
        variante: 'vers-clavier',
        cle: 'sol',
        notes: notes('do3', 're3', 'mi3', 'fa3', 'sol3', 'la3', 'si3', 'do4'),
      },
    },
  },
  {
    libelle: 'E14 · Clavier : nommer la touche',
    exercice: {
      type: 'clavier',
      params: {
        variante: 'depuis-clavier',
        cle: 'sol',
        notes: notes('do3', 're3', 'mi3', 'fa3', 'sol3', 'la3', 'si3'),
      },
    },
  },
  {
    libelle: 'E13 · Valeurs : équivalences',
    exercice: {
      type: 'valeurs',
      params: {
        variante: 'equivalence',
        figures: ['ronde', 'blanche', 'noire', 'deux-croches', 'pause', 'soupir'],
        choix: 4,
      },
    },
  },
  {
    libelle: 'E13 · Valeurs : en temps',
    exercice: {
      type: 'valeurs',
      params: {
        variante: 'temps',
        figures: ['ronde', 'blanche', 'blanche-pointee', 'noire', 'demi-pause', 'soupir'],
        choix: 4,
      },
    },
  },
];

@Component({
  selector: 'app-essai-exercices',
  imports: [QuestionExercice],
  templateUrl: './essai-exercices.html',
  styleUrl: './essai-exercices.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class EssaiExercices {
  protected readonly exemples = EXEMPLES;
  protected readonly choisi = signal(0);
  protected readonly graine = signal(1);
  protected readonly correction = signal<Correction | null>(null);
  protected readonly question = computed(() => {
    const exemple = EXEMPLES[this.choisi()] ?? EXEMPLES[0];
    return exemple ? [genererQuestion(exemple.exercice, this.graine())] : [];
  });

  protected choisir(indice: number): void {
    this.choisi.set(indice);
    this.suivante();
  }

  protected suivante(): void {
    this.correction.set(null);
    this.graine.update((g) => g + 1);
  }
}
