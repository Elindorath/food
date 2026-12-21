import { pgSchema, pgSequence, PgSequence } from 'drizzle-orm/pg-core'
import { describe, expect, expectTypeOf, it } from 'vitest'

import { databaseReturning, recipe, render } from '../test-utilities.ts'

import { currval, nextval } from './currval-nextval.ts'

const orderNumber = pgSequence('order_number')
const billing = pgSchema('billing')
const invoiceNumber = billing.sequence('Invoice "Number"')

describe.each([
  { name: 'currval', sequenceFunction: currval },
  { name: 'nextval', sequenceFunction: nextval },
])('$name', ({ name, sequenceFunction }) => {
  describe('rendered SQL', () => {
    it.for([
      {
        name: 'a sequence',
        expression: sequenceFunction(orderNumber),
        parameters: ['"order_number"'],
      },
      {
        name: 'a sequence of a schema, with a quote in its name',
        expression: sequenceFunction(invoiceNumber),
        parameters: ['"billing"."Invoice ""Number"""'],
      },
      {
        name: 'a name',
        expression: sequenceFunction('public.order_number'),
        parameters: ['public.order_number'],
      },
    ])('should render $name', ({ expression, parameters }) => {
      expect(render(expression)).toStrictEqual({
        parameters,
        text: `${name}($1)`,
      })
    })

    it('should reject a sequence without a name', () => {
      expect(() => {
        return sequenceFunction(new PgSequence(undefined, undefined, undefined))
      }).toThrow(TypeError)
    })
  })

  describe('result', () => {
    it('should decode and type the value as a bigint', async () => {
      expect.assertions(1)

      const rows = await databaseReturning([['9007199254740993']])
        .select({ value: sequenceFunction(orderNumber) })
        .from(recipe)

      expectTypeOf<typeof rows>().toEqualTypeOf<Array<{ value: bigint; }>>()

      expect(rows).toStrictEqual([{ value: 9_007_199_254_740_993n }])
    })
  })
})
