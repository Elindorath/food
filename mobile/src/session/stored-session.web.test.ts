import { describe, expect, it } from 'vitest'

import { guestTokens, sessionTokens } from './session-stub'
import { forgetStoredSession, readStoredSession, storeSession } from './stored-session.web'

describe('stored session, in a browser', () => {
  it('should find the session of a guest again, until it is forgotten', () => {
    storeSession(guestTokens())

    expect(readStoredSession()).toStrictEqual(guestTokens())

    forgetStoredSession()

    expect(readStoredSession()).toBeUndefined()
  })

  it('should not store the session of an account, and forget that of the guest', () => {
    storeSession(guestTokens())
    storeSession(sessionTokens())

    expect(readStoredSession()).toBeUndefined()
  })
})
