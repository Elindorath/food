import { QueryClient } from '@tanstack/react-query'
import { describe, expect, it, vi } from 'vitest'

import { setOnline } from '@/test-utilities'
import { storage } from '@/utils/storage'

import { client } from './gen/.kubb/client'
import { shoppingListsKey } from './shopping-lists'
import { queueShoppingChange, startShoppingQueue } from './shopping-queue'

import type { Mutation } from '@tanstack/react-query'

import type { ShoppingList } from './gen/types/ShoppingList'
import type { ShoppingChange } from './shopping-change'

const LIST_KEY = [...shoppingListsKey, { from: '2026-12-23', to: '2026-12-27' }]
const READ_AT = 1_000

const check = (name: string): ShoppingChange => {
  return {
    body: { addedNeed: false, changedAt: '2026-12-23T10:00:00Z', checked: true, needs: [], recipeNeeds: [] },
    line: { ingredientId: name, name, unitCode: null },
    type: 'check',
  }
}

const isPaused = ({ state }: Mutation) => {
  return state.isPaused
}

/** Starts the app: its queue sends again what the last launch left. */
const launch = () => {
  const queryClient = new QueryClient()

  // Resumes the paused changes once online, as the provider does.
  queryClient.mount()

  const stop = startShoppingQueue(queryClient)

  return {
    queryClient,
    close: () => {
      stop()
      queryClient.unmount()
      queryClient.clear()
    },
    hasPaused: async (count: number) => {
      await vi.waitFor(() => {
        expect(queryClient.getMutationCache().findAll({ predicate: isPaused })).toHaveLength(count)
      })
    },
    make: (change: ShoppingChange) => {
      void queueShoppingChange(queryClient, change)
    },
  }
}

/** Answers the change of each item by its name with a status, 204 by default. */
const stubApi = (statuses: { [name: string]: number; } = {}) => {
  client.setConfig({ baseURL: 'https://api.test' })

  const sent: string[] = []

  vi.stubGlobal('fetch', vi.fn<(request: Request) => Promise<Response>>(async ({ url }) => {
    const { pathname } = new URL(url)
    const name = pathname.split('/').at(-2) ?? ''

    sent.push(name)

    return new Response(null, { status: statuses[name] ?? 204 })
  }))

  return sent
}

describe(startShoppingQueue, () => {
  it('should send in their order the changes the last launch left, even after a refused one', async () => {
    expect.hasAssertions()

    const sent = stubApi({ pear: 404 })
    const first = launch()

    await setOnline(false)
    first.make(check('leek'))
    first.make(check('pear'))
    first.make(check('milk'))
    await first.hasPaused(3)
    first.close()

    const second = launch()

    await second.hasPaused(3)

    expect(sent).toStrictEqual([])

    await setOnline(true)

    await vi.waitFor(() => {
      expect(sent).toStrictEqual(['leek', 'pear', 'milk'])
    })
    await vi.waitFor(() => {
      expect(storage.getString('shopping-queue')).toBe('[]')
    })

    second.close()
  })

  it('should keep a change the API could not take', async () => {
    expect.hasAssertions()

    const sent = stubApi({ leek: 503 })
    const { close, make } = launch()

    make(check('leek'))

    await vi.waitFor(() => {
      expect(sent).toStrictEqual(['leek'])
    })

    expect(storage.getString('shopping-queue')).toContain('leek')

    close()
  })

  it('should start without the stored changes it cannot read', () => {
    storage.set('shopping-queue', JSON.stringify([{ type: 'unknown' }, check('leek')]))
    stubApi()

    const { close, queryClient } = launch()

    expect(queryClient.isMutating()).toBe(1)

    close()
  })

  it('should write a sent change in the lists on the device, still dated of their last read', async () => {
    expect.hasAssertions()

    stubApi()

    const { close, make, queryClient } = launch()

    queryClient.setQueryData<ShoppingList>(LIST_KEY, {
      items: [{ ingredientId: 'leek', name: 'leek', added: null, aisleCode: 'produce', needs: [], quantity: null, recipeNeeds: [], status: 'TO_BUY', unitCode: null }],
      stocked: [],
    }, { updatedAt: READ_AT })
    make(check('leek'))

    await vi.waitFor(() => {
      expect(queryClient.getQueryData<ShoppingList>(LIST_KEY)?.items).toMatchObject([{ status: 'CHECKED' }])
    })

    expect(queryClient.getQueryState(LIST_KEY)?.dataUpdatedAt).toBe(READ_AT)

    close()
  })
})
