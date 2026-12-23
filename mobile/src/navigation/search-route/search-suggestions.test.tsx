import { describe, expect, it } from 'vitest'

import { fireEvent, screen, waitFor } from '@/test-utilities'

import { API_URL, CREAM_ID, recentSearchesSent, RECIPE_ID, renderSearch, search, searchesOf, stubApi, type } from './search-stub'

const suggesting = () => {
  return stubApi({
    'GET /search-suggestions': () => {
      return Response.json({ ingredients: [{ id: CREAM_ID, name: 'Crème fraîche' }], recipes: [{ id: RECIPE_ID, title: 'Spaghetti carbonara' }] })
    },
  })
}

describe('SearchRoute, while typing', () => {
  it('should suggest recipes, ingredients and categories, without searching', async () => {
    expect.assertions(4)

    const fetchStub = suggesting()

    await renderSearch()
    await type('des')

    await expect(screen.findByText('Recettes avec crème fraîche')).resolves.toBeOnTheScreen()
    expect(screen.getByText('Spaghetti carbonara')).toBeOnTheScreen()
    expect(screen.getByText('Dessert')).toBeOnTheScreen()
    expect(searchesOf(fetchStub)).toStrictEqual([])
  })

  it('should open a suggested recipe, without recording the text typed', async () => {
    expect.assertions(2)

    const fetchStub = suggesting()

    await renderSearch()
    await type('spa')
    await fireEvent.press(await screen.findByText('Spaghetti carbonara'))

    expect(fetchStub.mock.calls.map(([request]) => {
      return request.url
    })).toContain(`${API_URL}/recipes/${RECIPE_ID}`)
    await expect(recentSearchesSent(fetchStub)).resolves.toStrictEqual([])
  })

  it('should search the recipes with a suggested ingredient, as a filter, the bar emptied', async () => {
    expect.hasAssertions()

    const fetchStub = suggesting()

    await renderSearch()
    await type('cre')
    await fireEvent.press(await screen.findByText('Recettes avec crème fraîche'))

    await waitFor(() => {
      expect(searchesOf(fetchStub)).toStrictEqual([{ requiredIngredientIds: CREAM_ID, sort: 'RELEVANCE' }])
    })

    expect(screen.getByLabelText('Retirer Avec crème fraîche')).toBeOnTheScreen()
    expect(screen.getByPlaceholderText('Recette, ingrédient, catégorie')).toHaveDisplayValue('')
  })

  it('should search the dish type of a suggested category', async () => {
    expect.hasAssertions()

    const fetchStub = suggesting()

    await renderSearch()
    await type('des')
    await fireEvent.press(await screen.findByText('Dessert'))

    await waitFor(() => {
      expect(searchesOf(fetchStub)).toStrictEqual([{ dishTypeCodes: 'DESSERT', sort: 'RELEVANCE' }])
    })
  })

  it('should suggest again once the text searched is changed', async () => {
    expect.assertions(2)

    suggesting()

    await renderSearch()
    await search('carbonara')
    await screen.findByText('1 recette')
    await type('carbo')

    await expect(screen.findByText('Recettes avec crème fraîche')).resolves.toBeOnTheScreen()
    expect(screen.queryByText('1 recette')).toBeNull()
  })

  it('should search the text of the field when the search key comes before it reaches the bar', async () => {
    expect.hasAssertions()

    const fetchStub = suggesting()

    await renderSearch()
    await fireEvent(screen.getByPlaceholderText('Recette, ingrédient, catégorie'), 'submitEditing', { nativeEvent: { text: 'carbonara' } })

    await waitFor(() => {
      expect(searchesOf(fetchStub)).toStrictEqual([{ q: 'carbonara', sort: 'RELEVANCE' }])
    })

    expect(screen.getByPlaceholderText('Recette, ingrédient, catégorie')).toHaveDisplayValue('carbonara')
  })
})
