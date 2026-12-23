import { describe, expect, it, vi } from 'vitest'

import { fireEvent, render, screen } from '@/test-utilities'

import { SearchSuggestions } from './search-suggestions'

import type { FilterIngredient } from './recipe-filters'

const TOMATO = { id: 'i1', name: 'Tomate' }

describe(SearchSuggestions, () => {
  it('should group the suggestions, the typed part in bold, and pass the one pressed', async () => {
    expect.assertions(5)

    const onCategoryPress = vi.fn<(id: string) => void>()
    const onIngredientPress = vi.fn<(ingredient: FilterIngredient) => void>()
    const onRecipePress = vi.fn<(id: string) => void>()

    await render(
      <SearchSuggestions
        categories={[{ id: 'TOMATO_DISHES', label: 'Plats à la tomate' }]}
        ingredients={[TOMATO]}
        onCategoryPress={onCategoryPress}
        onIngredientPress={onIngredientPress}
        onRecipePress={onRecipePress}
        query="tom"
        recipes={[{ id: 'r1', title: 'Tarte à la tomate' }]}
      />,
    )
    await fireEvent.press(screen.getByText('Tarte à la tomate'))
    await fireEvent.press(screen.getByText('Recettes avec tomate'))
    await fireEvent.press(screen.getByText('Plats à la tomate'))

    expect(screen.getAllByText(/^(?:Recettes|Ingrédients|Catégories)$/u)).toHaveLength(3)
    expect(screen.getAllByText('tom')).toHaveLength(3)
    expect(onRecipePress).toHaveBeenCalledExactlyOnceWith('r1')
    expect(onIngredientPress).toHaveBeenCalledExactlyOnceWith(TOMATO)
    expect(onCategoryPress).toHaveBeenCalledExactlyOnceWith('TOMATO_DISHES')
  })

  it('should hide an empty group', async () => {
    expect.assertions(2)

    await render(<SearchSuggestions categories={[]} ingredients={[TOMATO]} query="tom" recipes={[]} />)

    expect(screen.getByText('Ingrédients')).toBeOnTheScreen()
    expect(screen.queryByText('Recettes')).toBeNull()
  })
})
