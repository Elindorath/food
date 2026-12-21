import { noDrizzleOperators } from './no-drizzle-operators.ts'
import { runRule } from './run-rule.ts'

runRule('no-drizzle-operators', noDrizzleOperators, {
  invalid: [
    {
      code: "import { eq } from 'drizzle-orm'",
      errors: [{ messageId: 'comparison', data: { name: 'eq', module: 'comparison/comparison', replacement: 'eq' } }],
    },
    {
      code: "import { inArray as isIn } from 'drizzle-orm/sql/expressions/conditions'",
      errors: [{ messageId: 'condition', data: { name: 'inArray', module: 'eq-any/eq-any', replacement: 'eqAny' } }],
    },
    {
      code: "import { countDistinct } from 'drizzle-orm'",
      errors: [
        {
          messageId: 'aggregate',
          data: { name: 'countDistinct', module: 'count/count and drizzle-pg-dialect/distinct/distinct', replacement: 'count(distinct(…))' },
        },
      ],
    },
    {
      code: "import * as orm from 'drizzle-orm'; export const key = orm.asc",
      errors: [{ messageId: 'sortKey', data: { name: 'asc', module: 'asc-desc/asc-desc', replacement: 'asc' } }],
    },
  ],
  valid: [
    "import { sql } from 'drizzle-orm'",
    "import type { SQL } from 'drizzle-orm'",
    "import { eq } from 'drizzle-pg-dialect/comparison/comparison'",
    "import * as orm from 'drizzle-orm'; export const tag = orm.sql",
  ],
})
