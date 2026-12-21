import { sql } from 'drizzle-orm'
import { describe, expect, expectTypeOf, it } from 'vitest'

import { eq } from '../comparison/comparison.ts'
import { distinct } from '../distinct/distinct.ts'
import { databaseReturning, recipe, render } from '../test-utilities.ts'

import { jsonbObjectAgg, jsonObjectAgg } from './json-object-agg.ts'

describe.each([
  { name: 'json_object_agg', objectAgg: jsonObjectAgg },
  { name: 'jsonb_object_agg', objectAgg: jsonbObjectAgg },
])('$name', ({ name, objectAgg }) => {
  describe('rendered SQL', () => {
    it.for([
      {
        name: 'fn(key, value)',
        expression: objectAgg(recipe.title, recipe.price),
        parameters: [],
        text: `${name}("recipe"."title", "recipe"."price")`,
      },
      {
        name: 'fn(key, value ORDER BY ...)',
        expression: objectAgg(recipe.id, recipe.title).orderBy(
          recipe.createdAt
        ),
        parameters: [],
        text: `${name}("recipe"."id", "recipe"."title" order by "recipe"."created_at")`,
      },
      {
        name: 'FILTER then OVER',
        expression: objectAgg(recipe.title, recipe.price)
          .filter(eq(recipe.authorId, 3))
          .over((w) => {
            return w.partitionBy(recipe.authorId)
          }),
        parameters: [3],
        text: `${name}("recipe"."title", "recipe"."price") filter (where "recipe"."author_id" = $1) over (partition by "recipe"."author_id")`,
      },
    ])('should render $name', ({ expression, parameters, text }) => {
      expect(render(expression)).toStrictEqual({ parameters, text })
    })
  })

  describe('result', () => {
    it('should decode and type values from the value expression', async () => {
      expect.assertions(1)

      const rows = await databaseReturning([
        [
          { salad: null, soup: '2024-01-01T10:00:00.123456' },
          { salad: '123', soup: { spicy: true } },
          { salad: null, soup: 1.5 },
          '{"soup":"Light","soup":"Heavy"}',
          { soup: { id: 1 } },
          { 1: 'soup' },
        ],
      ])
        .select({
          deletedAts: objectAgg(recipe.title, recipe.deletedAt),
          metadata: objectAgg(recipe.title, recipe.metadata).over(),
          prices: objectAgg(recipe.title, recipe.price).orderBy(recipe.id),
          text: objectAgg(recipe.title, recipe.subtitle),
          typedSql: objectAgg(
            recipe.title,
            sql<{ id: number; }>`json_build_object('id', ${recipe.id})`
          ),
          untypedSql: objectAgg(recipe.id, sql`${recipe.title}`),
        })
        .from(recipe)

      expectTypeOf<typeof rows>().toEqualTypeOf<Array<{
        deletedAts: { [key: string]: Date | null; } | null;
        metadata: { [key: string]: unknown; } | null;
        prices: { [key: string]: string | null; } | null;
        text: { [key: string]: string | null; } | null;
        typedSql: { [key: string]: { id: number; }; } | null;
        untypedSql: { [key: string]: unknown; } | null;
      }>>()

      expect(rows).toStrictEqual([
        {
          deletedAts: { salad: null, soup: new Date('2024-01-01T10:00:00.123Z') },
          metadata: { salad: '123', soup: { spicy: true } },
          prices: { salad: null, soup: '1.5' },
          text: { soup: 'Heavy' },
          typedSql: { soup: { id: 1 } },
          untypedSql: { 1: 'soup' },
        },
      ])
    })

    it('should return null when no row is aggregated', async () => {
      expect.assertions(1)

      const rows = await databaseReturning([[null]])
        .select({ titles: objectAgg(recipe.id, recipe.title) })
        .from(recipe)

      expect(rows).toStrictEqual([{ titles: null }])
    })
  })

  describe('typing', () => {
    it('should only accept scalar keys, and no DISTINCT', () => {
      const validCalls = [
        objectAgg(recipe.title, recipe.tags),
        objectAgg(recipe.id, recipe.metadata),
        objectAgg(recipe.mood, recipe.price),
        objectAgg(recipe.createdAt, recipe.title),
        objectAgg(sql<string>`lower(${recipe.title})`, recipe.id),
        objectAgg(sql`${recipe.id}`, recipe.id),
      ]
      // Never called: `yarn type-check` fails if one of them compiles.
      const invalidCalls = [
        () => {
          // @ts-expect-error: TS2345 because keys can't be arrays
          objectAgg(recipe.tags, recipe.id)
        },
        () => {
          // @ts-expect-error: TS2345 because keys can't be JSON
          objectAgg(recipe.metadata, recipe.id)
        },
        () => {
          // @ts-expect-error: TS2345 because keys can't be arrays
          objectAgg(sql<string[]>`${recipe.tags}`, recipe.id)
        },
        () => {
          // @ts-expect-error: TS2345 because no DISTINCT
          objectAgg(distinct(recipe.title), recipe.id)
        },
        () => {
          // @ts-expect-error: TS2345 because no DISTINCT
          objectAgg(recipe.title, distinct(recipe.id))
        },
      ]

      // Aggregate ORDER BY isn't implemented for window functions
      expectTypeOf(objectAgg(recipe.title, recipe.id).orderBy(recipe.id)).not.toHaveProperty('over')

      expect(validCalls).toHaveLength(6)
      expect(invalidCalls).toHaveLength(5)
    })
  })
})
