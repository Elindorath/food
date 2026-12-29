import { storage } from '@/utils/storage'

import { parseSession } from './session-schema'

import type { SessionTokens } from '@/services/api/gen/types/SessionTokens'

const GUEST_SESSION_KEY = 'guest-session'

const forgetStoredSession = () => {
  storage.remove(GUEST_SESSION_KEY)
}

const readStoredSession = () => {
  return parseSession(storage.getString(GUEST_SESSION_KEY) ?? null)
}

/**
 * A browser has no keychain: the session of an account lasts as long as the page, as a passkey opens another one.
 * That of a guest is stored: nothing else reaches their data.
 */
const storeSession = (session: SessionTokens) => {
  if (session.isGuest) {
    storage.set(GUEST_SESSION_KEY, JSON.stringify(session))
  } else {
    forgetStoredSession()
  }
}

export { forgetStoredSession, readStoredSession, storeSession }
