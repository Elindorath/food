import { defineConfig } from '@lingui/cli'

export default defineConfig({
  catalogs: [
    {
      include: ['<rootDir>/src', '<rootDir>/app.tsx'],
      path: '<rootDir>/src/locales/{locale}/messages',
    },
  ],
  locales: ['fr', 'en'],
  sourceLocale: 'fr',
})
