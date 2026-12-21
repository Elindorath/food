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
    name: 'backend-e2e',
    environment: 'node',
    globalSetup: ['src/testing/database-global-setup.ts'],
    include: ['src/**/*.e2e-spec.ts'],
  },
})
