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

import { trunc } from './trunc.ts'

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

describe(trunc, () => {
  describe('rendered SQL', () => {
    it.for([
      {
        name: 'trunc(column)',
        expression: trunc(recipe.price),
        parameters: [],
        text: 'trunc("recipe"."price")',
      },
      {
        name: 'trunc(column, scale)',
        expression: trunc(recipe.price, 2),
        parameters: [2],
        text: 'trunc("recipe"."price", $1)',
      },
      {
        name: 'trunc(column, expression)',
        expression: trunc(recipe.price, recipe.authorId),
        parameters: [],
        text: 'trunc("recipe"."price", "recipe"."author_id")',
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
          authorId: trunc(recipe.authorId),
          amount: trunc(reading.amount),
          average: trunc(avg(reading.ratio)),
          count: trunc(reading.count),
          none: trunc(recipe.price),
          price: trunc(recipe.price),
          quantity: trunc(reading.quantity),
          total: trunc(reading.total),
          typedSql: trunc(sql<string>`${reading.amount} * 2`),
          weight: trunc(reading.weight),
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
          authorId: trunc(recipe.authorId, -1),
          amount: trunc(reading.amount, 1),
          count: trunc(reading.count, -2),
          mappedSql: trunc(sql`${reading.id} / 3`.mapWith(Number), 2),
          none: trunc(recipe.price, 1),
          price: trunc(recipe.price, 1),
          quantity: trunc(reading.quantity, 1),
          total: trunc(reading.total, 2),
          untypedSql: trunc(sql`${reading.id} / 3`, 2),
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
        trunc(recipe.price),
        trunc(reading.amount),
        trunc(reading.total),
        trunc(recipe.authorId),
        trunc(reading.count),
        trunc(reading.ratio),
        trunc(reading.weight),
        trunc(sql<number>`${reading.id} / 3`),
        trunc(sql`${reading.id} / 3`),
        trunc(reading.quantity),
      ]
      // Never called: `yarn type-check` fails if one of them compiles.
      const invalidCalls = [
        () => {
          // @ts-expect-error: TS2345 because text can't be truncated
          return trunc(recipe.title)
        },
        () => {
          // @ts-expect-error: TS2345 because timestamps can't be truncated
          return trunc(recipe.createdAt)
        },
        () => {
          // @ts-expect-error: TS2345 because intervals can't be truncated
          return trunc(event.length)
        },
        () => {
          // @ts-expect-error: TS2345 because the SQL type of a custom column of `number` data is unknown
          return trunc(reading.fee)
        },
        () => {
          // @ts-expect-error: TS2345 because dates can't be truncated
          return trunc(sql<Date>`now()`)
        },
        () => {
          // @ts-expect-error: TS2345 because DISTINCT is only for aggregates
          return trunc(distinct(recipe.price))
        },
      ]

      expect(numericExpressions).toHaveLength(10)
      expect(invalidCalls).toHaveLength(6)
    })

    it('should only accept a scale for numeric and integers', () => {
      const scalableExpressions = [
        trunc(recipe.price, 2),
        trunc(reading.amount, 2),
        trunc(reading.total, -2),
        trunc(recipe.authorId, -1),
        trunc(reading.count, -2),
        trunc(sql<number>`${reading.id} / 3`, 2),
        trunc(sql`${reading.id} / 3`, 2),
        trunc(reading.quantity, 2),
      ]
      // Never called: `yarn type-check` fails if one of them compiles.
      const invalidCalls = [
        () => {
          // @ts-expect-error: TS2345 because PostgreSQL has no trunc(double precision, integer)
          return trunc(reading.ratio, 2)
        },
        () => {
          // @ts-expect-error: TS2345 because PostgreSQL has no trunc(double precision, integer)
          return trunc(reading.weight, 2)
        },
        () => {
          // @ts-expect-error: TS2345 because text can't be truncated
          return trunc(recipe.title, 2)
        },
        () => {
          // @ts-expect-error: TS2345 because the SQL type of a custom column of `number` data is unknown
          return trunc(reading.fee, 2)
        },
        () => {
          // @ts-expect-error: TS2345 because DISTINCT is only for aggregates
          return trunc(distinct(recipe.price), 2)
        },
      ]

      expect(scalableExpressions).toHaveLength(8)
      expect(invalidCalls).toHaveLength(5)
    })
  })
})
