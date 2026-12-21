import { sql } from 'drizzle-orm'
import { QueryBuilder } from 'drizzle-orm/pg-core'
import { describe, expect, it } from 'vitest'

import { Decimal } from '../columns/decimal-columns.ts'
import { between, eq, gt } from '../comparison/comparison.ts'
import { eqAny } from '../eq-any/eq-any.ts'
import { ilike } from '../like/like.ts'
import { lower } from '../lower-upper/lower-upper.ts'
import { queryCondition } from '../query-condition/query-condition.ts'
import { event, recipe, render } from '../test-utilities.ts'

import { inlineValues } from './inline-values.ts'

const queryBuilder = new QueryBuilder()

describe(inlineValues, () => {
  it.for([
    { name: 'numbers', expression: between(recipe.id, 1, 5), text: '"recipe"."id" between 1 and 5' },
    { name: 'a quoted string', expression: eq(recipe.title, "the chef's"), text: `"recipe"."title" = 'the chef''s'` },
    {
      name: 'a value encoded by its column',
      expression: eq(event.startsAt, Temporal.Instant.from('2026-01-01T10:00:00Z')),
      text: `"event"."starts_at" = '2026-01-01T10:00:00Z'`,
    },
    {
      name: 'a value encoded as a parameter',
      expression: gt(event.quantity, new Decimal('0.5')),
      text: `"event"."quantity" > '0.5'`,
    },
    {
      name: 'an array, as node-postgres formats it',
      expression: eqAny(recipe.title, ['a', 'b"c']),
      text: `"recipe"."title" = any('{"a","b\\"c"}')`,
    },
    { name: 'a value of a template', expression: sql`cardinality(${recipe.tags}) <= ${10}`, text: 'cardinality("recipe"."tags") <= 10' },
    { name: 'a value in a nested expression', expression: ilike(lower(recipe.title), 'a%'), text: `lower("recipe"."title") ilike 'a%'` },
    {
      name: 'a value in a query',
      expression: eqAny(
        recipe.id,
        queryBuilder.select({ id: event.id }).from(event).where(queryCondition(eq(event.id, 1))),
      ),
      text: '"recipe"."id" = any(select "id" from "event" where "event"."id" = 1)',
    },
  ])('should write $name as literals', ({ expression, text }) => {
    expect(render(inlineValues(expression))).toStrictEqual({ parameters: [], text })
  })

  it('should reject a placeholder, which has no value', () => {
    expect(() => {
      return inlineValues(sql`${recipe.id} = ${sql.placeholder('id')}`)
    }).toThrow('The placeholder id has no value')
  })
})
