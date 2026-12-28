import { fileURLToPath, URL } from 'node:url'

import elindorathPlugin from '@elindorath/eslint-plugin'
import { defineConfig, includeIgnoreFile } from 'eslint/config'

import type { Linter } from 'eslint'

const ERROR = 'error'
const OFF = 'off'

const TYPESCRIPT_FILES = ['**/*.ts', '**/*.tsx', '**/*.mts']
const TEST_FILES = ['**/*.test.ts', '**/*.test.tsx']
const TEST_SETUP_FILE = 'src/test-setup.ts'
const TEST_SUPPORT_FILES = [
  TEST_SETUP_FILE,
  'src/test-utilities.tsx',
  'src/navigation/render-navigator.tsx',
  'src/navigation/home-route/home-stub.ts',
  'src/navigation/inventory-route/inventory-stub.ts',
  'src/navigation/planning-route/planning-stub.ts',
  'src/navigation/recipe-detail-route/recipe-detail-stub.ts',
  'src/navigation/recipe-form-route/recipe-form-stub.ts',
  'src/navigation/search-route/search-stub.ts',
  'src/navigation/shopping-list-route/shopping-list-stub.ts',
  'src/services/api/units-stub.ts',
  'src/session/session-stub.ts',
]
const TOOLING_FILES = ['*.config.ts', '*.config.mts']
const COMMONJS_CONFIG_FILE_GLOB = '*.config.js'
const LIBRARIES = ['react', 'react-compiler', 'react-native', 'tanstack-query', 'zod'] as const

const gitignorePath = fileURLToPath(new URL('.gitignore', import.meta.url))

const projectConfigs = elindorathPlugin.defineProject({
  environment: ['native'],
  files: TYPESCRIPT_FILES,
  layout: true,
  library: [...LIBRARIES],
  overrides: [
    { files: ['**/*.d.ts'], fileType: 'declaration' },
    { files: ['main.ts'], fileType: 'executable' },
  ],
  project: { root: import.meta.dirname, tsconfig: 'tsconfig.app.json' },
  syntax: ['typescript', 'jsx'],
})
const [projectConfig = {}] = projectConfigs

const testConfigs = elindorathPlugin.defineProject({
  environment: ['native'],
  files: [...TEST_FILES, ...TEST_SUPPORT_FILES],
  layout: true,
  library: [...LIBRARIES, 'vitest'],
  overrides: [
    { files: TEST_FILES, fileType: 'test' },
    { files: TEST_SUPPORT_FILES, fileType: 'test-support' },
    {
      files: [TEST_SETUP_FILE],
      rules: {
        // OFF as each `vi.mock(import(…))` counts as a dependency
        'import-x/max-dependencies': [OFF],
      },
    },
  ],
  project: { root: import.meta.dirname, tsconfig: 'tsconfig.test.json' },
  syntax: ['typescript', 'jsx'],
})

const toolingConfigs = elindorathPlugin.defineProject({
  environment: ['node'],
  files: TOOLING_FILES,
  fileType: 'tooling',
  layout: true,
  project: { root: import.meta.dirname, tsconfig: 'tsconfig.tooling.json' },
  syntax: ['typescript', 'jsx'],
})

// Names that libraries impose, on top of the plugin's list
function allowNames(names: { [name: string]: true; }) {
  const rule = 'unicorn/name-replacements'
  const [, options] = elindorathPlugin.utilities.getRuleConfig(rule, projectConfig)
  const pluginNames = (typeof options === 'object' && 'allowList' in options) ? options.allowList : undefined

  return elindorathPlugin.utilities.getRuleConfigOverride(rule, projectConfig, {
    allowList: { ...(typeof pluginNames === 'object' && pluginNames), ...names },
  })
}

// Property names that libraries impose, on top of the plugin's formats
function allowPropertyNames(...names: string[]): Linter.RuleEntry {
  const [, ...options] = elindorathPlugin.utilities.getRuleConfig('@typescript-eslint/naming-convention', projectConfig)

  return [ERROR, {
    selector: 'objectLiteralProperty',
    filter: { match: true, regex: `^(${names.join('|')})$` },
    format: null,
  }, ...options]
}

// Library components that take a `style` prop, on top of the plugin's React Native ones
function allowStyleFor(components: string[]) {
  const rule = 'react/forbid-component-props'
  const [, options] = elindorathPlugin.utilities.getRuleConfig(rule, projectConfig)
  const forbiddenProps: unknown[] = (typeof options === 'object' && 'forbid' in options && Array.isArray(options.forbid)) ? options.forbid : []

  return elindorathPlugin.utilities.getRuleConfigOverride(rule, projectConfig, {
    forbid: forbiddenProps.map((forbidden) => {
      if (typeof forbidden !== 'object' || !forbidden || !('propName' in forbidden) || forbidden.propName !== 'style') {
        return forbidden
      }

      const allowedFor: unknown[] = ('allowedFor' in forbidden && Array.isArray(forbidden.allowedFor)) ? forbidden.allowedFor : []

      return { ...forbidden, allowedFor: [...allowedFor, ...components] }
    }),
  })
}

const commonJsConfigs = elindorathPlugin.defineProject({
  environment: ['node'],
  files: [COMMONJS_CONFIG_FILE_GLOB],
  fileType: 'tooling',
  layout: true,
  sourceType: 'commonjs',
})

const jsonConfigs = elindorathPlugin.defineProject({
  files: ['**/*.json'],
  language: 'json',
  layout: true,
  overrides: [{
    files: ['**/package.json'],
    fileType: 'package-json',
    rules: {
      // OFF as it rejects Yarn's `portal:` protocol, which links @elindorath/eslint-plugin
      'package-json/valid-devDependencies': [OFF],
    },
  }],
})

const markdownConfigs = elindorathPlugin.defineProject({ files: ['**/*.md'], language: 'markdown', layout: true })

export default defineConfig(
  includeIgnoreFile(gitignorePath, 'Imported .gitignore patterns'),
  // Generated by Kubb from the API contract
  { ignores: ['src/services/api/gen/**', 'kubb-lock.json'] },
  ...projectConfigs,
  ...testConfigs,
  ...toolingConfigs,
  ...commonJsConfigs,
  ...jsonConfigs,
  ...markdownConfigs,
  // The code blocks of a Markdown file are excerpts and examples
  { ignores: ['**/*.md/**'] },
  {
    files: ['src/**/*.ts', 'src/**/*.tsx'],
    rules: {
      '@typescript-eslint/naming-convention': allowPropertyNames(
        // Unistyles key for the styles that only apply on the web
        '_web',
      ),
    },
  },
  {
    files: ['**/*.tsx'],
    rules: {
      'react-native/no-raw-text': elindorathPlugin.utilities.getRuleConfigOverride('react-native/no-raw-text', projectConfig, {
        // Design-system components that render their children in a `Text`
        skip: ['Button', 'ListItem'],
      }),
      'react/forbid-component-props': allowStyleFor([
        'GestureHandlerRootView',
        'KeyboardAwareScrollView',
      ]),
    },
  },
  {
    files: ['src/intl-polyfills.ts'],
    rules: {
      'import-x/no-unassigned-import': elindorathPlugin.utilities.getRuleConfigOverride('import-x/no-unassigned-import', projectConfig, {
        // Polyfills install their API when imported
        // cspell:words formatjs
        allow: ['@formatjs/*/polyfill.js', '@formatjs/*/locale-data/*.js', 'temporal-polyfill/global'],
      }),
    },
  },
  {
    files: TYPESCRIPT_FILES,
    rules: {
      'import-x/avoid-importing-barrel-files': elindorathPlugin.utilities.getRuleConfigOverride('import-x/avoid-importing-barrel-files', projectConfig, {
        allowList: [
          // The design system's public entry point
          '@food/design-system',
          // Testing Library's custom render module, which re-exports the queries and events tests use
          '@/test-utilities',
        ],
      }),
    },
  },
  {
    files: [...TYPESCRIPT_FILES, COMMONJS_CONFIG_FILE_GLOB],
    rules: {
      'unicorn/name-replacements': allowNames({
        // React Navigation route field
        params: true,
        // Metro resolver option
        sourceExts: true,
      }),
      // OFF as the API contract, expo-localization, TanStack Query and React use `null`
      'unicorn/no-null': OFF,
    },
  },
)
