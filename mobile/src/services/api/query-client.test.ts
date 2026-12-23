import { QueryClient, queryOptions } from '@tanstack/react-query'
import { persistQueryClientRestore, persistQueryClientSave } from '@tanstack/react-query-persist-client'
import { describe, expect, it, vi } from 'vitest'

import { defaultOptions, persistOptions } from './query-client'
import { typedQuery } from './typed-query'

const DAY_MS = 86_400_000

const stockOptions = queryOptions({
  queryKey: ['stock'],
  queryFn: () => {
    return ['Beurre']
  },
})

const searchOptions = queryOptions({
  ...typedQuery,
  queryKey: ['search'],
  queryFn: () => {
    return ['Crêpes']
  },
})

/** What a new launch of the app, `later` milliseconds after the last one, reads back from the device. */
const relaunch = async (queryClient: QueryClient, later = 0) => {
  await persistQueryClientSave({ ...persistOptions, queryClient })

  const nextClient = new QueryClient({ defaultOptions })

  vi.useFakeTimers({ now: Date.now() + later, toFake: ['Date'] })

  try {
    await persistQueryClientRestore({ ...persistOptions, queryClient: nextClient })
  } finally {
    vi.useRealTimers()
  }

  return nextClient
}

describe('persistOptions', () => {
  it('should bring back what the API answered, but the searches typed', async () => {
    expect.assertions(2)

    const queryClient = new QueryClient({ defaultOptions })

    await queryClient.query(stockOptions)
    await queryClient.query(searchOptions)

    const nextClient = await relaunch(queryClient)

    expect(nextClient.getQueryData(stockOptions.queryKey)).toStrictEqual(['Beurre'])
    expect(nextClient.getQueryData(searchOptions.queryKey)).toBeUndefined()
  })

  it('should forget what was kept for more than 7 days', async () => {
    expect.assertions(1)

    const queryClient = new QueryClient({ defaultOptions })

    await queryClient.query(stockOptions)

    const nextClient = await relaunch(queryClient, 8 * DAY_MS)

    expect(nextClient.getQueryData(stockOptions.queryKey)).toBeUndefined()
  })
})
