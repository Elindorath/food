import { fileURLToPath, URL } from 'node:url'

import elindorathPlugin from '@elindorath/eslint-plugin'
import { defineConfig, includeIgnoreFile } from 'eslint/config'

import type { Linter } from 'eslint'

/* eslint-disable @typescript-eslint/no-unused-vars -- Available constants to set eslint rule level */
const OFF = 'off'
const WARN = 'warn'
const ERROR = 'error'
/* eslint-enable */

const restrictedSyntax = [
  {
    selector: 'ImportSpecifier[importKind=type]',
    message: `Type imports should be separated from value imports. Please use the form "import type { Type } from 'module'"`,
  },
  {
    selector: 'TSEnumDeclaration',
    message: `Don't declare enums: Node's type stripping cannot run them.`,
  },
]

const TEST_FILE_GLOB = '**/*.test.ts'
const SOURCE_FILE_GLOB = 'src/**/*.ts'

const TYPESCRIPT_FILE_GLOB = '**/*.ts'

const gitignorePath = fileURLToPath(new URL('.gitignore', import.meta.url))

const projectConfigs = elindorathPlugin.defineProject({
  environment: ['node'],
  files: [TYPESCRIPT_FILE_GLOB],
  layout: true,
  library: ['drizzle'],
  overrides: [
    { files: [TEST_FILE_GLOB], fileType: 'test', library: ['drizzle', 'vitest'] },
    { files: ['*.config.ts'], fileType: 'tooling' },
    { files: ['**/*.d.ts'], fileType: 'declaration' },
    { files: ['src/cli.ts'], fileType: 'executable' },
    { files: ['src/index.ts'], fileType: 'entrypoint' },
  ],
  project: { root: import.meta.dirname },
  syntax: ['typescript'],
})

const [projectConfig = {}] = projectConfigs

// The plugin restricts syntax too: the list below extends its own
const [, ...pluginRestrictedSyntax] = elindorathPlugin.utilities.getRuleConfig('no-restricted-syntax', projectConfig)

// Dependency types the files may import, on top of the plugin's
function allowDependencies(types: { peerDependencies: true; devDependencies?: true; }) {
  return elindorathPlugin.utilities.getRuleConfigOverride('import-x/no-extraneous-dependencies', projectConfig, types)
}

// Names that libraries impose, on top of the plugin's list
function allowNames(names: { [name: string]: true; }) {
  const rule = 'unicorn/name-replacements'
  const [, options] = elindorathPlugin.utilities.getRuleConfig(rule, projectConfig)
  const pluginNames = (typeof options === 'object' && 'allowList' in options) ? options.allowList : undefined

  return elindorathPlugin.utilities.getRuleConfigOverride(rule, projectConfig, {
    allowList: { ...(typeof pluginNames === 'object' && pluginNames), ...names },
  })
}

// Names that PostgreSQL imposes, on top of the plugin's formats
function allowPostgresNames(propertyNames: string[], rowNames: string[]): Linter.RuleEntry {
  const [, ...options] = elindorathPlugin.utilities.getRuleConfig('@typescript-eslint/naming-convention', projectConfig)

  return [
    ERROR,
    { selector: 'objectLiteralProperty', filter: { match: true, regex: `^(${propertyNames.join('|')})$` }, format: null },
    { selector: ['parameter', 'typeProperty'], filter: { match: true, regex: `^(${rowNames.join('|')})$` }, format: null },
    ...options,
  ]
}

function restrictSyntax(...selectors: typeof restrictedSyntax): Linter.RuleEntry {
  return [ERROR, ...pluginRestrictedSyntax, ...selectors]
}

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
  ...projectConfigs,
  ...jsonConfigs,
  ...markdownConfigs,
  // The code blocks of a Markdown file are excerpts and examples, some of them wrong on purpose
  { ignores: ['**/*.md/**'] },
  {
    files: [TYPESCRIPT_FILE_GLOB],
    rules: {
      '@typescript-eslint/naming-convention': allowPostgresNames(
        [
          // Operator classes
          'gin_trgm_ops',
          'gist_trgm_ops',
          // Settings
          'enable_seqscan',
          'search_path',
          'statement_timeout',
          'work_mem',
        ],
        // Rows of a trigger
        ['NEW', 'OLD'],
      ),
      // OFF as the package exports one definition per module, and its tests import the ones they combine
      'import-x/max-dependencies': OFF,
      // The package publishes `src` built into `dist`, as `publishConfig` declares
      'n/no-unpublished-bin': [ERROR, { convertPath: { 'src/**/*.ts': ['^src/(.+)\\.ts$', 'dist/$1.js'] } }],
      'no-restricted-syntax': restrictSyntax(...restrictedSyntax),
      'unicorn/name-replacements': allowNames({
        // Key of the query drizzle's `toSQL()` returns
        params: true,
        // Node API
        parseArgs: true,
      }),
      // OFF as `typeof` gives `object` for `null`, and JSON writes an absent value as `null`
      'unicorn/no-null': OFF,
    },
  },
  {
    // The package's users install its `peerDependencies` next to it
    files: [SOURCE_FILE_GLOB],
    rules: {
      'import-x/no-extraneous-dependencies': allowDependencies({ peerDependencies: true }),
    },
  },
  {
    // Tests import the test tools
    files: [TEST_FILE_GLOB],
    rules: {
      'import-x/no-extraneous-dependencies': allowDependencies({ devDependencies: true, peerDependencies: true }),
      // OFF as the rule reads a fixture, `it.extend('name', options, fixture)`, as a test: a fixture returns its value
      'vitest/no-test-return-statement': OFF,
    },
  },
)
