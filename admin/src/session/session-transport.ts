import { defaultTransport, ResponseError } from '@/api/gen/.kubb/client'
import { refreshSession } from '@/api/gen/clients/refreshSession'

import { getSession, setSession } from './session'

import type { ResolvedRequest, Transport } from '@/api/gen/.kubb/client'
import type { SessionTokens } from '@/api/gen/types/SessionTokens'

const HTTP_UNAUTHORIZED = 401

// The refresh in progress: a second one with the same token would replace the pair the first one brings back.
const refresh: { current: Promise<SessionTokens | undefined> | undefined; } = { current: undefined }

/** The new tokens of a session; undefined when the API has ended it. */
const askNewTokens = async ({ refreshToken }: SessionTokens) => {
  try {
    // Without this transport: its own 401 ends the session.
    return await refreshSession({ body: { refreshToken }, transport: defaultTransport }).unwrap()
  } catch (error) {
    if (ResponseError.is(error) && error.status === HTTP_UNAUTHORIZED) {
      return undefined
    }

    // Without an answer, the session may still be valid.
    throw error
  }
}

/** The tokens that replace the refused ones of `session`; undefined when the session has ended. */
const renew = async (session: SessionTokens) => {
  const current = getSession()

  // Another request renewed them, or closed the session, while this one was on its way.
  if (current?.accessToken !== session.accessToken) {
    return current
  }

  refresh.current ??= replaceTokens(current)

  try {
    return await refresh.current
  } finally {
    // eslint-disable-next-line require-atomic-updates -- The requests that wait for the same tokens all end it
    refresh.current = undefined
  }
}

const replaceTokens = async (session: SessionTokens) => {
  const tokens = await askNewTokens(session)

  // Signed out in the meantime, the session stays closed.
  if (getSession() !== session) {
    return undefined
  }

  setSession(tokens)

  return tokens
}

/** Sends the requests of the API client with the session, whose tokens it renews once refused. */
const sessionTransport: Transport = async (request) => {
  const session = getSession()

  if (session === undefined) {
    return defaultTransport(request)
  }

  const answer = await defaultTransport(withToken(request, session))

  if (answer.webResponse.status !== HTTP_UNAUTHORIZED) {
    return answer
  }

  const tokens = await renew(session)

  return tokens === undefined ? answer : defaultTransport(withToken(request, tokens))
}

const withToken = (request: ResolvedRequest, { accessToken }: SessionTokens) => {
  return { ...request, headers: { ...request.headers, authorization: `Bearer ${accessToken}` } }
}

export { sessionTransport }
