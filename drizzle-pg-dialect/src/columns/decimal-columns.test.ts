import BigNumber from 'bignumber.js'
import { integer, PgDialect, pgTable } from 'drizzle-orm/pg-core'
import { describe, expect, it } from 'vitest'

import { eq } from '../comparison/comparison.ts'
import { databaseReturning } from '../test-utilities.ts'

import { decimal, Decimal, decimalParameterEncoders, formatNumeric, parseNumeric } from './decimal-columns.ts'


const product = pgTable('product', {
  id: integer().primaryKey(),
  price: decimal('price', { precision: 10, scale: 2 }).notNull(),
  ratio: decimal('ratio'),
  stock: decimal('stock', { precision: 6 }),
})

describe('decimalColumns', () => {
  describe(Decimal, () => {
    it('should write values without exponent', () => {
      expect(JSON.stringify({ huge: new Decimal('1e25'), tiny: new Decimal('1e-7') })).toBe(
        '{"huge":"10000000000000000000000000","tiny":"0.0000001"}',
      )
    })
  })

  describe('decimalParameterEncoders', () => {
    it.for([
      ['a Decimal', new Decimal('-12.50')],
      ['a plain BigNumber', BigNumber.max(new Decimal('-12.50'), -13)],
    ])('should format %s as its digits, with one encoder', ([, value]) => {
      expect(decimalParameterEncoders.map((encode) => {
        return encode(value)
      }).filter((text) => {
        return text !== undefined
      })).toStrictEqual([
        '-12.5',
      ])
    })
  })

  describe('numeric text', () => {
    it.for(['0.1', '-12345678901234567890.123456789', 'NaN', 'Infinity', '-Infinity'])(
      'should parse and format %s without loss',
      (text) => {
        expect(formatNumeric(parseNumeric(text))).toBe(text)
      },
    )
  })

  describe(decimal, () => {
    it('should declare a numeric of the given precision and scale', () => {
      expect([product.price, product.ratio, product.stock].map((column) => {
        return column.getSQLType()
      })).toStrictEqual([
        'numeric(10, 2)',
        'numeric',
        'numeric(6)',
      ])
    })

    it('should encode values as their digits', () => {
      const dialect = new PgDialect()
      const query = dialect.sqlToQuery(eq(product.price, new Decimal('0.1')))

      expect(query.params).toStrictEqual(['0.1'])
    })

    it('should decode values to decimals', async () => {
      expect.assertions(1)

      const rows = await databaseReturning([['19.90', null]])
        .select({ price: product.price, ratio: product.ratio })
        .from(product)

      expect(rows).toStrictEqual([{ price: new Decimal('19.90'), ratio: null }])
    })
  })
})
