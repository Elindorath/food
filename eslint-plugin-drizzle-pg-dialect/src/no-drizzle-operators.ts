import { createRule } from './create-rule.ts'
import { restrictImports } from './restricted-imports.ts'

import type { Restriction } from './restricted-imports.ts'

type MessageId = 'aggregate' | 'comparison' | 'condition' | 'sortKey'

const COMPARISON = 'comparison/comparison'

const EQ_ANY = 'eq-any/eq-any'

// The operators of drizzle-orm, by the dialect's module that replaces them, and its function when its name differs.
const REPLACEMENTS: ReadonlyArray<[MessageId, string, readonly string[], string?]> = [
  ['comparison', COMPARISON, ['eq', 'ne', 'lt', 'lte', 'gt', 'gte']],
  ['condition', COMPARISON, ['between', 'notBetween']],
  ['condition', EQ_ANY, ['inArray'], 'eqAny'],
  ['condition', EQ_ANY, ['notInArray'], 'neAll'],
  ['condition', 'like/like', ['like', 'notLike', 'ilike', 'notIlike']],
  ['condition', 'array-operators/array-operators', ['arrayContains', 'arrayContained', 'arrayOverlaps']],
  ['condition', 'exists/exists', ['exists', 'notExists']],
  ['condition', 'logical/logical', ['and', 'or', 'not']],
  ['condition', 'is-null/is-null', ['isNull', 'isNotNull']],
  ['aggregate', 'count/count', ['count']],
  ['aggregate', 'count/count and drizzle-pg-dialect/distinct/distinct', ['countDistinct'], 'count(distinct(…))'],
  ['aggregate', 'avg/avg', ['avg']],
  ['aggregate', 'avg/avg and drizzle-pg-dialect/distinct/distinct', ['avgDistinct'], 'avg(distinct(…))'],
  ['aggregate', 'sum/sum', ['sum']],
  ['aggregate', 'sum/sum and drizzle-pg-dialect/distinct/distinct', ['sumDistinct'], 'sum(distinct(…))'],
  ['aggregate', 'min-max/min-max', ['max', 'min']],
  ['sortKey', 'asc-desc/asc-desc', ['asc', 'desc']],
]

const RESTRICTIONS: ReadonlyMap<string, Restriction<MessageId>> = new Map(
  REPLACEMENTS.flatMap(([messageId, module, names, replacement]) => {
    return names.map((name) => {
      return [name, { messageId, data: { module, replacement: replacement ?? name } }] as const
    })
  }),
)

// drizzle-orm exports its operators from its root and from subpaths, as `drizzle-orm/sql/expressions`.
const DRIZZLE = /^drizzle-orm(?:\/.+)?$/u

export const noDrizzleOperators = createRule<[], MessageId>({
  name: 'no-drizzle-operators',
  meta: {
    type: 'problem',
    docs: {
      description: 'disallow the operators, aggregates and sort keys of drizzle-orm, which the dialect replaces',
      url: 'https://github.com/elindorath/food/blob/v0.0.0/eslint-plugin-drizzle-pg-dialect/docs/rules/no-drizzle-operators.md',
    },
    schema: [],
    messages: {
      aggregate:
        "Drizzle's `{{ name }}` doesn't decode `avg`, `sum`, nor `min` and `max` of an SQL expression, and has neither `filter()` nor `over()`. Please use `{{ replacement }}` of drizzle-pg-dialect/{{ module }}.",
      comparison:
        "Drizzle's `{{ name }}` doesn't check the type of an expression operand, nor anything when the left operand is an SQL expression. Please use `{{ replacement }}` of drizzle-pg-dialect/{{ module }}.",
      condition: "Drizzle's `{{ name }}` doesn't check the type of its operands. Please use `{{ replacement }}` of drizzle-pg-dialect/{{ module }}.",
      sortKey: "Drizzle's `{{ name }}` doesn't place NULL values. Please use `{{ replacement }}` of drizzle-pg-dialect/{{ module }}.",
    },
    languages: ['js/js'],
  },
  create: (context) => {
    return restrictImports(context, DRIZZLE, RESTRICTIONS)
  },
})
