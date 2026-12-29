import { defaultTransport, ResponseError } from '@/services/api/gen/.kubb/client'
import { createGuestSession } from '@/services/api/gen/clients/createGuestSession'
import { deleteAccount } from '@/services/api/gen/clients/deleteAccount'
import { deleteCurrentSession } from '@/services/api/gen/clients/deleteCurrentSession'
import { refreshSession } from '@/services/api/gen/clients/refreshSession'

import { readDataOwner } from './data-owner'
import { closeSession, getSessionState, openSession, requireSignIn } from './session'

import type { ResolvedRequest, Transport } from '@/services/api/gen/.kubb/client'
import type { SessionTokens } from '@/services/api/gen/types/SessionTokens'

const HTTP_UNAUTHORIZED = 401

// The creation of a guest in progress: the first requests of the app are sent together.
const guest: { current?: Promise<SessionTokens>; } = {}

// The refresh in progress. A second one with the same token would replace the pair the first one brings back.
const refresh: { current?: Promise<SessionTokens | undefined>; } = {}

const askGuestSession = async () => {
  try {
    return openGuestSession(await createGuestSession({ transport: defaultTransport }).unwrap())
  } finally {
    guest.current = undefined
  }
}

/** The new tokens of a session; undefined when the API has ended it. */
const askNewTokens = async ({ refreshToken }: SessionTokens) => {
  try {
    // Without this transport: its own 401 ends the session.
    return await refreshSession({ body: { refreshToken }, transport: defaultTransport }).unwrap()
  } catch (error) {
    if (ResponseError.is(error) && error.status === HTTP_UNAUTHORIZED) {
      return undefined
    }

    // Without an answer, the session may still be valid: the request fails as it would without a network.
    throw error
  }
}

/** Deletes a guest and their data on the API, without waiting, once the device has the session of an account. */
const deleteGuest = async (session: SessionTokens) => {
  try {
    await deleteAccount({ transport: async (request) => {
      return sendWithSession(request, session, askNewTokens)
    } })
  } catch {
    // Nothing reaches this data any more.
  }
}

/** Opens the session of a new guest, unless the user signed in in the meantime. */
const openGuestSession = (tokens: SessionTokens) => {
  const { session = tokens } = getSessionState()

  if (session === tokens) {
    openSession(tokens)
  }

  return session
}

/** The tokens that replace the refused ones of `session`; undefined when the session has ended. */
const renew = async (session: SessionTokens) => {
  const { session: current } = getSessionState()

  if (current?.userId !== session.userId) {
    return undefined
  }

  // Another request renewed them while this one was on its way.
  if (current.accessToken !== session.accessToken) {
    return current
  }

  refresh.current ??= replaceTokensOnce(current)

  return refresh.current
}

/** Starts another guest once the session of one has ended, as they have no way to sign in again; asks the user of an account to. */
const replaceEndedSession = async ({ isGuest }: SessionTokens) => {
  if (isGuest) {
    closeSession()

    return startGuest()
  }

  requireSignIn()

  return undefined
}

/** Replaces the tokens of the session; undefined when it has ended, on the API or on the device. */
const replaceTokens = async (session: SessionTokens) => {
  const tokens = await askNewTokens(session)

  // Signed out in the meantime, the session stays closed.
  if (getSessionState().session?.refreshToken !== session.refreshToken) {
    return undefined
  }

  if (tokens !== undefined) {
    openSession(tokens)

    return tokens
  }

  return replaceEndedSession(session)
}

const replaceTokensOnce = async (session: SessionTokens) => {
  try {
    return await replaceTokens(session)
  } finally {
    refresh.current = undefined
  }
}

/** Closes the session on the API, without waiting: offline, it ends there by itself. */
const revokeSession = async (session: SessionTokens) => {
  try {
    await deleteCurrentSession({ transport: async (request) => {
      return sendWithSession(request, session, askNewTokens)
    } })
  } catch {
    // The device forgets the session in any case.
  }
}

/** Sends a request with the session, then once more with new tokens when the API refuses the first ones. */
const sendWithSession = async (
  request: ResolvedRequest,
  session: SessionTokens,
  getNewTokens: (refused: SessionTokens) => Promise<SessionTokens | undefined>,
) => {
  const answer = await defaultTransport(withToken(request, session))

  if (answer.webResponse.status !== HTTP_UNAUTHORIZED) {
    return answer
  }

  const tokens = await getNewTokens(session)

  return tokens === undefined ? answer : defaultTransport(withToken(request, tokens))
}

/** Sends the requests of the API client with the session, whose tokens it renews once refused. Without a session, starts as a guest. */
const sessionTransport: Transport = async (request) => {
  const { session } = getSessionState()

  if (session !== undefined) {
    return sendWithSession(request, session, renew)
  }

  const answer = await defaultTransport(request)

  if (answer.webResponse.status !== HTTP_UNAUTHORIZED) {
    return answer
  }

  // The device keeps the data of an account: its user signs in again, or chooses to go on without it.
  if (readDataOwner() !== undefined) {
    requireSignIn()

    return answer
  }

  return defaultTransport(withToken(request, await startGuest()))
}

/** The session of a new guest, or the one opened in the meantime. */
const startGuest = async () => {
  const { session } = getSessionState()

  if (session !== undefined) {
    return session
  }

  guest.current ??= askGuestSession()

  return guest.current
}

const withToken = (request: ResolvedRequest, { accessToken }: SessionTokens) => {
  return { ...request, headers: { ...request.headers, authorization: `Bearer ${accessToken}` } }
}

export { deleteGuest, revokeSession, sessionTransport }
