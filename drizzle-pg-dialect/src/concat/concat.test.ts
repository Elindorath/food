import { sql } from 'drizzle-orm'
import { describe, expect, expectTypeOf, it } from 'vitest'

import { distinct } from '../distinct/distinct.ts'
import { databaseReturning, event, recipe, render } from '../test-utilities.ts'

import { concat, textConcat } from './concat.ts'

describe(concat, () => {
  describe(concat, () => {
    describe('rendered SQL', () => {
      it.for([
        {
          name: 'expressions and strings',
          expression: concat(recipe.title, ' - ', recipe.subtitle),
          parameters: [' - '],
          text: 'concat("recipe"."title", $1::text, "recipe"."subtitle")',
        },
        {
          name: 'expressions of any type',
          expression: concat(recipe.authorId, event.day, sql`now()`),
          parameters: [],
          text: 'concat("recipe"."author_id", "event"."day", now())',
        },
        {
          name: 'one value',
          expression: concat(recipe.authorId),
          parameters: [],
          text: 'concat("recipe"."author_id")',
        },
      ])('should render $name', ({ expression, parameters, text }) => {
        expect(render(expression)).toStrictEqual({ parameters, text })
      })
    })

    describe('result', () => {
      it('should type the result as a string, never NULL', async () => {
        expect.assertions(1)

        const rows = await databaseReturning([['Soup - ']])
          .select({ label: concat(recipe.title, ' - ', recipe.subtitle) })
          .from(recipe)

        expectTypeOf<typeof rows>().toEqualTypeOf<Array<{ label: string; }>>()

        expect(rows).toStrictEqual([{ label: 'Soup - ' }])
      })
    })

    describe('typing', () => {
      it('should only accept strings and expressions outside distinct()', () => {
      // Never called: `yarn type-check` fails if one of them compiles.
        const invalidCalls = [
          () => {
          // @ts-expect-error: TS2555 because concat needs a value
            return concat()
          },
          () => {
          // @ts-expect-error: TS2345 because numbers are written by an expression or as strings
            return concat(recipe.title, 3)
          },
          () => {
          // @ts-expect-error: TS2345 because NULL is skipped
            return concat(recipe.title, null)
          },
          () => {
          // @ts-expect-error: TS2345 because DISTINCT is only for aggregates
            return concat(recipe.title, distinct(recipe.subtitle))
          },
        ]

        expect(invalidCalls).toHaveLength(4)
      })
    })
  })

  describe(textConcat, () => {
    it('should render text expressions and strings, sent as text parameters', () => {
      expect(render(textConcat(recipe.title, ' - ', recipe.subtitle))).toStrictEqual({
        parameters: [' - '],
        text: '("recipe"."title" || $1::text || "recipe"."subtitle")',
      })
    })

    it('should type the result as null when a value can be', async () => {
      expect.assertions(1)

      const rows = await databaseReturning([['a', null]])
        .select({ notNull: textConcat(recipe.title, '!'), nullable: textConcat(recipe.title, recipe.subtitle) })
        .from(recipe)

      expectTypeOf<typeof rows>().toEqualTypeOf<Array<{ notNull: string; nullable: string | null; }>>()

      expect(rows).toStrictEqual([{ notNull: 'a', nullable: null }])
    })

    it('should only accept text', () => {
    // @ts-expect-error: TS2345 because `||` with an array concatenates arrays
      expect(render(textConcat(recipe.title, recipe.tags)).parameters).toStrictEqual([])
    })
  })
})
