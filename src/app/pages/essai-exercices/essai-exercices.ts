import { ChangeDetectionStrategy, Component, computed, signal } from '@angular/core';
import { ExerciceParametre, genererQuestion } from '../../domaine/exercices/registre';
import { SYMBOLES } from '../../domaine/exercices/symbole/symbole';
import { lireNote } from '../../domaine/notes/hauteur';
import { duree } from '../../domaine/rythme/duree';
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
    libelle: 'E2 · Placer une note',
    exercice: {
      type: 'placer-note',
      params: { cle: 'sol', notes: notes('sol3'), positions: { min: -2, max: 4 } },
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
    libelle: 'E5 · Choisir le rythme entendu',
    exercice: {
      type: 'choisir-rythme',
      params: {
        chiffrage: chiffrage(4, 4),
        mesures: 1,
        figures: ['blanche', 'noire', 'soupir'],
        tempos: [72],
        choix: 3,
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
    libelle: 'E18 · Gamme majeure ou mineure',
    exercice: { type: 'mode', params: { forme: 'gamme', toniques: notes('do3', 'ré3') } },
  },
  {
    libelle: 'E18 · Accord majeur ou mineur',
    exercice: { type: 'mode', params: { forme: 'accord', toniques: notes('do3', 'ré3') } },
  },
  {
    libelle: 'E19 · Lire un signe',
    exercice: { type: 'symbole', params: { sens: 'lire', symboles: SYMBOLES, choix: 4 } },
  },
  {
    libelle: 'E19 · Entendre un signe',
    exercice: {
      type: 'symbole',
      params: { sens: 'entendre', symboles: ['crescendo', 'staccato', 'legato'], choix: 2 },
    },
  },
  {
    libelle: 'E20 · Reprises',
    exercice: { type: 'ordre', params: { formes: ['reprise', 'volta', 'da-capo'] } },
  },
  {
    libelle: 'E4 · Changement de mesure',
    exercice: {
      type: 'frapper-rythme',
      params: {
        chiffrage: chiffrage(2, 4),
        autres: [chiffrage(3, 4)],
        mesures: 3,
        figures: ['noire', 'deux-croches'],
        tempos: [60],
      },
    },
  },
  {
    libelle: 'E21 · Déchiffrer',
    exercice: {
      type: 'dechiffrer',
      params: {
        cle: 'sol',
        chiffrage: chiffrage(3, 4),
        mesures: 8,
        figures: ['noire', 'blanche', 'deux-croches', 'blanche-pointee'],
        armure: -2,
        mode: 'majeur',
        ambitus: { min: lireNote('si♭2'), max: lireNote('sol4') },
        sautMax: 4,
        tempos: [60],
      },
    },
  },
  {
    libelle: 'E9 · Longue mélodie',
    exercice: {
      type: 'lire-melodie',
      params: {
        cle: 'sol',
        chiffrage: chiffrage(2, 4),
        evenements: lireMelodie('do3:1/8 ré3:1/8 mi3:1/8 fa3:1/8 '.repeat(12)),
        tempos: [120],
      },
    },
  },
  {
    libelle: 'E9 · Anacrouse et nuances',
    exercice: {
      type: 'lire-melodie',
      params: {
        cle: 'sol',
        chiffrage: chiffrage(6, 8),
        evenements: lireMelodie(
          'la3:1/8 do4:1/4 ré4:1/8 mi4:1/8 fa4:1/8 mi4:1/8 ré4:1/4 si3:1/8 sol3:1/8 la3:1/8 si3:1/8 la3:3/8 la3:1/4',
        ),
        tempos: [60],
        anacrouse: duree(1, 8),
        annotations: [
          { symbole: 'mezzo-piano', de: 0, a: 0 },
          { symbole: 'crescendo', de: 1, a: 5 },
          { symbole: 'legato', de: 1, a: 5 },
          { symbole: 'forte', de: 6, a: 6 },
          { symbole: 'staccato', de: 8, a: 10 },
          { symbole: 'accent', de: 11, a: 11 },
        ],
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
