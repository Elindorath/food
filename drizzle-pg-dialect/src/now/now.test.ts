import { describe, expect, expectTypeOf, it } from 'vitest'

import { lte } from '../comparison/comparison.ts'
import { databaseReturning, event, render } from '../test-utilities.ts'

import { now } from './now.ts'

describe(now, () => {
  describe('rendered SQL', () => {
    it.for([
      { name: 'the call', expression: now(), text: 'now()' },
      {
        name: 'a comparison',
        expression: lte(event.startsAt, now()),
        text: '"event"."starts_at" <= now()',
      },
    ])('should render $name', ({ expression, text }) => {
      expect(render(expression)).toStrictEqual({ parameters: [], text })
    })

    it('should return a new expression on each call', () => {
      expect(now()).not.toBe(now())
    })
  })

  describe('result', () => {
    it('should decode and type the value as an instant', async () => {
      expect.assertions(1)

      const rows = await databaseReturning([['2024-01-01 10:00:00.123456+00']])
        .select({ now: now() })
        .from(event)

      expectTypeOf<typeof rows>().toEqualTypeOf<Array<{ now: Temporal.Instant; }>>()

      expect(rows).toStrictEqual([
        { now: Temporal.Instant.from('2024-01-01T10:00:00.123456Z') },
      ])
    })
  })
})
