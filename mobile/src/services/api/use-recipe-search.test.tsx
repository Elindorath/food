import { QueryClientProvider } from '@tanstack/react-query'
import { describe, expect, it, vi } from 'vitest'

import { createQueryClient } from '@/navigation/render-navigator'
import { renderHook, waitFor } from '@/test-utilities'

import { client } from './gen/.kubb/client'
import { useRecipeSearch } from './use-recipe-search'

import type { ReactNode } from 'react'

type Handler = () => Promise<Response> | Response

const API_URL = 'https://api.test'

const summary = (id: string, title: string) => {
  return { id, cookDuration: 'PT10M', difficulty: 1, photoUrl: null, prepDuration: 'PT5M', ratingAverage: null, ratingCount: 0, title }
}

const firstPage = {
  items: [summary('019b0f7e-0000-7000-8000-0000000000b1', 'Crêpes'), summary('019b0f7e-0000-7000-8000-0000000000b2', 'Gaufres')],
  nextCursor: 'page-2',
  total: 3,
}

const firstPageResponse = () => {
  return Response.json(firstPage)
}

const secondPage = { items: [summary('019b0f7e-0000-7000-8000-0000000000b3', 'Pancakes')], nextCursor: null, total: 3 }

const problemResponse = () => {
  return Response.json({ status: 500, title: 'Internal Server Error', type: 'about:blank' }, {
    headers: { 'Content-Type': 'application/problem+json' },
    status: 500,
  })
}

const renderSearch = async () => {
  const queryClient = createQueryClient()

  const wrapper = ({ children }: { readonly children: ReactNode; }) => {
    return (
      <QueryClientProvider client={queryClient}>
        {children}
      </QueryClientProvider>
    )
  }

  const { result } = await renderHook(() => {
    return useRecipeSearch('crêpes', 'RELEVANCE')
  }, { wrapper })

  await waitFor(() => {
    expect(result.current.results).toHaveLength(2)
  })

  return result
}

/** Answers the first page, then each next page with `nextPage`. */
const stubSearch = (nextPage: Handler) => {
  client.setConfig({ baseURL: API_URL })

  const fetchStub = vi.fn<(request: Request) => Promise<Response>>(async (request) => {
    const url = new URL(request.url)
    const respond = url.searchParams.has('cursor') ? nextPage : firstPageResponse

    return respond()
  })

  vi.stubGlobal('fetch', fetchStub)

  return fetchStub
}

describe(useRecipeSearch, () => {
  it('should add the next page, asked with the cursor of the last one', async () => {
    expect.hasAssertions()

    const fetchStub = stubSearch(() => {
      return Response.json(secondPage)
    })
    const result = await renderSearch()

    result.current.loadMore()

    await waitFor(() => {
      expect(result.current.results?.map(({ title }) => {
        return title
      })).toStrictEqual(['Crêpes', 'Gaufres', 'Pancakes'])
    })

    expect(result.current.total).toBe(3)

    const nextPageUrl = new URL(fetchStub.mock.calls[1]?.[0].url ?? '')

    expect(nextPageUrl.searchParams.get('cursor')).toBe('page-2')
    expect(fetchStub).toHaveBeenCalledTimes(2)
  })

  it('should keep the results shown when the next page fails', async () => {
    expect.hasAssertions()

    const fetchStub = stubSearch(problemResponse)
    const result = await renderSearch()

    result.current.loadMore()

    await waitFor(() => {
      expect(fetchStub).toHaveBeenCalledTimes(2)
    })
    await waitFor(() => {
      expect(result.current.isLoadingMore).toBe(false)
    })

    expect(result.current).toMatchObject({ isError: false, results: [{ title: 'Crêpes' }, { title: 'Gaufres' }] })
  })

  it('should search by ingredients without text, sorted, and not without either', async () => {
    expect.hasAssertions()

    const fetchStub = stubSearch(firstPageResponse)
    const queryClient = createQueryClient()

    const wrapper = ({ children }: { readonly children: ReactNode; }) => {
      return (
        <QueryClientProvider client={queryClient}>
          {children}
        </QueryClientProvider>
      )
    }

    const { rerender, result } = await renderHook(({ ingredientIds }: { ingredientIds: string[]; }) => {
      return useRecipeSearch('', 'RELEVANCE', { ingredientIds })
    }, { initialProps: { ingredientIds: [] as string[] }, wrapper })

    expect(result.current.results).toBeUndefined()
    expect(fetchStub).not.toHaveBeenCalled()

    await rerender({ ingredientIds: ['tomato', 'onion'] })

    await waitFor(() => {
      expect(result.current.results).toHaveLength(2)
    })

    const url = new URL(fetchStub.mock.calls[0]?.[0].url ?? '')

    expect(url.searchParams.getAll('ingredientIds')).toStrictEqual(['onion', 'tomato'])
    expect(url.searchParams.has('q')).toBe(false)
  })
})
