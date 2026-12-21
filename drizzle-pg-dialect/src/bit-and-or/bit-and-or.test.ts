import { sql } from 'drizzle-orm'
import { bigint, bit, boolean, integer, pgTable } from 'drizzle-orm/pg-core'
import { describe, expect, expectTypeOf, it } from 'vitest'

import { eq } from '../comparison/comparison.ts'
import { distinct } from '../distinct/distinct.ts'
import { isNull } from '../is-null/is-null.ts'
import { databaseReturning, recipe, render } from '../test-utilities.ts'

import { bitAnd, bitOr } from './bit-and-or.ts'

const member = pgTable('member', {
  id: integer().primaryKey(),
  permissions: integer(),
  quota: bigint({ mode: 'bigint' }),
  flags: bit({ dimensions: 4 }),
  active: boolean(),
})

describe.each([
  { name: 'bit_and', bitAggregate: bitAnd },
  { name: 'bit_or', bitAggregate: bitOr },
])('$name', ({ name, bitAggregate }) => {
  describe('rendered SQL', () => {
    it('should render the call', () => {
      expect(render(bitAggregate(member.permissions))).toStrictEqual({
        parameters: [],
        text: `${name}("member"."permissions")`,
      })
    })

    it('should render FILTER then OVER', () => {
      const expression = bitAggregate(member.permissions)
        .filter(eq(member.active, true))
        .over((w) => {
          return w.partitionBy(member.id)
        })

      expect(render(expression)).toStrictEqual({
        parameters: [true],
        text: `${name}("member"."permissions") filter (where "member"."active" = $1) over (partition by "member"."id")`,
      })
    })
  })

  describe('result', () => {
    it('should decode and type the value from the aggregated expression', async () => {
      expect.assertions(1)

      const rows = await databaseReturning([
        ['0010', null, 6, '9007199254740993', 4],
      ])
        .select({
          flags: bitAggregate(member.flags),
          none: bitAggregate(member.permissions).filter(isNull(member.id)),
          permissions: bitAggregate(member.permissions),
          quota: bitAggregate(member.quota),
          windowed: bitAggregate(member.permissions).over(),
        })
        .from(member)

      expectTypeOf<typeof rows>().toEqualTypeOf<Array<{
        flags: string | null;
        none: number | null;
        permissions: number | null;
        quota: bigint | null;
        windowed: number | null;
      }>>()

      expect(rows).toStrictEqual([
        {
          flags: '0010',
          none: null,
          permissions: 6,
          quota: 9_007_199_254_740_993n,
          windowed: 4,
        },
      ])
    })
  })

  describe('typing', () => {
    it('should only accept integers and bit strings', () => {
      const bitExpressions = [
        bitAggregate(member.permissions),
        bitAggregate(member.quota),
        bitAggregate(member.flags),
        bitAggregate(sql<number>`${member.permissions} | 1`),
        bitAggregate(sql`${member.permissions} | 1`),
      ]
      // Never called: `yarn type-check` fails if one of them compiles.
      const invalidCalls = [
        () => {
          // @ts-expect-error: TS2345 because numeric has no bitwise aggregate
          bitAggregate(recipe.price)
        },
        () => {
          // @ts-expect-error: TS2345 because text has no bitwise aggregate
          bitAggregate(recipe.title)
        },
        () => {
          // @ts-expect-error: TS2345 because booleans have bool_and and bool_or
          bitAggregate(member.active)
        },
        () => {
          // @ts-expect-error: TS2345 because booleans have bool_and and bool_or
          bitAggregate(sql<boolean>`true`)
        },
        () => {
          // @ts-expect-error: TS2345 because DISTINCT doesn't change the result
          bitAggregate(distinct(member.permissions))
        },
      ]

      // ORDER BY doesn't change the result
      expectTypeOf(bitAggregate(member.permissions)).not.toHaveProperty('orderBy')

      expect(bitExpressions).toHaveLength(5)
      expect(invalidCalls).toHaveLength(5)
    })
  })
})
