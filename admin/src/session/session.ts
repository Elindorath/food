import { useSyncExternalStore } from 'react'

import type { SessionTokens } from '@/api/gen/types/SessionTokens'

type SessionStore = { session: SessionTokens | undefined; }

// In memory only: a passkey opens another session once the page is reloaded.
const store: SessionStore = { session: undefined }
const listeners = new Set<() => void>()

const getSession = () => {
  return store.session
}

/** Opens a session, renews its tokens, or closes it. */
const setSession = (session: SessionTokens | undefined) => {
  store.session = session

  for (const listener of listeners) {
    listener()
  }
}

const subscribe = (listener: () => void) => {
  listeners.add(listener)

  return () => {
    listeners.delete(listener)
  }
}

const useSession = () => {
  return useSyncExternalStore(subscribe, getSession)
}

export { getSession, setSession, useSession }
