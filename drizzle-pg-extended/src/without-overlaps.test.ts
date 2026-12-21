import { customType, pgSchema, pgTable, uuid } from 'drizzle-orm/pg-core'
import { describe, expect, it } from 'vitest'

import { readWithoutOverlaps, withoutOverlaps } from './without-overlaps.ts'
import { addWithoutOverlapsSql, dropWithoutOverlapsSql } from './without-overlaps-sql.ts'

// eslint-disable-next-line id-denylist -- Key that drizzle's `customType` requires.
const tstzrange = customType<{ data: string; }>({ dataType: () => {
  return 'tstzrange'
} })

function roomRateTable() {
  return pgTable('room_rate', {
    id: uuid('id').primaryKey(),
    roomId: uuid('room_id').notNull(),
    valid: tstzrange('valid').notNull(),
  })
}

describe(withoutOverlaps, () => {
  it('should store the constraint on the table, by column names', () => {
    const roomRate = roomRateTable()

    withoutOverlaps(roomRate, { name: 'room_rate_key', columns: [roomRate.roomId], constraint: 'unique', period: roomRate.valid })

    expect(readWithoutOverlaps(roomRate)).toStrictEqual([
      { name: 'room_rate_key', columns: ['room_id'], constraint: 'unique', period: 'valid' },
    ])
  })

  it('should give nothing for a table without constraints', () => {
    expect(readWithoutOverlaps(roomRateTable())).toStrictEqual([])
  })

  it('should reject a column of another table', () => {
    const roomRate = roomRateTable()
    const other = roomRateTable()

    expect(() => {
      return withoutOverlaps(roomRate, { name: 'room_rate_key', columns: [other.roomId], constraint: 'unique', period: roomRate.valid })
    }).toThrow("withoutOverlaps('room_rate_key') columns must be a column of the table")
  })

  it('should reject a constraint without columns', () => {
    const roomRate = roomRateTable()

    expect(() => {
      return withoutOverlaps(roomRate, { name: 'room_rate_key', columns: [], constraint: 'unique', period: roomRate.valid })
    }).toThrow("withoutOverlaps('room_rate_key') columns must list at least one column")
  })

  it('should reject the period among the columns', () => {
    const roomRate = roomRateTable()

    expect(() => {
      return withoutOverlaps(roomRate, {
        name: 'room_rate_key',
        columns: [roomRate.valid],
        constraint: 'unique',
        period: roomRate.valid,
      })
    }).toThrow("withoutOverlaps('room_rate_key') period must not be one of the columns")
  })

  it('should reject two constraints of the same name', () => {
    const roomRate = roomRateTable()
    const options = { name: 'room_rate_key', columns: [roomRate.roomId], constraint: 'unique', period: roomRate.valid } as const

    withoutOverlaps(roomRate, options)

    expect(() => {
      return withoutOverlaps(roomRate, options)
    }).toThrow("withoutOverlaps('room_rate_key') is declared twice on the table")
  })

  describe('addWithoutOverlapsSql and dropWithoutOverlapsSql', () => {
    it('should add and drop a primary key', () => {
      const roomRate = pgSchema('pricing').table('room_rate', { roomId: uuid('room_id').notNull(), valid: tstzrange('valid') })
      const [key] = readWithoutOverlaps(
        withoutOverlaps(roomRate, {
          name: 'room_rate_pkey',
          columns: [roomRate.roomId],
          constraint: 'primary key',
          period: roomRate.valid,
        }),
      )

      expect(key && addWithoutOverlapsSql(roomRate, key)).toBe(
        'ALTER TABLE "pricing"."room_rate" ADD CONSTRAINT "room_rate_pkey" PRIMARY KEY ("room_id", "valid" WITHOUT OVERLAPS);',
      )
      expect(key && dropWithoutOverlapsSql(roomRate, key)).toBe(
        'ALTER TABLE "pricing"."room_rate" DROP CONSTRAINT IF EXISTS "room_rate_pkey";',
      )
    })
  })
})
