import { describe, expect, it, vi } from 'vitest'

import { fireEvent, render, screen, within } from '@/test-utilities'

import { FinishedRecipeSheet } from './finished-recipe-sheet'

import type { FinishChoice, UsedIngredient } from './finished-recipe'

const flour: UsedIngredient = { ingredientId: 'flour', name: 'Farine', left: 750, needed: 250, taken: 250, unit: 'g', unitCode: 'g' }
const chocolate: UsedIngredient = { ingredientId: 'chocolate', name: 'Pépites de chocolat', left: 0, needed: 200, taken: 100, unit: 'g', unitCode: 'g' }

/** Presses the star of `value` in « Comment c'était ? ». */
const rate = async (value: number) => {
  await fireEvent.press(within(screen.getByLabelText('Votre note')).getAllByRole('button')[value - 1])
}

describe(FinishedRecipeSheet, () => {
  it('should show what cooking takes from the stock and what is left', async () => {
    expect.assertions(5)

    await render(<FinishedRecipeSheet finished={{ ingredients: [flour, chocolate], review: {} }} onComplete={vi.fn<(choice: FinishChoice) => void>()} servings={12} />)

    expect(screen.getByText('Ingrédients utilisés pour 12 portions. Décochez ce que vous n’avez pas pris dans le stock.')).toBeOnTheScreen()
    expect(screen.getByText('−250 g')).toBeOnTheScreen()
    expect(screen.getByText('Reste 750 g')).toBeOnTheScreen()
    expect(screen.getByText('Épuisé (la recette en demande 200 g)')).toBeOnTheScreen()
    expect(screen.getAllByRole('checkbox', { checked: true })).toHaveLength(2)
  })

  it('should ask only for a review when the stock holds none of the ingredients', async () => {
    expect.assertions(2)

    await render(<FinishedRecipeSheet finished={{ ingredients: [], review: {} }} onComplete={vi.fn<(choice: FinishChoice) => void>()} servings={4} />)

    expect(screen.getByText('Comment c’était ?')).toBeOnTheScreen()
    expect(screen.queryByText('Mettre à jour le stock')).not.toBeOnTheScreen()
  })

  it('should send the review and only the ingredients still checked on « Valider »', async () => {
    expect.assertions(1)

    const onComplete = vi.fn<(choice: FinishChoice) => void>()

    await render(<FinishedRecipeSheet finished={{ ingredients: [flour, chocolate], review: {} }} onComplete={onComplete} servings={12} />)
    await rate(4)
    await fireEvent.changeText(screen.getByPlaceholderText('Une remarque pour la prochaine fois ?'), 'Moins de sucre')
    await fireEvent.press(screen.getByText('Farine'))
    await fireEvent.press(screen.getByText('Valider'))

    expect(onComplete).toHaveBeenCalledExactlyOnceWith({ ingredients: [chocolate], review: { remark: 'Moins de sucre', value: 4 } })
  })

  it('should start from the review of the user and send none while it is unchanged', async () => {
    expect.assertions(2)

    const onComplete = vi.fn<(choice: FinishChoice) => void>()

    await render(<FinishedRecipeSheet finished={{ ingredients: [], review: { remark: 'Parfait', value: 5 } }} onComplete={onComplete} servings={4} />)

    expect(screen.getByDisplayValue('Parfait')).toBeOnTheScreen()

    await fireEvent.press(screen.getByText('Valider'))

    expect(onComplete).toHaveBeenCalledExactlyOnceWith({ ingredients: [], review: undefined })
  })

  it('should send neither the review nor the stock on « Ignorer »', async () => {
    expect.assertions(1)

    const onComplete = vi.fn<(choice: FinishChoice) => void>()

    await render(<FinishedRecipeSheet finished={{ ingredients: [flour], review: {} }} onComplete={onComplete} servings={4} />)
    await rate(3)
    await fireEvent.press(screen.getByText('Ignorer'))

    expect(onComplete).toHaveBeenCalledExactlyOnceWith({ ingredients: [] })
  })
})
