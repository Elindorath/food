import { clearLastNotificationResponse, useLastNotificationResponse } from 'expo-notifications'
import { describe, expect, it, onTestFinished, vi } from 'vitest'

import { DEFAULT_SETTINGS } from '@/account/settings'
import { storeSettings } from '@/account/stored-settings'
import { notificationResponse } from '@/reminders/notification-response-stub'
import { fireEvent, screen, setOnline, waitFor } from '@/test-utilities'

import { renderNavigator, tabState } from '../render-navigator'

import {
  API_URL,
  BUTTER_ID,
  CREAM_ID,
  MILK_ID,
  problemResponse,
  RECIPE_ID,
  renderChoosing,
  renderSearch,
  search,
  searchesOf,
  searchPage,
  stubApi,
  type,
} from './search-stub'

/** Search as opened by touching an expiry reminder about cream and butter. */
const renderFromReminder = async () => {
  vi.mocked(useLastNotificationResponse).mockReturnValue(notificationResponse({
    payload: { ingredients: [{ ingredientId: CREAM_ID, name: 'Crème fraîche' }, { ingredientId: BUTTER_ID, name: 'Beurre' }] },
  }))
  onTestFinished(() => {
    vi.mocked(useLastNotificationResponse).mockReturnValue(null)
  })

  await renderNavigator({ initialState: tabState('home') })
}

describe('SearchRoute', () => {
  it('should search the text submitted with the search key', async () => {
    expect.assertions(3)

    const fetchStub = stubApi()

    await renderSearch()
    await search('  carbonara ')

    await expect(screen.findByText('Spaghetti carbonara')).resolves.toBeOnTheScreen()
    expect(screen.getByText('1 recette')).toBeOnTheScreen()
    expect(searchesOf(fetchStub)).toStrictEqual([{ q: 'carbonara', sort: 'RELEVANCE' }])
  })

  it('should search the text typed with the search button', async () => {
    expect.assertions(2)

    const fetchStub = stubApi()

    await renderSearch()
    await type('carbonara')
    await fireEvent.press(screen.getByRole('button', { name: 'Rechercher' }))

    await expect(screen.findByText('Spaghetti carbonara')).resolves.toBeOnTheScreen()
    expect(searchesOf(fetchStub)).toStrictEqual([{ q: 'carbonara', sort: 'RELEVANCE' }])
  })

  it('should search again in the order chosen in the sort sheet', async () => {
    expect.hasAssertions()

    const fetchStub = stubApi()

    await renderSearch()
    await search('carbonara')
    await fireEvent.press(await screen.findByLabelText('Trier par Pertinence'))
    await fireEvent.press(screen.getByText('Plus rapides'))

    await waitFor(() => {
      expect(searchesOf(fetchStub)).toContainEqual({ q: 'carbonara', sort: 'DURATION' })
    })
  })

  it('should show the home again once the text is cleared', async () => {
    expect.assertions(1)

    stubApi()

    await renderSearch()
    await search('carbonara')
    await screen.findByText('Spaghetti carbonara')
    await type('')

    expect(screen.queryByText('Spaghetti carbonara')).toBeNull()
  })

  it('should open the detail of the recipe pressed', async () => {
    expect.assertions(1)

    const fetchStub = stubApi()

    await renderSearch()
    await search('carbonara')
    await fireEvent.press(await screen.findByText('Spaghetti carbonara'))

    expect(fetchStub.mock.calls.map(([request]) => {
      return request.url
    })).toContain(`${API_URL}/recipes/${RECIPE_ID}`)
  })

  it('should show the error state on a failed search, and the results once a retry succeeds', async () => {
    expect.assertions(1)

    let searchCount = 0

    stubApi({
      'GET /recipes': () => {
        searchCount += 1

        return searchCount === 1 ? problemResponse() : Response.json(searchPage)
      },
    })

    await renderSearch()
    await search('carbonara')
    await fireEvent.press(await screen.findByText('Réessayer'))

    await expect(screen.findByText('Spaghetti carbonara')).resolves.toBeOnTheScreen()
  })

  it('should search the ingredients chosen in « Cuisiner avec ce que j’ai », with the missing ones of each recipe', async () => {
    expect.hasAssertions()

    const fetchStub = stubApi({
      'GET /recipes': () => {
        return Response.json({ ...searchPage, items: [{ ...searchPage.items[0], missingIngredientCount: 2 }] })
      },
    })

    await renderSearch()
    await fireEvent.press(await screen.findByText('Cuisiner avec ce que j’ai'))
    await fireEvent.press(await screen.findByText('Beurre'))
    await fireEvent.press(screen.getByText('Voir les recettes'))

    await expect(screen.findByText('Il manque 2 ingrédients')).resolves.toBeOnTheScreen()
    expect(searchesOf(fetchStub)).toStrictEqual([{ ingredientIds: [CREAM_ID, BUTTER_ID], sort: 'RELEVANCE' }])
    expect(screen.getByText('Crème fraîche')).toBeOnTheScreen()
  })

  it('should open « Cuisiner avec ce que j’ai » when asked by the route, with the ingredients to use soon checked', async () => {
    expect.assertions(2)

    stubApi()

    await renderChoosing()

    await expect(screen.findByRole('checkbox', { name: /Crème fraîche/u, checked: true })).resolves.toBeOnTheScreen()
    expect(screen.getByRole('checkbox', { name: /Beurre/u, checked: false })).toBeOnTheScreen()
  })

  it('should show the home again once the last ingredient is removed', async () => {
    expect.hasAssertions()

    stubApi()

    await renderChoosing()
    await screen.findByRole('checkbox', { name: /Crème fraîche/u, checked: true })
    await fireEvent.press(screen.getByText('Voir les recettes'))
    await screen.findByText('Spaghetti carbonara')
    await fireEvent.press(screen.getByLabelText('Retirer Crème fraîche'))

    await waitFor(() => {
      expect(screen.queryByText('Spaghetti carbonara')).toBeNull()
    })
  })

  it('should search the ingredients of a touched expiry reminder, without the keyboard', async () => {
    expect.hasAssertions()

    const fetchStub = stubApi()

    await renderFromReminder()

    await expect(screen.findByText('Spaghetti carbonara')).resolves.toBeOnTheScreen()
    expect(searchesOf(fetchStub)).toStrictEqual([{ ingredientIds: [CREAM_ID, BUTTER_ID], sort: 'RELEVANCE' }])
    expect(screen.getByLabelText('Retirer Beurre')).toBeOnTheScreen()
    expect(screen.getByPlaceholderText('Recette, ingrédient, catégorie')).not.toHaveProp('autoFocus', true)
    expect(clearLastNotificationResponse).toHaveBeenCalledExactlyOnceWith()
  })

  it('should come back to « Mes recettes » from the search of a touched expiry reminder', async () => {
    expect.assertions(1)

    stubApi()

    await renderFromReminder()
    await fireEvent.press(await screen.findByLabelText('Retour'))

    await expect(screen.findByText('Mes recettes')).resolves.toBeOnTheScreen()
  })

  it('should search within the food preferences, shown as filters and in the count', async () => {
    expect.assertions(4)

    storeSettings({ ...DEFAULT_SETTINGS, avoidedIngredients: [{ id: MILK_ID, name: 'Lait' }], diet: 'vegetarian', restrictions: ['glutenFree'] })

    const fetchStub = stubApi()

    await renderSearch()
    await search('carbonara')

    await expect(screen.findByText('1 recette · selon vos préférences')).resolves.toBeOnTheScreen()
    expect(searchesOf(fetchStub)).toStrictEqual([{ diet: 'VEGETARIAN', excludedAllergens: 'GLUTEN', excludedIngredientIds: MILK_ID, q: 'carbonara', sort: 'RELEVANCE' }])
    expect(screen.getByLabelText('Retirer Végétarien')).toBeOnTheScreen()
    expect(screen.getByLabelText('Retirer Sans lait')).toBeOnTheScreen()
  })

  it('should search without a preference once its filter is removed', async () => {
    expect.hasAssertions()

    storeSettings({ ...DEFAULT_SETTINGS, diet: 'vegan' })

    const fetchStub = stubApi()

    await renderSearch()
    await search('carbonara')
    await fireEvent.press(await screen.findByLabelText('Retirer Végétalien'))

    await expect(screen.findByText('1 recette')).resolves.toBeOnTheScreen()
    expect(searchesOf(fetchStub).at(-1)).toStrictEqual({ q: 'carbonara', sort: 'RELEVANCE' })
  })

  it('should search from the season preference of the account settings, until its filter is removed', async () => {
    expect.assertions(4)

    storeSettings({ ...DEFAULT_SETTINGS, seasonPreference: 'inSeason' })

    const fetchStub = stubApi()

    await renderSearch()
    await search('carbonara')

    await expect(screen.findByText('1 recette · selon vos préférences')).resolves.toBeOnTheScreen()
    expect(searchesOf(fetchStub)).toStrictEqual([{
      climateZoneCode: 'FR',
      q: 'carbonara',
      seasonMatch: 'IN_SEASON',
      seasonMonths: String(Temporal.Now.plainDateISO().month),
      sort: 'RELEVANCE',
    }])

    await fireEvent.press(screen.getByLabelText('Retirer De saison'))

    await expect(screen.findByText('1 recette')).resolves.toBeOnTheScreen()
    expect(searchesOf(fetchStub).at(-1)).toStrictEqual({ q: 'carbonara', sort: 'RELEVANCE' })
  })

  it('should not avoid an ingredient chosen for the search', async () => {
    expect.hasAssertions()

    storeSettings({ ...DEFAULT_SETTINGS, avoidedIngredients: [{ id: BUTTER_ID, name: 'Beurre' }] })

    const fetchStub = stubApi()

    vi.mocked(useLastNotificationResponse).mockReturnValue(notificationResponse({ payload: { ingredients: [{ ingredientId: BUTTER_ID, name: 'Beurre' }] } }))
    onTestFinished(() => {
      vi.mocked(useLastNotificationResponse).mockReturnValue(null)
    })

    await renderNavigator({ initialState: tabState('home') })

    await expect(screen.findByText('1 recette')).resolves.toBeOnTheScreen()
    expect(searchesOf(fetchStub)).toStrictEqual([{ ingredientIds: BUTTER_ID, sort: 'RELEVANCE' }])
  })

  it('should search without text from a shortcut of the home, then show the filter it set', async () => {
    expect.hasAssertions()

    const fetchStub = stubApi()

    await renderSearch()
    await fireEvent.press(screen.getByText('≤ 30 min'))

    await expect(screen.findByText('Spaghetti carbonara')).resolves.toBeOnTheScreen()
    expect(searchesOf(fetchStub)).toStrictEqual([{ maxTotalDuration: 'PT30M', sort: 'RELEVANCE' }])
    expect(screen.getByLabelText('Retirer ≤ 30 min')).toBeOnTheScreen()
    expect(screen.queryByText('Végétarien')).not.toBeOnTheScreen()
  })

  it.for([
    { label: 'De saison', seasonMatch: 'IN_SEASON' },
    { label: 'Rien hors saison', seasonMatch: 'NOT_OUT_OF_SEASON' },
  ])('should search the current month from the shortcut « $label »', async ({ label, seasonMatch }) => {
    expect.hasAssertions()

    const fetchStub = stubApi()

    await renderSearch()
    await fireEvent.press(screen.getByText(label))

    await expect(screen.findByText('Spaghetti carbonara')).resolves.toBeOnTheScreen()
    expect(searchesOf(fetchStub)).toStrictEqual([{ climateZoneCode: 'FR', seasonMatch, seasonMonths: String(Temporal.Now.plainDateISO().month), sort: 'RELEVANCE' }])
    expect(screen.getByLabelText(`Retirer ${label}`)).toBeOnTheScreen()
  })

  it('should count the recipes the panel finds and search with them once applied', async () => {
    expect.hasAssertions()

    const fetchStub = stubApi()

    await renderSearch()
    await search('carbonara')
    await fireEvent.press(await screen.findByRole('button', { name: 'Filtres' }))
    await fireEvent.press(await screen.findByText('Dessert'))

    await waitFor(() => {
      expect(searchesOf(fetchStub).at(-1)).toStrictEqual({ dishTypeCodes: 'DESSERT', limit: '1', q: 'carbonara', sort: 'RELEVANCE' })
    })

    await fireEvent.press(screen.getByText('Afficher 1 recette'))

    await waitFor(() => {
      expect(searchesOf(fetchStub).at(-1)).toStrictEqual({ dishTypeCodes: 'DESSERT', q: 'carbonara', sort: 'RELEVANCE' })
    })

    expect(screen.getByLabelText('Retirer Dessert')).toBeOnTheScreen()
  })

  it('should say how many filters find nothing, and reset them back to the home', async () => {
    expect.hasAssertions()

    stubApi({
      'GET /recipes': () => {
        return Response.json({ items: [], nextCursor: null, total: 0 })
      },
    })

    await renderSearch()
    await fireEvent.press(screen.getByText('Végétarien'))

    await expect(screen.findByText('Aucune recette avec ce filtre')).resolves.toBeOnTheScreen()

    await fireEvent.press(screen.getByText('Réinitialiser les filtres'))

    expect(screen.getByText('≤ 30 min')).toBeOnTheScreen()
    expect(screen.queryByText('Aucune recette avec ce filtre')).not.toBeOnTheScreen()
  })

  it('should show the recipes of the preferences once the panel is applied from the home', async () => {
    expect.hasAssertions()

    storeSettings({ ...DEFAULT_SETTINGS, diet: 'vegetarian' })

    const fetchStub = stubApi()

    await renderSearch()
    await fireEvent.press(screen.getByRole('button', { name: /^Filtres/u }))
    await fireEvent.press(await screen.findByText('Afficher 1 recette'))

    await expect(screen.findByText('Spaghetti carbonara')).resolves.toBeOnTheScreen()
    expect(searchesOf(fetchStub).at(-1)).toStrictEqual({ diet: 'VEGETARIAN', sort: 'RELEVANCE' })
  })

  it('should say the search is unavailable offline', async () => {
    expect.assertions(1)

    stubApi()

    await renderSearch()
    await setOnline(false)
    await search('carbonara')

    await expect(screen.findByText('Recherche indisponible')).resolves.toBeOnTheScreen()
  })
})
