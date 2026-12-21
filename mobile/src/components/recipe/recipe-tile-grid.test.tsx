import { describe, expect, it, vi } from 'vitest'

import { fireEvent, render, screen } from '@/test-utilities'

import { RecipeTileGrid } from './recipe-tile-grid'

describe(RecipeTileGrid, () => {
  it('should pass the pressed recipe id', async () => {
    expect.assertions(1)

    const onRecipePress = vi.fn<(id: string) => void>()

    await render(
      <RecipeTileGrid
        onRecipePress={onRecipePress}
        recipes={[{ id: 'r1', title: 'Crêpes' }, { id: 'r2', title: 'Gaufres' }]}
      />,
    )
    await fireEvent.press(screen.getByText('Gaufres'))

    expect(onRecipePress).toHaveBeenCalledWith('r2')
  })
})
