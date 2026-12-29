import { useSyncExternalStore } from 'react'

import { forgetStoredSession, readStoredSession, storeSession } from './stored-session'

import type { SessionTokens } from '@/services/api/gen/types/SessionTokens'

type SessionState = {
  /** Whether the API refused a request for lack of a session, which the user is told once until they sign in. */
  readonly signInRequest: 'answered' | 'none' | 'waiting';

  /** That of an account or of a guest; undefined until the first request of a guest, or once the session of an account has ended. */
  readonly session?: SessionTokens;
}

const store: { state?: SessionState; } = {}
const listeners = new Set<() => void>()

/** The sign-in was shown, or it was dismissed: it does not open by itself again until the next session. */
const answerSignInRequest = () => {
  update({ ...getSessionState(), signInRequest: 'answered' })
}

/** Opens the sign-in, as the first refused request does. */
const askSignIn = () => {
  update({ ...getSessionState(), signInRequest: 'waiting' })
}

/** Signs out on the device. */
const closeSession = () => {
  forgetStoredSession()
  update({ signInRequest: 'none' })
}

/** Forgets the session in memory, as the app closing does. */
const forgetSessionState = () => {
  store.state = undefined
}

const getSessionState = () => {
  store.state ??= { session: readStoredSession(), signInRequest: 'none' }

  return store.state
}

/** Signs in on the device, or keeps the new tokens of the session. */
const openSession = (session: SessionTokens) => {
  storeSession(session)
  update({ session, signInRequest: 'none' })
}

/** The API refuses requests until the user signs in: the session on the device, if any, has ended. */
const requireSignIn = () => {
  const { session, signInRequest } = getSessionState()

  if (session !== undefined) {
    forgetStoredSession()
  }

  if (session !== undefined || signInRequest === 'none') {
    update({ signInRequest: signInRequest === 'answered' ? 'answered' : 'waiting' })
  }
}

const subscribe = (listener: () => void) => {
  listeners.add(listener)

  return () => {
    listeners.delete(listener)
  }
}

const update = (state: SessionState) => {
  store.state = state

  for (const listener of listeners) {
    listener()
  }
}

/** Whether the user has an account: a guest has a session too. */
const useIsSignedIn = () => {
  const { session } = useSessionState()

  return session?.isGuest === false
}

const useSessionState = () => {
  return useSyncExternalStore(subscribe, getSessionState, getSessionState)
}

export { answerSignInRequest, askSignIn, closeSession, forgetSessionState, getSessionState, openSession, requireSignIn, useIsSignedIn, useSessionState }
