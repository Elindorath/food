import { sql } from 'drizzle-orm'
import { QueryBuilder } from 'drizzle-orm/pg-core'
import { describe, expect, it } from 'vitest'

import { eq, gt } from '../comparison/comparison.ts'
import { count } from '../count/count.ts'
import { distinct } from '../distinct/distinct.ts'
import { groupKeys } from '../group-keys/group-keys.ts'
import { and } from '../logical/logical.ts'
import { lower } from '../lower-upper/lower-upper.ts'
import { databaseReturning, event, recipe, render } from '../test-utilities.ts'

import { queryCondition } from './query-condition.ts'

const queryBuilder = new QueryBuilder()

describe(queryCondition, () => {
  it('should filter a query', () => {
    const query = queryBuilder.select({ id: recipe.id }).from(recipe).where(queryCondition(eq(recipe.id, 1))).toSQL()

    expect(query).toStrictEqual({ params: [1], sql: 'select "id" from "recipe" where "recipe"."id" = $1' })
  })

  it('should leave a query unfiltered without condition', () => {
    const conditions: Array<ReturnType<typeof eq>> = []
    const query = queryBuilder.select({ id: recipe.id }).from(recipe).where(queryCondition(and(...conditions))).toSQL()

    expect(query.sql).toBe('select "id" from "recipe"')
  })

  it('should join rows', () => {
    const query = queryBuilder
      .select({ id: recipe.id })
      .from(recipe)
      .leftJoin(event, queryCondition(eq(event.id, recipe.authorId)))
      .toSQL()

    expect(query.sql).toBe('select "recipe"."id" from "recipe" left join "event" on "event"."id" = "recipe"."author_id"')
  })

  it('should filter groups', () => {
    const query = queryBuilder
      .select({ authorId: recipe.authorId })
      .from(recipe)
      .groupBy(groupKeys(recipe.authorId))
      .having(queryCondition(gt(count(), 1)))
      .toSQL()

    expect(query.sql).toBe(
      'select "author_id" from "recipe" group by "recipe"."author_id" having count(*) > $1',
    )
  })

  it('should filter the rows counted', () => {
    const counted = databaseReturning([]).$count(recipe, queryCondition(eq(recipe.id, 1)))

    expect(render(counted)).toStrictEqual({
      parameters: [1],
      text: '(select count(*) from "recipe" where "recipe"."id" = $1)',
    })
  })

  it('should accept SQL of unknown type', () => {
    const query = queryBuilder.select({ id: recipe.id }).from(recipe).where(queryCondition(sql`true`)).toSQL()

    expect(query.sql).toBe('select "id" from "recipe" where true')
  })

  it('should only accept boolean conditions', () => {
    // Never called: `yarn type-check` fails if one of them compiles.
    const invalidCalls = [
      () => {
        // @ts-expect-error: TS2345 because text isn't a condition
        return queryCondition(lower(recipe.title))
      },
      () => {
        // @ts-expect-error: TS2345 because DISTINCT is only for aggregates
        return queryCondition(distinct(eq(recipe.id, 1)))
      },
    ]

    expect(invalidCalls).toHaveLength(2)
  })
})
