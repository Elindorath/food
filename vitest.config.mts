import { defineConfig } from 'vitest/config'

export default defineConfig({
  test: {
    projects: ['backend', 'design-system', 'drizzle-pg-dialect', 'drizzle-pg-extended', 'mobile'],
    // Coverage is only read from the root config when projects run together.
    coverage: {
      provider: 'v8',
    },
  },
})
