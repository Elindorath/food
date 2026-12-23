import { describe, expect, it } from 'vitest'

import { fireEvent, screen, waitFor } from '@/test-utilities'

import { recentSearchesSent, renderSearch, searchesOf, stubApi, type } from './search-stub'

describe('SearchRoute home', () => {
  it('should fill the search with a recent search pressed, and put it first again', async () => {
    expect.hasAssertions()

    const fetchStub = stubApi({
      'GET /me/recent-searches': () => {
        return Response.json({ queries: ['tarte aux pommes', 'curry'] })
      },
    })

    await renderSearch()
    await fireEvent.press(await screen.findByText('curry'))

    await expect(screen.findByText('Spaghetti carbonara')).resolves.toBeOnTheScreen()
    expect(screen.getByDisplayValue('curry')).toBeOnTheScreen()
    expect(searchesOf(fetchStub)).toStrictEqual([{ q: 'curry', sort: 'RELEVANCE' }])
    await expect(recentSearchesSent(fetchStub)).resolves.toStrictEqual([{ query: 'curry' }])
  })

  it('should remove a recent search with its « × »', async () => {
    expect.hasAssertions()

    const fetchStub = stubApi({
      'DELETE /me/recent-searches/tarte%20aux%20pommes': () => {
        return new Response(null, { status: 204 })
      },
      'GET /me/recent-searches': () => {
        return Response.json({ queries: ['tarte aux pommes', 'curry'] })
      },
    })

    await renderSearch()
    await fireEvent.press(await screen.findByLabelText('Effacer « tarte aux pommes »'))

    await waitFor(() => {
      expect(screen.queryByText('tarte aux pommes')).not.toBeOnTheScreen()
    })

    expect(screen.getByText('curry')).toBeOnTheScreen()
    expect(fetchStub.mock.calls.map(([request]) => {
      const { pathname } = new URL(request.url)

      return `${request.method} ${pathname}`
    })).toContain('DELETE /me/recent-searches/tarte%20aux%20pommes')
  })

  it('should record the text searched with the search key, and the text of a recipe opened', async () => {
    expect.hasAssertions()

    const fetchStub = stubApi()

    await renderSearch()
    await type('carbonara')
    await fireEvent(screen.getByPlaceholderText('Recette, ingrédient, catégorie'), 'submitEditing')
    await fireEvent.press(await screen.findByText('Spaghetti carbonara'))

    await waitFor(async () => {
      await expect(recentSearchesSent(fetchStub)).resolves.toStrictEqual([{ query: 'carbonara' }, { query: 'carbonara' }])
    })
  })

  it('should search the dish type of a tile pressed, shown as a filter', async () => {
    expect.hasAssertions()

    const fetchStub = stubApi()

    await renderSearch()
    await fireEvent.press(await screen.findByRole('button', { name: 'Dessert' }))

    await expect(screen.findByText('Spaghetti carbonara')).resolves.toBeOnTheScreen()
    expect(searchesOf(fetchStub)).toStrictEqual([{ dishTypeCodes: 'DESSERT', sort: 'RELEVANCE' }])
    expect(screen.getByLabelText('Retirer Dessert')).toBeOnTheScreen()
  })
})
