import { sql } from 'drizzle-orm'
import { QueryBuilder } from 'drizzle-orm/pg-core'
import { describe, expect, expectTypeOf, it } from 'vitest'

import { eq } from '../comparison/comparison.ts'
import { queryCondition } from '../query-condition/query-condition.ts'
import { databaseReturning, event, recipe, render } from '../test-utilities.ts'

import { exists, notExists } from './exists.ts'

const queryBuilder = new QueryBuilder()

describe.each([
  { check: exists, operator: 'exists' },
  { check: notExists, operator: 'not exists' },
])('$operator', ({ check, operator }) => {
  it('should render the query between parentheses', () => {
    const query = queryBuilder.select({ id: event.id }).from(event).where(queryCondition(eq(event.id, recipe.authorId)))

    expect(render(check(query))).toStrictEqual({
      parameters: [],
      text: `${operator} (select "id" from "event" where "event"."id" = "recipe"."author_id")`,
    })
  })

  it('should type the test as a boolean', async () => {
    expect.assertions(1)

    const database = databaseReturning([[true]])
    const rows = await database
      .select({ hasEvent: check(database.select({ id: event.id }).from(event)) })
      .from(recipe)

    expectTypeOf<typeof rows>().toEqualTypeOf<Array<{ hasEvent: boolean; }>>()

    expect(rows).toStrictEqual([{ hasEvent: true }])
  })

  it('should only accept a select query', () => {
    // Never called: `yarn type-check` fails if one of them compiles.
    const invalidCalls = [
      () => {
        // @ts-expect-error: TS2345 because An SQL expression isn't written between parentheses
        return check(sql`select 1`)
      },
      () => {
        // @ts-expect-error: TS2379 because A column isn't a query
        return check(recipe.id)
      },
      () => {
        // @ts-expect-error: TS2379 because An aliased subquery is written as its alias
        return check(queryBuilder.select({ id: event.id }).from(event).as('e'))
      },
    ]

    expect(invalidCalls).toHaveLength(3)
  })
})
