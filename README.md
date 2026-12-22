# solfa

Apprendre le solfège par séances de cinq minutes, sur ordinateur et sur téléphone.
Application web installable (PWA), puis Android, gratuite, sans publicité ni traqueur.

État actuel : niveaux 0 et 1 (portée, pulsation, cinq notes, quatre figures), progression
enregistrée sur l’appareil, sauvegarde exportable, fonctionnement hors ligne.

## Installation

Node.js 24.15 ou 26 et plus récents.

```bash
npm install
npx playwright install chromium   # une fois, pour les tests de bout en bout
```

## Commandes

```bash
npm start              # serveur de développement sur http://localhost:4200
npm test               # tests unitaires (Vitest) et couverture du domaine
npm run lint           # ESLint, dont les règles d’imports du domaine
npm run check:content  # validation du contenu pédagogique
npm run e2e            # tests de bout en bout (Playwright)
npm run build          # build de production dans dist/solfa
npm run android        # APK de débogage (SDK Android et JDK 21+ requis)
npm run test:acces     # cloisonnement des comptes sur le serveur Appwrite (clé dans .env)
```

Pour essayer sur un téléphone du même réseau :

```bash
npm start -- --configuration production --host 0.0.0.0
```

puis ouvrir `http://<adresse-de-l-ordinateur>:4200` sur le téléphone.

Pour l’essayer dans l’application Android (téléphone branché en USB, débogage activé) :

```bash
npm run android
adb install -r android/app/build/outputs/apk/debug/app-debug.apk
```

## Application Android

L’APK signé de chaque version est dans les
[Releases](https://github.com/J-Dudek/music-theory/releases). Pour recevoir les mises à jour,
ajouter l’adresse du dépôt dans [Obtainium](https://github.com/ImranR98/Obtainium).

Publier une version : `git tag v1.1 && git push origin v1.1`.

## Déploiement

Chaque fusion dans `main` publie une image Docker sur GHCR : l’application servie par nginx, sans
droits root, avec une CSP stricte. Sur le NAS, un script l’installe et la met à jour :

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
- Application Android : [Capacitor](https://capacitorjs.com) (MIT).
