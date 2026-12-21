import { sql } from 'drizzle-orm'
import { describe, expect, expectTypeOf, it } from 'vitest'

import { plaintoTsquery } from '../plainto-tsquery/plainto-tsquery.ts'
import { databaseReturning, recipe, render } from '../test-utilities.ts'
import { toTsvector } from '../to-tsvector/to-tsvector.ts'

import { tsMatch } from './ts-match.ts'

const vector = toTsvector('english', recipe.title)
const query = plaintoTsquery('english', 'tart')

describe(tsMatch, () => {
  describe('rendered SQL', () => {
    it.for([
      {
        name: 'a tsvector and a tsquery',
        expression: tsMatch(vector, query),
        parameters: ['tart'],
        text: `(to_tsvector('english', "recipe"."title") @@ plainto_tsquery('english', $1))`,
      },
      {
        name: 'a tsquery and a tsvector',
        expression: tsMatch(query, vector),
        parameters: ['tart'],
        text: `(plainto_tsquery('english', $1) @@ to_tsvector('english', "recipe"."title"))`,
      },
      {
        name: 'a text expression and a tsquery',
        expression: tsMatch(recipe.title, query),
        parameters: ['tart'],
        text: `("recipe"."title" @@ plainto_tsquery('english', $1))`,
      },
      {
        name: 'a string, as a parameter, and a tsquery',
        expression: tsMatch('Lemon tart', query),
        parameters: ['Lemon tart', 'tart'],
        text: `($1 @@ plainto_tsquery('english', $2))`,
      },
    ])('should render $name', ({ expression, parameters, text }) => {
      expect(render(expression)).toStrictEqual({ parameters, text })
    })
  })

  describe('result', () => {
    it('should type the result as a boolean, NULL when an operand is', async () => {
      expect.assertions(1)

      const rows = await databaseReturning([[false, null, true]])
        .select({
          reversed: tsMatch(query, toTsvector('english', recipe.subtitle)),
          subtitle: tsMatch(recipe.subtitle, query),
          title: tsMatch(vector, query),
        })
        .from(recipe)

      expectTypeOf<typeof rows>().toEqualTypeOf<Array<{ reversed: boolean | null; subtitle: boolean | null; title: boolean; }>>()

      expect(rows).toStrictEqual([{ reversed: false, subtitle: null, title: true }])
    })
  })

  describe('typing', () => {
    it('should only accept a tsquery with a tsvector or a text', () => {
      // Never called: `yarn type-check` fails if one of them compiles.
      /* eslint-disable @typescript-eslint/no-unsafe-class-instance-assignment -- Invalid calls are typed as errors on purpose. */
      const invalidCalls = [
        () => {
          // @ts-expect-error: TS2769 because a query isn't matched against a query
          return tsMatch(query, query)
        },
        () => {
          // @ts-expect-error: TS2769 because a document isn't matched against a document
          return tsMatch(vector, vector)
        },
        () => {
          // @ts-expect-error: TS2769 because a text is only matched against a query
          return tsMatch(recipe.title, vector)
        },
        () => {
          // @ts-expect-error: TS2769 because a text comes before the query
          return tsMatch(query, recipe.title)
        },
        () => {
          // @ts-expect-error: TS2769 because numbers aren't text
          return tsMatch(recipe.authorId, query)
        },
        () => {
          // @ts-expect-error: TS2769 because the type of an untyped expression isn't known
          return tsMatch(vector, sql<string>`plainto_tsquery('english', 'tart')`)
        },
        () => {
          // @ts-expect-error: TS2769 because a string isn't a query
          return tsMatch(vector, 'tart')
        },
      ]
      /* eslint-enable */

      expect(invalidCalls).toHaveLength(7)
    })
  })
})
