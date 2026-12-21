import { describe, expect, it, vi } from 'vitest'

import { fireEvent, render, screen } from '@/test-utilities'

import { MealSlot } from './meal-slot'

describe(MealSlot, () => {
  it('should show the planned recipe with its servings and time', async () => {
    expect.assertions(2)

    const onActions = vi.fn<() => void>()

    await render(<MealSlot meal="dinner" onActions={onActions} recipe={{ servings: 6, title: 'Bœuf Wellington', totalTime: 150 }} />)
    await fireEvent.press(screen.getByLabelText('Actions sur le repas du soir'))

    expect(screen.getByText('6 portions · 2 h 30')).toBeOnTheScreen()
    expect(onActions).toHaveBeenCalledExactlyOnceWith()
  })

  it('should offer to add a recipe while empty', async () => {
    expect.assertions(1)

    const onAdd = vi.fn<() => void>()

    await render(<MealSlot meal="lunch" onAdd={onAdd} />)
    await fireEvent.press(screen.getByLabelText('Ajouter le repas du midi'))

    expect(onAdd).toHaveBeenCalledExactlyOnceWith()
  })
})
