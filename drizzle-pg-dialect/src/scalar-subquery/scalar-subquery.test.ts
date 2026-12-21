import { QueryBuilder } from 'drizzle-orm/pg-core'
import { describe, expect, expectTypeOf, it } from 'vitest'

import { coalesce } from '../coalesce/coalesce.ts'
import { eq } from '../comparison/comparison.ts'
import { count } from '../count/count.ts'
import { groupKeys } from '../group-keys/group-keys.ts'
import { emptyJsonArray, jsonAgg } from '../json-agg/json-agg.ts'
import { queryCondition } from '../query-condition/query-condition.ts'
import { databaseReturning, event, recipe, render } from '../test-utilities.ts'

import { aggregateSubquery, scalarSubquery } from './scalar-subquery.ts'

const queryBuilder = new QueryBuilder()

describe(scalarSubquery, () => {
  describe(scalarSubquery, () => {
    it('should render the query between parentheses', () => {
      expect(render(scalarSubquery(queryBuilder.select({ value: event.startsAt }).from(event)))).toStrictEqual({
        parameters: [],
        text: '(select "starts_at" from "event")',
      })
    })

    it('should decode the value as its selected expression, typed null when the query returns no row', async () => {
      expect.assertions(1)

      const rows = await databaseReturning([['2026-01-01 10:00:00+00'], [null]])
        .select({ startsAt: scalarSubquery(queryBuilder.select({ value: event.startsAt }).from(event)) })
        .from(recipe)

      expectTypeOf<typeof rows>().toEqualTypeOf<Array<{ startsAt: Temporal.Instant | null; }>>()

      expect(rows).toStrictEqual([{ startsAt: Temporal.Instant.from('2026-01-01T10:00:00Z') }, { startsAt: null }])
    })
  })

  describe(aggregateSubquery, () => {
    it('should render the query between parentheses', () => {
      expect(render(aggregateSubquery(queryBuilder.select({ value: count() }).from(event)))).toStrictEqual({
        parameters: [],
        text: '(select count(*) from "event")',
      })
    })

    it('should decode and type the value as its aggregate', async () => {
      expect.assertions(1)

      const titles = coalesce(
        aggregateSubquery(
          queryBuilder
            .select({ value: jsonAgg(recipe.title).orderBy(recipe.title).filter(eq(recipe.authorId, 1)) })
            .from(recipe),
        ),
        emptyJsonArray,
      )
      const rows = await databaseReturning([[3, '["a","b"]']])
        .select({ count: aggregateSubquery(queryBuilder.select({ value: count() }).from(event)), titles })
        .from(event)

      expectTypeOf<typeof rows>().toEqualTypeOf<Array<{ count: number; titles: never[] | string[]; }>>()

      expect(rows).toStrictEqual([{ count: 3, titles: ['a', 'b'] }])
    })

    it('should only accept an aggregate query that returns one row', () => {
    // Never called: `yarn type-check` fails if one of them compiles.
      const invalidCalls = [
        () => {
        // @ts-expect-error: TS2345 because A column isn't an aggregate
          return aggregateSubquery(queryBuilder.select({ value: event.startsAt }).from(event))
        },
        () => {
        // @ts-expect-error: TS2345 because A window function returns one row per row
          return aggregateSubquery(queryBuilder.select({ value: count().over() }).from(event))
        },
        () => {
        // @ts-expect-error: TS2345 because An aggregate inside an expression isn't recognized: wrap the subquery instead
          return aggregateSubquery(queryBuilder.select({ value: coalesce(count(), 0) }).from(event))
        },
        () => {
        // @ts-expect-error: TS2345 because GROUP BY returns one row per group
          return aggregateSubquery(queryBuilder.select({ value: count() }).from(event).groupBy(groupKeys(event.day)))
        },
        () => {
        // @ts-expect-error: TS2345 because HAVING can filter out the row
          return aggregateSubquery(queryBuilder.select({ value: count() }).from(event).having(queryCondition(eq(count(), 0))))
        },
        () => {
        // @ts-expect-error: TS2345 because OFFSET can skip the row
          return aggregateSubquery(queryBuilder.select({ value: count() }).from(event).offset(1))
        },
        () => {
        // @ts-expect-error: TS2345 because LIMIT 0 returns no row
          return aggregateSubquery(queryBuilder.select({ value: count() }).from(event).limit(0))
        },
        () => {
          return aggregateSubquery(
          // @ts-expect-error: TS2345 because A set operation returns a row per query
            queryBuilder.select({ value: count() }).from(event).unionAll(queryBuilder.select({ value: count() }).from(event)),
          )
        },
        () => {
        // @ts-expect-error: TS2345 because The clauses of a dynamic query aren't known
          return aggregateSubquery(queryBuilder.select({ value: count() }).from(event).$dynamic())
        },
      ]

      expect(invalidCalls).toHaveLength(9)
    })
  })
})
