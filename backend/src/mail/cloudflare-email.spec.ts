import { describe, expect, it, vi } from 'vitest'

import { sendWithCloudflare } from './cloudflare-email.ts'

const ACCOUNT = { accountId: 'account', apiToken: 'token' }
const MESSAGE = { subject: 'Code', text: '123456', to: 'user@food.example' }

const stubFetch = (response: Response) => {
  const fetchStub = vi.fn<typeof fetch>().mockResolvedValue(response)

  vi.stubGlobal('fetch', fetchStub)

  return fetchStub
}

describe(sendWithCloudflare, () => {
  it.for([
    ['Food <food@food.example>', { name: 'Food', address: 'food@food.example' }],
    ['"Food" <food@food.example>', { name: 'Food', address: 'food@food.example' }],
    ['food@food.example', { address: 'food@food.example' }],
  ] as const)('should send from %s', async ([from, sender]) => {
    expect.assertions(3)

    const fetchStub = stubFetch(Response.json({ success: true }))

    await sendWithCloudflare(ACCOUNT, { ...MESSAGE, from })

    const [url = '', init] = fetchStub.mock.calls[0] ?? []
    const request = new Request(url, init)

    expect(request.url).toBe('https://api.cloudflare.com/client/v4/accounts/account/email/sending/send')
    expect(request.headers.get('Authorization')).toBe('Bearer token')
    await expect(request.json()).resolves.toStrictEqual({ ...MESSAGE, from: sender })
  })

  it('should fail when Cloudflare refuses the email', async () => {
    expect.assertions(1)

    stubFetch(Response.json({ errors: [{ code: 10_208 }], success: false }, { status: 403 }))

    await expect(sendWithCloudflare(ACCOUNT, { ...MESSAGE, from: 'food@food.example' })).rejects.toThrow('10208')
  })
})
