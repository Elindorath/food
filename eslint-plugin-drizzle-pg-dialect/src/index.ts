import { noDrizzleOperators } from './no-drizzle-operators.ts'
import { noNativeColumns } from './no-native-columns.ts'
import { noRelationalQueries } from './no-relational-queries.ts'
import { noSqlTypeArguments } from './no-sql-type-arguments.ts'
import { requireDialectArguments } from './require-dialect-arguments.ts'
import { requireWhere } from './require-where.ts'

import type { ESLint, Linter, Rule } from 'eslint'

const rules = {
  'no-drizzle-operators': noDrizzleOperators,
  'no-native-columns': noNativeColumns,
  'no-relational-queries': noRelationalQueries,
  'no-sql-type-arguments': noSqlTypeArguments,
  'require-dialect-arguments': requireDialectArguments,
  'require-where': requireWhere,
}

const rulesPlugin: ESLint.Plugin = {
  meta: { name: 'eslint-plugin-drizzle-pg-dialect' },
  // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion -- typescript-eslint types the context of its rules apart from ESLint's, which `defineConfig()` expects.
  rules: rules as unknown as { [name: string]: Rule.RuleModule; },
}

/**
 * The rules, all as errors. All but `no-drizzle-operators` and `no-native-columns` need type information:
 * `languageOptions.parserOptions.projectService` of typescript-eslint.
 * `{ files: ['src/**\/*.ts'], ...drizzlePgDialect.configs.recommended }` in `eslint.config.ts`.
 */
const recommended: Linter.Config = {
  name: 'drizzle-pg-dialect/recommended',
  plugins: { 'drizzle-pg-dialect': rulesPlugin },
  rules: Object.fromEntries(Object.keys(rules).map((name) => {
    return [`drizzle-pg-dialect/${name}`, 'error']
  })),
}

const drizzlePgDialect = { ...rulesPlugin, configs: { recommended } }

export default drizzlePgDialect
