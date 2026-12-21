import { defineProject } from 'vitest/config'

export default defineProject({
  oxc: {
    // NestJS resolves injected dependencies from the constructor parameter types emitted as metadata.
    decorator: { emitDecoratorMetadata: true, legacy: true },
  },
  resolve: {
    tsconfigPaths: true,
  },
  test: {
    name: 'backend',
    environment: 'node',
    include: ['src/**/*.spec.ts'],
    // Restores the environment variables `vi.stubEnv()` changes, before each test
    // cspell:words unstub
    unstubEnvs: true,
  },
})
