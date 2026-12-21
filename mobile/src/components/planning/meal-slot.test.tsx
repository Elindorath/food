import { describe, expect, it, vi } from 'vitest'

import { fireEvent, render, screen } from '@/test-utilities'

import { MealSlot } from './meal-slot'

describe(MealSlot, () => {
  it('should show each planned recipe with its servings and time, then offer to add one', async () => {
    expect.assertions(4)

    const onActions = vi.fn<() => void>()
    const onAdd = vi.fn<() => void>()

    await render(
      <MealSlot
        meal="dinner"
        meals={
          [
            { id: 'm1', onActions, recipe: { servings: 4, title: 'Velouté', totalTime: 35 } },
            { id: 'm2', recipe: { servings: 6, title: 'Bœuf Wellington', totalTime: 150 } },
          ]
        }
        onAdd={onAdd}
      />,
    )
    await fireEvent.press(screen.getByLabelText('Actions sur Velouté'))
    await fireEvent.press(screen.getByLabelText('Ajouter un repas le soir'))

    expect(screen.getByText('4 portions · 35 min')).toBeOnTheScreen()
    expect(screen.getByText('6 portions · 2 h 30')).toBeOnTheScreen()
    expect(onActions).toHaveBeenCalledExactlyOnceWith()
    expect(onAdd).toHaveBeenCalledExactlyOnceWith()
  })

  it('should mark a meal whose recipe was deleted', async () => {
    expect.assertions(1)

    await render(<MealSlot meal="lunch" meals={[{ id: 'm1', recipe: { archived: true, servings: 2, title: 'Gratin', totalTime: 50 } }]} />)

    expect(screen.getByText('Recette archivée · 2 portions')).toBeOnTheScreen()
  })

  it('should offer to add a recipe while empty', async () => {
    expect.assertions(1)

    const onAdd = vi.fn<() => void>()

    await render(<MealSlot meal="lunch" onAdd={onAdd} />)
    await fireEvent.press(screen.getByLabelText('Ajouter un repas le midi'))

    expect(onAdd).toHaveBeenCalledExactlyOnceWith()
  })
})
