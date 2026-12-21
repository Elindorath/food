import { sql } from 'drizzle-orm'
import { describe, expect, expectTypeOf, it } from 'vitest'

import { desc } from '../asc-desc/asc-desc.ts'
import { eq } from '../comparison/comparison.ts'
import { distinct } from '../distinct/distinct.ts'
import type { Distinct } from '../distinct/distinct.ts'
import { valueDecoder } from '../expression/expression.ts'
import { isNull } from '../is-null/is-null.ts'
import { and } from '../logical/logical.ts'
import { databaseReturning, recipe, render } from '../test-utilities.ts'

import { arrayAggregate } from './aggregate.ts'

import type { SQL, SQLWrapper } from 'drizzle-orm'

import type {
  AggregateSQL,
  ArrayDecoding,
  DistinctAggregateSQL,
} from './aggregate.ts'

const decoding: ArrayDecoding = {
  elementDecoder: valueDecoder,
  parse: (text) => {
    return text.split(',')
  },
}

type SomeAggResult = SQL<unknown[] | null>

/** Narrowed as `arrayAgg` and `jsonAgg` do with their overloads. */
function someAgg(expression: SQLWrapper, decodingOf?: ArrayDecoding): AggregateSQL<SomeAggResult>
function someAgg(
  expression: SQLWrapper,
  decodingOf = decoding
): AggregateSQL<SomeAggResult> | DistinctAggregateSQL<SomeAggResult> {
  return arrayAggregate('some_agg', expression, decodingOf)
}

function someDistinctAgg(expression: Distinct): DistinctAggregateSQL<SomeAggResult> {
  return arrayAggregate('some_agg', expression, decoding)
}

describe(arrayAggregate, () => {
  describe('rendered SQL', () => {
    it.for([
      {
        name: 'fn(expression)',
        expression: someAgg(recipe.title),
        parameters: [],
        text: 'some_agg("recipe"."title")',
      },
      {
        name: 'fn(DISTINCT expression)',
        expression: someDistinctAgg(distinct(recipe.title)),
        parameters: [],
        text: 'some_agg(distinct "recipe"."title")',
      },
      {
        name: 'fn(DISTINCT expression ORDER BY ...)',
        expression: someDistinctAgg(distinct(recipe.title)).orderBy(desc(recipe.title)),
        parameters: [],
        text: 'some_agg(distinct "recipe"."title" order by "recipe"."title" desc)',
      },
      {
        name: 'fn(expression ORDER BY several expressions)',
        expression: someAgg(recipe.title).orderBy(
          desc(recipe.createdAt),
          recipe.id
        ),
        parameters: [],
        text: 'some_agg("recipe"."title" order by "recipe"."created_at" desc, "recipe"."id")',
      },
      {
        name: 'FILTER',
        expression: someAgg(recipe.title).filter(
          eq(recipe.authorId, 3)
        ),
        parameters: [3],
        text: 'some_agg("recipe"."title") filter (where "recipe"."author_id" = $1)',
      },
      {
        name: 'no FILTER for an empty and()',
        expression: someAgg(recipe.title).filter(
          and()
        ),
        parameters: [],
        text: 'some_agg("recipe"."title")',
      },
      {
        name: 'ORDER BY then FILTER',
        expression: someAgg(recipe.title)
          .orderBy(recipe.createdAt)
          .filter(isNull(recipe.deletedAt)),
        parameters: [],
        text: 'some_agg("recipe"."title" order by "recipe"."created_at") filter (where "recipe"."deleted_at" is null)',
      },
      {
        name: 'FILTER on DISTINCT',
        expression: someDistinctAgg(distinct(recipe.title)).filter(isNull(recipe.deletedAt)),
        parameters: [],
        text: 'some_agg(distinct "recipe"."title") filter (where "recipe"."deleted_at" is null)',
      },
      {
        name: 'OVER (PARTITION BY ... ORDER BY ...)',
        expression: someAgg(recipe.title).over(
          (w) => {
            return w.partitionBy(recipe.authorId).orderBy(recipe.createdAt)
          }
        ),
        parameters: [],
        text: 'some_agg("recipe"."title") over (partition by "recipe"."author_id" order by "recipe"."created_at")',
      },
      {
        name: 'FILTER then OVER window_name',
        expression: someAgg(recipe.title)
          .filter(eq(recipe.authorId, 3))
          .over('w'),
        parameters: [3],
        text: 'some_agg("recipe"."title") filter (where "recipe"."author_id" = $1) over "w"',
      },
    ])('should render $name', ({ expression, parameters, text }) => {
      expect(render(expression)).toStrictEqual({ parameters, text })
    })

    it('should return a new expression for each clause', () => {
      const base = someAgg(recipe.title)
      const clauses = [base.orderBy(recipe.id), base.filter(eq(recipe.id, 1)), base.over()]

      expect(clauses).not.toContain(base)
      expect(render(base).text).toBe('some_agg("recipe"."title")')
    })
  })

  describe('result', () => {
    it('should decode non-null column elements with the column decoder, whichever clauses follow', async () => {
      expect.assertions(1)

      const rows = await databaseReturning([
        [
          ['2024-01-02 00:00:00'],
          ['2024-01-03 00:00:00'],
          ['2024-01-01 10:00:00', null],
          ['2024-01-04 00:00:00'],
        ],
      ])
        .select({
          distinctOrdered: someDistinctAgg(distinct(recipe.createdAt)).orderBy(recipe.createdAt),
          orderedFiltered: someAgg(recipe.createdAt)
            .orderBy(recipe.id)
            .filter(eq(recipe.id, 1)),
          plain: someAgg(recipe.deletedAt),
          window: someAgg(recipe.createdAt).over(),
        })
        .from(recipe)

      expect(rows).toStrictEqual([
        {
          distinctOrdered: [new Date('2024-01-02T00:00:00Z')],
          orderedFiltered: [new Date('2024-01-03T00:00:00Z')],
          plain: [new Date('2024-01-01T10:00:00Z'), null],
          window: [new Date('2024-01-04T00:00:00Z')],
        },
      ])
    })

    it('should decode elements with the decoder elementDecoder gives the aggregated expression', async () => {
      expect.assertions(1)

      const createdAtOnly: ArrayDecoding = {
        ...decoding,
        elementDecoder: (expression) => {
          return expression === recipe.createdAt
            ? valueDecoder(expression)
            : (value) => {
                return value
              }
        },
      }
      const rows = await databaseReturning([
        [['2024-01-01 10:00:00'], ['2024-01-01 10:00:00'], ['3']],
      ])
        .select({
          excluded: someAgg(recipe.deletedAt, createdAtOnly),
          included: someAgg(recipe.createdAt, createdAtOnly),
          mapped: someAgg(sql`${recipe.authorId}`.mapWith(Number)),
        })
        .from(recipe)

      expect(rows).toStrictEqual([
        {
          excluded: ['2024-01-01 10:00:00'],
          included: [new Date('2024-01-01T10:00:00Z')],
          mapped: [3],
        },
      ])
    })

    it('should parse text with parse before decoding the elements', async () => {
      expect.assertions(1)

      const rows = await databaseReturning([['1,2']])
        .select({ ids: someAgg(recipe.price) })
        .from(recipe)

      expect(rows).toStrictEqual([{ ids: ['1', '2'] }])
    })

    it('should return null when no row is aggregated', async () => {
      expect.assertions(1)

      const rows = await databaseReturning([[null]])
        .select({ titles: someAgg(recipe.title) })
        .from(recipe)

      expect(rows).toStrictEqual([{ titles: null }])
    })
  })

  describe('typing', () => {
    it('should reject at compile time the clauses PostgreSQL forbids', () => {
      const aggregate = someAgg(recipe.id)
      const distinctAggregate = someDistinctAgg(distinct(recipe.id))

      // Never called: `yarn type-check` fails if one of them compiles.
      const invalidCalls = [
        () => {
          // @ts-expect-error: TS2555 because ORDER BY needs an expression
          aggregate.orderBy()
        },
      ]

      // DISTINCT isn't implemented for window functions
      expectTypeOf(distinctAggregate).not.toHaveProperty('over')
      // Aggregate ORDER BY isn't implemented for window functions
      expectTypeOf(aggregate.orderBy(recipe.id)).not.toHaveProperty('over')
      // ORDER BY comes before FILTER
      expectTypeOf(aggregate.filter(isNull(recipe.deletedAt))).not.toHaveProperty('orderBy')
      // A single ORDER BY clause
      expectTypeOf(aggregate.orderBy(recipe.id)).not.toHaveProperty('orderBy')
      // A single FILTER clause
      expectTypeOf(aggregate.filter(isNull(recipe.deletedAt))).not.toHaveProperty('filter')
      // FILTER comes before OVER
      expectTypeOf(aggregate.over()).not.toHaveProperty('filter')

      expect(invalidCalls).toHaveLength(1)
    })
  })
})
