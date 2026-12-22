import { describe, expect, it, vi } from 'vitest'

import { fireEvent, render, screen } from '@/test-utilities'

import { FinishedRecipeSheet } from './finished-recipe-sheet'

import type { UsedIngredient } from './finished-recipe'

const flour: UsedIngredient = { ingredientId: 'flour', name: 'Farine', left: 750, needed: 250, taken: 250, unit: 'g', unitCode: 'g' }
const chocolate: UsedIngredient = { ingredientId: 'chocolate', name: 'Pépites de chocolat', left: 0, needed: 200, taken: 100, unit: 'g', unitCode: 'g' }

describe(FinishedRecipeSheet, () => {
  it('should show what cooking takes from the stock and what is left', async () => {
    expect.assertions(5)

    await render(<FinishedRecipeSheet ingredients={[flour, chocolate]} onUpdateStock={vi.fn<(ingredients: UsedIngredient[]) => void>()} servings={12} />)

    expect(screen.getByText('Ingrédients utilisés pour 12 portions. Décochez ce que vous n’avez pas pris dans le stock.')).toBeOnTheScreen()
    expect(screen.getByText('−250 g')).toBeOnTheScreen()
    expect(screen.getByText('Reste 750 g')).toBeOnTheScreen()
    expect(screen.getByText('Épuisé (la recette en demande 200 g)')).toBeOnTheScreen()
    expect(screen.getAllByRole('checkbox', { checked: true })).toHaveLength(2)
  })

  it('should take only the ingredients still checked on « Valider »', async () => {
    expect.assertions(1)

    const onUpdateStock = vi.fn<(ingredients: UsedIngredient[]) => void>()

    await render(<FinishedRecipeSheet ingredients={[flour, chocolate]} onUpdateStock={onUpdateStock} servings={12} />)
    await fireEvent.press(screen.getByText('Farine'))
    await fireEvent.press(screen.getByText('Valider'))

    expect(onUpdateStock).toHaveBeenCalledExactlyOnceWith([chocolate])
  })

  it('should take nothing on « Ignorer »', async () => {
    expect.assertions(1)

    const onUpdateStock = vi.fn<(ingredients: UsedIngredient[]) => void>()

    await render(<FinishedRecipeSheet ingredients={[flour]} onUpdateStock={onUpdateStock} servings={4} />)
    await fireEvent.press(screen.getByText('Ignorer'))

    expect(onUpdateStock).toHaveBeenCalledExactlyOnceWith([])
  })
})
