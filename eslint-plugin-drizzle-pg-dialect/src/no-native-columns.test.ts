import { noNativeColumns } from './no-native-columns.ts'
import { runRule } from './run-rule.ts'

runRule('no-native-columns', noNativeColumns, {
  invalid: [
    {
      code: "import { timestamp } from 'drizzle-orm/pg-core'",
      errors: [{ messageId: 'column', data: { name: 'timestamp', module: 'columns/temporal-columns', replacement: 'instant' } }],
    },
    {
      code: "import { numeric } from 'drizzle-orm/pg-core/columns/numeric'",
      errors: [{ messageId: 'column', data: { name: 'numeric', module: 'columns/decimal-columns', replacement: 'decimal' } }],
    },
    {
      code: "import * as pg from 'drizzle-orm/pg-core'; export const column = pg.interval()",
      errors: [{ messageId: 'column', data: { name: 'interval', module: 'columns/temporal-columns', replacement: 'duration' } }],
    },
  ],
  valid: [
    "import { integer } from 'drizzle-orm/pg-core'",
    "import { interval } from 'drizzle-pg-dialect/interval/interval'",
    "import { count } from 'drizzle-orm'",
  ],
})
