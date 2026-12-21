// @ts-check
const eslint = require('@eslint/js');
const { defineConfig } = require('eslint/config');
const tseslint = require('typescript-eslint');
const angular = require('angular-eslint');

const VEXFLOW = {
  regex: '^vexflow(/|$)',
  message: 'VexFlow ne s’importe que dans src/app/infra/partition/.',
};
const DEXIE = {
  regex: '^dexie(/|$)',
  message: 'Dexie ne s’importe que dans src/app/infra/stockage/.',
};

const APPWRITE = {
  regex: '^appwrite(/|$)',
  message: 'Appwrite ne s’importe que dans src/app/infra/synchro/.',
};

const PITCHY = {
  regex: '^pitchy(/|$)',
  message: 'pitchy ne s’importe que dans src/app/infra/micro/.',
};

/** Paquets permis dans le domaine : aucun, hors tests. */
const SANS_PAQUET = {
  regex: '^(?!\\.\\.?/|vitest$)',
  message: 'domaine/ n’importe aucun paquet : seulement des fichiers de domaine/.',
};
const HORS_DOMAINE = [
  {
    regex: '(^|/)(infra|ui|pages)(/|$)',
    message: 'domaine/ n’importe rien de infra/, ui/ ni pages/.',
  },
  {
    regex: '^(\\.\\./)+app(\\.|/|$)',
    message: 'domaine/ n’importe rien de l’application Angular.',
  },
];

module.exports = defineConfig([
  {
    ignores: [
      'dist/',
      'coverage/',
      '.angular/',
      'android/',
      'public/polices/',
      'test-results/',
      'playwright-report/',
    ],
  },
  {
    files: ['**/*.ts'],
    extends: [
      eslint.configs.recommended,
      tseslint.configs.strict,
      tseslint.configs.stylistic,
      angular.configs.tsRecommended,
    ],
    processor: angular.processInlineTemplates,
    rules: {
      '@angular-eslint/directive-selector': [
        'error',
        { type: 'attribute', prefix: 'app', style: 'camelCase' },
      ],
      '@angular-eslint/component-selector': [
        'error',
        { type: 'element', prefix: 'app', style: 'kebab-case' },
      ],
      '@typescript-eslint/no-explicit-any': 'error',
      '@typescript-eslint/ban-ts-comment': 'error',
      // Un composant Angular peut n'avoir que son gabarit.
      '@typescript-eslint/no-extraneous-class': ['error', { allowWithDecorator: true }],
      'no-restricted-imports': ['error', { patterns: [VEXFLOW, DEXIE, APPWRITE, PITCHY] }],
    },
  },
  {
    files: ['src/app/infra/partition/**/*.ts'],
    rules: { 'no-restricted-imports': ['error', { patterns: [DEXIE, APPWRITE, PITCHY] }] },
  },
  {
    files: ['src/app/infra/stockage/**/*.ts'],
    rules: { 'no-restricted-imports': ['error', { patterns: [VEXFLOW, APPWRITE, PITCHY] }] },
  },
  {
    files: ['src/app/infra/synchro/**/*.ts'],
    rules: { 'no-restricted-imports': ['error', { patterns: [VEXFLOW, DEXIE, PITCHY] }] },
  },
  {
    files: ['src/app/infra/micro/**/*.ts'],
    rules: { 'no-restricted-imports': ['error', { patterns: [VEXFLOW, DEXIE, APPWRITE] }] },
  },
  {
    // Le domaine est du TypeScript pur : testable sans navigateur, sans Angular et sans hasard caché.
    files: ['src/app/domaine/**/*.ts'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [SANS_PAQUET, ...HORS_DOMAINE],
        },
      ],
      'no-restricted-globals': [
        'error',
        ...[
          'window',
          'document',
          'navigator',
          'localStorage',
          'sessionStorage',
          'performance',
          'AudioContext',
          'setTimeout',
          'setInterval',
          'requestAnimationFrame',
          'fetch',
        ].map((name) => ({ name, message: 'Pas d’API du navigateur dans domaine/.' })),
      ],
      'no-restricted-properties': [
        'error',
        { object: 'Math', property: 'random', message: 'Hasard injecté par une graine.' },
        { object: 'Date', property: 'now', message: 'Temps injecté par une horloge.' },
      ],
      'no-restricted-syntax': [
        'error',
        {
          selector: "NewExpression[callee.name='Date']",
          message: 'Temps injecté par une horloge.',
        },
      ],
    },
  },
  {
    // Seule exception : les schémas du contenu pédagogique, écrits avec Zod.
    files: ['src/app/domaine/contenu/**/*.ts'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              regex: '^(?!\\.\\.?/|vitest$|zod$)',
              message: 'domaine/contenu/ n’importe que zod et des fichiers de domaine/.',
            },
            ...HORS_DOMAINE,
          ],
        },
      ],
    },
  },
  {
    files: ['**/*.html'],
    extends: [angular.configs.templateRecommended, angular.configs.templateAccessibility],
    rules: {},
  },
]);
