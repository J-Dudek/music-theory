import { TypeExercice } from '../../domaine/exercices/registre';

/** Ambiance Adulte : à quoi sert chaque type d'exercice, en deux phrases au plus. */
export const POURQUOI: Record<TypeExercice, string> = {
  'nommer-note':
    'Nommer une note sans compter les lignes, c’est ce qui permet ensuite de lire en jouant. Le temps est mesuré parce qu’on vise la reconnaissance d’un coup d’œil.',
  'placer-note':
    'Placer la note soi-même oblige à retrouver sa place exacte : on apprend la portée dans les deux sens, de la note au nom et du nom à la note.',
  'toucher-ligne':
    'Lignes et interlignes se comptent depuis le bas. Les repérer sans hésiter rend chaque note plus facile à situer.',
  'monte-descend':
    'Avant même de nommer les notes, voir si la mélodie monte ou descend aide à anticiper ce qu’on va jouer.',
  pulsation:
    'La pulsation est le battement régulier sous la musique. Tout le rythme se mesure par rapport à elle : la tenir vient en premier.',
  'frapper-rythme':
    'Frapper un rythme écrit, au tempo, c’est déjà le jouer. Les mains retiennent la durée des figures mieux que les yeux seuls.',
  'choisir-rythme':
    'Relier ce qu’on entend à ce qui est écrit marche dans les deux sens : on lit mieux un rythme qu’on sait reconnaître à l’oreille.',
  'completer-mesure':
    'Chaque mesure contient un nombre fixe de temps. Chercher ce qui manque fait comprendre la valeur de chaque figure.',
  'lire-suite':
    'Lire plusieurs notes d’affilée prépare à lire une vraie ligne de musique. Le temps limité pousse à reconnaître plutôt qu’à compter.',
  oreille:
    'Entendre comment deux notes s’enchaînent relie ce qu’on lit à ce qu’on entend, et aide à se corriger en jouant.',
  metre:
    'Sentir si le temps se partage en deux ou en trois donne tout de suite l’allure d’un morceau : une marche ne se joue pas comme une berceuse.',
  'lire-intervalle':
    'Un bon lecteur ne nomme pas chaque note : il voit l’écart avec la précédente. Reconnaître les intervalles d’un coup d’œil fait gagner beaucoup de vitesse.',
  mode: 'Majeur ou mineur, c’est la couleur d’un morceau. Une seule note change, la troisième, et tout le caractère bascule : la reconnaître aide à savoir où l’on va.',
  symbole:
    'Les notes disent quoi jouer, ces signes disent comment. Les reconnaître d’un coup d’œil permet de donner du caractère sans quitter les notes des yeux.',
  ordre:
    'Une partition ne se lit pas toujours tout droit. Repérer les reprises avant de jouer évite de se perdre au milieu du morceau, surtout à plusieurs.',
  dechiffrer:
    'Lire une partition inconnue, c’est le but de tout ce parcours. L’important n’est pas de tout réussir, mais de garder la pulsation et de continuer après une erreur.',
  'lire-melodie':
    'Ici tout se rejoint : les notes, le rythme et la pulsation, comme devant une partition.',
  'dictee-rythmique':
    'Écrire ce qu’on entend, c’est le chemin inverse de la lecture. Le faire aide à reconnaître les rythmes d’un coup d’œil.',
  'dictee-notes':
    'Écrire ce qu’on entend relie l’oreille à la portée : en partant d’une note connue, on apprend à entendre si la suivante monte, descend, et de combien.',
  clavier:
    'Le clavier montre l’ordre des notes d’un seul coup d’œil : les touches noires rangées par deux et par trois servent de repères pour toutes les autres.',
  valeurs:
    'Savoir qu’une blanche vaut deux noires, c’est pouvoir compter n’importe quelle mesure. Les figures deviennent des nombres qu’on additionne sans y penser.',
  doigte:
    'Associer chaque note à son doigté évite de passer par le nom : à terme, on voit la note et les doigts suivent.',
};
