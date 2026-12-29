import { describe, expect, it, vi } from 'vitest'

import { client } from '@/services/api/gen/.kubb/client'
import { getCurrentUser } from '@/services/api/gen/clients/getCurrentUser'

import { storeDataOwner } from './data-owner'
import { getSessionState, openSession } from './session'
import { guestTokens, sessionTokens, unauthorized, USER_ID } from './session-stub'
import { revokeSession, sessionTransport } from './session-transport'

const API_URL = 'https://api.test'
const user = { id: USER_ID, name: 'Alice', email: 'alice@example.com' }

const readUser = async () => {
  return getCurrentUser().unwrap()
}

/** Accepts the access token of `accepted`, answers a refresh with `refresh`, and gives a guest the tokens of `accepted`. */
const stubApi = (accepted: number, refresh: () => Promise<Response> | Response) => {
  client.setConfig({ baseURL: API_URL, transport: sessionTransport })

  const fetchStub = vi.fn<(request: Request) => Promise<Response>>(async (request) => {
    if (request.url.endsWith('/sessions/refresh')) {
      return refresh()
    }

    if (request.url.endsWith('/sessions/guest')) {
      return Response.json(guestTokens(accepted), { status: 201 })
    }

    return request.headers.get('authorization') === `Bearer access-${accepted}` ? Response.json(user) : unauthorized()
  })

  vi.stubGlobal('fetch', fetchStub)

  return {
    acceptedRequests: () => {
      return fetchStub.mock.calls.filter(([{ headers }]) => {
        return headers.get('authorization') === `Bearer access-${accepted}`
      }).map(([{ method, url }]) => {
        return `${method} ${url.replace(API_URL, '')}`
      })
    },
    guestCount: () => {
      return fetchStub.mock.calls.filter(([{ url }]) => {
        return url.endsWith('/sessions/guest')
      }).length
    },
    refreshCount: () => {
      return fetchStub.mock.calls.filter(([{ url }]) => {
        return url.endsWith('/sessions/refresh')
      }).length
    },
  }
}

describe(sessionTransport, () => {
  it('should send the access token', async () => {
    expect.assertions(1)

    stubApi(1, unauthorized)
    openSession(sessionTokens())

    await expect(readUser()).resolves.toStrictEqual(user)
  })

  it('should renew the tokens once for the requests refused together, and send them again', async () => {
    expect.assertions(3)

    const api = stubApi(2, () => {
      return Response.json(sessionTokens(2))
    })

    openSession(sessionTokens())

    await expect(Promise.all([readUser(), readUser(), readUser()])).resolves.toStrictEqual([user, user, user])
    expect(api.refreshCount()).toBe(1)
    expect(getSessionState().session).toStrictEqual(sessionTokens(2))
  })

  it('should end the session once the API refuses the refresh token', async () => {
    expect.assertions(2)

    stubApi(2, unauthorized)
    openSession(sessionTokens())

    await expect(readUser()).rejects.toMatchObject({ status: 401 })
    expect(getSessionState()).toStrictEqual({ signInRequest: 'waiting' })
  })

  it('should keep the session when the refresh gets no answer', async () => {
    expect.assertions(2)

    stubApi(2, () => {
      throw new TypeError('Network request failed')
    })
    openSession(sessionTokens())

    await expect(readUser()).rejects.toThrow('Network request failed')
    expect(getSessionState().session).toStrictEqual(sessionTokens())
  })

  it('should start as one guest for the requests refused together without a session', async () => {
    expect.assertions(3)

    const api = stubApi(1, unauthorized)

    await expect(Promise.all([readUser(), readUser(), readUser()])).resolves.toStrictEqual([user, user, user])
    expect(api.guestCount()).toBe(1)
    expect(getSessionState()).toStrictEqual({ session: guestTokens(), signInRequest: 'none' })
  })

  it('should start as another guest once the session of the first one has ended', async () => {
    expect.assertions(2)

    stubApi(2, unauthorized)
    openSession(guestTokens())

    await expect(readUser()).resolves.toStrictEqual(user)
    expect(getSessionState().session).toStrictEqual(guestTokens(2))
  })

  it('should ask to sign in, rather than start as a guest, when the device keeps the data of an account', async () => {
    expect.assertions(3)

    const api = stubApi(1, unauthorized)

    storeDataOwner(USER_ID)

    await expect(readUser()).rejects.toMatchObject({ status: 401 })
    expect(getSessionState().signInRequest).toBe('waiting')
    expect(api.guestCount()).toBe(0)
  })

  it('should close on the API a session whose access token has expired', async () => {
    expect.assertions(1)

    const api = stubApi(2, () => {
      return Response.json(sessionTokens(2))
    })

    await revokeSession(sessionTokens())

    expect(api.acceptedRequests()).toStrictEqual(['DELETE /sessions/current'])
  })
})
