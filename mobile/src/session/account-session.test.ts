import { QueryClient } from '@tanstack/react-query'
import { describe, expect, it, onTestFinished, vi } from 'vitest'

import { client } from '@/services/api/gen/.kubb/client'
import { queueShoppingChange, shoppingChangesKey, startShoppingQueue } from '@/services/api/shopping-queue'
import { setOnline } from '@/test-utilities'

import { endSession, startSession } from './account-session'
import { getSessionState, openSession, requireSignIn } from './session'
import { guestTokens, sessionTokens } from './session-stub'

import type { ShoppingChange } from '@/services/api/shopping-change'

const OTHER_USER_ID = '019b0f7e-0000-7000-8000-00000000000b'
const RECIPES_KEY = ['recipes']

const change: ShoppingChange = {
  body: { addedNeed: false, changedAt: '2026-12-23T10:00:00Z', checked: true, needs: [], recipeNeeds: [] },
  line: { ingredientId: 'leek', name: 'Poireau', unitCode: null },
  type: 'check',
}

/** The app of the user of `session`, offline, with data read and a change that waits. */
const launchWithData = async (session = sessionTokens()) => {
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

  if (session.isGuest) {
    openSession(session)
  } else {
    startSession(queryClient, session)
  }

  await setOnline(false)
  queryClient.setQueryData(RECIPES_KEY, ['Tarte'])
  void queueShoppingChange(queryClient, change)

  return {
    queryClient,
    sentPaths: () => {
      return fetchStub.mock.calls.map(([{ method, url }]) => {
        const { pathname } = new URL(url)

        return `${method} ${pathname}`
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

  describe('from a guest', () => {
    it('should keep the data and the changes of the guest who creates an account', async () => {
      expect.assertions(3)

      const { queryClient, sentPaths, waitingCount } = await launchWithData(guestTokens())

      startSession(queryClient, sessionTokens(2))

      expect(queryClient.getQueryData(RECIPES_KEY)).toStrictEqual(['Tarte'])
      expect(waitingCount()).toBe(1)
      expect(sentPaths()).toStrictEqual([])
    })

    it('should forget the data of a guest who opens another account, and delete them on the API', async () => {
      expect.hasAssertions()

      const { queryClient, sentPaths, waitingCount } = await launchWithData(guestTokens())

      startSession(queryClient, sessionTokens(2, OTHER_USER_ID))

      expect(queryClient.getQueryData(RECIPES_KEY)).toBeUndefined()
      expect(waitingCount()).toBe(0)

      await vi.waitFor(() => {
        expect(sentPaths()).toStrictEqual(['DELETE /me'])
      })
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
