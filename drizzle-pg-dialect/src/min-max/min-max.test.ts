import { sql } from 'drizzle-orm'
import { boolean, pgTable, uuid } from 'drizzle-orm/pg-core'
import { describe, expect, expectTypeOf, it } from 'vitest'

import { eq } from '../comparison/comparison.ts'
import { distinct } from '../distinct/distinct.ts'
import { isNull } from '../is-null/is-null.ts'
import { databaseReturning, event, recipe, render } from '../test-utilities.ts'

import { max, min } from './min-max.ts'

const task = pgTable('task', {
  id: uuid().primaryKey(),
  done: boolean(),
  flags: boolean().array(),
})

describe.each([
  { name: 'min', extremum: min },
  { name: 'max', extremum: max },
])('$name', ({ name, extremum }) => {
  describe('rendered SQL', () => {
    it('should render the call', () => {
      expect(render(extremum(recipe.createdAt))).toStrictEqual({
        parameters: [],
        text: `${name}("recipe"."created_at")`,
      })
    })

    it('should render FILTER then OVER', () => {
      const expression = extremum(recipe.price)
        .filter(eq(recipe.authorId, 3))
        .over((w) => {
          return w.partitionBy(recipe.authorId)
        })

      expect(render(expression)).toStrictEqual({
        parameters: [3],
        text: `${name}("recipe"."price") filter (where "recipe"."author_id" = $1) over (partition by "recipe"."author_id")`,
      })
    })
  })

  describe('result', () => {
    it('should decode and type the value from the aggregated expression', async () => {
      expect.assertions(1)

      const rows = await databaseReturning([
        [
          3,
          '2024-01-01 10:00:00',
          'happy',
          null,
          '4.50',
          '{a,b}',
          2,
          '1',
          '2024-01-02 00:00:00',
        ],
      ])
        .select({
          authorId: extremum(recipe.authorId),
          createdAt: extremum(recipe.createdAt),
          mood: extremum(recipe.mood),
          none: extremum(recipe.title).filter(isNull(recipe.id)),
          price: extremum(recipe.price),
          tags: extremum(recipe.tags),
          typedSql: extremum(sql<number>`${recipe.id} * 2`),
          untypedSql: extremum(sql`${recipe.id}::text`),
          windowedCreatedAt: extremum(recipe.createdAt).over(),
        })
        .from(recipe)

      expectTypeOf<typeof rows>().toEqualTypeOf<Array<{
        authorId: number | null;
        createdAt: Date | null;
        mood: 'happy' | 'sad' | null;
        none: string | null;
        price: string | null;
        tags: string[] | null;
        typedSql: number | null;
        untypedSql: unknown;
        windowedCreatedAt: Date | null;
      }>>()

      expect(rows).toStrictEqual([
        {
          authorId: 3,
          createdAt: new Date('2024-01-01T10:00:00Z'),
          mood: 'happy',
          none: null,
          price: '4.50',
          tags: ['a', 'b'],
          typedSql: 2,
          untypedSql: '1',
          windowedCreatedAt: new Date('2024-01-02T00:00:00Z'),
        },
      ])
    })

    it('should decode custom columns as the columns do', async () => {
      expect.assertions(1)

      const rows = await databaseReturning([
        ['2024-01-02', '2024-01-01 10:00:00+00', 'Europe/Paris'],
      ])
        .select({
          day: extremum(event.day),
          startsAt: extremum(event.startsAt),
          timeZone: extremum(event.timeZone),
        })
        .from(event)

      expectTypeOf<typeof rows>().toEqualTypeOf<Array<{
        day: Temporal.PlainDate | null;
        startsAt: Temporal.Instant | null;
        timeZone: string | null;
      }>>()

      expect(
        rows.map(({ day, startsAt, timeZone }) => {
          return {
            day: day?.toString(),
            startsAt: startsAt?.toString(),
            timeZone,
          }
        })
      ).toStrictEqual([
        {
          day: '2024-01-02',
          startsAt: '2024-01-01T10:00:00Z',
          timeZone: 'Europe/Paris',
        },
      ])
    })
  })

  describe('typing', () => {
    it('should only accept comparable expressions', () => {
      const comparableExpressions = [
        extremum(recipe.title),
        extremum(recipe.mood),
        extremum(recipe.tags),
        extremum(sql<Date>`now()`),
        extremum(sql<string[]>`${recipe.tags}`),
        extremum(event.startsAt),
        extremum(event.day),
        extremum(event.length),
        extremum(event.timeZone),
        min(event.quantity),
      ]
      // Never called: `yarn type-check` fails if one of them compiles.
      const invalidCalls = [
        () => {
          // @ts-expect-error: TS2345 because booleans have bool_and and bool_or
          extremum(task.done)
        },
        () => {
          // @ts-expect-error: TS2345 because booleans have bool_and and bool_or
          extremum(task.flags)
        },
        () => {
          // @ts-expect-error: TS2345 because UUID has no min nor max
          extremum(task.id)
        },
        () => {
          // @ts-expect-error: TS2345 because jsonb has no min nor max
          extremum(recipe.metadata)
        },
        () => {
          // @ts-expect-error: TS2345 because booleans have bool_and and bool_or
          extremum(sql<boolean>`true`)
        },
        () => {
          // @ts-expect-error: TS2345 because ranges have no min nor max
          extremum(event.period)
        },
        () => {
          // @ts-expect-error: TS2345 because DISTINCT doesn't change the result
          extremum(distinct(recipe.title))
        },
      ]

      // ORDER BY doesn't change the result
      expectTypeOf(extremum(recipe.title)).not.toHaveProperty('orderBy')

      expect(comparableExpressions).toHaveLength(10)
      expect(invalidCalls).toHaveLength(7)
    })
  })
})
