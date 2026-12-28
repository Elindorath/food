import { mutationOptions } from '@tanstack/react-query'

import { parseJson } from '@/utils/parse-json'
import { storage } from '@/utils/storage'

import { isRetryable } from './is-retryable'
import { sendShoppingChange } from './send-shopping-change'
import { applyShoppingChanges, shoppingChangeSchema } from './shopping-change'
import { refreshShoppingLists, shoppingListsKey } from './shopping-lists'
import { stockKey } from './use-stock'

import type { MutationState, QueryClient } from '@tanstack/react-query'

import type { ShoppingList } from './gen/types/ShoppingList'
import type { ShoppingChange } from './shopping-change'

/** The state of a change in the queue. */
type ShoppingChangeState = MutationState<unknown, Error, ShoppingChange>

const QUEUE_KEY = 'shopping-queue'

/** How long a refused change waits for the user to open the list and read about it. */
const REFUSED_CHANGE_MS = Temporal.Duration.from({ hours: 24 }).total('milliseconds')

const CHANGES = 'shopping-changes'

const shoppingChangesKey = [CHANGES] as const

// The changes of an account that left the device: one already on its way is not sent again.
const dropped = new WeakSet<ShoppingChange>()

const changesWaiting = (queryClient: QueryClient) => {
  return queryClient.getMutationCache().findAll({ mutationKey: shoppingChangesKey, status: 'pending' })
}

/** Drops the changes that wait, and forgets those the API refused. */
const clearShoppingQueue = (queryClient: QueryClient) => {
  const cache = queryClient.getMutationCache()
  const changes = cache.findAll({ mutationKey: shoppingChangesKey })

  for (const mutation of changes) {
    // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion -- The mutation key only names shopping changes
    const { variables } = mutation.state as ShoppingChangeState

    if (variables !== undefined) {
      dropped.add(variables)
    }

    cache.remove(mutation)
  }
}

/** Writes a sent change in the lists on the device, still dated of their last read, until they are read again. */
const keepSentChange = async (queryClient: QueryClient, change: ShoppingChange) => {
  // A read started before the change was sent would bring the list back without it.
  await queryClient.cancelQueries({ queryKey: shoppingListsKey })

  const lists = queryClient.getQueriesData<ShoppingList>({ queryKey: shoppingListsKey })

  for (const [queryKey, list] of lists) {
    queryClient.setQueryData(queryKey, list && applyShoppingChanges(list, [change]), { updatedAt: queryClient.getQueryState(queryKey)?.dataUpdatedAt })
  }
}

/** Adds a change to the queue. */
const queueShoppingChange = async (queryClient: QueryClient, change: ShoppingChange) => {
  try {
    await queryClient.getMutationCache().build(queryClient, shoppingChangeOptions(queryClient)).execute(change)
  } catch {
    // The list says which changes were refused.
  }
}

const readQueue = () => {
  const stored = parseJson(storage.getString(QUEUE_KEY) ?? '[]')

  return Array.isArray(stored)
    ? stored.flatMap((change) => {
        const parsed = shoppingChangeSchema.safeParse(change)

        return parsed.success ? [parsed.data] : []
      })
    : []
}

/**
 * Sends the changes of the shopping list one by one, in the order they were made. One the API could not take waits and
 * is sent again; one it refuses is dropped. The lists are read again after the last one.
 */
const shoppingChangeOptions = (queryClient: QueryClient) => {
  return mutationOptions({
    gcTime: REFUSED_CHANGE_MS,
    mutationKey: shoppingChangesKey,
    networkMode: 'online',
    scope: { id: CHANGES },
    mutationFn: async (change: ShoppingChange) => {
      if (dropped.has(change)) {
        throw new Error('The account of this change left the device')
      }

      return sendShoppingChange(change)
    },
    onSettled: (_data, _error, change) => {
      // The settled change still counts as waiting.
      if (changesWaiting(queryClient).length === 1) {
        void refreshShoppingLists(queryClient)
      }

      if (change.type === 'putAway') {
        void queryClient.invalidateQueries({ queryKey: stockKey })
      }
    },
    onSuccess: async (_data, change) => {
      if (!dropped.has(change)) {
        await keepSentChange(queryClient, change)
      }
    },
    retry: (_failureCount, error) => {
      return isRetryable(error)
    },
  })
}

/**
 * Sends again the changes the last launch of the app left waiting, and keeps on the device those that wait, whatever
 * their age or the version of the app that made them.
 *
 * @returns what stops keeping them
 */
const startShoppingQueue = (queryClient: QueryClient) => {
  const waiting = readQueue()

  for (const change of waiting) {
    void queueShoppingChange(queryClient, change)
  }

  return queryClient.getMutationCache().subscribe(({ mutation }) => {
    if (mutation?.options.mutationKey?.[0] === CHANGES) {
      storeQueue(queryClient)
    }
  })
}

const storeQueue = (queryClient: QueryClient) => {
  storage.set(QUEUE_KEY, JSON.stringify(changesWaiting(queryClient).map(({ state }) => {
    return state.variables
  })))
}

export { clearShoppingQueue, queueShoppingChange, shoppingChangeOptions, shoppingChangesKey, startShoppingQueue }
export type { ShoppingChangeState }
