import { QueryClientProvider } from '@tanstack/react-query'
import { describe, expect, it, vi } from 'vitest'

import { createQueryClient } from '@/navigation/render-navigator'
import { renderHook, waitFor } from '@/test-utilities'

import { client } from './gen/.kubb/client'
import { useRecentSearches } from './use-recent-searches'

import type { ReactNode } from 'react'

const API_URL = 'https://api.test'
const RECENT = ['crêpes', 'curry', 'tarte aux pommes', 'gaufres']

const problemResponse = () => {
  return Response.json({ status: 500, title: 'Internal Server Error', type: 'about:blank' }, {
    headers: { 'Content-Type': 'application/problem+json' },
    status: 500,
  })
}

const renderRecentSearches = async () => {
  const queryClient = createQueryClient()

  const wrapper = ({ children }: { readonly children: ReactNode; }) => {
    return (
      <QueryClientProvider client={queryClient}>
        {children}
      </QueryClientProvider>
    )
  }

  const { result } = await renderHook(useRecentSearches, { wrapper })

  await waitFor(() => {
    expect(result.current.queries).not.toHaveLength(0)
  })

  return result
}

/** Answers `GET /me/recent-searches` with `RECENT`, and any other request with `other`. */
const stubApi = (other: (request: Request) => Response) => {
  client.setConfig({ baseURL: API_URL })

  const fetchStub = vi.fn<(request: Request) => Promise<Response>>(async (request) => {
    return request.method === 'GET' ? Response.json({ queries: RECENT }) : other(request)
  })

  vi.stubGlobal('fetch', fetchStub)

  return fetchStub
}

describe(useRecentSearches, () => {
  it('should give the three most recent searches', async () => {
    expect.hasAssertions()

    stubApi(problemResponse)

    const result = await renderRecentSearches()

    expect(result.current.queries).toStrictEqual(['crêpes', 'curry', 'tarte aux pommes'])
  })

  it('should send a text trimmed, then show the list the API answers', async () => {
    expect.hasAssertions()

    const fetchStub = stubApi(() => {
      return Response.json({ queries: ['risotto', ...RECENT] })
    })
    const result = await renderRecentSearches()

    result.current.add('  risotto ')

    await waitFor(() => {
      expect(result.current.queries).toStrictEqual(['risotto', 'crêpes', 'curry'])
    })

    await expect(fetchStub.mock.calls.at(-1)?.[0].json()).resolves.toStrictEqual({ query: 'risotto' })
  })

  it('should not send a text of spaces', async () => {
    expect.hasAssertions()

    const fetchStub = stubApi(problemResponse)
    const result = await renderRecentSearches()

    result.current.add(' '.repeat(3))

    expect(fetchStub.mock.calls.filter(([request]) => {
      return request.method === 'POST'
    })).toHaveLength(0)
  })

  it('should put a removed search back when the API refuses its removal', async () => {
    expect.hasAssertions()

    stubApi(problemResponse)

    const result = await renderRecentSearches()

    result.current.remove('curry')

    await waitFor(() => {
      expect(result.current.queries).toStrictEqual(['crêpes', 'curry', 'tarte aux pommes'])
    })
  })
})
