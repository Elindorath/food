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

import { round } from './round.ts'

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

describe(round, () => {
  describe('rendered SQL', () => {
    it.for([
      {
        name: 'round(column)',
        expression: round(recipe.price),
        parameters: [],
        text: 'round("recipe"."price")',
      },
      {
        name: 'round(column, scale)',
        expression: round(recipe.price, 2),
        parameters: [2],
        text: 'round("recipe"."price", $1)',
      },
      {
        name: 'round(column, expression)',
        expression: round(recipe.price, recipe.authorId),
        parameters: [],
        text: 'round("recipe"."price", "recipe"."author_id")',
      },
    ])('should render $name', ({ expression, parameters, text }) => {
      expect(render(expression)).toStrictEqual({ parameters, text })
    })
  })

  describe('result', () => {
    it('should keep the type of numeric and SQL expressions, and make other numbers double precision', async () => {
      expect.assertions(1)

      const rows = await databaseReturning([
        [3, '2', 3, 42, null, '2', '3', '9007199254740993', '3', 1],
      ])
        .select({
          authorId: round(recipe.authorId),
          amount: round(reading.amount),
          average: round(avg(reading.ratio)),
          count: round(reading.count),
          none: round(recipe.price),
          price: round(recipe.price),
          quantity: round(reading.quantity),
          total: round(reading.total),
          typedSql: round(sql<string>`${reading.amount} * 2`),
          weight: round(reading.weight),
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

    it('should return numeric with a scale, typed as numeric columns whose values hold decimals, as a BigNumber otherwise', async () => {
      expect.assertions(1)

      const rows = await databaseReturning([
        ['30', '1.5', '4200', '1.00', null, '1.5', '1.5', '42.00', '1.00'],
      ])
        .select({
          authorId: round(recipe.authorId, -1),
          amount: round(reading.amount, 1),
          count: round(reading.count, -2),
          mappedSql: round(sql`${reading.id} / 3`.mapWith(Number), 2),
          none: round(recipe.price, 1),
          price: round(recipe.price, 1),
          quantity: round(reading.quantity, 1),
          total: round(reading.total, 2),
          untypedSql: round(sql`${reading.id} / 3`, 2),
        })
        .from(reading)

      expectTypeOf<typeof rows>().toEqualTypeOf<Array<{
        amount: number | null;
        authorId: BigNumber | null;
        count: BigNumber | null;
        mappedSql: BigNumber;
        none: string | null;
        price: string | null;
        quantity: BigNumber | null;
        total: BigNumber;
        untypedSql: BigNumber;
      }>>()

      expect(rows).toStrictEqual([
        {
          authorId: new Decimal('30'),
          amount: 1.5,
          count: new Decimal('4200'),
          mappedSql: new Decimal('1.00'),
          none: null,
          price: '1.5',
          quantity: new Decimal('1.5'),
          total: new Decimal('42.00'),
          untypedSql: new Decimal('1.00'),
        },
      ])
    })
  })

  describe('typing', () => {
    it('should only accept numbers', () => {
      const numericExpressions = [
        round(recipe.price),
        round(reading.amount),
        round(reading.total),
        round(recipe.authorId),
        round(reading.count),
        round(reading.ratio),
        round(reading.weight),
        round(sql<number>`${reading.id} / 3`),
        round(sql`${reading.id} / 3`),
        round(reading.quantity),
      ]
      // Never called: `yarn type-check` fails if one of them compiles.
      const invalidCalls = [
        () => {
          // @ts-expect-error: TS2345 because text can't be rounded
          return round(recipe.title)
        },
        () => {
          // @ts-expect-error: TS2345 because timestamps can't be rounded
          return round(recipe.createdAt)
        },
        () => {
          // @ts-expect-error: TS2345 because intervals can't be rounded
          return round(event.length)
        },
        () => {
          // @ts-expect-error: TS2345 because the SQL type of a custom column of `number` data is unknown
          return round(reading.fee)
        },
        () => {
          // @ts-expect-error: TS2345 because dates can't be rounded
          return round(sql<Date>`now()`)
        },
        () => {
          // @ts-expect-error: TS2345 because DISTINCT is only for aggregates
          return round(distinct(recipe.price))
        },
      ]

      expect(numericExpressions).toHaveLength(10)
      expect(invalidCalls).toHaveLength(6)
    })

    it('should only accept a scale for numeric and integers', () => {
      const scalableExpressions = [
        round(recipe.price, 2),
        round(reading.amount, 2),
        round(reading.total, -2),
        round(recipe.authorId, -1),
        round(reading.count, -2),
        round(sql<number>`${reading.id} / 3`, 2),
        round(sql`${reading.id} / 3`, 2),
        round(reading.quantity, 2),
      ]
      // Never called: `yarn type-check` fails if one of them compiles.
      const invalidCalls = [
        () => {
          // @ts-expect-error: TS2345 because PostgreSQL has no round(double precision, integer)
          return round(reading.ratio, 2)
        },
        () => {
          // @ts-expect-error: TS2345 because PostgreSQL has no round(double precision, integer)
          return round(reading.weight, 2)
        },
        () => {
          // @ts-expect-error: TS2345 because text can't be rounded
          return round(recipe.title, 2)
        },
        () => {
          // @ts-expect-error: TS2345 because the SQL type of a custom column of `number` data is unknown
          return round(reading.fee, 2)
        },
        () => {
          // @ts-expect-error: TS2345 because DISTINCT is only for aggregates
          return round(distinct(recipe.price), 2)
        },
      ]

      expect(scalableExpressions).toHaveLength(8)
      expect(invalidCalls).toHaveLength(5)
    })
  })
})
