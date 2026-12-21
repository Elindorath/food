import { describe, expect, it as baseIt } from 'vitest'

import { createApiApp, DEVELOPMENT_USER_ID } from '../testing/create-api-app.ts'

import { MeController } from './me.controller.ts'

const it = baseIt.extend('app', { scope: 'file' }, async ({}, { onCleanup }) => {
  const app = await createApiApp(MeController, [])

  onCleanup(async () => {
    await app.close()
  })

  return app
})

describe(MeController, () => {
  it('should answer the id of the user of the session', async ({ app }) => {
    expect.assertions(2)

    const response = await app.inject({ method: 'GET', url: '/me' })

    expect(response.statusCode).toBe(200)
    expect(response.json()).toStrictEqual({ id: DEVELOPMENT_USER_ID })
  })
})
