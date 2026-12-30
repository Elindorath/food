import { describe, expect, it, onTestFinished, vi } from 'vitest'

import { client } from '@/api/gen/.kubb/client'
import { getAdminSummary } from '@/api/gen/clients/getAdminSummary'

import { getSession, setSession } from './session'
import { sessionTransport } from './session-transport'

const OLD_TOKENS = { userId: 'u1', accessToken: 'old', accessTokenExpiresAt: '2026-12-30T20:15:00Z', isGuest: false, refreshToken: 'refresh-1' }
const NEW_TOKENS = { ...OLD_TOKENS, accessToken: 'new', refreshToken: 'refresh-2' }

const HTTP_UNAUTHORIZED = 401

/** An API that only takes the new access token, and gives it against the first refresh token when `isOpen`. */
const stubApi = ({ isOpen }: { isOpen: boolean; }) => {
  const send = vi.fn<typeof fetch>(async (input, init) => {
    const request = new Request(input, init)

    if (request.url.includes('refresh')) {
      return isOpen ? Response.json(NEW_TOKENS) : Response.json({}, { status: HTTP_UNAUTHORIZED })
    }

    return request.headers.get('Authorization') === 'Bearer new' ? Response.json({ recipeCount: 3 }) : Response.json({}, { status: HTTP_UNAUTHORIZED })
  })

  onTestFinished(() => {
    setSession(undefined)
  })
  vi.stubGlobal('fetch', send)
  client.setConfig({ baseURL: 'https://food.test/api', transport: sessionTransport })

  return send
}

describe('session transport', () => {
  it('should renew refused tokens once for requests sent together', async () => {
    expect.hasAssertions()

    const send = stubApi({ isOpen: true })

    setSession(OLD_TOKENS)

    const [first, second] = await Promise.all([getAdminSummary().unwrap(), getAdminSummary().unwrap()])

    expect([first.recipeCount, second.recipeCount]).toStrictEqual([3, 3])
    expect(getSession()).toStrictEqual(NEW_TOKENS)
    // Two refused, one renewal, two sent again
    expect(send).toHaveBeenCalledTimes(5)
  })

  it('should close the session once the API refuses to renew it', async () => {
    expect.hasAssertions()

    stubApi({ isOpen: false })
    setSession(OLD_TOKENS)

    await expect(getAdminSummary().unwrap()).rejects.toMatchObject({ status: HTTP_UNAUTHORIZED })
    expect(getSession()).toBeUndefined()
  })
})
