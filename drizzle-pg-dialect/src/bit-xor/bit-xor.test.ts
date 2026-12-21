import { sql } from 'drizzle-orm'
import { bigint, bit, boolean, integer, pgTable } from 'drizzle-orm/pg-core'
import { describe, expect, expectTypeOf, it } from 'vitest'

import { eq } from '../comparison/comparison.ts'
import { distinct } from '../distinct/distinct.ts'
import { isNull } from '../is-null/is-null.ts'
import { databaseReturning, recipe, render } from '../test-utilities.ts'

import { bitXor } from './bit-xor.ts'

const member = pgTable('member', {
  id: integer().primaryKey(),
  checksum: integer(),
  quota: bigint({ mode: 'bigint' }),
  flags: bit({ dimensions: 4 }),
  active: boolean(),
})

describe(bitXor, () => {
  describe('rendered SQL', () => {
    it.for([
      {
        name: 'bit_xor(expression)',
        expression: bitXor(member.checksum),
        parameters: [],
        text: 'bit_xor("member"."checksum")',
      },
      {
        name: 'bit_xor(DISTINCT expression)',
        expression: bitXor(distinct(member.checksum)),
        parameters: [],
        text: 'bit_xor(distinct "member"."checksum")',
      },
      {
        name: 'FILTER then OVER',
        expression: bitXor(member.checksum)
          .filter(eq(member.active, true))
          .over((w) => {
            return w.partitionBy(member.id)
          }),
        parameters: [true],
        text: 'bit_xor("member"."checksum") filter (where "member"."active" = $1) over (partition by "member"."id")',
      },
    ])('should render $name', ({ expression, parameters, text }) => {
      expect(render(expression)).toStrictEqual({ parameters, text })
    })
  })

  describe('result', () => {
    it('should decode and type the value from the aggregated expression', async () => {
      expect.assertions(1)

      const rows = await databaseReturning([
        [6, 4, '0010', null, '9007199254740993'],
      ])
        .select({
          checksum: bitXor(member.checksum),
          distinctChecksum: bitXor(distinct(member.checksum)),
          flags: bitXor(member.flags),
          none: bitXor(member.checksum).filter(isNull(member.id)),
          quota: bitXor(member.quota).over(),
        })
        .from(member)

      expectTypeOf<typeof rows>().toEqualTypeOf<Array<{
        checksum: number | null;
        distinctChecksum: number | null;
        flags: string | null;
        none: number | null;
        quota: bigint | null;
      }>>()

      expect(rows).toStrictEqual([
        {
          checksum: 6,
          distinctChecksum: 4,
          flags: '0010',
          none: null,
          quota: 9_007_199_254_740_993n,
        },
      ])
    })
  })

  describe('typing', () => {
    it('should only accept integers and bit strings', () => {
      const bitExpressions = [
        bitXor(member.checksum),
        bitXor(member.quota),
        bitXor(member.flags),
        bitXor(distinct(member.checksum)),
        bitXor(sql<number>`${member.checksum} | 1`),
        bitXor(sql`${member.checksum} | 1`),
      ]
      // Never called: `yarn type-check` fails if one of them compiles.
      /* eslint-disable @typescript-eslint/no-unsafe-class-instance-assignment -- Invalid calls are typed as errors on purpose. */
      const invalidCalls = [
        () => {
          // @ts-expect-error: TS2769 because numeric has no bitwise aggregate
          bitXor(recipe.price)
        },
        () => {
          // @ts-expect-error: TS2769 because text has no bitwise aggregate
          bitXor(recipe.title)
        },
        () => {
          // @ts-expect-error: TS2769 because booleans have no bitwise aggregate
          bitXor(member.active)
        },
        () => {
          // @ts-expect-error: TS2769 because booleans have no bitwise aggregate
          bitXor(distinct(member.active))
        },
        () => {
          // @ts-expect-error: TS2769 because booleans have no bitwise aggregate
          bitXor(sql<boolean>`true`)
        },
      ]
      /* eslint-enable */

      // ORDER BY doesn't change the result
      expectTypeOf(bitXor(member.checksum)).not.toHaveProperty('orderBy')
      // DISTINCT isn't implemented for window functions
      expectTypeOf(bitXor(distinct(member.checksum))).not.toHaveProperty('over')

      expect(bitExpressions).toHaveLength(6)
      expect(invalidCalls).toHaveLength(5)
    })
  })
})
