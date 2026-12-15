import { getTableConfig, numeric, pgTable, uuid } from 'drizzle-orm/pg-core'
import { addWithoutOverlapsSql, readWithoutOverlaps } from 'drizzle-pg-extended'
import { describe, expect, it } from 'vitest'

import { buildIdentity } from '../column-helpers/build-identity.ts'

import { pgTemporalTable } from './temporal.ts'

const hotel = pgTable('hotel', { id: buildIdentity() })

const hotelRate = pgTemporalTable(
  'hotel_rate',
  { hotelId: uuid('hotel_id').notNull(), rate: numeric('rate').notNull() },
  {
    period: 'date',
    referenced: false,
    subject: (table) => {
      return { column: table.hotelId, onDelete: 'restrict', references: hotel.id }
    },
  },
)

const contract = pgTemporalTable(
  'contract',
  { hotelId: uuid('hotel_id').notNull() },
  {
    period: 'instant',
    referenced: true,
    subject: (table) => {
      return { column: table.hotelId, onDelete: 'restrict', references: hotel.id }
    },
  },
)

describe(pgTemporalTable, () => {
  describe('without references', () => {
    const config = getTableConfig(hotelRate)

    it('should have no id', () => {
      expect(config.columns.map((column) => {
        return column.name
      })).toStrictEqual(['valid', 'created_at', 'hotel_id', 'rate'])
    })

    it('should leave the primary key out of the Drizzle table', () => {
      expect(config.primaryKeys).toStrictEqual([])
      expect(config.columns.filter((column) => {
        return column.primary
      })).toStrictEqual([])
    })

    it('should key the table by subject and period, without overlaps', () => {
      expect(readWithoutOverlaps(hotelRate).map((key) => {
        return addWithoutOverlapsSql(hotelRate, key)
      })).toStrictEqual([
        'ALTER TABLE "hotel_rate" ADD CONSTRAINT "pk_hotel_rate" PRIMARY KEY ("hotel_id", "valid" WITHOUT OVERLAPS);',
      ])
    })
  })

  describe('referenced by another table', () => {
    const config = getTableConfig(contract)

    it('should keep an id primary key', () => {
      expect(config.columns.map((column) => {
        return column.name
      })).toStrictEqual(['id', 'valid', 'created_at', 'hotel_id'])
      expect(config.primaryKeys.map((key) => {
        return [key.getName(), key.columns.map((column) => {
          return column.name
        })]
      })).toStrictEqual([
        ['pk_contract', ['id']],
      ])
    })

    it('should make subject and period unique, without overlaps', () => {
      expect(readWithoutOverlaps(contract).map((key) => {
        return addWithoutOverlapsSql(contract, key)
      })).toStrictEqual([
        'ALTER TABLE "contract" ADD CONSTRAINT "uq_contract_hotel_id_valid" UNIQUE ("hotel_id", "valid" WITHOUT OVERLAPS);',
      ])
    })
  })

  it('should reference the subject', () => {
    expect(getTableConfig(hotelRate).foreignKeys.map((foreignKey) => {
      return foreignKey.getName()
    })).toStrictEqual([
      'fk_hotel_rate_hotel_id',
    ])
  })
})
