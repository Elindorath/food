import { sql } from 'drizzle-orm'
import { integer, pgTable, text } from 'drizzle-orm/pg-core'
import { describe, expect, expectTypeOf, it } from 'vitest'

import { Decimal } from '../columns/decimal-columns.ts'
import { distinct } from '../distinct/distinct.ts'
import { databaseReturning, recipe, render } from '../test-utilities.ts'

import { toNumber } from './to-number.ts'

import type BigNumber from 'bignumber.js'

const invoice = pgTable('invoice', {
  id: integer().primaryKey(),
  amount: text(),
})

describe(toNumber, () => {
  describe('rendered SQL', () => {
    it.for([
      {
        name: 'a string and a format',
        expression: toNumber('-12,345.67', 'S99G999D99'),
        parameters: ['-12,345.67', 'S99G999D99'],
        text: 'to_number($1, $2)',
      },
      {
        name: 'a text expression and a format expression',
        expression: toNumber(invoice.amount, recipe.title),
        parameters: [],
        text: 'to_number("invoice"."amount", "recipe"."title")',
      },
    ])('should render $name', ({ expression, parameters, text: query }) => {
      expect(render(expression)).toStrictEqual({ parameters, text: query })
    })
  })

  describe('result', () => {
    it('should decode the numeric to a BigNumber', async () => {
      expect.assertions(1)

      const rows = await databaseReturning([[null, '-12345.67']])
        .select({
          fromAmount: toNumber(invoice.amount, 'FM999G999D99'),
          fromString: toNumber('-12,345.67', 'S99G999D99'),
        })
        .from(invoice)

      expectTypeOf<typeof rows>().toEqualTypeOf<Array<{ fromAmount: BigNumber | null; fromString: BigNumber; }>>()

      expect(rows).toStrictEqual([
        { fromAmount: null, fromString: new Decimal('-12345.67') },
      ])
    })
  })

  describe('typing', () => {
    it('should only accept text with a numeric format', () => {
      const format = ['999', '99'].join('D')
      const validExpressions = [
        toNumber('12.5', '99D9'),
        toNumber(invoice.amount, 'FM999G999D99'),
        toNumber(invoice.amount, '"€"999D99'),
        toNumber(invoice.amount, sql`${format}`),
      ]
      // Never called: `yarn type-check` fails if one of them compiles.
      const invalidCalls = [
        () => {
          // @ts-expect-error: TS2554 because text needs a format
          return toNumber('12.5')
        },
        () => {
          // @ts-expect-error: TS2345 because a number isn't text
          return toNumber(recipe.authorId, '999')
        },
        () => {
          // @ts-expect-error: TS2345 because date patterns don't read numbers
          return toNumber(invoice.amount, 'YYYY')
        },
        () => {
          // @ts-expect-error: TS2345 because `EUR` isn't a pattern: text goes between double quotes
          return toNumber(invoice.amount, '999D99 EUR')
        },
        () => {
          // @ts-expect-error: TS2345 because a format built at runtime can't be checked
          return toNumber(invoice.amount, format)
        },
        () => {
          // @ts-expect-error: TS2345 because DISTINCT is only for aggregates
          return toNumber(distinct(invoice.amount), '999')
        },
      ]

      expect(validExpressions).toHaveLength(4)
      expect(invalidCalls).toHaveLength(6)
    })
  })
})
