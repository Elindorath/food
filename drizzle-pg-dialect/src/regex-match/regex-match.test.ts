import { sql } from 'drizzle-orm'
import { describe, expect, expectTypeOf, it } from 'vitest'

import { databaseReturning, recipe, render } from '../test-utilities.ts'
import { unaccent } from '../unaccent/unaccent.ts'

import { regexMatchIgnoringCase, wordStartPattern } from './regex-match.ts'

describe(regexMatchIgnoringCase, () => {
  it.for([
    {
      name: 'a pattern',
      expression: regexMatchIgnoringCase(recipe.title, '^pie'),
      parameters: ['^pie'],
      sql: '"recipe"."title" ~* $1',
    },
    {
      name: 'a pattern expression',
      expression: regexMatchIgnoringCase(unaccent(recipe.title), unaccent(wordStartPattern('pie'))),
      parameters: [String.raw`\mpie`],
      sql: 'unaccent("recipe"."title") ~* unaccent($1)',
    },
  ])('should render $name', ({ expression, parameters, sql: query }) => {
    expect(render(expression)).toStrictEqual({ parameters, text: query })
  })

  it('should type the match as null when an operand can be', async () => {
    expect.assertions(1)

    const rows = await databaseReturning([[null, true]])
      .select({ subtitle: regexMatchIgnoringCase(recipe.subtitle, 'a'), title: regexMatchIgnoringCase(recipe.title, 'a') })
      .from(recipe)

    expectTypeOf<typeof rows>().toEqualTypeOf<Array<{ subtitle: boolean | null; title: boolean; }>>()

    expect(rows).toStrictEqual([{ subtitle: null, title: true }])
  })

  it('should only accept text operands', () => {
    // Never called: `yarn type-check` fails if one of them compiles.
    const invalidCalls = [
      () => {
        // @ts-expect-error: TS2345 because a number isn't text
        return regexMatchIgnoringCase(recipe.authorId, 'a')
      },
      () => {
        // @ts-expect-error: TS2345 because a number isn't text
        return regexMatchIgnoringCase(recipe.title, sql<number>`1`)
      },
    ]

    expect(invalidCalls).toHaveLength(2)
  })

  describe(wordStartPattern, () => {
    it.for([
      { pattern: String.raw`\mtom`, text: 'tom' },
      { pattern: String.raw`\m1\.5`, text: '1.5' },
      { pattern: String.raw`\m\(a\|b\)\*`, text: '(a|b)*' },
      { pattern: String.raw`\ma\\b`, text: String.raw`a\b` },
      { pattern: String.raw`\m\[x\]\{2\}\^\$\?\+`, text: '[x]{2}^$?+' },
    ])('should escape $text', ({ pattern, text }) => {
      expect(wordStartPattern(text)).toBe(pattern)
    })
  })
})
