import { describe, expect, it } from 'vitest'

import { storage } from '@/utils/storage'

import { forgetSessionState, getSessionState, openSession } from './session'
import { sessionTokens } from './session-stub'
import { readStoredSession } from './stored-session'

describe(readStoredSession, () => {
  it('should find the session again at the next launch', () => {
    // The first launch.
    getSessionState()
    openSession(sessionTokens())
    forgetSessionState()

    expect(getSessionState().session).toStrictEqual(sessionTokens())
  })

  it('should not take the session of a previous installation', () => {
    getSessionState()
    openSession(sessionTokens())
    // The keychain outlives the app, unlike its storage.
    storage.clearAll()
    forgetSessionState()

    expect(getSessionState().session).toBeUndefined()
  })
})
