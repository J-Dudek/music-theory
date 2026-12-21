import { z } from 'zod';

// Forme des fichiers de src/content/. Les notes et chiffrages restent du texte ici ;
// convertir.ts les lit, ce qui donne des messages d'erreur précis.

const texte = z.string().min(1);
const cle = z.enum(['sol', 'fa']);
const armure = z.literal([-3, -2, -1, 0, 1, 2, 3]);
const figure = z.enum([
  'ronde',
  'blanche',
  'blanche-pointee',
  'noire',
  'pause',
  'demi-pause',
  'soupir',
  'deux-croches',
  'demi-soupir',
  'noire-pointee-croche',
  'syncope',
  'quatre-doubles',
  'croche-deux-doubles',
  'deux-doubles-croche',
  'triolet',
  'trois-croches',
  'noire-pointee',
  'noire-croche',
]);
const notes = z.array(z.string()).min(1);
const tempos = z.array(z.number()).min(1);
const nombre = z.number().int().min(1);
const fraction = z.string().regex(/^\d+\/\d+$/, 'Durée attendue sous la forme 1/4.');
const symbole = z.enum([
  'pianissimo',
  'piano',
  'mezzo-piano',
  'mezzo-forte',
  'forte',
  'fortissimo',
  'crescendo',
  'decrescendo',
  'staccato',
  'accent',
  'tenu',
  'legato',
]);
const rang = z.number().int().min(1);
/** Une mélodie écrite ; les rangs (mesures, notes et silences) se comptent à partir de 1. */
const champsPartition = {
  cle,
  chiffrage: z.string(),
  melodie: texte,
  armure: armure.optional(),
  anacrouse: fraction.optional(),
  changements: z
    .array(z.strictObject({ mesure: rang, chiffrage: z.string() }))
    .min(1)
    .optional(),
  annotations: z
    .array(z.strictObject({ symbole, de: rang, a: rang.optional() }))
    .min(1)
    .optional(),
};
const structure = z.strictObject({
  mesures: z.number().int().min(2).max(4),
  reprise: z.strictObject({ de: rang, a: rang }).optional(),
  volta: z.boolean().optional(),
  fin: rang.optional(),
});
const rythme = {
  chiffrage: z.string(),
  mesures: z.number().int().min(1),
  figures: z.array(figure).min(1),
  liaisons: z.boolean().optional(),
  tempos,
};

export const schemaExercice = z.discriminatedUnion('type', [
  z.strictObject({
    type: z.literal('nommer-note'),
    nombre,
    params: z.strictObject({
      cle,
      notes,
      armure: armure.optional(),
    }),
  }),
  z.strictObject({
    type: z.literal('placer-note'),
    nombre,
    params: z.strictObject({
      cle,
      notes,
      positions: z.strictObject({ min: z.number().int(), max: z.number().int() }),
    }),
  }),
  z.strictObject({
    type: z.literal('toucher-ligne'),
    nombre,
    params: z.strictObject({ genres: z.array(z.enum(['ligne', 'interligne'])).min(1) }),
  }),
  z.strictObject({
    type: z.literal('monte-descend'),
    nombre,
    params: z.strictObject({ cle, notes }),
  }),
  z.strictObject({
    type: z.literal('pulsation'),
    nombre,
    params: z.strictObject({ tempos, temps: z.number().int().min(1) }),
  }),
  z.strictObject({
    type: z.literal('frapper-rythme'),
    nombre,
    params: z.strictObject({ ...rythme, autres: z.array(z.string()).min(1).optional() }),
  }),
  z.strictObject({
    type: z.literal('choisir-rythme'),
    nombre,
    params: z.strictObject({ ...rythme, choix: z.number().int().min(2).max(4) }),
  }),
  z.strictObject({
    type: z.literal('completer-mesure'),
    nombre,
    params: z.strictObject({
      chiffrage: z.string(),
      figures: z.array(figure).min(2),
      choix: z.number().int().min(2).max(4),
    }),
  }),
  z.strictObject({
    type: z.literal('lire-suite'),
    nombre,
    params: z.strictObject({
      cle,
      notes,
      longueur: z.number().int().min(2),
      limiteMs: z.number().int().min(1000),
    }),
  }),
  z.strictObject({
    type: z.literal('oreille'),
    nombre,
    params: z.strictObject({
      variante: z.enum(['hauteur', 'mouvement', 'ton', 'intervalle']),
      notes,
    }),
  }),
  z.strictObject({
    type: z.literal('metre'),
    nombre,
    params: z.strictObject({ tempos }),
  }),
  z.strictObject({
    type: z.literal('lire-intervalle'),
    nombre,
    params: z.strictObject({ cle, notes }),
  }),
  z.strictObject({
    type: z.literal('lire-melodie'),
    nombre,
    params: z.strictObject({ ...champsPartition, tempos }),
  }),
  z.strictObject({
    type: z.literal('dechiffrer'),
    nombre,
    params: z.strictObject({
      cle,
      chiffrage: z.string(),
      mesures: z.number().int().min(2).max(8),
      figures: z.array(figure).min(1),
      armure,
      mode: z.enum(['majeur', 'mineur']),
      ambitus: z.strictObject({ min: z.string(), max: z.string() }),
      sautMax: z.number().int().min(1).max(4),
      tempos,
    }),
  }),
  z.strictObject({
    type: z.literal('mode'),
    nombre,
    params: z.strictObject({ forme: z.enum(['gamme', 'accord']), toniques: notes }),
  }),
  z.strictObject({
    type: z.literal('symbole'),
    nombre,
    params: z.strictObject({
      sens: z.enum(['lire', 'entendre']),
      symboles: z.array(symbole).min(1),
      choix: z.number().int().min(2).max(4),
    }),
  }),
  z.strictObject({
    type: z.literal('ordre'),
    nombre,
    params: z.strictObject({ formes: z.array(z.enum(['reprise', 'volta', 'da-capo'])).min(1) }),
  }),
  z.strictObject({
    type: z.literal('doigte'),
    nombre,
    params: z.strictObject({ notes }),
  }),
  z.strictObject({
    type: z.literal('dictee-rythmique'),
    nombre,
    params: z.strictObject({
      chiffrage: z.string(),
      mesures: z.literal(1),
      figures: z.array(figure).min(2),
      tempos,
    }),
  }),
  z.strictObject({
    type: z.literal('dictee-notes'),
    nombre,
    params: z.strictObject({
      cle,
      notes,
      longueur: z.number().int().min(2).max(4),
      sautMax: z.number().int().min(1).max(4),
      positions: z.strictObject({ min: z.number().int(), max: z.number().int() }),
    }),
  }),
  z.strictObject({
    type: z.literal('clavier'),
    nombre,
    params: z.strictObject({
      variante: z.enum(['vers-clavier', 'depuis-clavier']),
      cle,
      notes,
    }),
  }),
  z.strictObject({
    type: z.literal('valeurs'),
    nombre,
    params: z.strictObject({
      variante: z.enum(['equivalence', 'temps']),
      figures: z.array(figure).min(1),
      choix: z.number().int().min(2).max(4),
    }),
  }),
]);

export const schemaIllustration = z.discriminatedUnion('type', [
  z.strictObject({
    type: z.literal('notes'),
    cle,
    notes,
    armure: armure.optional(),
  }),
  z.strictObject({
    type: z.literal('rythme'),
    chiffrage: z.string(),
    figures: z.array(figure).min(1),
  }),
  z.strictObject({ type: z.literal('melodie'), ...champsPartition }),
  z.strictObject({ type: z.literal('structure'), structure }),
]);

const ecran = z.strictObject({
  titre: texte,
  texte: z.array(texte).min(1),
  illustration: schemaIllustration.optional(),
});
const intro = z.array(ecran).max(2, 'Deux écrans de théorie au plus.');
const exercices = z.array(schemaExercice).min(1);

const lecon = z.strictObject({
  id: z.string().regex(/^[nf]\d+-u\d+-l\d+$/),
  titre: texte,
  nouveaute: z.string().nullable(),
  intro,
  exercices,
});

const epreuve = (motif: RegExp) =>
  z.strictObject({ id: z.string().regex(motif), titre: texte, intro: intro.optional(), exercices });

const unite = z.strictObject({
  id: z.string().regex(/^[nf]\d+-u\d+$/),
  titre: texte,
  lecons: z.array(lecon).min(3, 'De 3 à 5 leçons par unité.').max(5, 'De 3 à 5 leçons par unité.'),
  bilan: epreuve(/^[nf]\d+-u\d+-bilan$/),
});

export const schemaNiveau = z.strictObject({
  id: z.string().regex(/^[nf]\d+$/),
  titre: texte,
  unites: z.array(unite).min(1),
  defi: epreuve(/^[nf]\d+-defi$/),
});

export type ExerciceJson = z.infer<typeof schemaExercice>;
export type IllustrationJson = z.infer<typeof schemaIllustration>;
export type PartitionJson = Omit<Extract<IllustrationJson, { type: 'melodie' }>, 'type'>;
export type EcranJson = z.infer<typeof ecran>;
export type LeconJson = z.infer<typeof lecon>;
export type NiveauJson = z.infer<typeof schemaNiveau>;
