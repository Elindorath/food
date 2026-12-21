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
const TEST_SUPPORT_FILES = ['src/prelude.ts', 'src/run-rule.ts']

const LIBRARIES = ['drizzle', 'eslint-plugin'] as const

const TYPESCRIPT_FILE_GLOB = '**/*.ts'

const gitignorePath = fileURLToPath(new URL('.gitignore', import.meta.url))

const projectConfigs = elindorathPlugin.defineProject({
  environment: ['node'],
  files: [TYPESCRIPT_FILE_GLOB],
  layout: true,
  library: [...LIBRARIES],
  overrides: [
    { files: [TEST_FILE_GLOB], fileType: 'test', library: [...LIBRARIES, 'vitest'] },
    { files: TEST_SUPPORT_FILES, fileType: 'test-support', library: [...LIBRARIES, 'vitest'] },
    { files: ['*.config.ts'], fileType: 'tooling' },
    { files: ['**/*.d.ts'], fileType: 'declaration' },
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

// Names of object members that libraries impose, on top of the plugin's formats
function allowMemberNames(selector: 'objectLiteralMethod', regex: string): Linter.RuleEntry {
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
      // ESLint calls a rule's visitors by the type of the node, such as `CallExpression`.
      '@typescript-eslint/naming-convention': allowMemberNames('objectLiteralMethod', '^[A-Z][A-Za-z]*$'),
      // OFF as `RuleCreator.withoutDocs` doesn't type `docs.recommended`, and `configs.recommended` holds every rule
      'eslint-plugin/require-meta-docs-recommended': OFF,
      // OFF as ESLint's API names `data` the values of a rule's messages.
      'id-denylist': OFF,
      'no-restricted-syntax': [ERROR, ...pluginRestrictedSyntax, ...restrictedSyntax],
      'unicorn/name-replacements': allowNames({
        // ESLint rule metadata
        docs: true,
        // typescript-eslint parser option
        tsconfigRootDir: true,
      }),
      // OFF as the APIs of ESLint and typescript-eslint use `null`
      'unicorn/no-null': OFF,
    },
  },
  {
    // The plugin's users install its `peerDependencies` next to it
    files: ['src/**/*.ts'],
    rules: {
      'import-x/no-extraneous-dependencies': allowDependencies({ peerDependencies: true }),
    },
  },
  {
    // Tests, and the test helpers the build leaves out, import the test tools
    files: [TEST_FILE_GLOB, ...TEST_SUPPORT_FILES],
    rules: {
      'import-x/no-extraneous-dependencies': allowDependencies({ devDependencies: true, peerDependencies: true }),
    },
  },
  {
    files: [TEST_FILE_GLOB],
    rules: {
      // OFF as `runRule` declares the tests, which the rule only finds in direct calls of `it` and `test`
      'sonarjs/no-empty-test-file': OFF,
      // `runRule` declares the tests of a rule, with `describe` and `it`
      'vitest/require-hook': [ERROR, { allowedFunctionCalls: ['runRule'] }],
    },
  },
)
