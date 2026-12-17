import { defineConfig } from 'vitest/config';

// `npm run check:content` : vérifie le contenu pédagogique, sans navigateur ni Angular.
export default defineConfig({
  test: { include: ['src/content/**/*.spec.ts'], testTimeout: 60_000 },
});
