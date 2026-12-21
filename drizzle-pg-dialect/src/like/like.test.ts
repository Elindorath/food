import { sql } from 'drizzle-orm'
import { describe, expect, expectTypeOf, it } from 'vitest'

import { distinct } from '../distinct/distinct.ts'
import { databaseReturning, recipe, render } from '../test-utilities.ts'
import { unaccent } from '../unaccent/unaccent.ts'

import { containsPattern, ilike, like, notIlike, notLike, startsWithPattern } from './like.ts'

describe(like, () => {
  describe.each([
    { operator: like, text: 'like' },
    { operator: notLike, text: 'not like' },
    { operator: ilike, text: 'ilike' },
    { operator: notIlike, text: 'not ilike' },
  ])('$text', ({ operator, text }) => {
    it.for([
      {
        name: 'a pattern',
        expression: operator(recipe.title, 'pie%'),
        parameters: ['pie%'],
        sql: `"recipe"."title" ${text} $1`,
      },
      {
        name: 'a pattern expression',
        expression: operator(unaccent(recipe.title), unaccent(containsPattern('pie'))),
        parameters: ['%pie%'],
        sql: `unaccent("recipe"."title") ${text} unaccent($1)`,
      },
      {
        name: 'a column pattern',
        expression: operator(recipe.title, recipe.subtitle),
        parameters: [],
        sql: `"recipe"."title" ${text} "recipe"."subtitle"`,
      },
    ])('should render $name', ({ expression, parameters, sql: query }) => {
      expect(render(expression)).toStrictEqual({ parameters, text: query })
    })

    it('should type the match as null when an operand can be', async () => {
      expect.assertions(1)

      const rows = await databaseReturning([[null, true]])
        .select({ subtitle: operator(recipe.subtitle, 'a%'), title: operator(recipe.title, 'a%') })
        .from(recipe)

      expectTypeOf<typeof rows>().toEqualTypeOf<Array<{ subtitle: boolean | null; title: boolean; }>>()

      expect(rows).toStrictEqual([{ subtitle: null, title: true }])
    })

    it('should only accept text operands', () => {
    // Never called: `yarn type-check` fails if one of them compiles.
      const invalidCalls = [
        () => {
        // @ts-expect-error: TS2345 because a number isn't text
          return operator(recipe.authorId, 'a%')
        },
        () => {
        // @ts-expect-error: TS2345 because a number isn't text
          return operator(recipe.title, recipe.authorId)
        },
        () => {
        // @ts-expect-error: TS2345 because a number isn't text
          return operator(recipe.title, sql<number>`1`)
        },
        () => {
        // @ts-expect-error: TS2345 because DISTINCT is only for aggregates
          return operator(distinct(recipe.title), 'a%')
        },
      ]

      expect(invalidCalls).toHaveLength(4)
    })
  })

  describe(containsPattern, () => {
    it.for([
      { pattern: '%pie%', text: 'pie' },
      { pattern: '%100\\%%', text: '100%' },
      { pattern: '%short\\_crust%', text: 'short_crust' },
      { pattern: '%a\\\\b%', text: 'a\\b' },
      { pattern: '%%', text: '' },
    ])('should escape $text', ({ pattern, text }) => {
      expect(containsPattern(text)).toBe(pattern)
    })
  })

  describe(startsWithPattern, () => {
    it.for([
      { pattern: 'pie%', text: 'pie' },
      { pattern: '100\\%%', text: '100%' },
      { pattern: 'short\\_crust%', text: 'short_crust' },
      { pattern: 'a\\\\b%', text: 'a\\b' },
      { pattern: '%', text: '' },
    ])('should escape $text', ({ pattern, text }) => {
      expect(startsWithPattern(text)).toBe(pattern)
    })
  })
})
