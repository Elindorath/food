import { describe, expect, it, vi } from 'vitest'

import { fireEvent, render, screen } from '@/test-utilities'

import { RecipeRowList } from './recipe-row-list'

describe(RecipeRowList, () => {
  it('should pass the pressed recipe id', async () => {
    expect.assertions(1)

    const onRecipePress = vi.fn<(id: string) => void>()

    await render(
      <RecipeRowList
        onRecipePress={onRecipePress}
        recipes={[{ id: 'r1', title: 'Crêpes' }, { id: 'r2', title: 'Gaufres' }]}
      />,
    )
    await fireEvent.press(screen.getByText('Gaufres'))

    expect(onRecipePress).toHaveBeenCalledWith('r2')
  })
})
