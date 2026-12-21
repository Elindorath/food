import { Decimal } from 'drizzle-pg-dialect/columns/decimal-columns'
import { describe, expect, it } from 'vitest'

import { decimalSchema } from './decimal-schema.ts'

describe(decimalSchema, () => {
  it.for([
    { input: 1.5, output: '1.5' },
    { input: '12.50', output: '12.5' },
    { input: '-0.000000000000000000001', output: '-0.000000000000000000001' },
    { input: '123456789012345678901234567890.123', output: '123456789012345678901234567890.123' },
    { input: '.5', output: '0.5' },
  ])('should parse $input to a Decimal', ({ input, output }) => {
    const value = decimalSchema().parse(input)

    expect(value).toBeInstanceOf(Decimal)
    expect(value.toString()).toBe(output)
  })

  it.for(['', 'abc', '1e3', '0x10', ' 1', '1,5', 'NaN', 'Infinity', Number.NaN, Number.POSITIVE_INFINITY])(
    'should reject %s',
    (input) => {
      expect(decimalSchema().safeParse(input).success).toBe(false)
    },
  )

  describe('with the precision and scale of a column', () => {
    const schema = decimalSchema({ precision: 5, scale: 2 })

    it.for([
      { input: '1.005', output: '1.01' },
      { input: '-1.005', output: '-1.01' },
      { input: 999.994, output: '999.99' },
    ])('should round $input half away from zero to the scale', ({ input, output }) => {
      expect(schema.parse(input).toString()).toBe(output)
    })

    it.for(['1000', '999.995', '-1000'])('should reject %s, with too many integer digits once rounded', (input) => {
      expect(schema.safeParse(input).success).toBe(false)
    })

    it('should round to an integer for a precision without scale', () => {
      expect(decimalSchema({ precision: 3 }).parse('12.5').toString()).toBe('13')
    })
  })
})
