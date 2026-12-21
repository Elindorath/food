import { fileURLToPath, URL } from 'node:url'

import elindorathPlugin from '@elindorath/eslint-plugin'
import { defineConfig, includeIgnoreFile } from 'eslint/config'
import drizzlePgDialect from 'eslint-plugin-drizzle-pg-dialect'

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

const TEST_SUPPORT_FILE = 'src/test-utilities.ts'

const testFiles = [TEST_FILE_GLOB, TEST_SUPPORT_FILE]

const TYPESCRIPT_FILE_GLOB = '**/*.ts'

const gitignorePath = fileURLToPath(new URL('.gitignore', import.meta.url))

const projectConfigs = elindorathPlugin.defineProject({
  environment: ['node'],
  files: [TYPESCRIPT_FILE_GLOB],
  layout: true,
  library: ['drizzle'],
  overrides: [
    { files: [TEST_FILE_GLOB], fileType: 'test', library: ['drizzle', 'vitest'] },
    { files: [TEST_SUPPORT_FILE], fileType: 'test-support', library: ['drizzle', 'vitest'] },
    { files: ['*.config.ts'], fileType: 'tooling' },
    { files: ['**/*.d.ts'], fileType: 'declaration' },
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

// Names of object members that libraries impose, on top of the plugin's formats
function allowMemberNames(selector: 'objectLiteralProperty', regex: string): Linter.RuleEntry {
  const [, ...options] = elindorathPlugin.utilities.getRuleConfig('@typescript-eslint/naming-convention', projectConfig)

  return [ERROR, { selector, filter: { match: true, regex }, format: null }, ...options]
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
      // drizzle's column types, such as `PgInteger`
      '@typescript-eslint/naming-convention': allowMemberNames('objectLiteralProperty', '^Pg[A-Z][A-Za-z0-9]*$'),
      // OFF as the package exports one function per module, and its tests import the helpers they combine
      'import-x/max-dependencies': OFF,
      'no-restricted-syntax': restrictSyntax(...restrictedSyntax),
      // SQL operators named after `IS NULL`, `IS NOT NULL` and `IS DISTINCT FROM`, as drizzle's `isNull`
      'unicorn/consistent-boolean-name': elindorathPlugin.utilities.getRuleConfigOverride(
        'unicorn/consistent-boolean-name',
        projectConfig,
        { ignore: ['^is(?:Not)?Null$', '^isDistinctFrom$'] },
      ),
      'unicorn/name-replacements': allowNames({
        // drizzle export
        bindIfParam: true,
        // Key of the query drizzle's `toSQL()` returns
        params: true,
      }),
      // OFF as `null` is SQL's NULL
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
    },
  },
  {
    files: [SOURCE_FILE_GLOB],
    ...drizzlePgDialect.configs.recommended,
  },
  {
    // The helpers type the expressions they decode.
    files: [SOURCE_FILE_GLOB],
    rules: {
      'drizzle-pg-dialect/no-sql-type-arguments': OFF,
    },
  },
  {
    // Tests of SQL helpers exercise these columns too.
    files: testFiles,
    rules: {
      'drizzle-pg-dialect/no-native-columns': OFF,
      // OFF as drizzle's native `timestamp` columns read and write `Date`
      'unicorn/prefer-temporal': OFF,
    },
  }
)
