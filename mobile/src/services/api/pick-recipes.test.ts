import { describe, expect, it } from 'vitest'

import { pickRecipes } from './pick-recipes'

import type { Slot } from '@/components/planning/planning'

const lastOfMonth: Slot = { date: Temporal.PlainDate.from('2026-01-31'), meal: 'dinner' }
const firstOfNextMonth: Slot = { date: Temporal.PlainDate.from('2026-02-01'), meal: 'lunch' }

describe(pickRecipes, () => {
  it('should pick neither the same recipe twice nor a planned one', () => {
    const picks = pickRecipes([lastOfMonth, firstOfNextMonth], new Map([[1, ['a', 'b', 'c']], [2, ['a', 'b', 'c']]]), ['b'])

    expect(new Set(picks.map(({ recipeId }) => {
      return recipeId
    }))).toStrictEqual(new Set(['a', 'c']))
  })

  it('should pick among the recipes of the month of the slot', () => {
    expect(pickRecipes([lastOfMonth, firstOfNextMonth], new Map([[1, ['a']], [2, ['b']]]), [])).toStrictEqual([
      { recipeId: 'a', slot: lastOfMonth },
      { recipeId: 'b', slot: firstOfNextMonth },
    ])
  })

  it('should leave out the slots without any recipe left', () => {
    expect(pickRecipes([lastOfMonth, firstOfNextMonth], new Map([[1, ['a']], [2, ['a']]]), [])).toStrictEqual([{ recipeId: 'a', slot: lastOfMonth }])
  })
})
