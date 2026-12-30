import { defineConfig } from 'vitest/config'

export default defineConfig({
  test: {
    projects: ['admin', 'backend', 'design-system', 'drizzle-pg-dialect', 'drizzle-pg-extended', 'eslint-plugin-drizzle-pg-dialect', 'eslint-plugin-drizzle-pg-extended', 'mobile'],
    // Coverage is only read from the root config when projects run together.
    coverage: {
      provider: 'v8',
    },
  },
})
