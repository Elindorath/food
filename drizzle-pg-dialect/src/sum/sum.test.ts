import { sql } from 'drizzle-orm'
import { integer, interval, pgTable } from 'drizzle-orm/pg-core'
import { describe, expect, expectTypeOf, it } from 'vitest'

import { Decimal } from '../columns/decimal-columns.ts'
import { eq } from '../comparison/comparison.ts'
import { distinct } from '../distinct/distinct.ts'
import { isNull } from '../is-null/is-null.ts'
import { databaseReturning, event, recipe, render } from '../test-utilities.ts'

import { sum } from './sum.ts'

import type BigNumber from 'bignumber.js'

const delay = pgTable('delay', {
  id: integer().primaryKey(),
  length: interval(),
})

describe(sum, () => {
  describe('rendered SQL', () => {
    it.for([
      {
        name: 'sum(expression)',
        expression: sum(recipe.price),
        parameters: [],
        text: 'sum("recipe"."price")',
      },
      {
        name: 'sum(DISTINCT expression)',
        expression: sum(distinct(recipe.price)),
        parameters: [],
        text: 'sum(distinct "recipe"."price")',
      },
      {
        name: 'FILTER then OVER',
        expression: sum(recipe.price)
          .filter(eq(recipe.authorId, 3))
          .over((w) => {
            return w.partitionBy(recipe.authorId)
          }),
        parameters: [3],
        text: 'sum("recipe"."price") filter (where "recipe"."author_id" = $1) over (partition by "recipe"."author_id")',
      },
    ])('should render $name', ({ expression, parameters, text }) => {
      expect(render(expression)).toStrictEqual({ parameters, text })
    })
  })

  describe('result', () => {
    it('should decode the sum to a BigNumber, or null', async () => {
      expect.assertions(1)

      const rows = await databaseReturning([
        ['9007199254740993', 2.5, null, '4.50'],
      ])
        .select({
          bigint: sum(recipe.authorId),
          doublePrecision: sum(sql<number>`${recipe.price}::float8`).over(),
          none: sum(recipe.authorId).filter(isNull(recipe.id)),
          numeric: sum(recipe.price),
        })
        .from(recipe)

      expectTypeOf<typeof rows>().toEqualTypeOf<Array<{
        bigint: BigNumber | null;
        doublePrecision: BigNumber | null;
        none: BigNumber | null;
        numeric: BigNumber | null;
      }>>()

      expect(rows).toStrictEqual([
        {
          bigint: new Decimal('9007199254740993'),
          doublePrecision: new Decimal(2.5),
          none: null,
          numeric: new Decimal('4.50'),
        },
      ])
    })

    it('should return the interval of another column as node-postgres does', async () => {
      expect.assertions(1)

      const rows = await databaseReturning([['01:30:00']])
        .select({ length: sum(delay.length) })
        .from(delay)

      expectTypeOf<typeof rows>().toEqualTypeOf<Array<{ length: string | null; }>>()

      expect(rows).toStrictEqual([{ length: '01:30:00' }])
    })

    it('should decode the result of a decimal column as the column does', async () => {
      expect.assertions(1)

      const rows = await databaseReturning([['2.50']])
        .select({ quantity: sum(event.quantity) })
        .from(event)

      expectTypeOf<typeof rows>().toEqualTypeOf<Array<{ quantity: BigNumber | null; }>>()

      expect(rows).toStrictEqual([{ quantity: new Decimal('2.5') }])
    })

    it('should decode the interval of a custom column as the column does', async () => {
      expect.assertions(1)

      const rows = await databaseReturning([['01:30:00', null]])
        .select({
          length: sum(event.length),
          none: sum(event.length).filter(isNull(event.id)),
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
      const summedExpressions = [
        sum(recipe.authorId),
        sum(recipe.price),
        sum(distinct(recipe.price)),
        sum(sql<number>`${recipe.id} * 2`),
        sum(sql`${recipe.id} * 2`),
        sum(event.length),
        sum(event.quantity),
      ]
      // Never called: `yarn type-check` fails if one of them compiles.
      /* eslint-disable @typescript-eslint/no-unsafe-class-instance-assignment -- Invalid calls are typed as errors on purpose. */
      const invalidCalls = [
        () => {
          // @ts-expect-error: TS2769 because text isn't summed
          sum(recipe.title)
        },
        () => {
          // @ts-expect-error: TS2769 because timestamp isn't summed
          sum(recipe.createdAt)
        },
        () => {
          // @ts-expect-error: TS2769 because arrays aren't summed
          sum(recipe.tags)
        },
        () => {
          // @ts-expect-error: TS2769 because enums aren't summed
          sum(recipe.mood)
        },
        () => {
          // @ts-expect-error: TS2769 because text isn't summed
          sum(distinct(recipe.title))
        },
        () => {
          // @ts-expect-error: TS2769 because dates aren't summed
          sum(sql<Date>`${recipe.createdAt}`)
        },
        () => {
          // @ts-expect-error: TS2769 because custom columns of strings aren't summed
          sum(event.timeZone)
        },
        () => {
          // @ts-expect-error: TS2769 because instants aren't summed
          sum(event.startsAt)
        },
      ]
      /* eslint-enable */

      // ORDER BY doesn't change a sum
      expectTypeOf(sum(recipe.price)).not.toHaveProperty('orderBy')
      // ORDER BY doesn't change a sum
      expectTypeOf(sum(distinct(recipe.price))).not.toHaveProperty('orderBy')
      // DISTINCT isn't implemented for window functions
      expectTypeOf(sum(distinct(recipe.price))).not.toHaveProperty('over')

      expect(summedExpressions).toHaveLength(7)
      expect(invalidCalls).toHaveLength(8)
    })
  })
})
