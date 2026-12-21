import { sql } from 'drizzle-orm'
import { describe, expect, expectTypeOf, it } from 'vitest'

import { distinct } from '../distinct/distinct.ts'
import { sqlTypeOf } from '../expression/expression.ts'
import { databaseReturning, event, recipe, render } from '../test-utilities.ts'

import { plaintoTsquery } from './plainto-tsquery.ts'

describe(plaintoTsquery, () => {
  describe('rendered SQL', () => {
    it.for([
      {
        name: 'an installed configuration, written in the SQL, and a string, as a parameter',
        expression: plaintoTsquery('english', 'lemon tart'),
        parameters: ['lemon tart'],
        text: `plainto_tsquery('english', $1)`,
      },
      {
        name: 'a configuration expression',
        expression: plaintoTsquery(sql`'english_unaccent'`, recipe.title),
        parameters: [],
        text: `plainto_tsquery('english_unaccent', "recipe"."title")`,
      },
      {
        name: 'the session configuration',
        expression: plaintoTsquery(recipe.subtitle),
        parameters: [],
        text: 'plainto_tsquery("recipe"."subtitle")',
      },
    ])('should render $name', ({ expression, parameters, text }) => {
      expect(render(expression)).toStrictEqual({ parameters, text })
    })

    it('should reject a configuration PostgreSQL doesn’t install, as it is written in the SQL', () => {
      expect(() => {
        // @ts-expect-error: TS2345 because the configuration isn't one PostgreSQL installs
        return plaintoTsquery("english'); --", 'tart')
      }).toThrow(RangeError)
    })
  })

  describe('result', () => {
    it('should be the text PostgreSQL returns, NULL when the text is, typed as a tsquery', async () => {
      expect.assertions(2)

      const rows = await databaseReturning([["'lemon' & 'tart'", null]])
        .select({
          search: plaintoTsquery('english', 'lemon tart'),
          subtitle: plaintoTsquery('english', recipe.subtitle),
        })
        .from(recipe)

      expectTypeOf<typeof rows>().toEqualTypeOf<Array<{ search: string; subtitle: string | null; }>>()

      expect(rows).toStrictEqual([{ search: "'lemon' & 'tart'", subtitle: null }])
      expect(sqlTypeOf(plaintoTsquery('english', 'tart'))).toBe('tsquery')
    })
  })

  describe('typing', () => {
    it('should only accept an installed configuration, and a text', () => {
      const validExpressions = [
        plaintoTsquery('simple', event.timeZone),
        plaintoTsquery('english', sql<string>`${recipe.title}`),
      ]
      // Never called: `yarn type-check` fails if one of them compiles.
      const invalidCalls = [
        () => {
          // @ts-expect-error: TS2345 because `british` isn't an installed configuration
          return plaintoTsquery('british', 'tart')
        },
        () => {
          // @ts-expect-error: TS2345 because numbers aren't text
          return plaintoTsquery('english', recipe.authorId)
        },
        () => {
          // @ts-expect-error: TS2345 because JSON isn't text
          return plaintoTsquery('english', recipe.metadata)
        },
        () => {
          // @ts-expect-error: TS2345 because DISTINCT is only for aggregates
          return plaintoTsquery('english', distinct(recipe.title))
        },
      ]

      expect(validExpressions).toHaveLength(2)
      expect(invalidCalls).toHaveLength(4)
    })
  })
})
