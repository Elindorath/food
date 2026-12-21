import { defineProject } from 'vitest/config'

export default defineProject({
  test: {
    name: 'drizzle-pg-extended',
    environment: 'node',
    include: ['src/**/*.test.ts'],
  },
})
