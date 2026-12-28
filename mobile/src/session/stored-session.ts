import { AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY, deleteItemAsync, getItem, setItem } from 'expo-secure-store'

import { storage } from '@/utils/storage'

import { parseSession } from './session-schema'

import type { SessionTokens } from '@/services/api/gen/types/SessionTokens'

const SESSION_KEY = 'session'
const LAUNCHED_KEY = 'has-launched'

const forgetStoredSession = () => {
  void deleteItemAsync(SESSION_KEY)
}

/** The session kept in the keychain of the device; undefined when there is none, or it cannot be read. */
const readStoredSession = () => {
  // The iOS keychain outlives the app: the session it holds on a first launch is that of a previous installation.
  if (storage.getBoolean(LAUNCHED_KEY) !== true) {
    storage.set(LAUNCHED_KEY, true)
    forgetStoredSession()

    return undefined
  }

  try {
    return parseSession(getItem(SESSION_KEY))
  } catch {
    return undefined
  }
}

const storeSession = (session: SessionTokens) => {
  // Readable in the background after the first unlock, and never on another device.
  setItem(SESSION_KEY, JSON.stringify(session), { keychainAccessible: AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY })
}

export { forgetStoredSession, readStoredSession, storeSession }
