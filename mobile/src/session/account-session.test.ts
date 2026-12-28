import { QueryClient } from '@tanstack/react-query'
import { describe, expect, it, onTestFinished, vi } from 'vitest'

import { client } from '@/services/api/gen/.kubb/client'
import { queueShoppingChange, shoppingChangesKey, startShoppingQueue } from '@/services/api/shopping-queue'
import { setOnline } from '@/test-utilities'

import { endSession, startSession } from './account-session'
import { getSessionState, requireSignIn } from './session'
import { sessionTokens } from './session-stub'

import type { ShoppingChange } from '@/services/api/shopping-change'

const OTHER_USER_ID = '019b0f7e-0000-7000-8000-00000000000b'
const RECIPES_KEY = ['recipes']

const change: ShoppingChange = {
  body: { addedNeed: false, changedAt: '2026-12-23T10:00:00Z', checked: true, needs: [], recipeNeeds: [] },
  line: { ingredientId: 'leek', name: 'Poireau', unitCode: null },
  type: 'check',
}

/** The app of a signed-in user, offline, with data read and a change that waits. */
const launchWithData = async () => {
  const fetchStub = vi.fn<(request: Request) => Promise<Response>>(async () => {
    return new Response(null, { status: 204 })
  })

  vi.stubGlobal('fetch', fetchStub)
  client.setConfig({ baseURL: 'https://api.test' })

  const queryClient = new QueryClient()

  queryClient.mount()
  onTestFinished(startShoppingQueue(queryClient))
  onTestFinished(() => {
    queryClient.unmount()
    queryClient.clear()
  })

  startSession(queryClient, sessionTokens())
  await setOnline(false)
  queryClient.setQueryData(RECIPES_KEY, ['Tarte'])
  void queueShoppingChange(queryClient, change)

  return {
    queryClient,
    sentPaths: () => {
      return fetchStub.mock.calls.map(([{ url }]) => {
        const { pathname } = new URL(url)

        return pathname
      })
    },
    waitingCount: () => {
      return queryClient.getMutationCache().findAll({ mutationKey: shoppingChangesKey, status: 'pending' }).length
    },
  }
}

describe('account session', () => {
  describe(startSession, () => {
    it('should keep the data and the changes of a user whose session had ended', async () => {
      expect.assertions(2)

      const { queryClient, waitingCount } = await launchWithData()

      requireSignIn()
      startSession(queryClient, sessionTokens(2))

      expect(queryClient.getQueryData(RECIPES_KEY)).toStrictEqual(['Tarte'])
      expect(waitingCount()).toBe(1)
    })

    it('should forget the data and the changes of another user, and never send them', async () => {
      expect.assertions(3)

      const { queryClient, sentPaths, waitingCount } = await launchWithData()

      requireSignIn()
      startSession(queryClient, sessionTokens(2, OTHER_USER_ID))

      expect(queryClient.getQueryData(RECIPES_KEY)).toBeUndefined()
      expect(waitingCount()).toBe(0)

      await setOnline(true)

      expect(sentPaths()).toStrictEqual([])
    })
  })

  describe(endSession, () => {
    it('should close the session and forget its data', async () => {
      expect.assertions(3)

      const { queryClient, waitingCount } = await launchWithData()

      endSession(queryClient)

      expect(getSessionState().session).toBeUndefined()
      expect(queryClient.getQueryData(RECIPES_KEY)).toBeUndefined()
      expect(waitingCount()).toBe(0)
    })
  })
})
