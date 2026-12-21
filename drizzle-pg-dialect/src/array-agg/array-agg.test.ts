import { sql } from 'drizzle-orm'
import { describe, expect, expectTypeOf, it } from 'vitest'

import { distinct } from '../distinct/distinct.ts'
import { databaseReturning, recipe, render } from '../test-utilities.ts'

import { arrayAgg } from './array-agg.ts'

describe(arrayAgg, () => {
  describe('rendered SQL', () => {
    it.for([
      {
        name: 'array_agg(expression)',
        expression: arrayAgg(recipe.title),
        text: 'array_agg("recipe"."title")',
      },
      {
        name: 'array_agg(row)',
        expression: arrayAgg(sql`(${recipe.id}, ${recipe.title})`),
        text: 'array_agg(("recipe"."id", "recipe"."title"))',
      },
      {
        name: 'array_agg(array)',
        expression: arrayAgg(recipe.tags),
        text: 'array_agg("recipe"."tags")',
      },
      {
        name: 'array_agg(DISTINCT expression)',
        expression: arrayAgg(distinct(recipe.title)),
        text: 'array_agg(distinct "recipe"."title")',
      },
    ])('should render $name', ({ expression, text }) => {
      expect(render(expression)).toStrictEqual({ parameters: [], text })
    })
  })

  describe('result', () => {
    it('should decode and type elements from the aggregated expression', async () => {
      expect.assertions(1)

      const rows = await databaseReturning([
        [
          [1, null, 3],
          '{"2024-01-01 10:00:00",NULL}',
          ['Light', null],
          '{happy,NULL}',
          '{1.50,NULL,2}',
          [
            ['a', 'b'],
            ['c', 'd'],
          ],
          ['Soup', 'Salad'],
          [1, 2],
          ['1', '2'],
        ],
      ])
        .select({
          authorIds: arrayAgg(recipe.authorId),
          deletedAts: arrayAgg(recipe.deletedAt),
          distinctSubtitles: arrayAgg(distinct(recipe.subtitle)),
          moods: arrayAgg(recipe.mood),
          prices: arrayAgg(recipe.price),
          tags: arrayAgg(recipe.tags),
          titles: arrayAgg(recipe.title),
          typedSql: arrayAgg(sql<number>`${recipe.id} * 2`),
          untypedSql: arrayAgg(sql`${recipe.id}::text`),
        })
        .from(recipe)

      expectTypeOf<typeof rows>().toEqualTypeOf<Array<{
        authorIds: Array<number | null> | null;
        deletedAts: Array<Date | null> | null;
        distinctSubtitles: Array<string | null> | null;
        moods: Array<'happy' | 'sad' | null> | null;
        prices: Array<string | null> | null;
        tags: string[][] | null;
        titles: string[] | null;
        typedSql: number[] | null;
        untypedSql: unknown[] | null;
      }>>()

      expect(rows).toStrictEqual([
        {
          authorIds: [1, null, 3],
          deletedAts: [new Date('2024-01-01T10:00:00Z'), null],
          distinctSubtitles: ['Light', null],
          moods: ['happy', null],
          prices: ['1.50', null, '2'],
          tags: [
            ['a', 'b'],
            ['c', 'd'],
          ],
          titles: ['Soup', 'Salad'],
          typedSql: [1, 2],
          untypedSql: ['1', '2'],
        },
      ])
    })

    it.for([
      { expected: [], literal: '{}' },
      { expected: ['a', null, 'NULL'], literal: '{a,NULL,"NULL"}' },
      {
        expected: ['a,b', '{c}', 'd"e', 'f\\g'],
        literal: String.raw`{"a,b","{c}","d\"e","f\\g"}`,
      },
      {
        expected: [
          ['1', null],
          ['3', '4'],
        ],
        literal: '{{1,NULL},{"3",4}}',
      },
      { expected: ['a', 'b'], literal: '[0:1]={a,b}' },
    ])('should parse the array literal $literal', async ({ expected, literal }) => {
      expect.assertions(1)

      const rows = await databaseReturning([[literal]])
        .select({ values: arrayAgg(sql`value`) })
        .from(recipe)

      expect(rows).toStrictEqual([{ values: expected }])
    })

    it('should reject an unterminated array literal', async () => {
      expect.assertions(1)

      const query = databaseReturning([['{a,"b']])
        .select({ values: arrayAgg(sql`value`) })
        .from(recipe)

      await expect(query).rejects.toThrow(SyntaxError)
    })
  })

  describe('typing', () => {
    it('should only offer OVER without DISTINCT', () => {
      expectTypeOf(arrayAgg(recipe.id)).toHaveProperty('over')
      // DISTINCT isn't implemented for window functions
      expectTypeOf(arrayAgg(distinct(recipe.id))).not.toHaveProperty('over')
    })
  })
})
