import type { SessionTokens } from '@/services/api/gen/types/SessionTokens'

/** A browser has no keychain: the session lasts as long as the page, and nothing is stored. */
const forgetStoredSession = () => {
  // Nothing is stored.
}

const readStoredSession = (): SessionTokens | undefined => {
  return undefined
}

const storeSession: (session: SessionTokens) => void = () => {
  // Nothing is stored.
}

export { forgetStoredSession, readStoredSession, storeSession }
