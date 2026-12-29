import { clearShoppingQueue } from '@/services/api/shopping-queue'

import { forgetDataOwner, readDataOwner, storeDataOwner } from './data-owner'
import { closeSession, getSessionState, openSession } from './session'
import { deleteGuest, revokeSession } from './session-transport'

import type { QueryClient } from '@tanstack/react-query'

import type { SessionTokens } from '@/services/api/gen/types/SessionTokens'

/** Deletes on the API the guest whom another account replaces on the device. */
const deleteReplacedGuest = (session: SessionTokens, previous?: SessionTokens) => {
  if (previous?.isGuest === true && previous.userId !== session.userId) {
    void deleteGuest(previous)
  }
}

/**
 * Signs out, once the account is deleted or at the user's request, and forgets the data of the account. The app goes on
 * as a new guest.
 */
const endSession = (queryClient: QueryClient) => {
  const { session } = getSessionState()

  if (session !== undefined) {
    void revokeSession(session)
  }

  closeSession()
  forgetDataOwner()
  forgetAccountData(queryClient)
}

/** Forgets what the device keeps of an account: the data read, and the changes that wait. */
const forgetAccountData = (queryClient: QueryClient) => {
  clearShoppingQueue(queryClient)
  queryClient.removeQueries({ type: 'inactive' })
  // The screens that are open read their data again.
  void queryClient.resetQueries()
}

/**
 * Signs in. The same user finds the data of the device again, with the changes that wait, as does the guest who creates
 * an account; another one starts without it.
 */
const startSession = (queryClient: QueryClient, session: SessionTokens) => {
  const { session: previous } = getSessionState()
  const isDataOwner = (previous?.userId ?? readDataOwner()) === session.userId

  if (!isDataOwner) {
    // Before the session opens, so the changes of someone else are not sent with it.
    clearShoppingQueue(queryClient)
  }

  openSession(session)
  storeDataOwner(session.userId)

  if (isDataOwner) {
    void queryClient.invalidateQueries()
  } else {
    forgetAccountData(queryClient)
  }

  deleteReplacedGuest(session, previous)
}

export { endSession, startSession }
