import { fileURLToPath, URL } from 'node:url'

import elindorathPlugin from '@elindorath/eslint-plugin'
import { defineConfig, includeIgnoreFile } from 'eslint/config'
import drizzlePgDialect from 'eslint-plugin-drizzle-pg-dialect'
import drizzlePgExtended from 'eslint-plugin-drizzle-pg-extended'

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
    message: `Don't declare enums. Please use "import { Enum } from 'src/common/enums/Enum'" instead.`,
  },
  {
    selector:
      'CallExpression[callee.property.name="where"][callee.object.callee.object.callee.name=/^(index|uniqueIndex)$/]:not([arguments.0.callee.name="partialIndexCondition"])',
    message:
      'drizzle-kit writes the condition of a partial index into migrations without its parameters, and `where()` accepts any SQL. '
      + 'Please give it `partialIndexCondition()` of src/database/schema/table-kinds/partial-index-condition.ts.',
  },
  // A column of an index is given as it is, or with the sort and operator class methods of Drizzle.
  {
    selector:
      'CallExpression[callee.property.name=/^(on|onOnly|using)$/][callee.object.callee.name=/^(index|uniqueIndex)$/] > :matches(TaggedTemplateExpression, CallExpression:not([callee.name="indexExpression"]):not([callee.property.name=/^(op|asc|desc|nullsFirst|nullsLast)$/]))',
    message:
      'drizzle-kit writes an index expression into migrations without its parameters. '
      + 'Please give it to `indexExpression()` of src/database/schema/table-kinds/index-expression.ts.',
  },
]

// A string, number or boolean default is typed by Drizzle, and written as it is by drizzle-kit.
const columnDefault = {
  selector: 'CallExpression[callee.property.name="default"]:not([arguments.0.type="Literal"])',
  message:
    '`default()` accepts any SQL, and drizzle-kit writes a default without its parameters, and a value without its column encoder. '
    + 'Please use `withDefault` of src/database/schema/column-helpers/with-default.ts.',
}

const drizzleCheck = {
  name: 'drizzle-orm/pg-core',
  importNames: ['check'],
  message:
    'drizzle-kit writes a check constraint into migrations without its parameters, and `check` accepts any SQL. '
    + 'Please use `checkConstraint` of src/database/schema/table-kinds/check-constraint.ts.',
}

const e2eTestFiles = ['**/*.e2e-spec.ts']
const testFiles = ['**/*.test.ts', '**/*.spec.ts', ...e2eTestFiles]
const testSupportFiles = ['src/testing/**/*.ts']
const libraries = [
  'drizzle' as const,
  'nestjs' as const,
  'nestjs-swagger' as const,
  'postgresql' as const,
  'zod' as const,
]

const TYPESCRIPT_FILE_GLOB = '**/*.ts'

const gitignorePath = fileURLToPath(new URL('.gitignore', import.meta.url))

const projectConfigs = elindorathPlugin.defineProject({
  environment: ['node'],
  files: [TYPESCRIPT_FILE_GLOB],
  layout: true,
  library: libraries,
  overrides: [
    { files: testFiles, fileType: 'test', library: [...libraries, 'vitest'] },
    { files: testSupportFiles, fileType: 'test-support', library: [...libraries, 'vitest'] },
    { files: ['*.config.ts'], fileType: 'tooling' },
    { files: ['**/*.d.ts'], fileType: 'declaration' },
    { files: ['src/main.ts', 'src/database/import-ingredients.ts', 'src/database/seed.ts', 'src/openapi/generate.ts'], fileType: 'executable' },
  ],
  project: {
    names: {
      tableFunctions: [
        'pgAssociationTable',
        'pgComponentTable',
        'pgDerivedTable',
        'pgEntityTable',
        'pgEphemeralTable',
        'pgEventTable',
        'pgExtensionTable',
        'pgLinkTable',
        'pgReferenceTable',
        'pgSnapshotTable',
        'pgTable',
        'pgTemporalTable',
        'typedPgTable',
      ],
    },
    root: import.meta.dirname,
  },
  syntax: ['typescript'],
})

const [projectConfig = {}] = projectConfigs

// The plugin restricts syntax and imports too: the lists below extend its own
const [, ...pluginRestrictedSyntax] = elindorathPlugin.utilities.getRuleConfig('no-restricted-syntax', projectConfig)

// Names that libraries impose, on top of the plugin's list
function allowNames(names: { [name: string]: true; }) {
  const rule = 'unicorn/name-replacements'
  const [, options] = elindorathPlugin.utilities.getRuleConfig(rule, projectConfig)
  const pluginNames = (typeof options === 'object' && 'allowList' in options) ? options.allowList : undefined

  return elindorathPlugin.utilities.getRuleConfigOverride(rule, projectConfig, {
    allowList: { ...(typeof pluginNames === 'object' && pluginNames), ...names },
  })
}

// Property names that libraries and PostgreSQL impose, on top of the plugin's formats
function allowPropertyNames(...names: string[]): Linter.RuleEntry {
  const [, ...options] = elindorathPlugin.utilities.getRuleConfig('@typescript-eslint/naming-convention', projectConfig)

  return [ERROR, { selector: 'objectLiteralProperty', filter: { match: true, regex: `^(${names.join('|')})$` }, format: null }, ...options]
}

function restrictImports(...paths: Array<typeof drizzleCheck>) {
  return elindorathPlugin.utilities.getRuleConfigOverride('no-restricted-imports', projectConfig, { paths })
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
  // Generated files
  { ignores: ['.drizzle/**', 'openapi.json'] },
  ...projectConfigs,
  ...jsonConfigs,
  ...markdownConfigs,
  // The code blocks of a Markdown file are excerpts and examples, some of them wrong on purpose
  { ignores: ['**/*.md/**'] },
  {
    files: [TYPESCRIPT_FILE_GLOB],
    rules: {
      '@typescript-eslint/naming-convention': allowPropertyNames(
        // Option of `pg`
        'Client',
        // HTTP header
        'ETag',
        // PostgreSQL roles
        'app_readonly',
        'app_runtime',
        // PostgreSQL setting
        'search_path',
      ),
      // OFF as drizzle-pg-dialect exports one function per module, and composition roots import every module they assemble
      'import-x/max-dependencies': OFF,
      'no-restricted-imports': restrictImports(drizzleCheck),
      'no-restricted-syntax': restrictSyntax(...restrictedSyntax),
      'unicorn/name-replacements': allowNames({
        // Fastify server option
        genReqId: true,
        // pino log field
        err: true,
        // pino log field
        msg: true,
        // Nest lifecycle hook
        onApplicationShutdown: true,
        // zod-openapi option
        opts: true,
        // Key of the query drizzle's `toSQL()` returns
        params: true,
        // pino-http option
        quietReqLogger: true,
        // vitest option
        // cspell:words unstub
        unstubEnvs: true,
      }),
      // OFF as `null` belongs to the API contract, which writes an absent value as null, and to SQL
      'unicorn/no-null': OFF,
    },
  },
  {
    files: ['src/database/schema/**'],
    rules: {
      'no-restricted-syntax': restrictSyntax(...restrictedSyntax, columnDefault),
    },
  },
  {
    files: ['src/**/*.ts'],
    ...drizzlePgDialect.configs.recommended,
  },
  {
    files: testSupportFiles,
    rules: {
      // A Vitest fixture that uses its second argument takes an object pattern as its first: `async ({}, use) => {}`.
      'no-empty-pattern': elindorathPlugin.utilities.getRuleConfigOverride('no-empty-pattern', projectConfig, { allowObjectPatternsAsParameters: true }),
    },
  },
  {
    // Tests exercise these columns too.
    files: testFiles,
    rules: {
      'drizzle-pg-dialect/no-native-columns': OFF,
      // OFF as the rule reads a fixture, `it.extend('name', options, fixture)`, as a test: a fixture returns its value.
      'vitest/no-test-return-statement': OFF,
      // Vitest globals are off, so TypeScript rejects an `it` that is not imported. The rule reports the `it` of a fixture.
      'vitest/prefer-importing-vitest-globals': OFF,
    },
    settings: {
      // The `it` of these fixtures is a Vitest `it`.
      vitest: { vitestImports: [/\/testing\/database-test\.ts$/u, /\/testing\/schema-fixture\.ts$/u] },
    },
  },
  {
    // The SQL text written in the database module.
    files: ['src/database/**/*.ts'],
    ignores: testFiles,
    plugins: drizzlePgExtended.configs.recommended.plugins,
    rules: {
      'drizzle-pg-extended/require-quoted-sql-identifiers': ERROR,
    },
  },
  {
    // The files `drizzle-pg-extended` reads.
    files: ['src/database/schema/**/*.ts'],
    ignores: testFiles,
    ...drizzlePgExtended.configs.recommended,
  }
)
