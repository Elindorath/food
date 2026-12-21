import { sql } from 'drizzle-orm'
import { integer, pgTable, text } from 'drizzle-orm/pg-core'
import { describe, expect, expectTypeOf, it } from 'vitest'

import { arrayAgg } from '../array-agg/array-agg.ts'
import { distinct } from '../distinct/distinct.ts'
import { databaseReturning, event, recipe, render } from '../test-utilities.ts'

import { arrayToString } from './array-to-string.ts'

const note = pgTable('note', {
  id: integer().primaryKey(),
  labels: text().array(),
  separator: text(),
  scores: integer().array().notNull(),
})

describe(arrayToString, () => {
  describe('rendered SQL', () => {
    it.for([
      {
        name: 'a delimiter',
        expression: arrayToString(recipe.tags, ', '),
        parameters: [', '],
        text: 'array_to_string("recipe"."tags", $1)',
      },
      {
        name: 'a delimiter and a null string',
        expression: arrayToString(recipe.tags, ', ', '?'),
        parameters: [', ', '?'],
        text: 'array_to_string("recipe"."tags", $1, $2)',
      },
      {
        name: 'expressions',
        expression: arrayToString(note.labels, note.separator, recipe.title),
        parameters: [],
        text: 'array_to_string("note"."labels", "note"."separator", "recipe"."title")',
      },
      {
        name: 'an aggregated array',
        expression: arrayToString(arrayAgg(recipe.title), ', '),
        parameters: [', '],
        text: 'array_to_string(array_agg("recipe"."title"), $1)',
      },
    ])('should render $name', ({ expression, parameters, text: query }) => {
      expect(render(expression)).toStrictEqual({ parameters, text: query })
    })
  })

  describe('result', () => {
    it('should type the text from the arguments', async () => {
      expect.assertions(1)

      const rows = await databaseReturning([
        [null, '1;2', null, 'a, b', 'a, b', 'x'],
      ])
        .select({
          labels: arrayToString(note.labels, ', '),
          scores: arrayToString(note.scores, ';', '?'),
          separator: arrayToString(note.scores, note.separator),
          tags: arrayToString(recipe.tags, ', '),
          titles: arrayToString(arrayAgg(recipe.title), ', '),
          untyped: arrayToString(sql`array['x']`, ', '),
        })
        .from(note)

      expectTypeOf<typeof rows>().toEqualTypeOf<Array<{
        labels: string | null;
        scores: string;
        separator: string | null;
        tags: string;
        titles: string | null;
        untyped: string;
      }>>()

      expect(rows).toStrictEqual([
        {
          labels: null,
          scores: '1;2',
          separator: null,
          tags: 'a, b',
          titles: 'a, b',
          untyped: 'x',
        },
      ])
    })
  })

  describe('typing', () => {
    it('should only accept an array, and text delimiters', () => {
      const validExpressions = [
        arrayToString(recipe.tags, ', '),
        arrayToString(note.scores, ', '),
        arrayToString(sql<number[]>`array[1]`, ', '),
        arrayToString(sql`array[1]`, sql`', '`),
        arrayToString(recipe.tags, note.separator, recipe.title),
      ]
      // Never called: `yarn type-check` fails if one of them compiles.
      const invalidCalls = [
        () => {
          // @ts-expect-error: TS2345 because PostgreSQL can't infer the type of an array parameter
          return arrayToString(['a', 'b'], ', ')
        },
        () => {
          // @ts-expect-error: TS2345 because text isn't an array
          return arrayToString(recipe.title, ', ')
        },
        () => {
          // @ts-expect-error: TS2345 because text isn't an array
          return arrayToString(sql<string>`'a'`, ', ')
        },
        () => {
          // @ts-expect-error: TS2345 because a custom column of strings isn't an array
          return arrayToString(event.timeZone, ', ')
        },
        () => {
          // @ts-expect-error: TS2345 because the delimiter is text
          return arrayToString(recipe.tags, recipe.authorId)
        },
        () => {
          // @ts-expect-error: TS2345 because the delimiter is text
          return arrayToString(recipe.tags, 1)
        },
        () => {
          // @ts-expect-error: TS2345 because the null string is text
          return arrayToString(recipe.tags, ', ', recipe.authorId)
        },
        () => {
          // @ts-expect-error: TS2345 because DISTINCT is only for aggregates
          return arrayToString(distinct(recipe.tags), ', ')
        },
      ]

      expect(validExpressions).toHaveLength(5)
      expect(invalidCalls).toHaveLength(8)
    })
  })
})
