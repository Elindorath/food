import { sql } from 'drizzle-orm'
import { describe, expect, expectTypeOf, it } from 'vitest'

import { distinct } from '../distinct/distinct.ts'
import { jsonAgg } from '../json-agg/json-agg.ts'
import { databaseReturning, event, recipe, render } from '../test-utilities.ts'

import { jsonBuildObject } from './json-build-object.ts'

describe(jsonBuildObject, () => {
  describe('rendered SQL', () => {
    it.for([
      {
        name: 'keys and values',
        expression: jsonBuildObject({ id: recipe.id, title: recipe.title }),
        text: `json_build_object('id', "recipe"."id", 'title', "recipe"."title")`,
      },
      {
        name: 'a key with a quote',
        expression: jsonBuildObject({ "author's": recipe.authorId }),
        text: `json_build_object('author''s', "recipe"."author_id")`,
      },
      {
        name: 'no key',
        expression: jsonBuildObject({}),
        text: 'json_build_object()',
      },
    ])('should render $name', ({ expression, text }) => {
      expect(render(expression)).toStrictEqual({ parameters: [], text })
    })
  })

  describe('result', () => {
    it('should decode and type values as their expressions', async () => {
      expect.assertions(1)

      const rows = await databaseReturning([
        [
          {
            count: 3,
            createdAt: '2024-01-01T10:00:00',
            day: null,
            length: '01:30:00',
            metadata: '123',
            nested: { day: '2024-01-02' },
            price: 1.5,
            startsAt: '2024-01-01T10:00:00+00:00',
            tags: ['a', 'b'],
          },
        ],
      ])
        .select({
          object: jsonBuildObject({
            count: sql`count(*)`.mapWith(String),
            createdAt: recipe.createdAt,
            day: event.day,
            length: event.length,
            metadata: recipe.metadata,
            nested: jsonBuildObject({ day: event.day }),
            price: recipe.price,
            startsAt: event.startsAt,
            tags: recipe.tags,
          }),
        })
        .from(recipe)

      expectTypeOf<typeof rows>().toEqualTypeOf<Array<{
        object: {
          count: string;
          createdAt: Date;
          day: Temporal.PlainDate | null;
          length: Temporal.Duration | null;
          metadata: unknown;
          nested: { day: Temporal.PlainDate | null; };
          price: string | null;
          startsAt: Temporal.Instant;
          tags: string[];
        };
      }>>()

      expect(rows).toStrictEqual([
        {
          object: {
            count: '3',
            createdAt: new Date('2024-01-01T10:00:00Z'),
            day: null,
            length: Temporal.Duration.from('PT1H30M'),
            metadata: '123',
            nested: { day: Temporal.PlainDate.from('2024-01-02') },
            price: '1.5',
            startsAt: Temporal.Instant.from('2024-01-01T10:00:00Z'),
            tags: ['a', 'b'],
          },
        },
      ])
    })

    it('should decode numbers of the JSON text without loss', async () => {
      expect.assertions(2)

      const rows = await databaseReturning([
        ['{"quantity" : 12345678901234567890.123, "price" : 0.10000000000000000001, "count" : 9007199254740993}'],
      ])
        .select({
          object: jsonBuildObject({
            count: sql`count(*)`.mapWith(BigInt),
            price: recipe.price,
            quantity: event.quantity,
          }),
        })
        .from(event)

      expect(rows[0]?.object.quantity?.toFixed()).toBe('12345678901234567890.123')
      expect(rows[0]?.object).toMatchObject({ count: 9_007_199_254_740_993n, price: '0.10000000000000000001' })
    })

    it('should read numbers of JSON columns and of SQL expressions without a decoder as JSON.parse does', async () => {
      expect.assertions(1)

      const rows = await databaseReturning([
        ['{"metadata" : {"id" : 9007199254740993}, "raw" : 9007199254740993, "objects" : [{"id" : 9007199254740993}]}'],
      ])
        .select({
          object: jsonBuildObject({
            metadata: recipe.metadata,
            objects: jsonAgg(recipe.metadata),
            raw: sql`count(*)`,
          }),
        })
        .from(recipe)

      expect(rows).toStrictEqual([
        { object: { metadata: { id: 9_007_199_254_740_992 }, objects: [{ id: 9_007_199_254_740_992 }], raw: 9_007_199_254_740_992 } },
      ])
    })

    it('should decode objects aggregated by jsonAgg', async () => {
      expect.assertions(1)

      const rows = await databaseReturning([
        [[{ createdAt: '2024-01-01T10:00:00', day: '2024-01-02' }]],
      ])
        .select({
          objects: jsonAgg(
            jsonBuildObject({ createdAt: recipe.createdAt, day: event.day })
          ),
        })
        .from(recipe)

      expectTypeOf<typeof rows>().toEqualTypeOf<Array<{
        objects: Array<{
          createdAt: Date;
          day: Temporal.PlainDate | null;
        }> | null;
      }>>()

      expect(rows).toStrictEqual([
        {
          objects: [
            {
              createdAt: new Date('2024-01-01T10:00:00Z'),
              day: Temporal.PlainDate.from('2024-01-02'),
            },
          ],
        },
      ])
    })
  })

  describe('typing', () => {
    it('should only accept SQL expressions outside distinct()', () => {
      // Never called: `yarn type-check` fails if one of them compiles.
      const invalidCalls = [
        () => {
          // @ts-expect-error: TS2322 because PostgreSQL can't infer the type of a parameter
          return jsonBuildObject({ id: 3 })
        },
        () => {
          // @ts-expect-error: TS2322 because DISTINCT is only for aggregates
          return jsonBuildObject({ id: distinct(recipe.id) })
        },
      ]

      expect(invalidCalls).toHaveLength(2)
    })
  })
})
