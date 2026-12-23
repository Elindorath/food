import { describe, expect, it, vi } from 'vitest'

import { fireEvent, render, screen } from '@/test-utilities'

import { SearchScreen } from './search-screen'


describe(SearchScreen, () => {
  it('should show the recent searches and categories before any search', async () => {
    expect.assertions(2)

    const onRecentSearchPress = vi.fn<(query: string) => void>()

    await render(
      <SearchScreen
        categories={[{ id: 'c1', imageUrl: 'https://example.com/desserts.jpg', label: 'Desserts' }]}
        onRecentSearchPress={onRecentSearchPress}
        recentSearches={['carbonara']}
      />,
    )
    await fireEvent.press(screen.getByText('carbonara'))

    expect(screen.getByText('Desserts')).toBeOnTheScreen()
    expect(onRecentSearchPress).toHaveBeenCalledWith('carbonara')
  })

  it('should pass the typed text', async () => {
    expect.assertions(1)

    const onQueryChange = vi.fn<(query: string) => void>()

    await render(<SearchScreen onQueryChange={onQueryChange} />)
    await fireEvent.changeText(screen.getByPlaceholderText('Recette, ingrédient, catégorie'), 'carbo')

    expect(onQueryChange).toHaveBeenCalledExactlyOnceWith('carbo')
  })

  it('should render the result count and rows', async () => {
    expect.assertions(2)

    await render(
      <SearchScreen resultCount={12} results={[{ id: 'r1', title: 'Crêpes' }, { id: 'r2', title: 'Gaufres' }]} />,
    )

    expect(screen.getByText('12 recettes')).toBeOnTheScreen()
    expect(screen.getByText('Gaufres')).toBeOnTheScreen()
  })

  it('should remove an active filter', async () => {
    expect.assertions(2)

    const onRemove = vi.fn<() => void>()

    await render(
      <SearchScreen
        filters={{ active: [{ label: 'Dessert', onRemove }], count: 1, onPress: vi.fn<() => void>(), shortcuts: [{ label: 'Végétarien', onPress: vi.fn<() => void>() }] }}
        results={[{ id: 'r1', title: 'Crêpes' }]}
      />,
    )
    await fireEvent.press(screen.getByLabelText('Retirer Dessert'))

    expect(screen.queryByText('Végétarien')).toBeNull()
    expect(onRemove).toHaveBeenCalledExactlyOnceWith()
  })

  it('should offer the shortcuts while no filter is active', async () => {
    expect.assertions(2)

    await render(
      <SearchScreen filters={{ count: 0, onPress: vi.fn<() => void>(), shortcuts: [{ label: 'Végétarien', onPress: vi.fn<() => void>() }] }} results={[]} />,
    )

    expect(screen.getByText('Végétarien')).toBeOnTheScreen()
    expect(screen.getByText('Aucun résultat')).toBeOnTheScreen()
  })

  it('should retry from the error state', async () => {
    expect.assertions(2)

    const onRetry = vi.fn<() => void>()

    await render(<SearchScreen onRetry={onRetry} results={[]} isError />)
    await fireEvent.press(screen.getByText('Réessayer'))

    expect(screen.getByText('Recherche indisponible')).toBeOnTheScreen()
    expect(onRetry).toHaveBeenCalledExactlyOnceWith()
  })

  it('should show the suggestions instead of the results and the filters, a recipe opening as a result does', async () => {
    expect.assertions(3)

    const onRecipePress = vi.fn<(id: string) => void>()

    await render(
      <SearchScreen
        filters={{ active: [{ label: 'Dessert', onRemove: vi.fn<() => void>() }], count: 1, onPress: vi.fn<() => void>(), shortcuts: [] }}
        onRecipePress={onRecipePress}
        query="gau"
        results={[{ id: 'r1', title: 'Crêpes' }]}
        suggestions={{ categories: [], ingredients: [], recipes: [{ id: 'r2', title: 'Gaufres' }] }}
      />,
    )
    await fireEvent.press(screen.getByText('Gaufres'))

    expect(screen.queryByText('Crêpes')).toBeNull()
    expect(screen.queryByLabelText('Retirer Dessert')).toBeNull()
    expect(onRecipePress).toHaveBeenCalledExactlyOnceWith('r2')
  })
})

