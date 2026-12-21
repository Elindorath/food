import { describe, expect, it, vi } from 'vitest'

import { fireEvent, render, screen } from '@/test-utilities'

import { IngredientChecklist } from './ingredient-checklist'

describe(IngredientChecklist, () => {
  it('should show the quantity under each ingredient and toggle it by position', async () => {
    expect.assertions(3)

    const onToggle = vi.fn<(index: number) => void>()

    await render(
      <IngredientChecklist
        checked={[0]}
        ingredients={[{ name: 'Farine', quantity: 250, unit: 'g' }, { name: 'Beurre', quantity: 125, unit: 'g' }]}
        onToggle={onToggle}
      />,
    )
    await fireEvent.press(screen.getByText('Beurre'))

    expect(screen.getByText('250 g')).toBeOnTheScreen()
    expect(screen.getAllByRole('checkbox', { checked: true })).toHaveLength(1)
    expect(onToggle).toHaveBeenCalledWith(1)
  })
})
