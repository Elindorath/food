import { noSqlTypeArguments } from './no-sql-type-arguments.ts'
import { runRule } from './run-rule.ts'

runRule('no-sql-type-arguments', noSqlTypeArguments, {
  invalid: [
    { code: "import { sql } from 'drizzle-orm'; export const one = sql<number>`1`", errors: [{ messageId: 'typeArguments' }] },
    { code: "import { sql as query } from 'drizzle-orm'; export const one = query<number>`1`", errors: [{ messageId: 'typeArguments' }] },
  ],
  valid: [
    "import { sql } from 'drizzle-orm'; export const one = sql`1`",
    'declare function sql<T>(strings: TemplateStringsArray): T; export const one = sql<number>`1`',
  ],
})
