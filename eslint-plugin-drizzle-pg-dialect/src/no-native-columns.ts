import { createRule } from './create-rule.ts'
import { restrictImports } from './restricted-imports.ts'

import type { Restriction } from './restricted-imports.ts'

const TEMPORAL_COLUMNS = 'columns/temporal-columns'

const DECIMAL_COLUMNS = 'columns/decimal-columns'

// The columns of drizzle-orm that read raw strings, by the dialect's column that replaces each and its module.
const RESTRICTIONS: ReadonlyMap<string, Restriction<'column'>> = new Map(
  (
    [
      ['timestamp', 'instant', TEMPORAL_COLUMNS],
      ['date', 'plainDate', TEMPORAL_COLUMNS],
      ['time', 'plainTime', TEMPORAL_COLUMNS],
      ['interval', 'duration', TEMPORAL_COLUMNS],
      ['numeric', 'decimal', DECIMAL_COLUMNS],
      ['decimal', 'decimal', DECIMAL_COLUMNS],
    ] as const
  ).map(([name, replacement, module]) => {
    return [name, { messageId: 'column', data: { module, replacement } }]
  }),
)

const PG_CORE = /^drizzle-orm\/pg-core(?:\/columns(?:\/.+)?)?$/u

export const noNativeColumns = createRule<[], 'column'>({
  name: 'no-native-columns',
  meta: {
    type: 'problem',
    docs: {
      description: 'disallow the date, time and numeric columns of drizzle-orm, which read raw strings',
      url: 'https://github.com/elindorath/food/blob/v0.0.0/eslint-plugin-drizzle-pg-dialect/docs/rules/no-native-columns.md',
    },
    schema: [],
    messages: {
      column:
        "Drizzle's `{{ name }}` column reads raw strings. Please use `{{ replacement }}` of drizzle-pg-dialect/{{ module }}, which maps to Temporal or BigNumber.",
    },
    languages: ['js/js'],
  },
  create: (context) => {
    return restrictImports(context, PG_CORE, RESTRICTIONS)
  },
})
