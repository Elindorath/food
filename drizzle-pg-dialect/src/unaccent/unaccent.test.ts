import { sql } from 'drizzle-orm'
import { describe, expect, expectTypeOf, it } from 'vitest'

import { distinct } from '../distinct/distinct.ts'
import { ilike } from '../like/like.ts'
import { databaseReturning, event, recipe, render } from '../test-utilities.ts'

import { unaccent } from './unaccent.ts'

describe(unaccent, () => {
  describe('rendered SQL', () => {
    it.for([
      {
        name: 'a column',
        expression: unaccent(recipe.title),
        parameters: [],
        text: 'unaccent("recipe"."title")',
      },
      {
        name: 'a string',
        expression: unaccent('Jalapeño poppers'),
        parameters: ['Jalapeño poppers'],
        text: 'unaccent($1)',
      },
      {
        name: 'a comparison of both sides',
        expression: ilike(unaccent(recipe.title), unaccent('%jalapeño%')),
        parameters: ['%jalapeño%'],
        text: 'unaccent("recipe"."title") ilike unaccent($1)',
      },
    ])('should render $name', ({ expression, parameters, text }) => {
      expect(render(expression)).toStrictEqual({ parameters, text })
    })
  })

  describe('result', () => {
    it('should type the text from the argument', async () => {
      expect.assertions(1)

      const rows = await databaseReturning([
        ['Cafe', null, 'Europe/Paris', 'Jalapeno poppers'],
      ])
        .select({
          string: unaccent('Café'),
          subtitle: unaccent(recipe.subtitle),
          timeZone: unaccent(event.timeZone),
          title: unaccent(recipe.title),
        })
        .from(recipe)

      expectTypeOf<typeof rows>().toEqualTypeOf<Array<{
        string: string;
        subtitle: string | null;
        timeZone: string | null;
        title: string;
      }>>()

      expect(rows).toStrictEqual([
        {
          string: 'Cafe',
          subtitle: null,
          timeZone: 'Europe/Paris',
          title: 'Jalapeno poppers',
        },
      ])
    })
  })

  describe('typing', () => {
    it('should only accept text', () => {
      const textExpressions = [
        unaccent(recipe.title),
        unaccent(event.timeZone),
        unaccent('Café'),
        unaccent(sql<string>`${recipe.title} || 'é'`),
        unaccent(sql`${recipe.title} || 'é'`),
      ]
      // Never called: `yarn type-check` fails if one of them compiles.
      const invalidCalls = [
        () => {
          // @ts-expect-error: TS2769 because integers aren't text
          return unaccent(recipe.authorId)
        },
        () => {
          // @ts-expect-error: TS2769 because PostgreSQL doesn't cast enums to text implicitly
          return unaccent(recipe.mood)
        },
        () => {
          // @ts-expect-error: TS2769 because timestamps aren't text
          return unaccent(recipe.createdAt)
        },
        () => {
          // @ts-expect-error: TS2769 because numbers aren't text
          return unaccent(sql<number>`1`)
        },
        () => {
          // @ts-expect-error: TS2769 because numbers aren't text
          return unaccent(3)
        },
        () => {
          // @ts-expect-error: TS2769 because DISTINCT is only for aggregates
          return unaccent(distinct(recipe.title))
        },
      ]

      expect(textExpressions).toHaveLength(5)
      expect(invalidCalls).toHaveLength(6)
    })
  })
})
