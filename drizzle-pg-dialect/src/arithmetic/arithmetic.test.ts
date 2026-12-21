import { sql } from 'drizzle-orm'
import {
  bigint,
  doublePrecision,
  integer,
  numeric,
  pgTable,
  real,
  smallint,
} from 'drizzle-orm/pg-core'
import { describe, expect, expectTypeOf, it } from 'vitest'

import { avg } from '../avg/avg.ts'
import {
  decimal,
  Decimal,
} from '../columns/decimal-columns.ts'
import { distinct } from '../distinct/distinct.ts'
import { databaseReturning, event, recipe, render } from '../test-utilities.ts'

import { add, divide, modulo, multiply, negate, subtract } from './arithmetic.ts'

import type BigNumber from 'bignumber.js'

const measure = pgTable('measure', {
  id: integer().primaryKey(),
  small: smallint(),
  count: integer().notNull(),
  total: bigint({ mode: 'bigint' }).notNull(),
  big: bigint({ mode: 'number' }).notNull(),
  price: numeric().notNull(),
  amount: numeric({ mode: 'number' }).notNull(),
  units: numeric({ mode: 'bigint' }).notNull(),
  ratio: real().notNull(),
  weight: doublePrecision().notNull(),
  quantity: decimal('quantity'),
})

describe('arithmetic', () => {
  describe.each([
    { name: 'add', operation: add, operator: '+' },
    { name: 'subtract', operation: subtract, operator: '-' },
    { name: 'multiply', operation: multiply, operator: '*' },
    { name: 'divide', operation: divide, operator: '/' },
    { name: 'modulo', operation: modulo, operator: '%' },
  ])('$name', ({ operation, operator }) => {
    describe('rendered SQL', () => {
      it.for([
        {
          name: 'columns',
          expression: operation(measure.count, measure.small),
          parameters: [],
          text: `("measure"."count" ${operator} "measure"."small")`,
        },
        {
          name: 'a column and a value',
          expression: operation(measure.count, 2),
          parameters: [2],
          text: `("measure"."count" ${operator} $1)`,
        },
        {
          name: 'a value and a column',
          expression: operation(2, measure.count),
          parameters: [2],
          text: `($1 ${operator} "measure"."count")`,
        },
      ])('should render $name', ({ expression, parameters, text }) => {
        expect(render(expression)).toStrictEqual({ parameters, text })
      })

      it('should encode a value as the column of the other operand encodes it', () => {
        expect(render(operation(measure.amount, 1.5)).parameters).toStrictEqual(['1.5'])
        expect(
          render(operation(measure.quantity, new Decimal('0.1'))).parameters
        ).toStrictEqual(['0.1'])
      })
    })

    describe('typing', () => {
      it('should only accept numbers, one of them at least an expression', () => {
      // Never called: `yarn type-check` fails if one of them compiles.
        const invalidCalls = [
          () => {
          // @ts-expect-error: TS2769 because text isn't a number
            return operation(recipe.title, 1)
          },
          () => {
          // @ts-expect-error: TS2769 because intervals aren't covered
            return operation(event.length, 1)
          },
          () => {
          // @ts-expect-error: TS2769 because the SQL type of a custom column of `string` data is unknown
            return operation(event.timeZone, 1)
          },
          () => {
          // @ts-expect-error: TS2769 because a number isn't a BigNumber
            return operation(measure.quantity, 1)
          },
          () => {
          // @ts-expect-error: TS2769 because a string isn't an integer
            return operation(measure.count, '1')
          },
          () => {
          // @ts-expect-error: TS2769 because a number isn't a bigint
            return operation(measure.total, 1)
          },
          () => {
          // @ts-expect-error: TS2769 because two values are computed in JavaScript
            return operation(1, 2)
          },
          () => {
          // @ts-expect-error: TS2769 because DISTINCT is only for aggregates
            return operation(distinct(measure.count), 1)
          },
        ]

        expect(invalidCalls).toHaveLength(8)
      })
    })
  })

  describe('arithmetic', () => {
    it('should parenthesize each operation', () => {
      const expression = multiply(add(measure.count, measure.small), 2)

      expect(render(expression)).toStrictEqual({
        parameters: [2],
        text: '(("measure"."count" + "measure"."small") * $1)',
      })
    })

    it('should decode and type the result as PostgreSQL resolves its type', async () => {
      expect.assertions(1)

      const rows = await databaseReturning([
        [
          '4.5',
          '2.5',
          1.5,
          1.5,
          3,
          '9007199254740993',
          '5',
          null,
          '1.50',
          '3',
          '1.5',
          0.5,
        ],
      ])
        .select({
          decimal: add(measure.count, measure.quantity),
          expression: add(avg(measure.count), new Decimal(1)),
          float4: add(measure.ratio, measure.ratio),
          float8: add(measure.count, measure.ratio),
          int4: add(measure.count, measure.small),
          int8: add(measure.count, measure.total),
          int8Number: add(measure.count, measure.big),
          nullable: add(measure.small, 1),
          numeric: add(measure.count, measure.price),
          numericBigint: add(measure.count, measure.units),
          numericNumber: add(measure.count, measure.amount),
          value: subtract(1, sql<number>`random()`),
        })
        .from(measure)

      expectTypeOf<typeof rows>().toEqualTypeOf<Array<{
        decimal: BigNumber | null;
        expression: BigNumber | null;
        float4: number;
        float8: number;
        int4: number | null;
        int8: bigint;
        int8Number: number;
        nullable: number | null;
        numeric: string;
        numericBigint: BigNumber;
        numericNumber: number;
        value: number;
      }>>()

      expect(rows).toStrictEqual([
        {
          decimal: new Decimal('4.5'),
          expression: new Decimal('2.5'),
          float4: 1.5,
          float8: 1.5,
          int4: 3,
          int8: 9_007_199_254_740_993n,
          int8Number: 5,
          nullable: null,
          numeric: '1.50',
          numericBigint: new Decimal('3'),
          numericNumber: 1.5,
          value: 0.5,
        },
      ])
    })

    it('should reject floating-point numbers for modulo', () => {
      const validExpressions = [
        modulo(measure.count, 2),
        modulo(measure.price, measure.count),
        modulo(measure.total, 2n),
      ]
      // Never called: `yarn type-check` fails if one of them compiles.
      const invalidCalls = [
        () => {
        // @ts-expect-error: TS2769 because PostgreSQL has no % for floating-point numbers
          return modulo(measure.ratio, 2)
        },
        () => {
        // @ts-expect-error: TS2769 because PostgreSQL has no % for floating-point numbers
          return modulo(measure.count, measure.weight)
        },
      ]

      expect(validExpressions).toHaveLength(3)
      expect(invalidCalls).toHaveLength(2)
    })
  })

  describe(negate, () => {
    it('should render the negation', () => {
      expect(render(negate(measure.count))).toStrictEqual({
        parameters: [],
        text: '(-"measure"."count")',
      })
    })

    it('should decode and type the value as the expression', async () => {
      expect.assertions(1)

      const rows = await databaseReturning([['-1.50', null, '-9007199254740993']])
        .select({
          price: negate(measure.price),
          small: negate(measure.small),
          total: negate(measure.total),
        })
        .from(measure)

      expectTypeOf<typeof rows>().toEqualTypeOf<Array<{ price: string; small: number | null; total: bigint; }>>()

      expect(rows).toStrictEqual([
        { price: '-1.50', small: null, total: -9_007_199_254_740_993n },
      ])
    })

    it('should only accept numbers', () => {
    // Never called: `yarn type-check` fails if one of them compiles.
      const invalidCalls = [
        () => {
        // @ts-expect-error: TS2769 because text isn't a number
          return negate(recipe.title)
        },
        () => {
        // @ts-expect-error: TS2769 because a value is negated in JavaScript
          return negate(3)
        },
        () => {
        // @ts-expect-error: TS2769 because DISTINCT is only for aggregates
          return negate(distinct(measure.count))
        },
      ]

      expect(invalidCalls).toHaveLength(3)
    })
  })
})
