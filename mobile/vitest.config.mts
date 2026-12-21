import { fileURLToPath, URL } from 'node:url'

import { lingui } from '@lingui/vite-plugin'
import { defineProject } from 'vitest/config'
import { reactNative } from 'vitest-native'

export default defineProject({
  // vitest-native compiles the Lingui macros with the project's Babel config: `lingui()` only compiles `.po` imports.
  plugins: [
    reactNative({
      // Real navigators, so tests check the screen a navigation shows
      presets: { navigation: false },
    }),
    lingui(),
  ],
  resolve: {
    // Explicit, as the `paths` of `tsconfig.json` only apply to the files it includes, which leaves out the tests
    alias: [{ find: /^@\//u, replacement: `${fileURLToPath(new URL('src', import.meta.url))}/` }],
  },
  test: {
    name: 'mobile',
    include: ['src/**/*.test.{ts,tsx}'],
    setupFiles: ['./src/test-setup.ts', './src/unistyles.ts'],
    // Restores the globals `vi.stubGlobal()` changes, before each test
    // cspell:words unstub
    unstubGlobals: true,
  },
})
