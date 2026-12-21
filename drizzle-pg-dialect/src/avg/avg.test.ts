import { sql } from 'drizzle-orm'
import { integer, interval, pgTable } from 'drizzle-orm/pg-core'
import { describe, expect, expectTypeOf, it } from 'vitest'

import { Decimal } from '../columns/decimal-columns.ts'
import { eq } from '../comparison/comparison.ts'
import { distinct } from '../distinct/distinct.ts'
import { isNull } from '../is-null/is-null.ts'
import { databaseReturning, event, recipe, render } from '../test-utilities.ts'

import { avg } from './avg.ts'

import type BigNumber from 'bignumber.js'

const delay = pgTable('delay', {
  id: integer().primaryKey(),
  length: interval(),
})

describe(avg, () => {
  describe('rendered SQL', () => {
    it.for([
      {
        name: 'avg(expression)',
        expression: avg(recipe.price),
        parameters: [],
        text: 'avg("recipe"."price")',
      },
      {
        name: 'avg(DISTINCT expression)',
        expression: avg(distinct(recipe.price)),
        parameters: [],
        text: 'avg(distinct "recipe"."price")',
      },
      {
        name: 'FILTER then OVER',
        expression: avg(recipe.price)
          .filter(eq(recipe.authorId, 3))
          .over((w) => {
            return w.partitionBy(recipe.authorId)
          }),
        parameters: [3],
        text: 'avg("recipe"."price") filter (where "recipe"."author_id" = $1) over (partition by "recipe"."author_id")',
      },
    ])('should render $name', ({ expression, parameters, text }) => {
      expect(render(expression)).toStrictEqual({ parameters, text })
    })
  })

  describe('result', () => {
    it('should decode the average to a BigNumber, or null', async () => {
      expect.assertions(1)

      const rows = await databaseReturning([[2.5, null, '2.5000000000000000']])
        .select({
          doublePrecision: avg(sql<number>`${recipe.price}::float8`).over(),
          none: avg(recipe.authorId).filter(isNull(recipe.id)),
          numeric: avg(recipe.price),
        })
        .from(recipe)

      expectTypeOf<typeof rows>().toEqualTypeOf<Array<{
        doublePrecision: BigNumber | null;
        none: BigNumber | null;
        numeric: BigNumber | null;
      }>>()

      expect(rows).toStrictEqual([
        {
          doublePrecision: new Decimal(2.5),
          none: null,
          numeric: new Decimal('2.5000000000000000'),
        },
      ])
    })

    it('should return the interval of another column as node-postgres does', async () => {
      expect.assertions(1)

      const rows = await databaseReturning([['01:30:00']])
        .select({ length: avg(delay.length) })
        .from(delay)

      expectTypeOf<typeof rows>().toEqualTypeOf<Array<{ length: string | null; }>>()

      expect(rows).toStrictEqual([{ length: '01:30:00' }])
    })

    it('should decode the result of a decimal column as the column does', async () => {
      expect.assertions(1)

      const rows = await databaseReturning([['2.50']])
        .select({ quantity: avg(event.quantity) })
        .from(event)

      expectTypeOf<typeof rows>().toEqualTypeOf<Array<{ quantity: BigNumber | null; }>>()

      expect(rows).toStrictEqual([{ quantity: new Decimal('2.5') }])
    })

    it('should decode the interval of a custom column as the column does', async () => {
      expect.assertions(1)

      const rows = await databaseReturning([['01:30:00', null]])
        .select({
          length: avg(event.length),
          none: avg(event.length).filter(isNull(event.id)),
        })
        .from(event)

      expectTypeOf<typeof rows>().toEqualTypeOf<Array<{
        length: Temporal.Duration | null;
        none: Temporal.Duration | null;
      }>>()

      expect(
        rows.map(({ length, none }) => {
          return { length: length?.toString(), none }
        })
      ).toStrictEqual([{ length: 'PT1H30M', none: null }])
    })
  })

  describe('typing', () => {
    it('should only accept numbers and intervals', () => {
      const averagedExpressions = [
        avg(recipe.authorId),
        avg(recipe.price),
        avg(distinct(recipe.price)),
        avg(sql<number>`${recipe.id} * 2`),
        avg(sql`${recipe.id} * 2`),
        avg(event.length),
        avg(event.quantity),
      ]
      // Never called: `yarn type-check` fails if one of them compiles.
      /* eslint-disable @typescript-eslint/no-unsafe-class-instance-assignment -- Invalid calls are typed as errors on purpose. */
      const invalidCalls = [
        () => {
          // @ts-expect-error: TS2769 because text isn't averaged
          avg(recipe.title)
        },
        () => {
          // @ts-expect-error: TS2769 because timestamp isn't averaged
          avg(recipe.createdAt)
        },
        () => {
          // @ts-expect-error: TS2769 because arrays aren't averaged
          avg(recipe.tags)
        },
        () => {
          // @ts-expect-error: TS2769 because enums aren't averaged
          avg(recipe.mood)
        },
        () => {
          // @ts-expect-error: TS2769 because text isn't averaged
          avg(distinct(recipe.title))
        },
        () => {
          // @ts-expect-error: TS2769 because dates aren't averaged
          avg(sql<Date>`${recipe.createdAt}`)
        },
        () => {
          // @ts-expect-error: TS2769 because custom columns of strings aren't averaged
          avg(event.timeZone)
        },
        () => {
          // @ts-expect-error: TS2769 because instants aren't averaged
          avg(event.startsAt)
        },
      ]
      /* eslint-enable */

      // ORDER BY doesn't change an average
      expectTypeOf(avg(recipe.price)).not.toHaveProperty('orderBy')
      // ORDER BY doesn't change an average
      expectTypeOf(avg(distinct(recipe.price))).not.toHaveProperty('orderBy')
      // DISTINCT isn't implemented for window functions
      expectTypeOf(avg(distinct(recipe.price))).not.toHaveProperty('over')

      expect(averagedExpressions).toHaveLength(7)
      expect(invalidCalls).toHaveLength(8)
    })
  })
})
