import { defineProject } from 'vitest/config'

export default defineProject({
  test: {
    name: 'eslint-plugin-drizzle-pg-dialect',
    environment: 'node',
    include: ['src/**/*.test.ts'],
    // The first case of a file builds the TypeScript program its rule reads types from
    testTimeout: 20_000,
  },
})
