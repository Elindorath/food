import { Injectable } from '@nestjs/common'

import { formatInstant } from '../common/zod/instant-schema.ts'
import { Transactions } from '../database/transactions.ts'

import { SessionsRepository } from './sessions.repository.ts'
import { DEVELOPMENT_SESSION_ID } from './sessions.ts'
import { createVerifier, formatToken, isVerifierOf, parseToken } from './session-tokens.ts'

import type { SessionTokens } from './auth-schema.ts'
import type { SessionPrincipal } from './sessions.ts'

const HOURS_PER_DAY = 24
const MAX_INACTIVE_DAYS = 90
const MAX_DAYS = 365
const ACCESS_TOKEN_LIFETIME = Temporal.Duration.from({ minutes: 15 })
const MAX_INACTIVITY = Temporal.Duration.from({ hours: MAX_INACTIVE_DAYS * HOURS_PER_DAY })
const MAX_LIFETIME = Temporal.Duration.from({ hours: MAX_DAYS * HOURS_PER_DAY })
// A guest cannot sign in again: the end of their session loses their data. It has no maximum lifetime.
const GUEST_MAX_INACTIVITY = MAX_LIFETIME

const earliest = (first: Temporal.Instant, second: Temporal.Instant) => {
  return Temporal.Instant.compare(first, second) < 0 ? first : second
}

const createTokenPair = (isGuest: boolean) => {
  return {
    access: createVerifier(),
    accessTokenExpiresAt: Temporal.Now.instant().add(ACCESS_TOKEN_LIFETIME),
    isGuest,
    refresh: createVerifier(),
  }
}

type TokenPair = ReturnType<typeof createTokenPair>

// The end of a session refreshed, or opened, now.
const expiryOf = (createdAt: Temporal.Instant, { isGuest }: TokenPair) => {
  const now = Temporal.Now.instant()

  return isGuest ? now.add(GUEST_MAX_INACTIVITY) : earliest(now.add(MAX_INACTIVITY), createdAt.add(MAX_LIFETIME))
}

const toSessionTokens = (sessionId: string, userId: string, { access, accessTokenExpiresAt, isGuest, refresh }: TokenPair): SessionTokens => {
  return {
    userId,
    accessToken: formatToken(sessionId, access.verifier),
    accessTokenExpiresAt: formatInstant(accessTokenExpiresAt),
    isGuest,
    refreshToken: formatToken(sessionId, refresh.verifier),
  }
}

@Injectable()
class SessionsService {

  public constructor(private readonly sessionsRepository: SessionsRepository, private readonly transactions: Transactions) {
    // Dependencies are parameter properties.
  }

  // The next tokens of a session of the user, who is a guest without an account.
  private async createPair(userId: string) {
    return createTokenPair(!await this.sessionsRepository.hasAccount(userId))
  }

  // The principal of a valid access token.
  public async authenticate(token: string): Promise<SessionPrincipal | undefined> {
    const parsed = parseToken(token)

    if (parsed === undefined) {
      return undefined
    }

    const { sessionId, verifier } = parsed
    const session = await this.sessionsRepository.findActive(sessionId)

    const isValid = session !== undefined && isVerifierOf(verifier, session.accessTokenHash)

    return isValid ? { sessionId, userId: session.userId } : undefined
  }

  /*
   * Replaces both tokens of a session, or returns `undefined` when the refresh token is refused.
   * The parent of the active refresh token is still accepted, as the response that replaced it may have been lost.
   * Any other token of the session may be stolen: the session is revoked.
   */
  public async refresh(token: string) {
    const parsed = parseToken(token)

    if (parsed === undefined) {
      return undefined
    }

    const { sessionId, verifier } = parsed

    return this.transactions.write(undefined, async () => {
      const session = await this.sessionsRepository.findForRefresh(sessionId)

      if (session === undefined) {
        return undefined
      }

      const isActive = isVerifierOf(verifier, session.refreshTokenHash)

      if (!isActive && !isVerifierOf(verifier, session.parentRefreshTokenHash)) {
        await this.sessionsRepository.revoke(sessionId)

        return undefined
      }

      const pair = await this.createPair(session.userId)

      await this.sessionsRepository.rotate(sessionId, {
        accessTokenExpiresAt: pair.accessTokenExpiresAt,
        accessTokenHash: pair.access.hash,
        expiresAt: expiryOf(session.createdAt, pair),
        parentRefreshTokenHash: isActive ? session.refreshTokenHash : session.parentRefreshTokenHash,
        refreshTokenHash: pair.refresh.hash,
      })

      return toSessionTokens(sessionId, session.userId, pair)
    })
  }

  // Every session of the user.
  public async revokeAll(principal: Pick<SessionPrincipal, 'userId'>) {
    await this.transactions.write(principal, async () => {
      await this.sessionsRepository.revokeAll(principal.userId, undefined)
    })
  }

  // The session of the caller.
  public async revokeCurrent(principal: SessionPrincipal) {
    if (principal.sessionId === DEVELOPMENT_SESSION_ID) {
      return
    }

    await this.transactions.write(principal, async () => {
      await this.sessionsRepository.revoke(principal.sessionId)
    })
  }

  // The sessions of the caller on other devices.
  public async revokeOthers(principal: SessionPrincipal) {
    await this.transactions.write(principal, async () => {
      await this.sessionsRepository.revokeAll(principal.userId, principal.sessionId === DEVELOPMENT_SESSION_ID ? undefined : principal.sessionId)
    })
  }

  // Opens a session for the user.
  public async start(userId: string) {
    return this.transactions.write({ userId }, async () => {
      const pair = await this.createPair(userId)
      const sessionId = await this.sessionsRepository.insert({
        userId,
        accessTokenExpiresAt: pair.accessTokenExpiresAt,
        accessTokenHash: pair.access.hash,
        expiresAt: expiryOf(Temporal.Now.instant(), pair),
        refreshTokenHash: pair.refresh.hash,
      })

      return toSessionTokens(sessionId, userId, pair)
    })
  }

}

export { ACCESS_TOKEN_LIFETIME, SessionsService }
