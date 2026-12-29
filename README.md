<div align="center">

<img src="public/icones/solfa.svg" width="88" alt="">

# solfa

**Apprendre le solfège, cinq minutes à la fois.**

Gratuit, sans publicité ni traqueur. Sur téléphone, tablette et ordinateur, même hors ligne.

[![Version](https://img.shields.io/github/v/release/J-Dudek/music-theory?label=version&color=00802f)](https://github.com/J-Dudek/music-theory/releases/latest) [![Android 8 et plus](https://img.shields.io/badge/Android-8%20et%20plus-00802f?logo=android&logoColor=white)](#installer-sur-android) [![Application web](https://img.shields.io/badge/web-solfa.byj6n.fr-00802f?logo=pwa&logoColor=white)](https://solfa.byj6n.fr)

[**Essayer en ligne**](https://solfa.byj6n.fr) · [Installer sur Android](#installer-sur-android) · [Développer](#développer)

<img src="docs/solfa.gif" width="860" alt="Visite de solfa : le parcours, la course aux notes, un rythme à frapper, une mélodie à suivre, le clavier de piano, les ambiances Enfant et Ado, puis les progrès.">

</div>

## Ce que tu peux y faire

- **Suivre un parcours** de neuf niveaux et 111 leçons, de la première ligne de la portée à la
  lecture à vue. Un module à part enseigne la clé de fa.
- **T’entraîner librement** : lecture, rythme, mélodies, oreille, dictées, piano, signes.
- **Jouer** : une course aux notes d’une minute, et un défi du jour, le même pour tout le monde.
- **Travailler tes morceaux** : importe une partition MusicXML, elle reste sur ton appareil.
- **Prendre ton instrument** : accordeur, et notes jouées ou chantées, vérifiées au micro.
  Trompette, cornet, bugle, trombone et euphonium ont leurs doigtés ou leurs positions.
- **Suivre tes progrès**, et les retrouver sur tous tes appareils avec un compte facultatif.

## Trois ambiances, un même solfège

<div align="center">
<img src="docs/ambiances.png" width="860" alt="Le même parcours en trois ambiances : une carte d’îles pour les enfants, des paliers sur fond sombre pour les ados, un accueil sobre pour les adultes.">
</div>

Le contenu ne change pas : seuls l’habillage, le ton et le rythme des séances s’adaptent à l’âge.
Plusieurs profils peuvent partager le même appareil.

## Installer sur Android

|                        | Pour qui                             | Mises à jour                   |
| ---------------------- | ------------------------------------ | ------------------------------ |
| **1. Depuis le site**  | Tout le monde : le plus simple       | Automatiques                   |
| **2. Avec Obtainium**  | Pour avoir l’APK et le garder à jour | Proposées à chaque version     |
| **3. Avec l’APK seul** | Pour l’essayer, sans rien d’autre    | À la main, version par version |

L’APK ajoute un rappel quotidien. Le site et l’APK gardent chacun leur progression : un compte
permet de la retrouver de l’un à l’autre.

### 1. Depuis le site

1. Ouvre [solfa.byj6n.fr](https://solfa.byj6n.fr) dans Chrome.
2. Menu **⋮**, puis **Ajouter à l’écran d’accueil** et **Installer**.

### 2. Avec Obtainium

[Obtainium](https://github.com/ImranR98/Obtainium) installe des applications depuis leur page de
versions et prévient quand il y en a une nouvelle.

1. Installe Obtainium depuis [ses versions](https://github.com/ImranR98/Obtainium/releases/latest).
2. **Ajouter une application**, puis colle `https://github.com/J-Dudek/music-theory`.
3. Installe solfa, et autorise l’installation si Android le demande.

### 3. Avec l’APK seul

1. Télécharge le fichier `.apk` de la
   [dernière version](https://github.com/J-Dudek/music-theory/releases/latest).
2. Ouvre-le, et autorise ton navigateur à installer des applications si Android le demande.

La version suivante s’installe par-dessus, sans rien perdre.

<details>
<summary>Vérifier la signature de l’APK</summary>

```bash
apksigner verify --print-certs solfa-v1.1.apk
```

L’empreinte SHA-256 du certificat doit être :

```text
980ab1725e84e1d35ed2747ff1f451d71e518cfbc16f0270cc5d25abb001436b
```

</details>

## Vie privée

- Sans compte, tout reste sur l’appareil.
- Avec un compte, seuls l’adresse e-mail, les séances et les réglages sont gardés, sur un serveur
  personnel.
- Le son du micro est analysé sur l’appareil, jamais enregistré ni envoyé.

## Développer

Angular, TypeScript strict, VexFlow pour la gravure, Dexie pour le stockage, Capacitor pour Android.
Il faut Node.js 24.15, ou 26 et plus récent.

```bash
git clone https://github.com/J-Dudek/music-theory.git
cd music-theory
npm install
npx playwright install chromium   # une fois, pour les tests de bout en bout
npm start                         # http://localhost:4200
```

| Commande                | Rôle                                                     |
| ----------------------- | -------------------------------------------------------- |
| `npm test`              | Tests unitaires (Vitest) et couverture du domaine        |
| `npm run lint`          | ESLint, dont les règles d’imports du domaine             |
| `npm run check:content` | Validation du contenu pédagogique                        |
| `npm run e2e`           | Tests de bout en bout (Playwright)                       |
| `npm run build`         | Build de production dans `dist/solfa`                    |
| `npm run android`       | APK de débogage (SDK Android et JDK 21 ou plus)          |
| `npm run test:acces`    | Cloisonnement des comptes sur Appwrite (clé dans `.env`) |

### Essayer sur un téléphone

Dans le navigateur, sur le même réseau, à l’adresse `http://<adresse-de-l-ordinateur>:4200` :

```bash
npm start -- --configuration production --host 0.0.0.0
```

Dans l’application Android, téléphone branché en USB et débogage activé :

```bash
npm run android
adb install -r android/app/build/outputs/apk/debug/app-debug.apk
```

### Publier une version Android

Un tag construit l’APK, le signe et le dépose dans les versions :

```bash
git tag v1.2 && git push origin v1.2
```

### Héberger le site

Chaque fusion dans `main` publie une image Docker sur GHCR : l’application servie par nginx, sans
droits root, avec une CSP stricte. Sur le serveur (ici un NAS), un script l’installe et la met à jour :

```bash
git clone https://github.com/J-Dudek/music-theory.git /volume1/docker/solfa
cd /volume1/docker/solfa
scripts/nas.sh install     # premier démarrage
scripts/nas.sh update      # git pull, nouvelle image, redémarrage, vérifications
scripts/nas.sh rollback    # version précédente
scripts/nas.sh status      # aussi logs et compose <arguments>
```

Le conteneur écoute sur `127.0.0.1:8085` (`WEB_PORT` dans `deploiement/.env` pour changer). Le
proxy inverse placé devant assure le HTTPS.

## Crédits

- Stockage sur l’appareil : [Dexie](https://dexie.org) (Apache-2.0).
- Gravure des partitions : [VexFlow](https://github.com/vexflow/vexflow) (MIT).
- Police musicale Bravura (SIL Open Font License 1.1), servie par l’application.
- Design : [design-j6n](https://github.com/J-Dudek/design-j6n) (MIT).
- Détection de la hauteur des notes : [pitchy](https://github.com/ianprime0509/pitchy) (MIT).
- Sons des instruments (piano, flûte, clarinette, hautbois, basson, trompette, trombone, violon,
  violoncelle) : [VSCO 2 Community Edition](https://github.com/sgossner/VSCO-2-CE) (CC0), par Versilian Studios et Sam Gossner ; piano enregistré par Simon Dalzell (Ivy Audio).
- Son du saxophone : [Weresax](https://github.com/sfzinstruments/karoryfer.weresax) (CC0), par
  Karoryfer Lecolds.
- Application Android : [Capacitor](https://capacitorjs.com) (MIT).

## Licence

Code sous [licence MIT](LICENSE). Les bibliothèques citées plus haut gardent la leur, de même que les
polices Bravura, Nunito, Sora, Inter, IBM Plex Mono et JetBrains Mono (SIL Open Font License 1.1),
dont les textes sont livrés avec l’application.
