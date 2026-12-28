import { describe, expect, it as baseIt, vi } from 'vitest'

import { AccountsService } from '../auth/accounts.service.ts'
import { createApiApp, DEVELOPMENT_USER_ID } from '../testing/create-api-app.ts'

import { MeController } from './me.controller.ts'

const accountsService = {
  delete: vi.fn<(...parameters: unknown[]) => Promise<unknown>>(),
  get: vi.fn<(...parameters: unknown[]) => Promise<unknown>>(async () => {
    return { id: DEVELOPMENT_USER_ID, name: 'Alice', email: 'alice@example.com' }
  }),
}

const it = baseIt.extend('app', { scope: 'file' }, async ({}, { onCleanup }) => {
  const app = await createApiApp(MeController, [{ provide: AccountsService, useValue: accountsService }])

  onCleanup(async () => {
    await app.close()
  })

  return app
})

describe(MeController, () => {
  it('should answer the identity of the user of the session', async ({ app }) => {
    expect.assertions(2)

    const response = await app.inject({ method: 'GET', url: '/me' })

    expect(response.statusCode).toBe(200)
    expect(response.json()).toStrictEqual({ id: DEVELOPMENT_USER_ID, name: 'Alice', email: 'alice@example.com' })
  })

  it('should delete the account of the caller', async ({ app }) => {
    expect.assertions(2)

    const response = await app.inject({ method: 'DELETE', url: '/me' })

    expect(response.statusCode).toBe(204)
    expect(accountsService.delete.mock.calls).toStrictEqual([[{ sessionId: 'development', userId: DEVELOPMENT_USER_ID }]])
  })
})
