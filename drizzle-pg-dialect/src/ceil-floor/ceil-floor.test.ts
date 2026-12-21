import { sql } from 'drizzle-orm'
import {
  bigint,
  customType,
  doublePrecision,
  integer,
  numeric,
  pgTable,
  real,
} from 'drizzle-orm/pg-core'
import { describe, expect, expectTypeOf, it } from 'vitest'

import { avg } from '../avg/avg.ts'
import {
  decimal,
  Decimal,
} from '../columns/decimal-columns.ts'
import { distinct } from '../distinct/distinct.ts'
import { databaseReturning, event, recipe, render } from '../test-utilities.ts'

import { ceil, floor } from './ceil-floor.ts'

import type BigNumber from 'bignumber.js'

// eslint-disable-next-line id-denylist -- Key that drizzle's `customType` requires.
const cents = customType<{ data: number; driverData: string; }>({
  fromDriver: Number,
  dataType: () => {
    return 'numeric'
  },
})

const reading = pgTable('reading', {
  id: integer().primaryKey(),
  amount: numeric({ mode: 'number' }),
  total: numeric({ mode: 'bigint' }).notNull(),
  count: bigint({ mode: 'bigint' }),
  ratio: real(),
  weight: doublePrecision().notNull(),
  fee: cents(),
  quantity: decimal('quantity'),
})

describe.each([
  { name: 'ceil', rounding: ceil },
  { name: 'floor', rounding: floor },
])('$name', ({ name, rounding }) => {
  describe('rendered SQL', () => {
    it.for([
      {
        name: 'column',
        expression: rounding(recipe.price),
        text: `${name}("recipe"."price")`,
      },
      {
        name: 'expression',
        expression: rounding(sql<number>`${recipe.authorId} / 3`),
        text: `${name}("recipe"."author_id" / 3)`,
      },
    ])('should render a $name', ({ expression, text }) => {
      expect(render(expression)).toStrictEqual({ parameters: [], text })
    })
  })

  describe('result', () => {
    it('should keep the type of numeric and SQL expressions, and make other numbers double precision', async () => {
      expect.assertions(1)

      const rows = await databaseReturning([
        [3, '2', 3, 42, null, '2', '3', '9007199254740993', '3', 1],
      ])
        .select({
          authorId: rounding(recipe.authorId),
          amount: rounding(reading.amount),
          average: rounding(avg(reading.ratio)),
          count: rounding(reading.count),
          none: rounding(recipe.price),
          price: rounding(recipe.price),
          quantity: rounding(reading.quantity),
          total: rounding(reading.total),
          typedSql: rounding(sql<string>`${reading.amount} * 2`),
          weight: rounding(reading.weight),
        })
        .from(reading)

      expectTypeOf<typeof rows>().toEqualTypeOf<Array<{
        amount: number | null;
        authorId: number | null;
        average: BigNumber | null;
        count: number | null;
        none: string | null;
        price: string | null;
        quantity: BigNumber | null;
        total: bigint;
        typedSql: string;
        weight: number;
      }>>()

      expect(rows).toStrictEqual([
        {
          authorId: 3,
          amount: 2,
          average: new Decimal(3),
          count: 42,
          none: null,
          price: '2',
          quantity: new Decimal(3),
          total: 9_007_199_254_740_993n,
          typedSql: '3',
          weight: 1,
        },
      ])
    })
  })

  describe('typing', () => {
    it('should only accept numbers', () => {
      const numericExpressions = [
        rounding(recipe.price),
        rounding(reading.amount),
        rounding(reading.total),
        rounding(recipe.authorId),
        rounding(reading.count),
        rounding(reading.ratio),
        rounding(reading.weight),
        rounding(sql<number>`${reading.id} / 3`),
        rounding(sql`${reading.id} / 3`),
        rounding(reading.quantity),
      ]
      // Never called: `yarn type-check` fails if one of them compiles.
      const invalidCalls = [
        () => {
          // @ts-expect-error: TS2345 because text can't be rounded
          return rounding(recipe.title)
        },
        () => {
          // @ts-expect-error: TS2345 because timestamps can't be rounded
          return rounding(recipe.createdAt)
        },
        () => {
          // @ts-expect-error: TS2345 because intervals can't be rounded
          return rounding(event.length)
        },
        () => {
          // @ts-expect-error: TS2345 because the SQL type of a custom column of `number` data is unknown
          return rounding(reading.fee)
        },
        () => {
          // @ts-expect-error: TS2345 because dates can't be rounded
          return rounding(sql<Date>`now()`)
        },
        () => {
          // @ts-expect-error: TS2345 because DISTINCT is only for aggregates
          return rounding(distinct(recipe.price))
        },
      ]

      expect(numericExpressions).toHaveLength(10)
      expect(invalidCalls).toHaveLength(6)
    })
  })
})
