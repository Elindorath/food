import { Decimal } from 'drizzle-pg-dialect/columns/decimal-columns'
import { describe, expect, it } from 'vitest'

import type { ConversionTables } from '../units/unit-conversion.ts'

import { toAdjustments, toRecipeStock } from './stock-consumption-calculation.ts'

import type { Batch } from './stock-consumption-calculation.ts'

const FLOUR = '019b0f7e-0000-7000-8000-0000000f0101'
const EGG = '019b0f7e-0000-7000-8000-0000000f0102'
const SALT = '019b0f7e-0000-7000-8000-0000000f0103'
const BUTTER = '019b0f7e-0000-7000-8000-0000000f0104'

const tables: ConversionTables = {
  // An egg weighs 50 g.
  gramsPerUnit: new Map([[`${EGG}:piece`, new Decimal(50)]]),
  units: new Map([
    ['g', { dimension: 'MASS', toBase: new Decimal(1) }],
    ['kg', { dimension: 'MASS', toBase: new Decimal(1_000) }],
    ['ml', { dimension: 'VOLUME', toBase: new Decimal(1) }],
    ['piece', { dimension: 'COUNT', toBase: null }],
  ]),
}

const batch = (id: string, ingredientId: string, quantity?: [string, string]): Batch => {
  return { id, ingredientId, quantity: quantity === undefined ? null : new Decimal(quantity[0]), unitCode: quantity?.[1] ?? null }
}

const consumed = (ingredientId: string, quantity: string, unitCode: string) => {
  return { ingredientId, quantity: new Decimal(quantity), unitCode }
}

const line = (ingredientId: string, name: string, [quantity, unitCode]: [string, string]) => {
  return { ingredientId, name, isStaple: false, quantity: new Decimal(quantity), unitCode }
}

const plain = (adjustments: ReturnType<typeof toAdjustments>) => {
  return adjustments.map(({ stockItemId, quantity, unitCode }) => {
    return { stockItemId, quantity: quantity.toString(), unitCode }
  })
}

describe('stock consumption calculation', () => {
  describe(toRecipeStock, () => {
    it('should scale the needs to the servings and cap what is taken at the stock, in the recipe unit', () => {
      expect.assertions(1)

      const items = toRecipeStock(tables, {
        batches: [batch('flour-1', FLOUR, ['0.5', 'kg']), batch('flour-2', FLOUR, ['100', 'g']), batch('egg-1', EGG, ['2', 'piece'])],
        lines: [line(FLOUR, 'Flour', ['250', 'g']), line(EGG, 'Eggs', ['3', 'piece'])],
        listed: new Set([EGG]),
        recipeServings: 4,
        servings: 6,
      })

      expect(items).toStrictEqual([
        { ingredientId: FLOUR, name: 'Flour', inShoppingList: false, inStock: 600, isStaple: false, missing: 0, needed: 375, take: 375, unitCode: 'g' },
        { ingredientId: EGG, name: 'Eggs', inShoppingList: true, inStock: 2, isStaple: false, missing: 2.5, needed: 4.5, take: 2, unitCode: 'piece' },
      ])
    })

    it('should miss what the stock lacks, but nothing of a staple nor with a batch without quantity, which holds nothing known', () => {
      expect.assertions(1)

      const items = toRecipeStock(tables, {
        batches: [batch('salt-1', SALT), batch('butter-1', BUTTER, ['20', 'ml']), batch('egg-1', EGG, ['100', 'g'])],
        lines: [
          { ...line(FLOUR, 'Flour', ['250', 'g']), isStaple: true },
          line(SALT, 'Salt', ['5', 'g']),
          line(BUTTER, 'Butter', ['50', 'g']),
          line(EGG, 'Eggs', ['3', 'piece']),
        ],
        listed: new Set(),
        recipeServings: 4,
        servings: 4,
      })

      expect(items.map(({ name, inStock, missing, take }) => {
        return { name, inStock, missing, take }
      })).toStrictEqual([
        { name: 'Flour', inStock: 0, missing: 0, take: 0 },
        { name: 'Salt', inStock: 0, missing: 0, take: 0 },
        { name: 'Butter', inStock: 0, missing: 50, take: 0 },
        { name: 'Eggs', inStock: 2, missing: 1, take: 2 },
      ])
    })
  })

  describe(toAdjustments, () => {
    it('should take from the batches in their order, each up to what is left of it, in its own unit', () => {
      expect.assertions(1)

      const adjustments = toAdjustments(tables, {
        batches: [batch('flour-1', FLOUR, ['0.1', 'kg']), batch('flour-2', FLOUR, ['500', 'g']), batch('flour-3', FLOUR, ['500', 'g'])],
        consumed: [consumed(FLOUR, '250', 'g')],
      })

      expect(plain(adjustments)).toStrictEqual([
        { stockItemId: 'flour-1', quantity: '-0.1', unitCode: 'kg' },
        { stockItemId: 'flour-2', quantity: '-150', unitCode: 'g' },
      ])
    })

    it('should take no more than the stock holds, and skip the batches it cannot take from', () => {
      expect.assertions(1)

      const adjustments = toAdjustments(tables, {
        batches: [batch('egg-1', EGG), batch('egg-2', EGG, ['100', 'g']), batch('butter-1', BUTTER, ['20', 'ml'])],
        consumed: [consumed(EGG, '3', 'piece'), consumed(BUTTER, '10', 'g'), consumed(SALT, '5', 'g')],
      })

      expect(plain(adjustments)).toStrictEqual([{ stockItemId: 'egg-2', quantity: '-100', unitCode: 'g' }])
    })

    it('should round to the thousandth of the batch unit and leave out what rounds to nothing', () => {
      expect.assertions(1)

      const adjustments = toAdjustments(tables, {
        batches: [batch('flour-1', FLOUR, ['1', 'kg']), batch('butter-1', BUTTER, ['1', 'kg'])],
        consumed: [consumed(FLOUR, '4', 'g'), consumed(BUTTER, '0.4', 'g')],
      })

      expect(plain(adjustments)).toStrictEqual([{ stockItemId: 'flour-1', quantity: '-0.004', unitCode: 'kg' }])
    })
  })
})
