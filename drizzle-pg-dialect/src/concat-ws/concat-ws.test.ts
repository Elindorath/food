import { sql } from 'drizzle-orm'
import { describe, expect, expectTypeOf, it } from 'vitest'

import { distinct } from '../distinct/distinct.ts'
import { databaseReturning, event, recipe, render } from '../test-utilities.ts'

import { concatWs } from './concat-ws.ts'

describe(concatWs, () => {
  describe('rendered SQL', () => {
    it.for([
      {
        name: 'a separator, expressions and strings',
        expression: concatWs(', ', recipe.title, 'draft', recipe.subtitle),
        parameters: [', ', 'draft'],
        text: 'concat_ws($1, "recipe"."title", $2::text, "recipe"."subtitle")',
      },
      {
        name: 'a separator expression and expressions of any type',
        expression: concatWs(recipe.subtitle, recipe.authorId, event.day),
        parameters: [],
        text: 'concat_ws("recipe"."subtitle", "recipe"."author_id", "event"."day")',
      },
    ])('should render $name', ({ expression, parameters, text }) => {
      expect(render(expression)).toStrictEqual({ parameters, text })
    })
  })

  describe('result', () => {
    it('should type the result as a string, NULL only with a NULL separator', async () => {
      expect.assertions(1)

      const rows = await databaseReturning([['Soup, 3', null]])
        .select({
          label: concatWs(', ', recipe.title, recipe.authorId),
          withSubtitle: concatWs(recipe.subtitle, recipe.title),
        })
        .from(recipe)

      expectTypeOf<typeof rows>().toEqualTypeOf<Array<{ label: string; withSubtitle: string | null; }>>()

      expect(rows).toStrictEqual([{ label: 'Soup, 3', withSubtitle: null }])
    })
  })

  describe('typing', () => {
    it('should only accept a text separator, and values outside distinct()', () => {
      const validExpressions = [
        concatWs(', ', recipe.title),
        concatWs(recipe.title, recipe.authorId),
        concatWs(sql`', '`, recipe.title),
      ]
      // Never called: `yarn type-check` fails if one of them compiles.
      const invalidCalls = [
        () => {
          // @ts-expect-error: TS2555 because concat_ws needs a value
          return concatWs(', ')
        },
        () => {
          // @ts-expect-error: TS2345 because the separator is text
          return concatWs(recipe.authorId, recipe.title)
        },
        () => {
          // @ts-expect-error: TS2345 because the separator is text
          return concatWs(1, recipe.title)
        },
        () => {
          // @ts-expect-error: TS2345 because numbers are written by an expression or as strings
          return concatWs(', ', recipe.title, 3)
        },
        () => {
          // @ts-expect-error: TS2345 because DISTINCT is only for aggregates
          return concatWs(', ', distinct(recipe.title))
        },
        () => {
          // @ts-expect-error: TS2345 because DISTINCT is only for aggregates
          return concatWs(distinct(recipe.title), recipe.title)
        },
      ]

      expect(validExpressions).toHaveLength(3)
      expect(invalidCalls).toHaveLength(6)
    })
  })
})
