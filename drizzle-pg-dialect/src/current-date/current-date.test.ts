import { describe, expect, expectTypeOf, it } from 'vitest'

import { lte } from '../comparison/comparison.ts'
import { databaseReturning, event, render } from '../test-utilities.ts'

import { currentDate } from './current-date.ts'

describe(currentDate, () => {
  describe('rendered SQL', () => {
    it.for([
      { name: 'the keyword', expression: currentDate(), text: 'current_date' },
      {
        name: 'a comparison',
        expression: lte(event.day, currentDate()),
        text: '"event"."day" <= current_date',
      },
    ])('should render $name', ({ expression, text }) => {
      expect(render(expression)).toStrictEqual({ parameters: [], text })
    })

    it('should return a new expression on each call', () => {
      expect(currentDate()).not.toBe(currentDate())
    })
  })

  describe('result', () => {
    it('should decode and type the value as a plain date', async () => {
      expect.assertions(1)

      const rows = await databaseReturning([['2024-01-02']])
        .select({ today: currentDate() })
        .from(event)

      expectTypeOf<typeof rows>().toEqualTypeOf<Array<{ today: Temporal.PlainDate; }>>()

      expect(rows).toStrictEqual([
        { today: Temporal.PlainDate.from('2024-01-02') },
      ])
    })
  })
})
