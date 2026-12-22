import { describe, expect, it, vi } from 'vitest'

import { fireEvent, render, screen } from '@/test-utilities'

import { CookWithStockSheet } from './cook-with-stock-sheet'

import type { StockItem } from './stock'

const today = Temporal.PlainDate.from('2026-11-09')
const units = [{ name: 'gramme', abbreviation: 'g', code: 'g' }]

const item = (change: Partial<StockItem>): StockItem => {
  return { id: change.ingredientId ?? 'i', ingredientId: 'butter', name: 'Beurre', isBasic: false, location: 'fridge', ...change }
}

const items = [
  item({ ingredientId: 'butter', name: 'Beurre', quantity: '250', unitCode: 'g' }),
  item({ ingredientId: 'cream', name: 'Crème fraîche', expiresOn: Temporal.PlainDate.from('2026-11-10') }),
  item({ ingredientId: 'salt', name: 'Sel', isBasic: true, location: undefined }),
]

const renderSheet = async (stock: StockItem[] = items) => {
  const onSubmit = vi.fn<(ingredientIds: string[]) => void>()

  await render(<CookWithStockSheet items={stock} onDismiss={vi.fn<() => void>()} onSubmit={onSubmit} today={today} units={units} visible />)

  return onSubmit
}

describe(CookWithStockSheet, () => {
  it('should list the ingredients in stock without the basics, those to use soon first and checked', async () => {
    expect.assertions(5)

    await renderSheet()

    expect(screen.getAllByRole('checkbox')).toHaveLength(2)
    expect(screen.getByRole('checkbox', { name: /Crème fraîche/u, checked: true })).toBeOnTheScreen()
    expect(screen.getByText('À consommer avant le 10 nov.')).toBeOnTheScreen()
    expect(screen.getByText('250 g')).toBeOnTheScreen()
    expect(screen.queryByText('Sel')).not.toBeOnTheScreen()
  })

  it('should search with the checked ingredients, in the order of the list', async () => {
    expect.assertions(1)

    const onSubmit = await renderSheet()

    await fireEvent.press(screen.getByText('Beurre'))
    await fireEvent.press(screen.getByText('Voir les recettes'))

    expect(onSubmit).toHaveBeenCalledExactlyOnceWith(['cream', 'butter'])
  })

  it('should not search without an ingredient checked', async () => {
    expect.assertions(1)

    const onSubmit = await renderSheet()

    await fireEvent.press(screen.getByText('Crème fraîche'))
    await fireEvent.press(screen.getByText('Voir les recettes'))

    expect(onSubmit).not.toHaveBeenCalled()
  })

  it('should not search with more than 20 ingredients', async () => {
    expect.assertions(2)

    const many = Array.from({ length: 21 }, (_, index) => {
      return item({ ingredientId: `i${index}`, name: `Ingrédient ${index}`, expiresOn: today })
    })
    const onSubmit = await renderSheet(many)

    await fireEvent.press(screen.getByText('Voir les recettes'))

    expect(screen.getByText('Choisissez 20 ingrédients au plus.')).toBeOnTheScreen()
    expect(onSubmit).not.toHaveBeenCalled()
  })
})
