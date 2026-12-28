import { clearShoppingQueue } from '@/services/api/shopping-queue'
import { storage } from '@/utils/storage'

import { closeSession, getSessionState, openSession } from './session'
import { revokeSession } from './session-transport'

import type { QueryClient } from '@tanstack/react-query'

import type { SessionTokens } from '@/services/api/gen/types/SessionTokens'

/** The user whose data the device keeps, also once their session has ended. */
const DATA_OWNER_KEY = 'data-owner'

/** Signs out, once the account is deleted or at the user's request, and forgets the data of the account. */
const endSession = (queryClient: QueryClient) => {
  const { session } = getSessionState()

  if (session !== undefined) {
    void revokeSession(session)
  }

  closeSession()
  storage.remove(DATA_OWNER_KEY)
  forgetAccountData(queryClient)
}

/** Forgets what the device keeps of an account: the data read, and the changes that wait. */
const forgetAccountData = (queryClient: QueryClient) => {
  clearShoppingQueue(queryClient)
  queryClient.removeQueries({ type: 'inactive' })
  // The screens that are open read their data again.
  void queryClient.resetQueries()
}

/** Signs in. The same user finds the data of the device again, with the changes that wait; another one starts without it. */
const startSession = (queryClient: QueryClient, session: SessionTokens) => {
  const isDataOwner = storage.getString(DATA_OWNER_KEY) === session.userId

  if (!isDataOwner) {
    // Before the session opens, so the changes of someone else are not sent with it.
    clearShoppingQueue(queryClient)
  }

  openSession(session)
  storage.set(DATA_OWNER_KEY, session.userId)

  if (isDataOwner) {
    void queryClient.invalidateQueries()
  } else {
    forgetAccountData(queryClient)
  }
}

export { endSession, startSession }
