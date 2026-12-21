import { sql } from 'drizzle-orm'
import { describe, expect, expectTypeOf, it } from 'vitest'

import { avg } from '../avg/avg.ts'
import { Decimal } from '../columns/decimal-columns.ts'
import { distinct } from '../distinct/distinct.ts'
import { databaseReturning, event, recipe, render } from '../test-utilities.ts'

import { coalesce } from './coalesce.ts'

import type BigNumber from 'bignumber.js'

describe(coalesce, () => {
  describe('rendered SQL', () => {
    it.for([
      {
        name: 'expressions',
        expression: coalesce(recipe.subtitle, recipe.title),
        parameters: [],
        text: 'coalesce("recipe"."subtitle", "recipe"."title")',
      },
      {
        name: 'a value',
        expression: coalesce(recipe.authorId, 0),
        parameters: [0],
        text: 'coalesce("recipe"."author_id", $1)',
      },
      {
        name: 'several fallbacks',
        expression: coalesce(recipe.deletedAt, recipe.createdAt, sql`now()`),
        parameters: [],
        text: 'coalesce("recipe"."deleted_at", "recipe"."created_at", now())',
      },
    ])('should render $name', ({ expression, parameters, text }) => {
      expect(render(expression)).toStrictEqual({ parameters, text })
    })

    it('should encode values as the column of the expression encodes them', () => {
      const expression = coalesce(
        event.day,
        Temporal.PlainDate.from('2024-01-02')
      )

      expect(render(expression).parameters).toStrictEqual(['2024-01-02'])
    })
  })

  describe('result', () => {
    it('should decode values as the expression and type them from the arguments', async () => {
      expect.assertions(1)

      const rows = await databaseReturning([
        [3, '2024-01-02', '2024-01-01 10:00:00', 'sad', null, '4.5', 'Soup', null],
      ])
        .select({
          authorId: coalesce(recipe.authorId, 0),
          day: coalesce(event.day, Temporal.PlainDate.from('2024-01-02')),
          lastChange: coalesce(recipe.deletedAt, recipe.createdAt),
          mood: coalesce(recipe.mood, 'happy'),
          nullable: coalesce(recipe.subtitle, sql<string | null>`null`),
          rating: coalesce(avg(recipe.authorId), new Decimal(0)),
          title: coalesce(recipe.subtitle, recipe.title, sql`'unused'`),
          untyped: coalesce(sql`null`, recipe.title),
        })
        .from(recipe)

      expectTypeOf<typeof rows>().toEqualTypeOf<Array<{
        authorId: number;
        day: Temporal.PlainDate;
        lastChange: Date;
        mood: 'happy' | 'sad';
        nullable: string | null;
        rating: BigNumber;
        title: string;
        untyped: unknown;
      }>>()

      expect(rows).toStrictEqual([
        {
          authorId: 3,
          day: Temporal.PlainDate.from('2024-01-02'),
          lastChange: new Date('2024-01-01T10:00:00Z'),
          mood: 'sad',
          nullable: null,
          rating: new Decimal('4.5'),
          title: 'Soup',
          untyped: null,
        },
      ])
    })
  })

  describe('typing', () => {
    it('should only accept fallbacks of the type of the expression', () => {
      const validExpressions = [
        coalesce(recipe.subtitle, recipe.title),
        coalesce(recipe.subtitle, 'Untitled'),
        coalesce(recipe.mood, 'happy'),
        coalesce(recipe.authorId, sql<number>`0`),
        coalesce(recipe.authorId, sql`0`),
        coalesce(sql`null`, 3),
        coalesce(recipe.tags, ['vegan']),
      ]
      // Never called: `yarn type-check` fails if one of them compiles.
      const invalidCalls = [
        () => {
          // @ts-expect-error: TS2345 because a number isn't text
          return coalesce(recipe.subtitle, 3)
        },
        () => {
          // @ts-expect-error: TS2345 because the value isn't one of the enum
          return coalesce(recipe.mood, 'angry')
        },
        () => {
          // @ts-expect-error: TS2345 because a timestamp isn't text
          return coalesce(recipe.subtitle, recipe.createdAt)
        },
        () => {
          // @ts-expect-error: TS2345 because a NULL fallback changes nothing
          return coalesce(recipe.subtitle, null)
        },
        () => {
          // @ts-expect-error: TS2555 because coalesce needs a fallback
          return coalesce(recipe.subtitle)
        },
        () => {
          // @ts-expect-error: TS2345 because DISTINCT is only for aggregates
          return coalesce(distinct(recipe.subtitle), 'Untitled')
        },
        () => {
          // @ts-expect-error: TS2345 because DISTINCT is only for aggregates
          return coalesce(recipe.subtitle, distinct(recipe.title))
        },
      ]

      expect(validExpressions).toHaveLength(7)
      expect(invalidCalls).toHaveLength(7)
    })
  })
})
