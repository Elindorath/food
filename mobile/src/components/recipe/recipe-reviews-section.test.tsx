import { describe, expect, it, vi } from 'vitest'

import { fireEvent, render, screen, within } from '@/test-utilities'

import { RecipeReviewsSection } from './recipe-reviews-section'

import type { ReviewChange } from './reviews'

describe(RecipeReviewsSection, () => {
  it('should show the average and how many rated', async () => {
    expect.assertions(1)

    await render(<RecipeReviewsSection onReview={vi.fn<(change: ReviewChange) => void>()} reviews={{ average: 4.5, count: 2 }} />)

    expect(screen.getByText('4,5 · 2 notes')).toBeOnTheScreen()
  })

  it('should rate the recipe from a star while the user has no review', async () => {
    expect.assertions(2)

    const onReview = vi.fn<(change: ReviewChange) => void>()

    await render(<RecipeReviewsSection onReview={onReview} reviews={{ count: 0 }} />)

    expect(screen.getByText('Pas encore de note')).toBeOnTheScreen()

    await fireEvent.press(within(screen.getByLabelText('Votre note')).getAllByRole('button')[3])

    expect(onReview).toHaveBeenCalledExactlyOnceWith({ value: 4 })
  })

  it('should show the review of the user and change it from « Votre avis »', async () => {
    expect.assertions(2)

    const onReview = vi.fn<(change: ReviewChange) => void>()

    await render(<RecipeReviewsSection onReview={onReview} reviews={{ average: 4, count: 1, remark: 'Parfait', value: 4 }} />)

    expect(screen.getByText('« Parfait »')).toBeOnTheScreen()

    await fireEvent.press(screen.getByText('Modifier mon avis'))
    await fireEvent.changeText(screen.getByDisplayValue('Parfait'), 'Moins de sucre')
    await fireEvent.press(screen.getByText('Enregistrer'))

    expect(onReview).toHaveBeenCalledExactlyOnceWith({ remark: 'Moins de sucre', value: 4 })
  })

  it('should remove the review from « Supprimer mon avis »', async () => {
    expect.assertions(1)

    const onReview = vi.fn<(change: ReviewChange) => void>()

    await render(<RecipeReviewsSection onReview={onReview} reviews={{ average: 4, count: 1, value: 4 }} />)
    await fireEvent.press(screen.getByText('Modifier mon avis'))
    await fireEvent.press(screen.getByText('Supprimer mon avis'))

    expect(onReview).toHaveBeenCalledExactlyOnceWith({})
  })
})
