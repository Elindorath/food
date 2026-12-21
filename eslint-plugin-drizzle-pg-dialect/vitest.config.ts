import { defineProject } from 'vitest/config'

export default defineProject({
  test: {
    name: 'eslint-plugin-drizzle-pg-dialect',
    environment: 'node',
    include: ['src/**/*.test.ts'],
  },
})
