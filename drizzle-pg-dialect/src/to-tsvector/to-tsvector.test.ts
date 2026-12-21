import { sql } from 'drizzle-orm'
import { describe, expect, expectTypeOf, it } from 'vitest'

import { distinct } from '../distinct/distinct.ts'
import { sqlTypeOf } from '../expression/expression.ts'
import { databaseReturning, event, recipe, render } from '../test-utilities.ts'

import { toTsvector } from './to-tsvector.ts'

describe(toTsvector, () => {
  describe('rendered SQL', () => {
    it.for([
      {
        name: 'an installed configuration, written in the SQL',
        expression: toTsvector('english', recipe.title),
        parameters: [],
        text: `to_tsvector('english', "recipe"."title")`,
      },
      {
        name: 'a string document, as a parameter',
        expression: toTsvector('simple', 'Lemon tart'),
        parameters: ['Lemon tart'],
        text: `to_tsvector('simple', $1)`,
      },
      {
        name: 'a configuration expression',
        expression: toTsvector(sql`'english_unaccent'`, recipe.title),
        parameters: [],
        text: `to_tsvector('english_unaccent', "recipe"."title")`,
      },
      {
        name: 'a jsonb document',
        expression: toTsvector('english', recipe.metadata),
        parameters: [],
        text: `to_tsvector('english', "recipe"."metadata")`,
      },
      {
        name: 'the session configuration',
        expression: toTsvector(recipe.subtitle),
        parameters: [],
        text: 'to_tsvector("recipe"."subtitle")',
      },
    ])('should render $name', ({ expression, parameters, text }) => {
      expect(render(expression)).toStrictEqual({ parameters, text })
    })

    it('should reject a configuration PostgreSQL doesn’t install, as it is written in the SQL', () => {
      expect(() => {
        // @ts-expect-error: TS2345 because the configuration isn't one PostgreSQL installs
        return toTsvector("english'); --", recipe.title)
      }).toThrow(RangeError)
    })
  })

  describe('result', () => {
    it('should be the text PostgreSQL returns, NULL when the document is, typed as a tsvector', async () => {
      expect.assertions(2)

      const rows = await databaseReturning([[null, "'lemon':1 'tart':2"]])
        .select({
          subtitle: toTsvector('english', recipe.subtitle),
          title: toTsvector('english', recipe.title),
        })
        .from(recipe)

      expectTypeOf<typeof rows>().toEqualTypeOf<Array<{ subtitle: string | null; title: string; }>>()

      expect(rows).toStrictEqual([{ subtitle: null, title: "'lemon':1 'tart':2" }])
      expect(sqlTypeOf(toTsvector('english', recipe.title))).toBe('tsvector')
    })
  })

  describe('typing', () => {
    it('should only accept an installed configuration, and a text or JSON document', () => {
      const validExpressions = [
        toTsvector('english', recipe.metadata),
        toTsvector('simple', event.timeZone),
        toTsvector('english', sql<string>`${recipe.title} || ' ' || ${recipe.subtitle}`),
      ]
      // Never called: `yarn type-check` fails if one of them compiles.
      const invalidCalls = [
        () => {
          // @ts-expect-error: TS2345 because `british` isn't an installed configuration
          return toTsvector('british', recipe.title)
        },
        () => {
          // @ts-expect-error: TS2345 because numbers aren't documents
          return toTsvector('english', recipe.authorId)
        },
        () => {
          // @ts-expect-error: TS2345 because timestamps aren't documents
          return toTsvector('english', recipe.createdAt)
        },
        () => {
          // @ts-expect-error: TS2345 because DISTINCT is only for aggregates
          return toTsvector('english', distinct(recipe.title))
        },
      ]

      expect(validExpressions).toHaveLength(3)
      expect(invalidCalls).toHaveLength(4)
    })
  })
})
