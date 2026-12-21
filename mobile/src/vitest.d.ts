import type { JestNativeMatchers } from '@testing-library/react-native/dist/matchers/types'

declare module 'vitest' {
  /* eslint-disable @typescript-eslint/no-empty-object-type, @typescript-eslint/no-invalid-void-type, @typescript-eslint/no-unused-vars --
   * Merges into Vitest's interface, whose type parameters it repeats
   */
  // The matchers Testing Library registers on `expect`
  export interface Matchers<R extends Promise<void> | void = Promise<void> | void, T = unknown> extends JestNativeMatchers<R> {}
  /* eslint-enable @typescript-eslint/no-empty-object-type, @typescript-eslint/no-invalid-void-type, @typescript-eslint/no-unused-vars */
}
