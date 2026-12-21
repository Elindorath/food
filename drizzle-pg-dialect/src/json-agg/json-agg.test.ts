import { sql } from 'drizzle-orm'
import { describe, expect, expectTypeOf, it } from 'vitest'

import { coalesce } from '../coalesce/coalesce.ts'
import { distinct } from '../distinct/distinct.ts'
import { databaseReturning, recipe, render } from '../test-utilities.ts'

import { emptyJsonArray, jsonAgg, jsonbAgg } from './json-agg.ts'

describe(jsonAgg, () => {
  describe.each([
    { name: 'json_agg', jsonArrayAgg: jsonAgg },
    { name: 'jsonb_agg', jsonArrayAgg: jsonbAgg },
  ])('$name', ({ name, jsonArrayAgg }) => {
    describe('rendered SQL', () => {
      it.for([
        {
          name: 'fn(expression)',
          expression: jsonArrayAgg(recipe.title),
          text: `${name}("recipe"."title")`,
        },
        {
          name: 'fn(row)',
          expression: jsonArrayAgg(sql`(${recipe.id}, ${recipe.title})`),
          text: `${name}(("recipe"."id", "recipe"."title"))`,
        },
        {
          name: 'fn(json_build_object(...))',
          expression: jsonArrayAgg(
            sql`json_build_object('id', ${recipe.id}, 'title', ${recipe.title})`
          ),
          text: `${name}(json_build_object('id', "recipe"."id", 'title', "recipe"."title"))`,
        },
        {
          name: 'fn(DISTINCT expression)',
          expression: jsonArrayAgg(distinct(recipe.title)),
          text: `${name}(distinct "recipe"."title")`,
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
            ['2024-01-01T10:00:00.123456', null],
            ['Light', null],
            [{ spicy: true }, '123', null],
            ['happy', null],
            [1.5, null, 2],
            [['a', 'b'], ['c']],
            ['Soup', 'Salad'],
            [{ id: 1 }],
            [1, 2],
          ],
        ])
          .select({
            authorIds: jsonArrayAgg(recipe.authorId),
            deletedAts: jsonArrayAgg(recipe.deletedAt),
            distinctSubtitles: jsonArrayAgg(distinct(recipe.subtitle)),
            metadata: jsonArrayAgg(recipe.metadata),
            moods: jsonArrayAgg(recipe.mood),
            prices: jsonArrayAgg(recipe.price),
            tags: jsonArrayAgg(recipe.tags),
            titles: jsonArrayAgg(recipe.title),
            typedSql: jsonArrayAgg(
              sql<{ id: number; }>`json_build_object('id', ${recipe.id})`
            ),
            untypedSql: jsonArrayAgg(sql`${recipe.id}`),
          })
          .from(recipe)

        expectTypeOf<typeof rows>().toEqualTypeOf<Array<{
          authorIds: Array<number | null> | null;
          deletedAts: Array<Date | null> | null;
          distinctSubtitles: Array<string | null> | null;
          metadata: unknown[] | null;
          moods: Array<'happy' | 'sad' | null> | null;
          prices: Array<string | null> | null;
          tags: string[][] | null;
          titles: string[] | null;
          typedSql: Array<{ id: number; }> | null;
          untypedSql: unknown[] | null;
        }>>()

        expect(rows).toStrictEqual([
          {
            authorIds: [1, null, 3],
            deletedAts: [new Date('2024-01-01T10:00:00.123Z'), null],
            distinctSubtitles: ['Light', null],
            metadata: [{ spicy: true }, '123', null],
            moods: ['happy', null],
            prices: ['1.5', null, '2'],
            tags: [['a', 'b'], ['c']],
            titles: ['Soup', 'Salad'],
            typedSql: [{ id: 1 }],
            untypedSql: [1, 2],
          },
        ])
      })

      it('should parse JSON delivered as text', async () => {
        expect.assertions(1)

        const rows = await databaseReturning([['["Soup",null]']])
          .select({ subtitles: jsonArrayAgg(recipe.subtitle) })
          .from(recipe)

        expect(rows).toStrictEqual([{ subtitles: ['Soup', null] }])
      })
    })

    describe('typing', () => {
      it('should only offer OVER without DISTINCT', () => {
        expectTypeOf(jsonArrayAgg(recipe.id)).toHaveProperty('over')
        // DISTINCT isn't implemented for window functions
        expectTypeOf(jsonArrayAgg(distinct(recipe.id))).not.toHaveProperty('over')
      })
    })
  })

  describe('emptyJsonArray', () => {
    it('should replace the NULL of an aggregate of no row', async () => {
      expect.assertions(2)

      const titles = coalesce(jsonAgg(recipe.title), emptyJsonArray)
      const rows = await databaseReturning([['[]']])
        .select({ titles })
        .from(recipe)

      expectTypeOf<typeof rows>().toEqualTypeOf<Array<{ titles: never[] | string[]; }>>()

      expect(render(titles).text).toBe(`coalesce(json_agg("recipe"."title"), '[]')`)
      expect(rows).toStrictEqual([{ titles: [] }])
    })
  })
})
