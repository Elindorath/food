import { sql } from 'drizzle-orm'
import { describe, expect, expectTypeOf, it } from 'vitest'

import { distinct } from '../distinct/distinct.ts'
import { databaseReturning, event, recipe, render } from '../test-utilities.ts'

import { uuidv7 } from './uuidv7.ts'

describe(uuidv7, () => {
  describe('rendered SQL', () => {
    it.for([
      {
        name: 'the call',
        expression: uuidv7(),
        parameters: [],
        text: 'uuidv7()',
      },
      {
        name: 'a duration shift',
        expression: uuidv7(Temporal.Duration.from({ days: -1, hours: -2 })),
        parameters: ['-1 days -7200000000 microseconds'],
        text: 'uuidv7($1::interval)',
      },
      {
        name: 'an interval expression shift',
        expression: uuidv7(event.length),
        parameters: [],
        text: 'uuidv7("event"."length")',
      },
    ])('should render $name', ({ expression, parameters, text }) => {
      expect(render(expression)).toStrictEqual({ parameters, text })
    })

    it('should return a new expression on each call', () => {
      expect(uuidv7()).not.toBe(uuidv7())
    })
  })

  describe('result', () => {
    it('should type the value as a string', async () => {
      expect.assertions(1)

      const id = '019400e0-8c3a-7000-8000-000000000000'
      const rows = await databaseReturning([[id]])
        .select({ id: uuidv7() })
        .from(recipe)

      expectTypeOf<typeof rows>().toEqualTypeOf<Array<{ id: string; }>>()

      expect(rows).toStrictEqual([{ id }])
    })
  })

  describe('typing', () => {
    it('should only accept an interval shift', () => {
      const validExpressions = [
        uuidv7(),
        uuidv7(Temporal.Duration.from({ hours: 1 })),
        uuidv7(event.length),
        uuidv7(sql<Temporal.Duration>`interval '1 hour'`),
        uuidv7(sql`interval '1 hour'`),
      ]
      // Never called: `yarn type-check` fails if one of them compiles.
      const invalidCalls = [
        () => {
          // @ts-expect-error: TS2769 because intervals are durations or interval expressions
          return uuidv7('1 hour')
        },
        () => {
          // @ts-expect-error: TS2769 because text isn't an interval
          return uuidv7(recipe.title)
        },
        () => {
          // @ts-expect-error: TS2769 because timestamps aren't intervals
          return uuidv7(event.startsAt)
        },
        () => {
          // @ts-expect-error: TS2769 because numbers aren't intervals
          return uuidv7(sql<number>`1`)
        },
        () => {
          // @ts-expect-error: TS2769 because DISTINCT is only for aggregates
          return uuidv7(distinct(event.length))
        },
      ]

      expect(validExpressions).toHaveLength(5)
      expect(invalidCalls).toHaveLength(5)
    })
  })
})
