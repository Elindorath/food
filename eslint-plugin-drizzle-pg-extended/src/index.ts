import { requireCollectedDefinitions } from './require-collected-definitions.ts'
import { requireQuotedSqlIdentifiers } from './require-quoted-sql-identifiers.ts'
import { secureSecurityDefiner } from './secure-security-definer.ts'

import type { ESLint, Linter, Rule } from 'eslint'

const rules = {
  'require-collected-definitions': requireCollectedDefinitions,
  'require-quoted-sql-identifiers': requireQuotedSqlIdentifiers,
  'secure-security-definer': secureSecurityDefiner,
}

const rulesPlugin: ESLint.Plugin = {
  meta: { name: 'eslint-plugin-drizzle-pg-extended' },
  // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion -- typescript-eslint types the context of its rules apart from ESLint's, which `defineConfig()` expects.
  rules: rules as unknown as { [name: string]: Rule.RuleModule; },
}

/**
 * The rules, all as errors, for the schema files `drizzle-pg-extended` reads. `require-collected-definitions` needs type
 * information: `languageOptions.parserOptions.projectService` of typescript-eslint.
 * `{ files: ['src/database/schema/**\/*.ts'], ...drizzlePgExtended.configs.recommended }` in `eslint.config.ts`.
 */
const recommended = {
  name: 'drizzle-pg-extended/recommended',
  plugins: { 'drizzle-pg-extended': rulesPlugin },
  rules: Object.fromEntries(Object.keys(rules).map((name) => {
    return [`drizzle-pg-extended/${name}`, 'error' as const]
  })),
} satisfies Linter.Config

const drizzlePgExtended = { ...rulesPlugin, configs: { recommended } }

export default drizzlePgExtended
