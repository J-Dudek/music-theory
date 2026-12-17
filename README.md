# solfa

Apprendre le solfège par séances de cinq minutes, sur ordinateur et sur téléphone.
Application web installable (PWA), puis Android, gratuite, sans publicité ni traqueur.

État actuel : **banc d’essai** du rythme (métronome, calibration, jugement des frappes) et de
l’affichage de la portée, pour valider la précision sur ordinateur et sur téléphone.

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

## Crédits

- Gravure des partitions : [VexFlow](https://github.com/vexflow/vexflow) (MIT).
- Police musicale Bravura (SIL Open Font License 1.1), servie par l’application.
- Design : [design-j6n](https://github.com/J-Dudek/design-j6n) (MIT).
- Application Android : [Capacitor](https://capacitorjs.com) (MIT).
