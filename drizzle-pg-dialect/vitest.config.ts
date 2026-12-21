import { defineProject } from 'vitest/config'

export default defineProject({
  test: {
    name: 'drizzle-pg-dialect',
    environment: 'node',
    include: ['src/**/*.test.ts'],
    // Restores the original implementation of every `vi.spyOn()`, before each test
    restoreMocks: true,
  },
})
