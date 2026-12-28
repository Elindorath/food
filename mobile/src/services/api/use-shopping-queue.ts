import { useMutationState, useQueryClient } from '@tanstack/react-query'

import { changedNames } from './shopping-change'
import { shoppingChangesKey } from './shopping-queue'

import type { ShoppingChangeState } from './shopping-queue'

/** A single failure may be a slow answer; the API is out of reach from the second. */
const UNREACHABLE_FAILURES = 2

/** What becomes of the changes of the shopping list, those left by the last launch of the app included. */
export const useShoppingQueue = () => {
  const queryClient = useQueryClient()
  const changes = useMutationState<ShoppingChangeState>({ filters: { mutationKey: shoppingChangesKey } })

  return {
    /** Changes wait to be sent. */
    hasWaiting: changes.some(({ status }) => {
      return status === 'pending'
    }),

    /** Changes keep failing although the device has a network. */
    isApiUnreachable: changes.some(({ failureCount, status }) => {
      return status === 'pending' && failureCount >= UNREACHABLE_FAILURES
    }),

    /** The names of the items whose change the API refused, until `dismissRefused`. */
    refused: [...new Set(changes.flatMap(({ status, variables }) => {
      return (status === 'error' && variables !== undefined) ? changedNames(variables) : []
    }))],
    dismissRefused: () => {
      const cache = queryClient.getMutationCache()
      const refused = cache.findAll({ mutationKey: shoppingChangesKey, status: 'error' })

      for (const mutation of refused) {
        cache.remove(mutation)
      }
    },
  }
}
