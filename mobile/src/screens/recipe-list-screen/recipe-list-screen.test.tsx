import { describe, expect, it, vi } from 'vitest'

import { fireEvent, render, screen } from '@/test-utilities'

import { RecipeListScreen } from './recipe-list-screen'

describe(RecipeListScreen, () => {
  it('should render the recipes under its title', async () => {
    expect.assertions(2)

    await render(<RecipeListScreen recipes={[{ id: 'r1', title: 'Crêpes' }]} />)

    expect(screen.getByText('Mes recettes')).toBeOnTheScreen()
    expect(screen.getByText('Crêpes')).toBeOnTheScreen()
  })

  it('should add a recipe from the header', async () => {
    expect.assertions(1)

    const onAddRecipe = vi.fn<() => void>()

    await render(<RecipeListScreen onAddRecipe={onAddRecipe} recipes={[{ id: 'r1', title: 'Crêpes' }]} />)
    await fireEvent.press(screen.getByLabelText('Ajouter une recette'))

    expect(onAddRecipe).toHaveBeenCalledExactlyOnceWith()
  })

  it('should render the empty state without recipes', async () => {
    expect.assertions(1)

    await render(<RecipeListScreen recipes={[]} />)

    expect(screen.getByText('Aucune recette')).toBeOnTheScreen()
  })

  it('should retry from the error state', async () => {
    expect.assertions(2)

    const onRetry = vi.fn<() => void>()

    await render(<RecipeListScreen onRetry={onRetry} recipes={[]} isError />)
    await fireEvent.press(screen.getByText('Réessayer'))

    expect(screen.getByText('Impossible de charger vos recettes')).toBeOnTheScreen()
    expect(onRetry).toHaveBeenCalledExactlyOnceWith()
  })

  it('should open the search when its bar gets focus', async () => {
    expect.assertions(1)

    const onOpenSearch = vi.fn<() => void>()

    await render(<RecipeListScreen onOpenSearch={onOpenSearch} recipes={[]} />)
    await fireEvent(screen.getByPlaceholderText('Rechercher une recette'), 'focus')

    expect(onOpenSearch).toHaveBeenCalledExactlyOnceWith()
  })

  it('should open the search from its button', async () => {
    expect.assertions(1)

    const onOpenSearch = vi.fn<() => void>()

    await render(<RecipeListScreen onOpenSearch={onOpenSearch} recipes={[]} />)
    await fireEvent.press(screen.getByRole('button', { name: 'Rechercher' }))

    expect(onOpenSearch).toHaveBeenCalledExactlyOnceWith()
  })
})
