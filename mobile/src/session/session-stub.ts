import type { SessionTokens } from '@/services/api/gen/types/SessionTokens'

const USER_ID = '019b0f7e-0000-7000-8000-00000000000a'

/** The tokens of a session of a guest. */
const guestTokens = (version = 1, userId = USER_ID): SessionTokens => {
  return { ...sessionTokens(version, userId), isGuest: true }
}

/** The tokens of a session of the user; `version` tells one pair from the next. */
const sessionTokens = (version = 1, userId = USER_ID): SessionTokens => {
  return {
    userId,
    accessToken: `access-${version}`,
    accessTokenExpiresAt: '2099-01-01T00:00:00.000Z',
    isGuest: false,
    refreshToken: `refresh-${version}`,
  }
}

const unauthorized = () => {
  return Response.json({ code: 'authentication-required', status: 401 }, { status: 401 })
}

export { guestTokens, sessionTokens, unauthorized, USER_ID }
